// Smooth outlines of the walk mask, for drawing only: engine.ts Walk still decides what blocks the light.
// The outline is the mask's own boundary (the cell sides between open floor and blocked cells), traced in unit steps,
// then rounded by Chaikin passes. Rounding only cuts corners, by at most about 0.18 of a cell, and leaves straight runs
// where they are, so what is drawn is what blocks: every cell is drawn as what it is, every opening is drawn at least
// one walk cell wide (it is made of whole open cells), and where two blocked cells touch at a corner only (a saddle,
// which the runner cannot step through) the walls are joined and the corner gap is drawn closed.
// Units: walk cells, x right, y up; cell (i, j) covers [i, i + 1] x [j, j + 1]; m[i * n + j] === 1 is open floor.
// Outside the n x n mask counts as blocked, so every loop is closed. Loops run with the floor on their left; fill them
// even-odd.

export type Pt = [number, number];
export type Loop = Pt[];

export function wallContours(m: ArrayLike<number>, n: number, passes = 3): Loop[] {
  return traceLoops(boundaryEdges(m, n), n).map(l => chaikin(l, passes));
}

// The slab view's stone outline: smooth blobs, not the cell staircase. Marching squares at the 0.5 level over the
// cell centres (outside the mask blocked), then Chaikin passes. Every point stays within half a cell of the mask's
// boundary, every cell centre stays on its own side, and at a saddle the two blocked cells are joined, as above.
export function smoothContours(m: ArrayLike<number>, n: number, passes = 2): Loop[] {
  return chainSegments(marchingSquares(m, n)).map(l => chaikin(l, passes));
}

// one square between the centres of cells (a, b) to (a + 1, b + 1), corners c0..c3 counter-clockwise from (a, b);
// where edge k (c_k to c_k+1) changes between floor and wall, the outline crosses its middle
const CORNERS: Pt[] = [[0, 0], [1, 0], [1, 1], [0, 1]];
const CROSSINGS: Pt[] = [[1, 0.5], [1.5, 1], [1, 1.5], [0.5, 1]];
// every square's outline pieces, from crossing to crossing with the floor on the left: around each run of floor
// corners going counter-clockwise, so the floor corners of a saddle stay apart
function marchingSquares(m: ArrayLike<number>, n: number): [Pt, Pt][] {
  const out: [Pt, Pt][] = [];
  for (let a = -1; a < n; a++) for (let b = -1; b < n; b++) {
    const open = CORNERS.map(([i, j]) => cellAt(m, n, a + i, b + j));
    const at = (k: number): Pt => [a + CROSSINGS[k][0], b + CROSSINGS[k][1]];
    for (let k = 0; k < 4; k++) {
      if (open[k] || !open[(k + 1) % 4]) continue;
      let e = (k + 1) % 4;
      while (open[(e + 1) % 4]) e = (e + 1) % 4;
      out.push([at(e), at(k)]);
    }
  }
  return out;
}
// joins the pieces end to start into closed loops (each crossing starts one piece and ends one)
function chainSegments(pieces: [Pt, Pt][]): Loop[] {
  const key = (p: Pt) => `${p[0]},${p[1]}`;
  const next = new Map(pieces.map(([p, q]) => [key(p), q] as [string, Pt]));
  const loops: Loop[] = [];
  for (const [start] of pieces) {
    if (!next.has(key(start))) continue;
    const loop: Loop = [];
    for (let p: Pt | undefined = start; p && next.has(key(p)); ) {
      loop.push(p);
      const q: Pt | undefined = next.get(key(p));
      next.delete(key(p));
      p = q;
    }
    loops.push(loop);
  }
  return loops;
}

const cellAt = (m: ArrayLike<number>, n: number, i: number, j: number) => i >= 0 && i < n && j >= 0 && j < n && m[i * n + j] === 1;

// every cell side between open floor and a blocked cell, as a step from vertex to vertex with the floor on its left;
// a vertex (x, y) is x * (n + 1) + y, and a vertex starts two steps at most (at a saddle)
function boundaryEdges(m: ArrayLike<number>, n: number): Map<number, number[]> {
  const out = new Map<number, number[]>();
  const v = (x: number, y: number) => x * (n + 1) + y;
  const step = (a: number, b: number) => { const l = out.get(a); if (l) l.push(b); else out.set(a, [b]); };
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    if (!cellAt(m, n, i, j)) continue;
    if (!cellAt(m, n, i, j - 1)) step(v(i, j), v(i + 1, j));
    if (!cellAt(m, n, i + 1, j)) step(v(i + 1, j), v(i + 1, j + 1));
    if (!cellAt(m, n, i, j + 1)) step(v(i + 1, j + 1), v(i, j + 1));
    if (!cellAt(m, n, i - 1, j)) step(v(i, j + 1), v(i, j));
  }
  return out;
}

// Follows the steps into closed loops of vertices. At a saddle the step turning left is taken: it keeps going around
// the same open cell, so the two open cells stay apart and the two blocked cells are outlined as one wall. Loops start
// where there is no choice, so the turn rule decides every saddle on them (a loop of saddles only goes round one cell).
function traceLoops(steps: Map<number, number[]>, n: number): Loop[] {
  const pt = (v: number): Pt => [Math.floor(v / (n + 1)), v % (n + 1)];
  const starts = [...steps.keys()].sort((a, b) => steps.get(a)!.length - steps.get(b)!.length);
  const loops: Loop[] = [];
  for (const start of starts) {
    while (steps.get(start)!.length) loops.push(traceLoop(steps, start, pt));
  }
  return loops;
}
function traceLoop(steps: Map<number, number[]>, start: number, pt: (v: number) => Pt): Loop {
  const loop: Loop = [pt(start)];
  let prev = start, cur = steps.get(start)!.shift()!;
  while (cur !== start) {
    const [x, y] = pt(cur), [px, py] = pt(prev);
    loop.push([x, y]);
    prev = cur; cur = takeLeftmost(steps.get(cur)!, [x, y], [x - px, y - py], pt);
  }
  return loop;
}
// removes and returns the step out of vertex p arriving with heading d: the left turn when there is a choice
function takeLeftmost(out: number[], p: Pt, d: Pt, pt: (v: number) => Pt): number {
  const left = out.findIndex(w => { const [a, b] = pt(w); return a - p[0] === -d[1] && b - p[1] === d[0]; });
  return out.splice(Math.max(0, left), 1)[0];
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
