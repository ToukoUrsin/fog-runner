// The slab view's geometry, pure (no DOM, no WebGL), in map units: x east, y north, z up.
// The board: the floor plane and every blocking area of walk.bin raised as stone, its edge the smooth blob outline of
// walls.ts smoothContours (marching squares, within half a cell of the mask), so the 3D wall edge is where engine.ts
// blocks; the top edge is rounded inward only, so the bevel never reaches over open floor. Also the sight domes' size,
// the glowing path ribbons of the result screen, and the cameras: one that keeps the 2D camera's span, and the film's
// low play camera.
import { ShapeUtils, Vector2 } from 'three';
import { smoothContours, Loop, Pt } from './walls';
import { Run, Track, RC, RT, WC, GOALR } from './engine';
import { W, H } from './render';

export const WALL_H = 220;          // stone height, map units
export const BEVEL = 0.25;          // walk cells: the rounded top edge reaches this far in from the stone's side
export const BEVEL_H = 25;          // map units: and starts this far below the top
const BEVEL_STEPS = 3;              // rings in the rounded edge, the top's own ring included
export const DOME_SEGMENTS = 64;    // around a sight dome
export const SIMPLIFY = 0.04;       // walk cells: drop outline points closer than this to the line of their neighbours
const RUN_MAX = 48;                 // outline points merged into one straight piece at most
// the goal ring: GOAL_RING_W wide inside the engine's goal radius, at the runner's height, so seen from any tilt the
// runner is inside the drawn ring exactly when the engine has it inside the goal (on the floor, the tilted camera's
// parallax showed the raised runner inside the ring while it was still outside). Task 50.3: its mint light, GOAL_LIGHT_Z
// over the goal, falls to nothing at GOAL_LIGHT_RANGE, so the table it lights stays inside the ring
export const GOAL_RING_W = 45;
export const GOAL_LIGHT_Z = 120, GOAL_LIGHT_RANGE = GOALR;
export function slabGoalRing(): [number, number] { return [GOALR - GOAL_RING_W, GOALR]; }

export interface Geo { position: Float32Array; normal: Float32Array; uv: Float32Array; index: Uint32Array }
type V3 = [number, number, number];

class Builder {
  pos: number[] = []; nor: number[] = []; uv: number[] = []; idx: number[] = [];
  vertex(p: V3, n: V3, uv: Pt) { this.pos.push(...p); this.nor.push(...n); this.uv.push(...uv); return this.pos.length / 3 - 1; }
  tri(a: number, b: number, c: number) { this.idx.push(a, b, c); }
  geo(): Geo {
    return { position: new Float32Array(this.pos), normal: new Float32Array(this.nor), uv: new Float32Array(this.uv), index: new Uint32Array(this.idx) };
  }
}

// m[i * n + j] === 1 is open floor (engine.ts Walk). The floor comes first (index up to floorEnd), then the stone; every
// point takes the board texture's coordinates over the whole map. The tops are the outlines moved in by the bevel
// (rounded down to the sides, which stand on the outlines themselves).
export function boardGeometry(m: ArrayLike<number>, n: number): Geo & { floorEnd: number } {
  const b = new Builder();
  floor(b, n);
  const floorEnd = b.idx.length;
  const loops = smoothContours(m, n).map(l => simplify(l, SIMPLIFY));
  const { parent, depth } = nesting(loops);
  // the slab's own rim, a cell out: an outline just inside the map's border moves out by up to twice the bevel
  const edge: Loop = [[-1, -1], [n + 1, -1], [n + 1, n + 1], [-1, n + 1]];
  const faces = new Map<Loop, Facing>([[edge, facing(edge, false)], ...loops.map((l, i): [Loop, Facing] => [l, facing(l, depth[i] % 2 === 0)])]);
  const inset = (l: Loop) => l.map((p, i) => bevelPoint(p, faces.get(l)!, i, 1));
  for (const [outer, holes] of wallAreas(loops, parent, depth, edge)) top(b, inset(outer), holes.map(inset), n);
  for (const [l, f] of faces) sides(b, l, f, n);
  return { ...b.geo(), floorEnd };
}

// n x n cells at z = 0, the board texture over the whole map
function floor(b: Builder, n: number) {
  const first = b.pos.length / 3;
  for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) b.vertex([i * WC, j * WC, 0], [0, 0, 1], [i / n, j / n]);
  const at = (i: number, j: number) => first + i * (n + 1) + j;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    b.tri(at(i, j), at(i + 1, j), at(i + 1, j + 1));
    b.tri(at(i, j), at(i + 1, j + 1), at(i, j + 1));
  }
}

