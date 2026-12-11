// The drawn walls are a smooth outline of the walk mask; the mask still decides what blocks the light.
// What a fan sees must be what stops them: the outline stays within half a cell of the real boundary, a gap the runner
// cannot pass is drawn closed, and every opening drawn is at least one walk cell wide.
import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { wallContours, Pt, Loop } from '../web/src/walls';
import { segments, drawnOpen, drawnCells, narrowOpenings } from './gaps';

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
function distToSegment(p: Pt, [a, b]: [Pt, Pt]) {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const len2 = dx * dx + dy * dy;
  const t = len2 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / len2)) : 0;
  return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy);
}
const distTo = (p: Pt, segs: [Pt, Pt][]) => Math.min(...segs.map(s => distToSegment(p, s)));
const mid = ([a, b]: [Pt, Pt]): Pt => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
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

  it('two wall cells touching at a corner only are drawn as one wall: the corner gap is closed', () => {
    const m = blobMask(5, 5, 5, 5); m[6 * N + 6] = 0;
    const loops = wallContours(m, N);
    expect(loops.length).toBe(2);
    const l = blobLoop(loops);
    expect(area(l)).toBeLessThan(2);
    expect(drawnOpen([l], [6.5, 5.5])).toBe(false);       // the open cells beside them stay outside the wall's outline
    expect(drawnOpen([l], [5.5, 6.5])).toBe(false);
    expect(drawnOpen(loops, [6, 6])).toBe(false);         // the corner itself is wall
  });
});

describe('visible gap = passable gap', () => {
  // open floor with: two pillars and a wall stub, one cell apart; a one-cell notch in a wall; two pillars touching at a
  // corner; two notches into a wall two cells thick from either side, meeting at a corner only (as on the shipped map);
  // a one-cell-wide corridor that climbs a 45° staircase through a block of wall
  const n = 16;
  const m = new Uint8Array(n * n).fill(1);
  const block = (i: number, j: number) => { m[i * n + j] = 0; };
  block(2, 2); block(4, 2); block(5, 2); block(4, 3);
  for (let i = 8; i <= 12; i++) block(i, 2);
  block(9, 3); block(11, 3); block(9, 4); block(10, 4); block(11, 4);         // the notch is (10, 3)
  block(2, 6); block(3, 7);                                                   // touching at the corner (3, 7)
  for (let i = 0; i <= 4; i++) if (i !== 2) block(i, 10);
  for (let i = 0; i <= 4; i++) if (i !== 3) block(i, 11);                     // the notches meet at the corner (3, 11)
  for (let i = 6; i <= 13; i++) for (let j = 7; j <= 14; j++) if (Math.abs(i - j) > 0 && i - j !== 1) block(i, j);
  const loops = wallContours(m, n);

  it('draws every cell as what it is', () => {
    expect(Array.from(drawnCells(loops, n))).toEqual(Array.from(m));
  });

  it('draws no opening narrower than one walk cell', () => {
    expect(narrowOpenings(loops)).toEqual([]);
  });

  it('sees the one-cell openings (the check is not blind)', () => {
    expect(narrowOpenings(loops, 1.01).length).toBeGreaterThan(0);
  });

  it('draws a corner-only gap closed', () => {
    expect(drawnOpen(loops, [3, 7])).toBe(false);
    expect(drawnOpen(loops, [3, 11])).toBe(false);
  });
});

const WALK = 'web/public/data/walk.bin';
describe.skipIf(!existsSync(WALK))('the shipped walk mask', () => {
  const n = 150;
  const m = new Uint8Array(readFileSync(WALK));
  const loops = wallContours(m, n);

  it('draws every cell as what it is', () => {
    const drawn = drawnCells(loops, n);
    let wrong = 0;
    for (let k = 0; k < n * n; k++) if (drawn[k] !== m[k]) wrong++;
    expect(wrong).toBe(0);
  });

  it('draws no opening narrower than one walk cell', () => {
    expect(narrowOpenings(loops)).toEqual([]);
  });
});
