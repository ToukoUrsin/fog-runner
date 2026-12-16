// The slab view's geometry: the stone stands exactly where the walk mask blocks (within half a cell, as walls.ts), its
// rounded top edge reaches inward only, the sight domes have the engine's radius, the camera keeps the 2D camera's
// span, and the film's low play camera keeps every sight near the runner whole on the screen.
import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { PerspectiveCamera, Vector3 } from 'three';
import {
  boardGeometry, simplify, sightRadius, groundCircleError, ribbon, ribbons, cameraPose, screenPoint, distToSegment, bevelProfile,
  blobBevel, fairTilt, circleOnScreen, lookAhead, runnerSpan, WALL_H, BEVEL, BEVEL_H, SIMPLIFY, SLAB_FOV, FILM_TILT, FAIR_TILT_MIN,
} from '../web/src/slabgeo';
import { smoothContours, Pt, Loop } from '../web/src/walls';
import { drawnCells, narrowOpenings } from './gaps';
import { RC, RT, WC, SPEED, MAPN } from '../web/src/engine';
import { toScreen, W, H } from '../web/src/render';
import { followCam, FOLLOW_SPAN } from '../web/src/guide';

// as tests/walls.test.ts: 12 x 12 cells, floor below a 45° diagonal wall, a one-cell hole in the floor at (3, 4)
// and a one-cell pocket of floor inside the wall at (10, 10)
const N = 12;
function mask(): Uint8Array {
  const m = new Uint8Array(N * N);
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) m[i * N + j] = i + j <= 14 ? 1 : 0;
  m[3 * N + 4] = 0;
  m[10 * N + 10] = 1;
  return m;
}
const open = (m: Uint8Array, i: number, j: number) => i >= 0 && i < N && j >= 0 && j < N && m[i * N + j] === 1;
function boundary(m: Uint8Array): [Pt, Pt][] {
  const out: [Pt, Pt][] = [];
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    if (!open(m, i, j)) continue;
    if (!open(m, i - 1, j)) out.push([[i, j], [i, j + 1]]);
    if (!open(m, i + 1, j)) out.push([[i + 1, j], [i + 1, j + 1]]);
    if (!open(m, i, j - 1)) out.push([[i, j], [i + 1, j]]);
    if (!open(m, i, j + 1)) out.push([[i, j + 1], [i + 1, j + 1]]);
  }
  return out;
}