// Loops are unoriented and nest: outside the mask is blocked, so a loop at even depth has floor inside it and one at
// odd depth has wall inside. The stone tops are the slab's rim minus the depth-0 loops, and every odd loop minus the
// loops just inside it.
function wallAreas(loops: Loop[], parent: number[], depth: number[], edge: Loop): [Loop, Loop[]][] {
  const inner = (k: number) => loops.filter((_, i) => parent[i] === k);
  const areas: [Loop, Loop[]][] = [[edge, inner(-1)]];
  loops.forEach((l, i) => { if (depth[i] % 2 === 1) areas.push([l, inner(i)]); });
  return areas;
}
// parent: the smallest loop around each loop (-1 for none); depth: how many loops are around it
export function nesting(loops: Loop[]): { parent: number[]; depth: number[] } {
  const parent = parents(loops);
  const depth = (i: number): number => (parent[i] < 0 ? 0 : 1 + depth(parent[i]));
  return { parent, depth: loops.map((_, i) => depth(i)) };
}
function parents(loops: Loop[]): number[] {
  const boxes = loops.map(bbox), areas = loops.map(l => Math.abs(signedArea(l)));
  return loops.map((l, i) => {
    let best = -1;
    loops.forEach((o, k) => {
      if (k === i || !boxInside(boxes[i], boxes[k]) || !pointInLoop(l[0], o)) return;
      if (best < 0 || areas[k] < areas[best]) best = k;
    });
    return best;
  });
}

// Winding is judged on the points as stored (float32), and slivers thinner than MIN_TWICE_AREA are dropped: such a
// triangle covers no visible stone, and its winding can flip when the points are rounded.
const MIN_TWICE_AREA = 1;           // map units², twice the triangle's area
// outer and holes in map units
function top(b: Builder, outer: Loop, holes: Loop[], n: number) {
  const v = (l: Loop) => l.map(([x, y]) => new Vector2(Math.fround(x), Math.fround(y)));
  const contour = v(outer), hs = holes.map(v);
  const all = [contour, ...hs].flat();
  const first = b.pos.length / 3;
  for (const p of all) b.vertex([p.x, p.y, WALL_H], [0, 0, 1], [p.x / (n * WC), p.y / (n * WC)]);
  for (const [i, j, k] of ShapeUtils.triangulateShape(contour, hs)) {
    const [p, q, r] = [all[i], all[j], all[k]];
    const twice = (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);
    if (Math.abs(twice) < MIN_TWICE_AREA) continue;
    if (twice > 0) b.tri(first + i, first + j, first + k); else b.tri(first + i, first + k, first + j);
  }
}

// Which way a loop's stone faces the floor: inside the loop when floorInside, else outside. sign: 1 when the floor is
// on the left of each edge; normal: per point, the average of its two edges' (so the stone reads smooth); miter: how
// much farther than the normal a point must move to keep both edges the same distance off; bevel: how far in the
// rounded edge reaches (walk cells), BEVEL, or less on a small blob of stone, which it must never turn inside out.
interface Facing { sign: number; normal: Pt[]; miter: number[]; bevel: number }
function facing(l: Loop, floorInside: boolean): Facing {
  const n = l.length;
  const sign = (signedArea(l) > 0) === floorInside ? 1 : -1;
  const edges = l.map((p, i) => {
    const q = l[(i + 1) % n], len = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
    return [sign * -(q[1] - p[1]) / len, sign * (q[0] - p[0]) / len] as Pt;
  });
  const normal = l.map((_, i) => {
    const a = edges[(i + n - 1) % n], c = edges[i];
    const s = Math.hypot(a[0] + c[0], a[1] + c[1]) || 1;
    return [(a[0] + c[0]) / s, (a[1] + c[1]) / s] as Pt;
  });
  const miter = normal.map((v, i) => 1 / Math.max(0.5, v[0] * edges[i][0] + v[1] * edges[i][1]));
  return { sign, normal, miter, bevel: floorInside ? BEVEL : blobBevel(l) };
}
// a quarter of the loop's mean thickness (twice its area over its length), at most BEVEL
export function blobBevel(l: Loop) {
  const length = l.reduce((s, p, i) => { const q = l[(i + 1) % l.length]; return s + Math.hypot(q[0] - p[0], q[1] - p[1]); }, 0);
  return Math.min(BEVEL, length ? Math.abs(signedArea(l)) / (2 * length) : 0);
}
// point i of a loop moved `share` of its bevel away from the floor, in map units
function bevelPoint(p: Pt, f: Facing, i: number, share: number): Pt {
  const k = share * f.bevel * f.miter[i];
  return [(p[0] - f.normal[i][0] * k) * WC, (p[1] - f.normal[i][1] * k) * WC];
}

