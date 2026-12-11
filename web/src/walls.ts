// Smooth outlines of the walk mask, for drawing only: engine.ts Walk still decides what blocks the light.
// The mask is upsampled with bilinear filtering (cell values sit at cell centres), cut at 0.5 by marching squares,
// then rounded by Chaikin passes. Between an open and a blocked cell the 0.5 crossing lies exactly on their shared
// edge, and corners are cut by at most about a quarter of a cell, so the outline stays within half a cell of the mask.
// Units: walk cells, x right, y up; cell (i, j) covers [i, i + 1] x [j, j + 1]; m[i * n + j] === 1 is open floor.
// Outside the n x n mask counts as blocked, so every loop is closed. Loops are unoriented: fill them even-odd.
// A small blob (a wall or a pocket of floor, at most BLOB cells each way, all its cells alike) is outlined along its own
// cells with rounded corners instead: the bilinear contour of one cell is a diamond half its size, and the smoothing
// shrinks it further, so a small wall would be drawn smaller than what stops the light.

export type Pt = [number, number];
export type Loop = Pt[];

const ISO = 0.5;
const BLOB = 2;

export function wallContours(m: ArrayLike<number>, n: number, k = 4, passes = 2): Loop[] {
  const grid = upsample(m, n, k);
  return marchingSquares(grid, k).map(l => chaikin(smallBlob(m, n, l) ?? l, passes));
}

const cellAt = (m: ArrayLike<number>, n: number, i: number, j: number) => (i >= 0 && i < n && j >= 0 && j < n && m[i * n + j] === 1 ? 1 : 0);

// the outline of the cells a small loop goes around, or null if the loop is larger or its cells are not all alike
function smallBlob(m: ArrayLike<number>, n: number, l: Loop): Loop | null {
  const [i0, i1] = cellSpan(l.map(p => p[0])), [j0, j1] = cellSpan(l.map(p => p[1]));
  if (i1 - i0 < 1 || i1 - i0 > BLOB || j1 - j0 < 1 || j1 - j0 > BLOB) return null;
  const v = cellAt(m, n, i0, j0);
  for (let i = i0; i < i1; i++) for (let j = j0; j < j1; j++) if (cellAt(m, n, i, j) !== v) return null;
  return [[i0, j0], [i1, j0], [i1, j1], [i0, j1]];
}
// the whole cell edges a set of coordinates runs between; [0, -1] if it does not start and end on cell edges
function cellSpan(v: number[]): [number, number] {
  const lo = Math.min(...v), hi = Math.max(...v);
  const a = Math.round(lo), b = Math.round(hi);
  return Math.abs(lo - a) < 1e-6 && Math.abs(hi - b) < 1e-6 ? [a, b] : [0, -1];
}

interface Grid { v: Float32Array; size: number }   // size x size nodes, node (a, b) at (-0.5 + a / k, -0.5 + b / k)

// node values: bilinear between the cell centres, with a ring of blocked cells around the mask
function upsample(m: ArrayLike<number>, n: number, k: number): Grid {
  const cell = (i: number, j: number) => cellAt(m, n, i, j);
  const size = (n + 1) * k + 1;
  const v = new Float32Array(size * size);
  for (let a = 0; a < size; a++) {
    const i = Math.floor(a / k) - 1, fx = (a % k) / k;
    for (let b = 0; b < size; b++) {
      const j = Math.floor(b / k) - 1, fy = (b % k) / k;
      const lo = cell(i, j) * (1 - fx) + cell(i + 1, j) * fx;
      const hi = cell(i, j + 1) * (1 - fx) + cell(i + 1, j + 1) * fx;
      v[a * size + b] = lo * (1 - fy) + hi * fy;
    }
  }
  return { v, size };
}