describe('the board: walls raised as stone', () => {
  const m = mask();
  const g = boardGeometry(m, N);
  const P = (k: number): [number, number, number] => [g.position[3 * k], g.position[3 * k + 1], g.position[3 * k + 2]];
  const Nz = (k: number) => g.normal[3 * k + 2];
  const tris: [number, number, number][] = [];
  for (let t = 0; t < g.index.length; t += 3) tris.push([g.index[t], g.index[t + 1], g.index[t + 2]]);
  const stone = tris.filter((_, i) => 3 * i >= g.floorEnd);
  const tops = stone.filter(t => t.every(k => P(k)[2] === WALL_H && Nz(k) === 1));
  const sideVerts = [...new Set(stone.flat())].filter(k => Nz(k) === 0);
  const bevelVerts = [...new Set(stone.flat())].filter(k => Nz(k) > 0 && Nz(k) < 1);
  const inMap = (k: number) => { const [x, y] = P(k); return x >= 0 && x <= N * WC && y >= 0 && y <= N * WC; };
  // the stone's footprint seen from above: its tops and its rounded edges (the upright sides have no area from above)
  const twice = ([a, b, c]: number[]) => { const [p, q, r] = [P(a), P(b), P(c)]; return (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]); };
  const fromAbove = stone.filter(t => P(t[0])[2] > 0 && Math.abs(twice(t)) > 1e-3);

  const covered = (x: number, y: number, by = tops) => by.some(([a, b, c]) => {
    const [p, q, r] = [P(a), P(b), P(c)];
    const s = (u: number[], v: number[]) => (v[0] - u[0]) * (y - u[1]) - (v[1] - u[1]) * (x - u[0]);
    const d1 = s(p, q), d2 = s(q, r), d3 = s(r, p);
    return (d1 >= 0 && d2 >= 0 && d3 >= 0) || (d1 <= 0 && d2 <= 0 && d3 <= 0);
  });

  it('has stone over every blocked cell and none over open floor, the hole and the pocket included', () => {
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
      expect(covered((i + 0.5) * WC, (j + 0.5) * WC), `cell ${i},${j}`).toBe(!open(m, i, j));
    }
  });

  it('rounds the top edge inward only: no stone, rounded edge included, over any open cell', () => {
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
      if (open(m, i, j)) expect(covered((i + 0.5) * WC, (j + 0.5) * WC, fromAbove), `cell ${i},${j}`).toBe(false);
    }
    expect(bevelVerts.length).toBeGreaterThan(0);
  });

  it('stands about 220 map units tall: tops at the wall height, upright sides from the floor to the rounded edge', () => {
    expect(WALL_H).toBe(220);
    expect(tops.length).toBeGreaterThan(0);
    for (const k of sideVerts) expect([0, WALL_H - BEVEL_H]).toContain(P(k)[2]);
    for (const k of bevelVerts) { expect(P(k)[2]).toBeGreaterThan(WALL_H - BEVEL_H); expect(P(k)[2]).toBeLessThanOrEqual(WALL_H); }
  });

  it('puts the stone edge within half a cell of where the engine blocks', () => {
    const real = boundary(m);
    let worst = 0;
    for (const k of sideVerts.filter(inMap)) {
      const p: Pt = [P(k)[0] / WC, P(k)[1] / WC];
      worst = Math.max(worst, Math.min(...real.map(([a, b]) => distToSegment(p, a, b))));
    }
    expect(worst).toBeLessThanOrEqual(0.5);
  });

  it('draws the 45° wall as one smooth straight edge, not a staircase of cells', () => {
    const outline = smoothContours(m, N).reduce((a, l) => (l.length > a.length ? l : a));
    const diagonal = outline.filter(p => p[0] > 4.5 && p[0] < 10.5 && p[0] + p[1] > 12);
    expect(diagonal.length).toBeGreaterThan(10);
    // the cell sides of the mask's staircase run between x + y = 15 and 16; the drawn edge is the line between them
    for (const p of diagonal) expect(p[0] + p[1]).toBeCloseTo(15.5, 9);
  });

  it('turns the sides toward the floor, so the light falls on the faces a fan sees', () => {
    const faces = sideVerts.filter(inMap).map(k => {
      const [x, y] = P(k), nx = g.normal[3 * k], ny = g.normal[3 * k + 1];
      expect(Math.hypot(nx, ny)).toBeCloseTo(1, 5);
      return open(m, Math.floor(x / WC + 0.45 * nx), Math.floor(y / WC + 0.45 * ny));
    });
    expect(faces.filter(Boolean).length / faces.length).toBeGreaterThan(0.95);
  });

  it('winds every stone top to face up, with no sliver triangles', () => {
    for (const [a, b, c] of tops) {
      const [p, q, r] = [P(a), P(b), P(c)];
      // twice the area as stored (float32): at least 1 map unit², so the winding cannot flip in rounding
      expect((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0])).toBeGreaterThanOrEqual(1);
    }
  });

  it('keeps the floor first and maps every point to the board texture over the whole map', () => {
    expect(tris.slice(0, g.floorEnd / 3).every(t => t.every(k => P(k)[2] === 0 && Nz(k) === 1))).toBe(true);
    const floorUv = [...new Set(tris.slice(0, g.floorEnd / 3).flat())].map(k => [g.uv[2 * k], g.uv[2 * k + 1]]);
    expect(Math.min(...floorUv.map(u => u[0]))).toBe(0); expect(Math.max(...floorUv.map(u => u[1]))).toBe(1);
    for (const k of new Set(stone.flat())) {
      expect(g.uv[2 * k]).toBeCloseTo(P(k)[0] / (N * WC), 5); expect(g.uv[2 * k + 1]).toBeCloseTo(P(k)[1] / (N * WC), 5);
    }
  });
});