// The stone's side along one loop, facing the floor: straight up from the floor on the outline to BEVEL_H under the
// top, then a quarter-round edge in to the top's outline (the loop's bevel in), its normals turning from the floor to
// the sky.
function sides(b: Builder, l: Loop, f: Facing, n: number) {
  const rings = bevelProfile(f.bevel);
  const first = b.pos.length / 3;
  l.forEach((p, i) => {
    for (const [share, z, out, up] of rings) {
      const [x, y] = bevelPoint(p, f, i, share);
      b.vertex([x, y, z], [f.normal[i][0] * out, f.normal[i][1] * out, up], [x / (n * WC), y / (n * WC)]);
    }
  });
  const R = rings.length, k = l.length;
  for (let i = 0; i < k; i++) for (let r = 0; r + 1 < R; r++) {
    const a0 = first + R * i + r, a1 = a0 + 1, b0 = first + R * ((i + 1) % k) + r, b1 = b0 + 1;
    // (a0, b0, b1) faces right of the edge, (a0, b1, b0) faces left
    if (f.sign < 0) { b.tri(a0, b0, b1); b.tri(a0, b1, a1); } else { b.tri(a0, b1, b0); b.tri(a0, a1, b1); }
  }
}
// the rings of a side, bottom to top, for a bevel reaching `bevel` walk cells in: [share of the bevel in from the
// outline, height, normal toward the floor, normal up]; the last ring is the top's own outline, facing straight up
export function bevelProfile(bevel = BEVEL): [number, number, number, number][] {
  const rings: [number, number, number, number][] = [[0, 0, 1, 0], [0, WALL_H - BEVEL_H, 1, 0]];
  const a = bevel * WC, h = BEVEL_H;
  for (let s = 1; s <= BEVEL_STEPS; s++) {
    const th = s / BEVEL_STEPS * Math.PI / 2, c = s === BEVEL_STEPS ? 0 : Math.cos(th), sn = s === BEVEL_STEPS ? 1 : Math.sin(th);
    const len = Math.hypot(h * c, a * sn) || 1;
    rings.push([1 - c, WALL_H - h + h * sn, a ? h * c / len : 1, a ? a * sn / len : 0]);
  }
  return rings;
}

// drop points that lie within eps of the straight piece their neighbours make (a loop keeps at least 3 points)
export function simplify(l: Loop, eps: number): Loop {
  const out: Loop = [l[0]];
  let a = 0;
  for (let k = 2; k <= l.length; k++) {
    const end = l[k % l.length];
    let fits = k - a <= RUN_MAX;
    for (let i = a + 1; i < k && fits; i++) fits = distToSegment(l[i], l[a], end) <= eps;
    if (!fits) { out.push(l[k - 1]); a = k - 1; }
  }
  return out.length >= 3 ? out : l;
}

export function signedArea(l: Loop) {
  let s = 0;
  l.forEach((p, i) => { const q = l[(i + 1) % l.length]; s += p[0] * q[1] - q[0] * p[1]; });
  return s / 2;
}
export function pointInLoop(p: Pt, l: Loop) {
  let inside = false;
  l.forEach((a, i) => {
    const b = l[(i + 1) % l.length];
    if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < a[0] + (p[1] - a[1]) / (b[1] - a[1]) * (b[0] - a[0])) inside = !inside;
  });
  return inside;
}
type Box = [number, number, number, number];
function bbox(l: Loop): Box {
  const xs = l.map(p => p[0]), ys = l.map(p => p[1]);
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
}
const boxInside = (a: Box, o: Box) => a[0] >= o[0] && a[1] >= o[1] && a[2] <= o[2] && a[3] <= o[3];
export function distToSegment(p: Pt, a: Pt, b: Pt) {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const len2 = dx * dx + dy * dy;
  const t = len2 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / len2)) : 0;
  return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy);
}

