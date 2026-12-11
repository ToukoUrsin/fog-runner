// The slab view's geometry: the stone stands exactly where the walk mask blocks (within half a cell, as walls.ts),
// the sight domes have the engine's radius, the camera keeps the 2D camera's span.
import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { PerspectiveCamera, Vector3 } from 'three';
import { boardGeometry, simplify, sightRadius, groundCircleError, ribbon, cameraPose, distToSegment, WALL_H, SIMPLIFY } from '../web/src/slabgeo';
import { wallContours, Pt, Loop } from '../web/src/walls';
import { drawnCells, narrowOpenings } from './gaps';
import { RC, RT, WC } from '../web/src/engine';
import { toScreen, W, H } from '../web/src/render';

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
  const g = boardGeometry(m, N, [0.001, 0.999]);
  const P = (k: number): [number, number, number] => [g.position[3 * k], g.position[3 * k + 1], g.position[3 * k + 2]];
  const Nz = (k: number) => g.normal[3 * k + 2];
  const tris: [number, number, number][] = [];
  for (let t = 0; t < g.index.length; t += 3) tris.push([g.index[t], g.index[t + 1], g.index[t + 2]]);
  const tops = tris.filter(t => t.every(k => P(k)[2] === WALL_H && Nz(k) === 1));
  const sideVerts = [...new Set(tris.flat())].filter(k => Nz(k) === 0);
  const inMap = (k: number) => { const [x, y] = P(k); return x >= 0 && x <= N * WC && y >= 0 && y <= N * WC; };

  const covered = (x: number, y: number) => tops.some(([a, b, c]) => {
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

  it('stands about 220 map units tall: tops at the wall height, sides from the floor to it', () => {
    expect(WALL_H).toBe(220);
    expect(tops.length).toBeGreaterThan(0);
    for (const k of sideVerts) expect([0, WALL_H]).toContain(P(k)[2]);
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

  it('textures the floor and the stone tops with the whole map (tops and rim are painted in it), the sides with one texel', () => {
    const floorUv = [...new Set(tris.flat())].filter(k => P(k)[2] === 0 && Nz(k) === 1).map(k => [g.uv[2 * k], g.uv[2 * k + 1]]);
    expect(Math.min(...floorUv.map(u => u[0]))).toBe(0); expect(Math.max(...floorUv.map(u => u[1]))).toBe(1);
    for (const k of new Set(tops.flat())) {
      expect(g.uv[2 * k]).toBeCloseTo(P(k)[0] / (N * WC), 5); expect(g.uv[2 * k + 1]).toBeCloseTo(P(k)[1] / (N * WC), 5);
    }
    for (const k of sideVerts) { expect(g.uv[2 * k]).toBeCloseTo(0.001); expect(g.uv[2 * k + 1]).toBeCloseTo(0.999); }
  });
});

// the stone's outline is the 2D wall outline simplified (slabgeo.ts boardGeometry): no gap may open or narrow in it
const WALK = 'web/public/data/walk.bin';
describe.skipIf(!existsSync(WALK))('the stone on the shipped walk mask', () => {
  const n = 150;
  const m = new Uint8Array(readFileSync(WALK));
  const loops = wallContours(m, n).map(l => simplify(l, SIMPLIFY));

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
});