// Each square of four nodes gives zero, one or two segments between crossing points on its edges.
// Edge ids: horizontal edge from node (a, b) to (a + 1, b) is 2 * (a * size + b), vertical to (a, b + 1) is that + 1.
// Every crossed edge is shared by exactly two segments, so linking them by edge id gives closed loops.
function marchingSquares(g: Grid, k: number): Loop[] {
  const links = new Map<number, number[]>();
  const link = (e: number, f: number) => { add(links, e, f); add(links, f, e); };
  const { v, size } = g;
  const at = (a: number, b: number) => v[a * size + b];
  for (let a = 0; a + 1 < size; a++) {
    for (let b = 0; b + 1 < size; b++) {
      const c = [at(a, b), at(a + 1, b), at(a + 1, b + 1), at(a, b + 1)];   // bottom-left, bottom-right, top-right, top-left
      const segs = squareSegments(c);
      if (!segs.length) continue;
      const ids = [hEdge(size, a, b), vEdge(size, a + 1, b), hEdge(size, a, b + 1), vEdge(size, a, b)];   // bottom, right, top, left
      for (const [e, f] of segs) link(ids[e], ids[f]);
    }
  }
  return walkLoops(links).map(l => dedupe(l.map(id => crossing(g, k, id))));
}

const hEdge = (size: number, a: number, b: number) => 2 * (a * size + b);
const vEdge = (size: number, a: number, b: number) => 2 * (a * size + b) + 1;

function add(links: Map<number, number[]>, e: number, f: number) {
  const l = links.get(e);
  if (l) l.push(f); else links.set(e, [f]);
}

// segments of one square as pairs of its edges (0 bottom, 1 right, 2 top, 3 left);
// a saddle is split by the value at the square's centre
function squareSegments(c: number[]): [number, number][] {
  const inside = c.map(x => x > ISO);
  const crossed = [0, 1, 2, 3].filter(e => inside[e] !== inside[(e + 1) % 4]);
  if (crossed.length === 2) return [[crossed[0], crossed[1]]];
  if (crossed.length !== 4) return [];
  const centreIn = (c[0] + c[1] + c[2] + c[3]) / 4 > ISO;
  // cut off the two corners that differ from the centre: corner q sits between edges q - 1 and q
  const cutOdd = centreIn === inside[0];
  return cutOdd ? [[0, 1], [2, 3]] : [[3, 0], [1, 2]];
}

function walkLoops(links: Map<number, number[]>): number[][] {
  const seen = new Set<number>();
  const loops: number[][] = [];
  for (const start of links.keys()) {
    if (seen.has(start)) continue;
    const loop: number[] = [];
    let prev = -1, cur = start;
    do {
      seen.add(cur); loop.push(cur);
      const [p, q] = links.get(cur)!;
      const next = p === prev ? q : p;
      prev = cur; cur = next;
    } while (cur !== start);
    loops.push(loop);
  }
  return loops;
}

// where the iso line crosses an edge, in cell units
function crossing(g: Grid, k: number, id: number): Pt {
  const node = id >> 1, a = Math.floor(node / g.size), b = node % g.size;
  const [a2, b2] = id & 1 ? [a, b + 1] : [a + 1, b];
  const p = g.v[a * g.size + b], q = g.v[a2 * g.size + b2];
  const t = (ISO - p) / (q - p);
  return [-0.5 + (a + (a2 - a) * t) / k, -0.5 + (b + (b2 - b) * t) / k];
}

// a node exactly at 0.5 gives the same point twice
function dedupe(l: Loop): Loop {
  return l.filter((p, i) => {
    const q = l[(i + 1) % l.length];
    return Math.abs(p[0] - q[0]) > 1e-9 || Math.abs(p[1] - q[1]) > 1e-9;
  });
}

// each pass replaces every edge by its points at 1/4 and 3/4: corners round off, points stay on the old outline
export function chaikin(l: Loop, passes: number): Loop {
  for (let p = 0; p < passes; p++) {
    const out: Loop = [];
    l.forEach((a, i) => {
      const b = l[(i + 1) % l.length];
      out.push([0.75 * a[0] + 0.25 * b[0], 0.75 * a[1] + 0.25 * b[1]], [0.25 * a[0] + 0.75 * b[0], 0.25 * a[1] + 0.75 * b[1]]);
    });
    l = out;
  }
  return l;
}