// ---------- sight domes ----------
// exactly the engine's radius: an enemy player sees RC, an enemy tower RT
export function sightRadius(tower: boolean) { return tower ? RT : RC; }
// every enemy sight at level time t: [x, y, radius]
export function sightCircles(run: Run, t: number): [number, number, number][] {
  const all: [number, number, number][] = [];
  for (const e of run.enemies) { const p = alive(e.tr, t); if (p) all.push([p[0], p[1], sightRadius(false)]); }
  for (const w of run.enemyTowersAt(t)) all.push([w.x, w.y, sightRadius(true)]);
  return all;
}
export function alive(tr: Track, t: number): [number, number] | null {
  if (!tr.isAlive(t)) return null;
  const p = tr.at(t);
  return Number.isNaN(p[0]) ? null : p;
}
// how far inside R the dome's ground circle (a polygon of DOME_SEGMENTS sides) runs at worst
export function groundCircleError(R: number, segments = DOME_SEGMENTS) { return R * (1 - Math.cos(Math.PI / segments)); }

// ---------- glowing paths ----------
// a flat strip of the given width along the points, at height z; across is -1 / 1 at its two borders
export interface Ribbon { position: Float32Array; across: Float32Array; index: Uint32Array }
export function ribbon(pts: Pt[], width: number, z: number): Ribbon {
  const p = pts.filter((q, i) => i === 0 || Math.hypot(q[0] - pts[i - 1][0], q[1] - pts[i - 1][1]) > 1);
  const n = p.length;
  const position = new Float32Array(n * 6), across = new Float32Array(n * 2);
  const index = new Uint32Array(Math.max(0, n - 1) * 6);
  p.forEach((q, i) => {
    const a = p[Math.max(0, i - 1)], b = p[Math.min(n - 1, i + 1)];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const nx = -(b[1] - a[1]) / len * width / 2, ny = (b[0] - a[0]) / len * width / 2;
    position.set([q[0] + nx, q[1] + ny, z, q[0] - nx, q[1] - ny, z], i * 6);
    across.set([-1, 1], i * 2);
  });
  for (let i = 0; i + 1 < n; i++) index.set([2 * i, 2 * i + 1, 2 * i + 3, 2 * i, 2 * i + 3, 2 * i + 2], i * 6);
  return { position, across, index };
}
// one strip per piece, in one geometry; nothing joins one piece to the next (Task 59.3: the real path's breaks)
export function ribbons(pieces: Pt[][], width: number, z: number): Ribbon {
  const parts = pieces.map(p => ribbon(p, width, z));
  const size = (k: 'position' | 'across' | 'index') => parts.reduce((s, r) => s + r[k].length, 0);
  const out: Ribbon = { position: new Float32Array(size('position')), across: new Float32Array(size('across')), index: new Uint32Array(size('index')) };
  let at = 0, ix = 0;
  for (const r of parts) {
    out.position.set(r.position, at * 3);
    out.across.set(r.across, at);
    out.index.set(r.index.map(i => i + at), ix);
    at += r.across.length; ix += r.index.length;
  }
  return out;
}

// ---------- camera ----------
// A perspective camera that shows `span` map units across the screen height at the point it looks at (as the 2D
// camera does), tilted from straight down toward the south by `tilt` radians, turned around the vertical by `yaw`
// (0: north is up on the screen).
export interface Pose { position: V3; up: V3; target: V3 }
export function cameraPose(cx: number, cy: number, span: number, tilt: number, yaw: number, fovDeg: number): Pose {
  const d = span / 2 / Math.tan(fovDeg * Math.PI / 360);
  const s = Math.sin(tilt), c = Math.cos(tilt), sy = Math.sin(yaw), cy2 = Math.cos(yaw);
  return { position: [cx + d * s * sy, cy - d * s * cy2, d * c], up: [-sy, cy2, 0], target: [cx, cy, 0] };
}

// a map point on the 1920x1080 screen of a camera at `pose` (vertical field of view fovDeg); null behind it
export function screenPoint(pose: Pose, fovDeg: number, x: number, y: number, z = 0): Pt | null {
  const [px, py, pz] = pose.position;
  const f = unit(sub(pose.target, pose.position));
  const r = unit(cross(f, pose.up)), u = cross(r, f);
  const v: V3 = [x - px, y - py, z - pz];
  const depth = dot(v, f);
  if (depth <= 0) return null;
  const k = H / 2 / Math.tan(fovDeg * Math.PI / 360) / depth;
  return [W / 2 + dot(v, r) * k, H / 2 - dot(v, u) * k];
}
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: V3): V3 => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

