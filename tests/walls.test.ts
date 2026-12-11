// The drawn walls are a smooth outline of the walk mask; the mask still decides what blocks the light.
// What a fan sees must be what stops them: the outline stays within half a cell of the real boundary.
import { describe, it, expect } from 'vitest';
import { wallContours, Pt, Loop } from '../web/src/walls';

// 12 x 12 cells, m[i * N + j] (i = x, j = y up): open floor below a 45° diagonal wall (i + j <= 14),
// a one-cell hole in the floor at (3, 4), and a one-cell pocket of floor inside the wall at (10, 10)
const N = 12;
const HOLE: Pt = [3, 4], POCKET: Pt = [10, 10];
function mask(): Uint8Array {
  const m = new Uint8Array(N * N);
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) m[i * N + j] = i + j <= 14 ? 1 : 0;
  m[HOLE[0] * N + HOLE[1]] = 0;
  m[POCKET[0] * N + POCKET[1]] = 1;
  return m;
}
const open = (m: Uint8Array, i: number, j: number) => i >= 0 && i < N && j >= 0 && j < N && m[i * N + j] === 1;

// the real boundary: every cell side between open floor and a blocked cell (or the map edge)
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
function segments(loops: Loop[]): [Pt, Pt][] {
  return loops.flatMap(l => l.map((p, i) => [p, l[(i + 1) % l.length]] as [Pt, Pt]));
}
function distToSegment(p: Pt, [a, b]: [Pt, Pt]) {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const len2 = dx * dx + dy * dy;
  const t = len2 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / len2)) : 0;
  return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy);
}
const distTo = (p: Pt, segs: [Pt, Pt][]) => Math.min(...segs.map(s => distToSegment(p, s)));
const mid = ([a, b]: [Pt, Pt]): Pt => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
// even-odd: inside an odd number of loops = drawn as floor
function drawnOpen(loops: Loop[], p: Pt) {
  let inside = false;
  for (const [a, b] of segments(loops)) {
    if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < a[0] + (p[1] - a[1]) / (b[1] - a[1]) * (b[0] - a[0])) inside = !inside;
  }
  return inside;
}
function maxTurnDeg(l: Loop) {
  let worst = 0;
  l.forEach((p, i) => {
    const a = l[(i + l.length - 1) % l.length], b = l[(i + 1) % l.length];
    const t = Math.atan2(b[1] - p[1], b[0] - p[0]) - Math.atan2(p[1] - a[1], p[0] - a[0]);
    worst = Math.max(worst, Math.abs(Math.atan2(Math.sin(t), Math.cos(t))) * 180 / Math.PI);
  });
  return worst;
}

describe('wall outline', () => {
  const m = mask();
  const loops = wallContours(m, N);
  const real = boundary(m);
  const drawn = segments(loops);

  it('has one loop for the floor, one for the hole and one for the pocket', () => {
    expect(loops.length).toBe(3);
    for (const l of loops) expect(l.length).toBeGreaterThan(8);
  });

  it('never strays more than half a cell from the real boundary', () => {
    let worst = 0;
    for (const s of drawn) worst = Math.max(worst, distTo(s[0], real), distTo(mid(s), real));
    expect(worst).toBeLessThanOrEqual(0.5);
  });

  it('leaves no part of the real boundary undrawn', () => {
    let worst = 0;
    for (const s of real) worst = Math.max(worst, distTo(s[0], drawn), distTo(mid(s), drawn), distTo(s[1], drawn));
    expect(worst).toBeLessThanOrEqual(0.5);
  });

  it('draws every cell as what it is: floor inside, wall outside, the hole and the pocket included', () => {
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
      expect(drawnOpen(loops, [i + 0.5, j + 0.5]), `cell ${i},${j}`).toBe(open(m, i, j));
    }
    expect(drawnOpen(loops, [HOLE[0] + 0.5, HOLE[1] + 0.5])).toBe(false);
    expect(drawnOpen(loops, [POCKET[0] + 0.5, POCKET[1] + 0.5])).toBe(true);
  });

  it('is smooth, not stair-stepped: no 90° turns along the diagonal or at the corners', () => {
    for (const l of loops) expect(maxTurnDeg(l)).toBeLessThan(75);
  });

  it('stays inside the map', () => {
    for (const l of loops) for (const [x, y] of l) {
      expect(x).toBeGreaterThanOrEqual(0); expect(x).toBeLessThanOrEqual(N);
      expect(y).toBeGreaterThanOrEqual(0); expect(y).toBeLessThanOrEqual(N);
    }
  });
});

describe('small wall blobs', () => {
  const area = (l: Loop) => Math.abs(l.reduce((s, p, i) => { const q = l[(i + 1) % l.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2;
  // open floor with blocked cells (i0..i1) x (j0..j1), inclusive
  function blobMask(i0: number, i1: number, j0: number, j1: number) {
    const m = new Uint8Array(N * N).fill(1);
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) m[i * N + j] = 0;
    return m;
  }
  const blobLoop = (loops: Loop[]) => loops.reduce((a, b) => (area(a) < area(b) ? a : b));

  for (const [name, m, cells] of [['one cell', blobMask(5, 5, 5, 5), 1], ['two cells', blobMask(5, 6, 5, 5), 2], ['two by two', blobMask(5, 6, 5, 6), 4]] as const) {
    it(`${name}: drawn about as big as what blocks, with rounded corners, and nothing else drawn as wall`, () => {
      const loops = wallContours(m, N);
      expect(loops.length).toBe(2);                      // the map's edge and the blob
      const l = blobLoop(loops);
      expect(area(l)).toBeGreaterThan(0.8 * cells);      // the plain contour of one cell is a diamond of half its area
      expect(area(l)).toBeLessThanOrEqual(cells);
      expect(maxTurnDeg(l)).toBeLessThan(75);
      for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
        expect(drawnOpen(loops, [i + 0.5, j + 0.5]), `cell ${i},${j}`).toBe(m[i * N + j] === 1);
      }
    });
  }

  it('a blob whose box is not all wall keeps the smooth contour', () => {
    const m = blobMask(5, 5, 5, 5); m[6 * N + 6] = 0;     // two cells touching at a corner only
    const l = blobLoop(wallContours(m, N));
    expect(area(l)).toBeLessThan(2);
    expect(drawnOpen([l], [6.5, 5.5])).toBe(false);       // the open cells beside them stay outside the wall's outline
    expect(drawnOpen([l], [5.5, 6.5])).toBe(false);
  });
});
