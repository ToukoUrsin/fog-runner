// The slab view's geometry, pure (no DOM, no WebGL), in map units: x east, y north, z up.
// The board: the floor plane and every blocking area of walk.bin raised as stone, its edge the smooth outline of
// walls.ts (within half a cell of the mask), so the 3D wall edge is where engine.ts blocks. Also the sight domes' size,
// the glowing path ribbons of the result screen, and the camera that keeps the 2D camera's span.
import { ShapeUtils, Vector2 } from 'three';
import { wallContours, Loop, Pt } from './walls';
import { RC, RT, WC } from './engine';

export const WALL_H = 220;          // stone height, map units
export const DOME_SEGMENTS = 64;    // around a sight dome
export const SIMPLIFY = 0.04;       // walk cells: drop outline points closer than this to the line of their neighbours
const RUN_MAX = 48;                 // outline points merged into one straight piece at most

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

// m[i * n + j] === 1 is open floor (engine.ts Walk). The floor and the stone tops take the board texture over the whole
// map (the tops' colour and rim are painted in it, render.ts slabLayerCanvas); the sides take the one texel at sideUv.
export function boardGeometry(m: ArrayLike<number>, n: number, sideUv: Pt): Geo {
  const b = new Builder();
  floor(b, n);
  const loops = wallContours(m, n).map(l => simplify(l, SIMPLIFY));
  const { parent, depth } = nesting(loops);
  const edge: Loop = [[-0.5, -0.5], [n + 0.5, -0.5], [n + 0.5, n + 0.5], [-0.5, n + 0.5]];   // the slab's own rim
  for (const [outer, holes] of wallAreas(loops, parent, depth, edge)) top(b, outer, holes, n);
  sides(b, edge, false, sideUv);
  loops.forEach((l, i) => sides(b, l, depth[i] % 2 === 0, sideUv));
  return b.geo();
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
function top(b: Builder, outer: Loop, holes: Loop[], n: number) {
  const v = (l: Loop) => l.map(([x, y]) => new Vector2(Math.fround(x * WC), Math.fround(y * WC)));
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

// the stone's side along one loop, facing the floor: inside the loop when floorInside, else outside;
// normals are averaged at each point so the stone reads smooth
function sides(b: Builder, l: Loop, floorInside: boolean, sideUv: Pt) {
  const n = l.length;
  const sign = (signedArea(l) > 0) === floorInside ? 1 : -1;   // 1: the floor is on the left of each edge
  const facing = l.map((p, i) => {
    const q = l[(i + 1) % n], len = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
    return [sign * -(q[1] - p[1]) / len, sign * (q[0] - p[0]) / len] as Pt;
  });
  const first = b.pos.length / 3;
  l.forEach(([x, y], i) => {
    const a = facing[(i + n - 1) % n], c = facing[i];
    const s = Math.hypot(a[0] + c[0], a[1] + c[1]) || 1;
    const nv: V3 = [(a[0] + c[0]) / s, (a[1] + c[1]) / s, 0];
    b.vertex([x * WC, y * WC, 0], nv, sideUv);
    b.vertex([x * WC, y * WC, WALL_H], nv, sideUv);
  });
  for (let i = 0; i < n; i++) {
    const a0 = first + 2 * i, a1 = a0 + 1, b0 = first + 2 * ((i + 1) % n), b1 = b0 + 1;
    // (a0, b0, b1) faces right of the edge, (a0, b1, b0) faces left
    if (sign < 0) { b.tri(a0, b0, b1); b.tri(a0, b1, a1); } else { b.tri(a0, b1, b0); b.tri(a0, a1, b1); }
  }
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