// The slab's intro (Task 26.1): the camera `c` aimed straight at its centre and tilted `tilt`, moved and widened until
// every point (standing z high) is inside `box` on the screen. Each step puts the points' screen box's centre on the
// box's centre, and widens the span by FRAME_GROW while the points do not fit (and at every step after FRAME_CALM, so
// a perspective that keeps the centring short of the box still ends inside it).
const FRAME_GROW = 1.06, FRAME_STEPS = 80, FRAME_CALM = 20;
export function slabFrame(c: { cx: number; cy: number; span: number }, pts: Pt[], box: Box, tilt: number, z = 0) {
  let cam = c;
  for (let i = 0; i < FRAME_STEPS; i++) {
    const pose = cameraPose(cam.cx, cam.cy, cam.span, tilt, 0, SLAB_FOV);
    const on = pts.map(p => screenPoint(pose, SLAB_FOV, p[0], p[1], z));
    if (on.some(p => !p)) { cam = { ...cam, span: cam.span * FRAME_GROW }; continue; }
    const [x0, y0, x1, y1] = bbox(on as Pt[]);
    if (boxInside([x0, y0, x1, y1], box)) return cam;
    const fits = x1 - x0 <= box[2] - box[0] && y1 - y0 <= box[3] - box[1];
    const s = H / cam.span;
    cam = {
      cx: cam.cx - ((box[0] + box[2]) / 2 - (x0 + x1) / 2) / s,
      cy: cam.cy + ((box[1] + box[3]) / 2 - (y0 + y1) / 2) / s,
      span: fits && i < FRAME_CALM ? cam.span : cam.span * FRAME_GROW,
    };
  }
  return cam;
}

// ---------- the film's play camera ----------
// Low over the table as in the film (35° above it), looking a little ahead (north) of the runner. Play stays fair:
// every sight whose edge is within FAIR_REACH of the runner is kept whole on the screen, by raising the camera toward
// 30° from straight down (the slab's old pitch) in 5° steps only as far as that needs.
export const SLAB_FOV = 30;                       // vertical, degrees
export const FILM_TILT = 55 * Math.PI / 180;      // from straight down
export const FAIR_TILT_MIN = Math.PI / 6;
export const LOOK_AHEAD = 0.1;                    // the camera aims this share of the span north of the runner
export const FAIR_REACH = 1500;                   // map units from the runner to a sight's edge
const TILT_STEP = 5 * Math.PI / 180;
const RING_POINTS = 16;

// the point the play camera aims at for a runner-centred camera (cx, cy, span); k: how far into the look-ahead (0..1)
export function lookAhead(cx: number, cy: number, span: number, k = 1): Pt { return [cx, cy + LOOK_AHEAD * span * k]; }

// the 2D camera span that draws the runner at the size this play camera (`span`, tilted `tilt`, aimed ahead) draws it
// across the screen, where nothing foreshortens: the runner is nearer the camera than the point it aims at. The flat
// view plays at this span, so the light moves as far on the screen in both views.
export function runnerSpan(span: number, tilt = FILM_TILT): number {
  return span * (1 - 2 * Math.tan(SLAB_FOV * Math.PI / 360) * LOOK_AHEAD * Math.sin(tilt));
}

// the steepest tilt from FILM_TILT up to FAIR_TILT_MIN at which a camera aimed at `at` with `span` shows every sight
// circle ([x, y, radius]) near the runner whole; FAIR_TILT_MIN when none does
export function fairTilt(runner: Pt, at: Pt, span: number, sights: [number, number, number][]): number {
  const near = sights.filter(([x, y, R]) => Math.hypot(x - runner[0], y - runner[1]) - R < FAIR_REACH);
  for (let tilt = FILM_TILT; tilt > FAIR_TILT_MIN + 1e-9; tilt -= TILT_STEP) {
    const pose = cameraPose(at[0], at[1], span, tilt, 0, SLAB_FOV);
    if (near.every(s => circleOnScreen(pose, s))) return tilt;
  }
  return FAIR_TILT_MIN;
}
export function circleOnScreen(pose: Pose, [x, y, R]: [number, number, number]) {
  for (let a = 0; a < RING_POINTS; a++) {
    const p = screenPoint(pose, SLAB_FOV, x + R * Math.cos(a * 2 * Math.PI / RING_POINTS), y + R * Math.sin(a * 2 * Math.PI / RING_POINTS));
    if (!p || p[0] < 0 || p[0] > W || p[1] < 0 || p[1] > H) return false;
  }
  return true;
}