describe('the rounded top edge', () => {
  it('climbs from the upright side to the top, its normals turning from the floor to straight up', () => {
    const rings = bevelProfile();
    expect(rings[0]).toEqual([0, 0, 1, 0]);
    expect(rings[1]).toEqual([0, WALL_H - BEVEL_H, 1, 0]);
    const last = rings[rings.length - 1];
    expect(last[0]).toBeCloseTo(1, 9); expect(last[1]).toBeCloseTo(WALL_H, 9); expect(last[2]).toBeCloseTo(0, 9); expect(last[3]).toBeCloseTo(1, 9);
    for (let i = 1; i < rings.length; i++) {
      expect(rings[i][0]).toBeGreaterThanOrEqual(rings[i - 1][0]);
      expect(rings[i][1]).toBeGreaterThanOrEqual(rings[i - 1][1]);
      expect(rings[i][3]).toBeGreaterThanOrEqual(rings[i - 1][3]);
      expect(Math.hypot(rings[i][2], rings[i][3])).toBeCloseTo(1, 9);
    }
  });
  it('is smaller on a small blob of stone, so it never turns it inside out', () => {
    const square = (s: number): Loop => [[0, 0], [s, 0], [s, s], [0, s]];
    expect(blobBevel(square(10))).toBe(BEVEL);
    expect(blobBevel(square(0.4))).toBeCloseTo(0.05, 9);
    expect(blobBevel(square(0.4))).toBeLessThan(0.4 / 2);
  });
});

