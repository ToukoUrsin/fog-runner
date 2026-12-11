// Shared checks for drawn wall outlines (walls.ts, and the slab's stone in slabgeo.ts): what a fan sees as floor and
// wall, and where a drawn opening is narrower than the runner can pass. Units: walk cells.
import { Pt, Loop } from '../web/src/walls';

export function segments(loops: Loop[]): [Pt, Pt][] {
  return loops.flatMap(l => l.map((p, i) => [p, l[(i + 1) % l.length]] as [Pt, Pt]));
}

// even-odd: inside an odd number of loops = drawn as floor
export function drawnOpen(loops: Loop[], p: Pt) {
  let inside = false;
  for (const [a, b] of segments(loops)) {
    if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < a[0] + (p[1] - a[1]) / (b[1] - a[1]) * (b[0] - a[0])) inside = !inside;
  }
  return inside;
}

// which of the n x n cells are drawn as floor (1), one row of cell centres at a time; m[i * n + j] order
export function drawnCells(loops: Loop[], n: number): Uint8Array {
  const out = new Uint8Array(n * n);
  const segs = segments(loops);
  for (let j = 0; j < n; j++) {
    const y = j + 0.5, xs: number[] = [];
    for (const [a, b] of segs) if ((a[1] > y) !== (b[1] > y)) xs.push(a[0] + (y - a[1]) / (b[1] - a[1]) * (b[0] - a[0]));
    xs.sort((p, q) => p - q);
    for (let i = 0, k = 0; i < n; i++) {
      while (k < xs.length && xs[k] < i + 0.5) k++;
      out[i * n + j] = k % 2;
    }
  }
  return out;
}

// Places where drawn floor runs between two pieces of outline closer than `width` cells: an opening drawn narrower
// than it is, or a gap drawn open where the mask is closed. Two pieces of one loop less than AROUND apart along it (one
// rounded corner, the end of a one-cell notch) are not an opening.
const AROUND = 2;
interface Piece { a: Pt; b: Pt; loop: number; at: number; len: number }
export function narrowOpenings(loops: Loop[], width = 1): Pt[] {
  const { pieces, total } = loopPieces(loops);
  const grid = bucket(pieces);
  const out: Pt[] = [];
  pieces.forEach((s, k) => {
    const near = new Set<number>();
    forCells(s, 1, key => { for (const q of grid.get(key) ?? []) if (q > k) near.add(q); });
    for (const q of near) {
      const t = pieces[q];
      if (s.loop === t.loop && alongLoop(s, t, total[s.loop]) < AROUND) continue;
      const [d, p, r] = closest(s.a, s.b, t.a, t.b);
      const mid: Pt = [(p[0] + r[0]) / 2, (p[1] + r[1]) / 2];
      if (d < width - 1e-9 && drawnOpen(loops, mid)) out.push(mid);
    }
  });
  return out;
}
function loopPieces(loops: Loop[]) {
  const pieces: Piece[] = [], total: number[] = [];
  loops.forEach((l, loop) => {
    let at = 0;
    l.forEach((a, i) => {
      const b = l[(i + 1) % l.length], len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      pieces.push({ a, b, loop, at, len });
      at += len;
    });
    total.push(at);
  });
  return { pieces, total };
}
// the outline length between two pieces of one loop, the shorter way round (0 when they touch)
function alongLoop(s: Piece, t: Piece, total: number) {
  const [u, v] = s.at <= t.at ? [s, t] : [t, s];
  return Math.max(0, Math.min(v.at - (u.at + u.len), total - (v.at + v.len) + u.at));
}
// every piece listed in each cell its bounding box covers
function bucket(pieces: Piece[]): Map<number, number[]> {
  const grid = new Map<number, number[]>();
  pieces.forEach((s, k) => forCells(s, 0, key => { const l = grid.get(key); if (l) l.push(k); else grid.set(key, [k]); }));
  return grid;
}
function forCells(s: Piece, pad: number, f: (key: number) => void) {
  const i0 = Math.floor(Math.min(s.a[0], s.b[0])) - pad, i1 = Math.floor(Math.max(s.a[0], s.b[0])) + pad;
  const j0 = Math.floor(Math.min(s.a[1], s.b[1])) - pad, j1 = Math.floor(Math.max(s.a[1], s.b[1])) + pad;
  for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) f(i * 100000 + j);
}
// the distance between two segments that do not cross, and the two points it is measured between
function closest(a: Pt, b: Pt, c: Pt, d: Pt): [number, Pt, Pt] {
  let best: [number, Pt, Pt] = [Infinity, a, a];
  for (const [p, x, y] of [[a, c, d], [b, c, d], [c, a, b], [d, a, b]] as [Pt, Pt, Pt][]) {
    const dx = y[0] - x[0], dy = y[1] - x[1], len2 = dx * dx + dy * dy;
    const t = len2 ? Math.max(0, Math.min(1, ((p[0] - x[0]) * dx + (p[1] - x[1]) * dy) / len2)) : 0;
    const r: Pt = [x[0] + t * dx, x[1] + t * dy];
    const dist = Math.hypot(p[0] - r[0], p[1] - r[1]);
    if (dist < best[0]) best = [dist, p, r];
  }
  return best;
}