// the stone's outline is the smooth blob outline simplified (slabgeo.ts boardGeometry): no gap may open or narrow in
// it, and it never strays more than half a cell from the mask's own cell sides
const WALK = 'web/public/data/walk.bin';
describe.skipIf(!existsSync(WALK))('the stone on the shipped walk mask', () => {
  const n = 150;
  const m = new Uint8Array(readFileSync(WALK));
  const loops = smoothContours(m, n).map(l => simplify(l, SIMPLIFY));
  const isOpen = (i: number, j: number) => i >= 0 && i < n && j >= 0 && j < n && m[i * n + j] === 1;
  // distance to the nearest cell side between floor and wall, looking two cells round the point
  function offEdge(p: Pt) {
    let best = Infinity;
    const i0 = Math.floor(p[0]), j0 = Math.floor(p[1]);
    for (let i = i0 - 2; i <= i0 + 2; i++) for (let j = j0 - 2; j <= j0 + 2; j++) {
      if (!isOpen(i, j)) continue;
      const sides: [Pt, Pt][] = [];
      if (!isOpen(i - 1, j)) sides.push([[i, j], [i, j + 1]]);
      if (!isOpen(i + 1, j)) sides.push([[i + 1, j], [i + 1, j + 1]]);
      if (!isOpen(i, j - 1)) sides.push([[i, j], [i + 1, j]]);
      if (!isOpen(i, j + 1)) sides.push([[i, j + 1], [i + 1, j + 1]]);
      for (const [a, b] of sides) best = Math.min(best, distToSegment(p, a, b));
    }
    return best;
  }

  it('draws its outline within half a cell of the walk mask edge, points and the middles between them', () => {
    let worst = 0;
    for (const l of loops) l.forEach((p, i) => {
      const q = l[(i + 1) % l.length];
      worst = Math.max(worst, offEdge(p), offEdge([(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]));
    });
    expect(worst).toBeLessThanOrEqual(0.5);
  });

  it('stands on every blocked cell and on no open one', () => {
    const drawn = drawnCells(loops, n);
    let wrong = 0;
    for (let k = 0; k < n * n; k++) if (drawn[k] !== m[k]) wrong++;
    expect(wrong).toBe(0);
  });

  it('leaves no opening narrower than one walk cell', () => {
    expect(narrowOpenings(loops)).toEqual([]);
  });
});

describe('outline simplification', () => {
  it('drops points on straight pieces and keeps every original point within eps', () => {
    const l: Loop = [];
    for (let k = 0; k < 40; k++) l.push([k / 10, 0]);
    for (let k = 0; k < 40; k++) l.push([4, k / 10]);
    for (let k = 0; k < 40; k++) l.push([4 - k / 10, 4]);
    for (let k = 0; k < 40; k++) l.push([0, 4 - k / 10]);
    const s = simplify(l, 0.04);
    expect(s.length).toBeLessThan(12);
    for (const p of l) expect(Math.min(...s.map((a, i) => distToSegment(p, a, s[(i + 1) % s.length])))).toBeLessThanOrEqual(0.04);
  });
});

describe('sight domes', () => {
  it('have exactly the engine radius: players 1150, towers 1100', () => {
    expect(sightRadius(false)).toBe(RC);
    expect(sightRadius(true)).toBe(RT);
    expect(RC).toBe(1150); expect(RT).toBe(1100);
  });
  it('draw a ground circle within one walk cell of that radius', () => {
    expect(groundCircleError(RC)).toBeLessThan(WC);
    expect(groundCircleError(RT)).toBeLessThan(WC);
  });
});

describe('path ribbons', () => {
  it('are a strip of the given width along the path, two triangles a piece', () => {
    const r = ribbon([[0, 0], [100, 0], [100, 0], [100, 100]], 20, 12);
    expect(r.position.length).toBe(3 * 6);   // the repeated point is dropped
    expect(r.index.length).toBe(2 * 6);
    expect([r.position[0], r.position[1], r.position[2]]).toEqual([0, 10, 12]);
    expect([r.position[3], r.position[4]]).toEqual([0, -10]);
    expect([...r.across]).toEqual([-1, 1, -1, 1, -1, 1]);
  });
  it('is empty for one point', () => {
    expect(ribbon([[5, 5]], 20, 12).index.length).toBe(0);
  });
  // Task 59.3: the real path in pieces is one geometry, and no triangle joins one piece to the next
  it('keep pieces apart in one geometry', () => {
    const r = ribbons([[[0, 0], [100, 0]], [[5000, 0], [5100, 0], [5100, 100]]], 20, 12);
    expect(r.position.length).toBe(5 * 6);
    expect(r.across.length).toBe(5 * 2);
    expect(r.index.length).toBe(3 * 6);
    for (let k = 0; k < r.index.length; k += 3) {
      const tri = [...r.index.slice(k, k + 3)];
      expect(tri.every(i => i < 4) || tri.every(i => i >= 4), `triangle ${tri}`).toBe(true);
    }
    expect([r.position[4 * 3], r.position[4 * 3 + 1]]).toEqual([5000, 10]);
  });
});

describe('the slab camera keeps the 2D span', () => {
  const FOV = 30;
  function project(pose: ReturnType<typeof cameraPose>, x: number, y: number, z = 0): [number, number] {
    const c = new PerspectiveCamera(FOV, W / H, 10, 1e6);
    c.position.set(...pose.position); c.up.set(...pose.up); c.lookAt(...pose.target); c.updateMatrixWorld();
    const v = new Vector3(x, y, z).project(c);
    return [(v.x + 1) / 2 * W, (1 - v.y) / 2 * H];
  }
  const cam = { cx: 6000, cy: 4000, span: 7600 };

  it('straight down, the floor lands where the 2D camera draws it', () => {
    const pose = cameraPose(cam.cx, cam.cy, cam.span, 0, 0, FOV);
    for (const [x, y] of [[6000, 4000], [7500, 4800], [3000, 2000]]) {
      const [a, b] = project(pose, x, y), [c, d] = toScreen(cam, x, y);
      expect(Math.abs(a - c)).toBeLessThan(0.5); expect(Math.abs(b - d)).toBeLessThan(0.5);
    }
  });

  it('tilted 30°, the runner stays in the middle, north stays up and the span across it is the same', () => {
    const pose = cameraPose(cam.cx, cam.cy, cam.span, Math.PI / 6, 0, FOV);
    const [x, y] = project(pose, cam.cx, cam.cy);
    expect(x).toBeCloseTo(W / 2, 3); expect(y).toBeCloseTo(H / 2, 3);
    expect(project(pose, cam.cx + cam.span / 2, cam.cy)[0]).toBeCloseTo(W / 2 + H / 2, 3);
    expect(project(pose, cam.cx, cam.cy + 1000)[1]).toBeLessThan(H / 2);
    const [px, py, pz] = pose.position;
    expect(Math.atan2(Math.hypot(px - cam.cx, py - cam.cy), pz) * 180 / Math.PI).toBeCloseTo(30, 6);
  });

  it('projects map points as three.js does', () => {
    const pose = cameraPose(cam.cx, cam.cy, cam.span, FILM_TILT, 0.4, SLAB_FOV);
    for (const [x, y, z] of [[6000, 4000, 0], [7000, 5200, 220], [5200, 3500, 60]]) {
      const [a, b] = project(pose, x, y, z), [c, d] = screenPoint(pose, SLAB_FOV, x, y, z)!;
      expect(Math.abs(a - c)).toBeLessThan(0.01); expect(Math.abs(b - d)).toBeLessThan(0.01);
    }
  });
});

describe("the film's play camera", () => {
  const span = 7600, runner: Pt = [6000, 4000], at = lookAhead(runner[0], runner[1], span);
  const deg = (r: number) => r * 180 / Math.PI;

  it('sits 35 degrees above the table and looks a little ahead (north) of the runner', () => {
    expect(deg(FILM_TILT)).toBeCloseTo(55, 9);
    expect(at[0]).toBe(runner[0]); expect(at[1]).toBeGreaterThan(runner[1]);
    const pose = cameraPose(at[0], at[1], span, FILM_TILT, 0, SLAB_FOV);
    const [, y] = screenPoint(pose, SLAB_FOV, runner[0], runner[1])!;
    expect(y).toBeGreaterThan(H / 2);   // the runner below the middle: more of the table ahead
    expect(y).toBeLessThan(H - 150);    // and well clear of the bottom edge
  });

  it('stays low with no sight near the runner', () => {
    expect(fairTilt(runner, at, span, [])).toBe(FILM_TILT);
    expect(fairTilt(runner, at, span, [[runner[0] + 9000, runner[1], RC]])).toBe(FILM_TILT);
  });

  it('shows every sight near a runner in the middle of the screen whole without rising', () => {
    for (let a = 0; a < 16; a++) {
      const d = RC + 1400, s: [number, number, number] = [runner[0] + d * Math.cos(a * Math.PI / 8), runner[1] + d * Math.sin(a * Math.PI / 8), RC];
      expect(fairTilt(runner, at, span, [s])).toBe(FILM_TILT);
    }
  });

  // at the map's edge the follow camera stops following, so the runner is far from the screen's middle and a sight
  // beyond them can leave the low camera's view
  it('rises just enough to keep a nearby sight whole on the screen, never above 30 degrees', () => {
    const edge: Pt = [600, 4000], c = followCam(edge[0], edge[1], span, false), aim = lookAhead(c.cx, c.cy, span);
    expect(c.cx).toBeGreaterThan(edge[0] + 3000);
    const beyond: [number, number, number] = [edge[0] - 2000, edge[1] - 400, RC];
    expect(circleOnScreen(cameraPose(aim[0], aim[1], span, FILM_TILT, 0, SLAB_FOV), beyond)).toBe(false);
    const tilt = fairTilt(edge, aim, span, [beyond]);
    expect(tilt).toBeLessThan(FILM_TILT);
    expect(tilt).toBeGreaterThanOrEqual(FAIR_TILT_MIN);
    expect(circleOnScreen(cameraPose(aim[0], aim[1], span, tilt, 0, SLAB_FOV), beyond)).toBe(true);
    // one 5 degree step lower would cut it
    expect(circleOnScreen(cameraPose(aim[0], aim[1], span, tilt + 5 * Math.PI / 180, 0, SLAB_FOV), beyond)).toBe(false);
  });

  it('keeps the runner on the screen anywhere on the map, edges and corners included', () => {
    for (let x = 0; x <= MAPN; x += 250) for (let y = 0; y <= MAPN; y += 250) {
      const c = followCam(x, y, span, false), a = lookAhead(c.cx, c.cy, span);
      const p = screenPoint(cameraPose(a[0], a[1], span, FILM_TILT, 0, SLAB_FOV), SLAB_FOV, x, y)!;
      expect(p[0]).toBeGreaterThan(0); expect(p[0]).toBeLessThan(W);
      expect(p[1]).toBeGreaterThan(0); expect(p[1]).toBeLessThan(H);
    }
  });

  it('falls back to 30 degrees when nothing lower shows the sight whole', () => {
    const huge: [number, number, number] = [runner[0], runner[1], 20000];
    expect(fairTilt(runner, at, span, [huge])).toBe(FAIR_TILT_MIN);
  });
});

// Task 24: the flat view's play camera shows what the slab's does, so one second of the light covers as many pixels in
// both. Across the screen (east-west) nothing foreshortens, so that is where the two match; north-south the slab's
// table recedes and the flat view cannot follow it.
describe('the flat play camera matches the slab play camera', () => {
  const runner: Pt = [6000, 4000];
  // screen pixels between the runner and the point (dx, dy) map units from it: one second of the light at SPEED
  function slabPx(span: number, tilt: number, dx: number, dy: number) {
    const at = lookAhead(runner[0], runner[1], span), pose = cameraPose(at[0], at[1], span, tilt, 0, SLAB_FOV);
    const a = screenPoint(pose, SLAB_FOV, runner[0], runner[1])!, b = screenPoint(pose, SLAB_FOV, runner[0] + dx, runner[1] + dy)!;
    return Math.hypot(b[0] - a[0], b[1] - a[1]);
  }
  function flatPx(span: number, dx: number, dy: number) {
    const c = { cx: runner[0], cy: runner[1], span };
    const a = toScreen(c, runner[0], runner[1]), b = toScreen(c, runner[0] + dx, runner[1] + dy);
    return Math.hypot(b[0] - a[0], b[1] - a[1]);
  }

  it('moves the light as far across the screen in one second in both views, at the film tilt and at 30 degrees', () => {
    for (const span of [FOLLOW_SPAN, 7600]) for (const tilt of [FILM_TILT, FAIR_TILT_MIN]) {
      for (const dx of [SPEED, -SPEED]) expect(flatPx(runnerSpan(span, tilt), dx, 0)).toBeCloseTo(slabPx(span, tilt, dx, 0), 1);
    }
  });

  it('is a little closer than the span at the point the slab aims at, never farther', () => {
    const flat = runnerSpan(FOLLOW_SPAN);
    expect(flat).toBeLessThan(FOLLOW_SPAN);
    expect(flat).toBeGreaterThan(FOLLOW_SPAN * 0.9);
    expect(runnerSpan(FOLLOW_SPAN, 0)).toBe(FOLLOW_SPAN);   // straight down: the runner is where it aims
  });

  it('the slab never moves the light farther in one second than the flat view, whichever way it goes', () => {
    const flat = flatPx(runnerSpan(FOLLOW_SPAN), SPEED, 0);
    for (let a = 0; a < 8; a++) {
      const px = slabPx(FOLLOW_SPAN, FILM_TILT, SPEED * Math.cos(a * Math.PI / 4), SPEED * Math.sin(a * Math.PI / 4));
      expect(px).toBeLessThanOrEqual(flat + 0.01);
    }
  });
});
