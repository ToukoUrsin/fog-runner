// The game rules. pipeline/lib.py implements the same rules for the bots and the oracle;
// tests/engine.test.ts replays the oracle's winning path through this engine.
// server/server.mjs imports this file as it is (Node type stripping): types only, no TypeScript-only syntax
// such as parameter properties or enums, and no imports.

export const SPEED = 345;      // the light, map units per second
export const RC = 1150;        // sight of an enemy player (no wards in the data: sight = distance)
export const RT = 1100;        // sight of an enemy tower
export const GOALR = 300;      // reach radius of the goal
export const SNAP = 1100;      // faster than this = recall / flash / teleport: blink, do not glide
export const FPS = 30;
export const MAPN = 15000;
export const WC = 100;         // walk-mask cell
export const NWC = 150;
export const LOOK = 8;         // steps of open floor compared on each side when a wall turns the light
export const AROUND = 35;      // steps looked across, on each side, for a way past an obstacle (4 walk cells)
export const REACHED_POINTS = 1000;   // a level made, at the last moment (each second to spare adds 20)
export const PROGRESS_POINTS = 600;   // the whole way along the level's route from the start to the goal
export const ROUTE_NEAR = 600;        // progress counts only within this far of the route, this far on (routeMarks)
export const NEAR = 60;               // a near miss: within this far outside an enemy player's sight edge
export const NEAR_HOLD = 15;          // engine frames (0.5 s) the light must then stay unseen for it to count
export const NEAR_POINTS = 25;        // per near miss
export const NEAR_MAX = 5;            // near misses counted per level
export const NEAR_GAIN = 200;         // units along the route gained since the last near miss for the next to count

export interface Sample { t: number; x: number; y: number }
export interface PlayerData { name: string; team: 'ally' | 'enemy'; fan: boolean; samples: [number, number, number][]; alive: [number, boolean][] }
export interface TowerData { x: number; y: number; team: 'ally' | 'enemy'; falls: number | null }
export interface EventData { t: number; clock: string; kind: 'death' | 'kill' | 'objective'; text: string; x?: number; y?: number }
export interface LevelData {
  id: string; series: string; game: number; event: string; stage: string; date: string; teams: string;
  fan_team: string; opponent: string; fan_side: string; winner: string; game_end: string;
  clock_start: string; t0: number; dur: number; kind: 'catch' | 'take'; goal_kind: 'pit' | 'home' | string;
  fan: string; start: [number, number]; goal: [number, number]; moment: { t: number; clock: string };
  players: PlayerData[]; towers: TowerData[]; events: EventData[]; fan_path: [number, number, number][];
  stats: any; oracle_path: [number, number][] | null; tier?: number; title?: string;
}

export class Track {
  T: number[] = []; X: number[] = []; Y: number[] = [];
  alive: [number, boolean][];
  constructor(p: PlayerData) {
    const L = p.samples;
    this.alive = p.alive;
    if (!L.length) return;
    this.T.push(L[0][0]); this.X.push(L[0][1]); this.Y.push(L[0][2]);
    for (let i = 1; i < L.length; i++) {
      const a = L[i - 1], b = L[i];
      const dt = b[0] - a[0];
      if (dt <= 0) continue;
      if (Math.hypot(b[1] - a[1], b[2] - a[2]) / dt > SNAP) {
        this.T.push(b[0] - 1e-3); this.X.push(a[1]); this.Y.push(a[2]);
      }
      this.T.push(b[0]); this.X.push(b[1]); this.Y.push(b[2]);
    }
  }
  at(t: number): [number, number] {
    const T = this.T, n = T.length;
    if (!n) return [NaN, NaN];
    if (t <= T[0]) return [this.X[0], this.Y[0]];
    if (t >= T[n - 1]) return [this.X[n - 1], this.Y[n - 1]];
    let lo = 0, hi = n - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (T[m] <= t) lo = m; else hi = m; }
    const f = (t - T[lo]) / (T[hi] - T[lo]);
    return [this.X[lo] + f * (this.X[hi] - this.X[lo]), this.Y[lo] + f * (this.Y[hi] - this.Y[lo])];
  }
  isAlive(t: number): boolean {
    let a = true;
    for (const [ts, v] of this.alive) if (t >= ts) a = v;
    return a;
  }
}

export class Walk {
  m: Uint8Array;
  constructor(m: Uint8Array) { this.m = m; }
  ok(x: number, y: number): boolean {
    if (!(x >= 0 && x < MAPN && y >= 0 && y < MAPN)) return false;
    const i = Math.min(NWC - 1, Math.floor(x / WC)), j = Math.min(NWC - 1, Math.floor(y / WC));
    return this.m[i * NWC + j] === 1;
  }
}

export type Vec = [number, number];

// The walking distance to the goal from every walk cell (index i * NWC + j), over the same grid the light moves on:
// 8 neighbours, ORTHO a cell straight and DIAG a cell diagonally (never across a wall's corner), from every open cell
// whose centre is inside the goal ring; Infinity where the goal cannot be walked to. Whole numbers, so pipeline/lib.py
// goal_field() gets exactly the same values. Built once per walk mask and goal (goalField caches it).
export type Field = Float64Array;
const ORTHO = 10, DIAG = 14;
const NEIGHBOURS: [number, number, number][] = [[1, 0, ORTHO], [-1, 0, ORTHO], [0, 1, ORTHO], [0, -1, ORTHO], [1, 1, DIAG], [1, -1, DIAG], [-1, 1, DIAG], [-1, -1, DIAG]];
const fields = new WeakMap<Walk, Map<string, Field>>();
export function goalField(walk: Walk, goal: Vec): Field {
  let byGoal = fields.get(walk);
  if (!byGoal) { byGoal = new Map(); fields.set(walk, byGoal); }
  const key = `${goal[0]},${goal[1]}`;
  let f = byGoal.get(key);
  if (!f) { f = walkingDistance(walk.m, goal); byGoal.set(key, f); }
  return f;
}
// Dijkstra with one bucket per distance (the steps are small whole numbers)
function walkingDistance(m: Uint8Array, goal: Vec): Field {
  const d = new Float64Array(NWC * NWC).fill(Infinity);
  const buckets: number[][] = [goalCells(m, goal)];
  for (const c of buckets[0]) d[c] = 0;
  for (let k = 0; k < buckets.length; k++) {
    for (const c of buckets[k] ?? []) {
      if (d[c] !== k) continue;   // reached by a shorter way since it was queued
      const i = Math.floor(c / NWC), j = c % NWC;
      for (const [di, dj, w] of NEIGHBOURS) {
        if (!stepOpen(m, i, j, di, dj)) continue;
        const n = (i + di) * NWC + j + dj;
        if (k + w < d[n]) { d[n] = k + w; (buckets[k + w] = buckets[k + w] ?? []).push(n); }
      }
    }
  }
  return d;
}
// the open cells whose centre is inside the goal ring
function goalCells(m: Uint8Array, goal: Vec): number[] {
  const out: number[] = [];
  for (let i = 0; i < NWC; i++) {
    for (let j = 0; j < NWC; j++) {
      const dx = (i + 0.5) * WC - goal[0], dy = (j + 0.5) * WC - goal[1];
      if (m[i * NWC + j] === 1 && dx * dx + dy * dy < GOALR * GOALR) out.push(i * NWC + j);
    }
  }
  return out;
}
const cellOpen = (m: Uint8Array, i: number, j: number) => i >= 0 && i < NWC && j >= 0 && j < NWC && m[i * NWC + j] === 1;
// one step from cell (i, j) to its neighbour (i + di, j + dj): onto open floor, and a diagonal not across a wall's corner
function stepOpen(m: Uint8Array, i: number, j: number, di: number, dj: number): boolean {
  if (!cellOpen(m, i + di, j + dj)) return false;
  return !(di && dj) || (cellOpen(m, i + di, j) && cellOpen(m, i, j + dj));
}
// the walking distance to the goal from the walk cell of point (x, y); Infinity off the map
export function fieldAt(f: Field, x: number, y: number): number {
  if (!(x >= 0 && x < MAPN && y >= 0 && y < MAPN)) return Infinity;
  return f[Math.min(NWC - 1, Math.floor(x / WC)) * NWC + Math.min(NWC - 1, Math.floor(y / WC))];
}
// The way the ground goes from (x, y): the centres of the next walk cells along the falling walking distance (each
// time the neighbour nearest the goal, never across a wall's corner), at most `cells` of them, ending in the goal ring;
// empty where it does not fall at all (inside the goal ring, or where the goal cannot be walked to).
export function wayPath(f: Field, x: number, y: number, cells = NWC * NWC): Vec[] {
  const out: Vec[] = [];
  if (!Number.isFinite(fieldAt(f, x, y))) return out;
  let i = Math.min(NWC - 1, Math.floor(x / WC)), j = Math.min(NWC - 1, Math.floor(y / WC));
  for (let next = lowestNeighbour(f, i, j); next && out.length < cells; next = lowestNeighbour(f, i, j)) {
    [i, j] = next;
    out.push([(i + 0.5) * WC, (j + 0.5) * WC]);
  }
  return out;
}
// the point WAY_CELLS cells ahead on the way (the goal arrow points at it), or null where the way is empty
export const WAY_CELLS = 5;
export function downhill(f: Field, x: number, y: number, cells = WAY_CELLS): Vec | null {
  const way = wayPath(f, x, y, cells);
  return way.length ? way[way.length - 1] : null;
}
function lowestNeighbour(f: Field, i: number, j: number): Vec | null {
  let best: Vec | null = null, low = f[i * NWC + j];
  const reached = (a: number, b: number) => a >= 0 && a < NWC && b >= 0 && b < NWC && Number.isFinite(f[a * NWC + b]);
  for (const [di, dj] of NEIGHBOURS) {
    const a = i + di, b = j + dj;
    if (!reached(a, b) || (di && dj && !(reached(a, j) && reached(i, b)))) continue;
    if (f[a * NWC + b] < low) { low = f[a * NWC + b]; best = [a, b]; }
  }
  return best;
}
// x, y and the step across the light took to go around an obstacle ([0, 0] when it is not going around)
export type Slid = [number, number, Vec];
type Turns = { near: Vec; far: Vec; side: number };
type Around = { a: Vec; d: Vec; k: number };
type Step = { u: Vec; p: Vec };
const C45 = Math.SQRT1_2;
const ST = SPEED / FPS;
const NONE: Vec = [0, 0];
const dot = (u: Vec, v: Vec) => u[0] * v[0] + u[1] * v[1];

// Where one frame of movement takes the light from (x, y) with arrows (dx, dy); was is the step across slide() returned
// last frame for the same arrows ([0, 0] after a change; Run keeps it). pipeline/lib.py move() is the same rule.
// A diagonal not going around whose way ahead ends in a concave corner within AROUND steps (the inner corner of a plus,
// say) steps along its axis part that gets further along it (pocketDodge()), so it bends past the block instead of
// walking into the corner and backing out of it.
// Ahead first: the straight step (which ends any going around); if a wall blocks it, the same step turned 45° toward
// the side with more open floor, then the other turn, then the arrow's axis parts, leaving out any that would undo the
// step across of last frame (for a diagonal the two turns are its axis parts, and the one that gains more along the
// diagonal goes first, partsByGain(), so a diagonal held into a small block slides along it as a single arrow does).
// While going around, a step ahead only counts if it leads on (passes()), so the light
// does not turn into a dead-end notch on the way. Else the light walks around (around()): straight across, at full
// speed, to the nearer point up to 4 walk cells away from where the arrow's step is open and leads on; a tie keeps
// last frame's side, so it never dithers. A diagonal blocked both ways (a concave pocket) walks around for one of its
// axis parts instead, out along the open axis; an arrow into a dead end up to 4 cells wide backs out of it the same way
// and only turns ahead again once out. With no way around, a step ahead that does not lead on is still taken;
// else, for an arrow up, down, left or right pushed head on into a wall longer than that, a step along the wall toward
// the side whose walking distance to the goal falls (alongWall(); field: goalField() of the level; none without one),
// or, when it falls on neither side or would turn the light back, toward the end of the block's flat top nearer the
// goal (flatTop(), Task 41.3: a fan holding an arrow into a long block slides off it instead of freezing);
// else the axis parts of the turn toward the clearly more open side (a head-on push climbs along the wall by the open
// side, or stays). One step a frame at most, same speed, never onto a blocked cell.
export function slide(walk: Walk, x: number, y: number, dx: number, dy: number, was: Vec = NONE, field: Field | null = null): Slid {
  const n = Math.hypot(dx, dy);
  if (n === 0) return [x, y, NONE];
  const h: Vec = [dx / n, dy / n];
  const going = was[0] !== 0 || was[1] !== 0, backing = dot(was, h) < 0;
  const on: Vec[] = backing ? [h] : [h, was];   // backing out, the floor behind does not count
  const leads = (s: Step | null): boolean => s !== null && (!going || passes(walk, s.p[0], s.p[1], [s.u, ...on]));
  const straight = firstStep(walk, x, y, [h]);
  const dodge = straight && !going && h[0] && h[1] ? pocketDodge(walk, x, y, h) : null;
  if (dodge) return [dodge[0], dodge[1], NONE];
  // backing out of a dead end goes on until the straight step is out of it
  if (straight && leads(straight) && !(backing && deadEnd(walk, straight.p[0], straight.p[1], h))) return [straight.p[0], straight.p[1], NONE];
  const t = turns(walk, x, y, h);
  const tries: Vec[] = [...(h[0] && h[1] ? partsByGain(walk, x, y, h, t) : [t.near, t.far]), [h[0], 0], [0, h[1]]];
  const ahead = firstStep(walk, x, y, tries.filter(u => dot(u, was) >= 0));
  if (ahead && leads(ahead)) return [ahead.p[0], ahead.p[1], was];
  const w = around(walk, x, y, h, was);
  const across = w ? firstOpen(walk, x, y, [...(w.a === h ? [] : [w.a]), w.d, [w.d[0], 0], [0, w.d[1]]]) : null;
  if (w && across) return [across[0], across[1], w.d];
  if (straight) return [straight.p[0], straight.p[1], NONE];
  if (ahead) return [ahead.p[0], ahead.p[1], was];
  const d = field ? wallSlide(walk, field, x, y, h, was) : null;
  if (d) return [x + d[0] * ST, y + d[1] * ST, d];
  const p = firstOpen(walk, x, y, turnParts(t));
  return p ? [p[0], p[1], was] : [x, y, was];
}
// an arrow up, down, left or right against a wall it cannot walk around: the step across toward the side whose cell next
// to the light is nearer the goal by walking than the light's own cell (the nearer side if both are; a tie keeps last
// frame's side, else left); null for a diagonal, when neither side is nearer, or when that step is blocked. The walking
// distance only ever falls along the way taken, so the light never turns back and forth.
function alongWall(walk: Walk, field: Field, x: number, y: number, h: Vec, was: Vec): Vec | null {
  if (h[0] && h[1]) return null;
  const l: Vec = [-h[1], h[0]], r: Vec = [h[1], -h[0]];
  const here = fieldAt(field, x, y), dl = fieldAt(field, x + l[0] * WC, y + l[1] * WC), dr = fieldAt(field, x + r[0] * WC, y + r[1] * WC);
  if (Math.min(dl, dr) >= here) return null;
  const d = dr < dl || (dr === dl && dot(r, was) > 0) ? r : l;
  return walk.ok(x + d[0] * ST, y + d[1] * ST) ? d : null;
}
// alongWall()'s step, unless it undoes the step across of last frame: then that step across again while it still leads
// on to a top's end or to floor nearer the goal than here (stillDown(): a slide along a top goes on to its end, or
// stops where the floor along it is nearest the goal, never back and forth), else flatTop()'s, else alongWall()'s
function wallSlide(walk: Walk, field: Field, x: number, y: number, h: Vec, was: Vec): Vec | null {
  const a = alongWall(walk, field, x, y, h, was);
  if (a && dot(a, was) >= 0) return a;
  if (dot(was, h) === 0 && (was[0] || was[1]) && stillDown(walk, field, x, y, h, was)) return was;
  return flatTop(walk, field, x, y, h, was) ?? a;
}
function stillDown(walk: Walk, field: Field, x: number, y: number, h: Vec, d: Vec): boolean {
  return toFlatEnd(walk, field, x, y, h, d) < Infinity || lowestAlong(walk, field, x, y, d) < fieldAt(field, x, y);
}
// an arrow up, down, left or right pressed into the flat top of a block: the step across toward the end of the top whose
// way to the goal is shorter (toFlatEnd()); with no end within reach either way (a top as long as the map's edge), toward
// the side whose floor along the top gets nearest the goal (lowestAlong()), if it gets nearer than the light's own cell;
// a tie keeps last frame's side, else left. Null for a diagonal, with neither, or when that step is blocked: a wall
// whose ends are corners, pushed away from the goal, still stops the light.
// The end nearer the goal by walking stands for the end nearer the level's route: the route is replayed through
// slide(), so slide() cannot use it.
const FLAT_REACH = Math.ceil(50 * WC / ST);    // steps looked along the top each way (50 walk cells)
const FLAT_DEPTH = 2 * Math.ceil(WC / ST);     // steps of open floor along the arrow that make an end (not a notch)
function flatTop(walk: Walk, field: Field, x: number, y: number, h: Vec, was: Vec): Vec | null {
  if (h[0] && h[1]) return null;
  const l: Vec = [-h[1], h[0]], r: Vec = [h[1], -h[0]];
  let cl = toFlatEnd(walk, field, x, y, h, l), cr = toFlatEnd(walk, field, x, y, h, r);
  if (cl === Infinity && cr === Infinity) {
    cl = lowestAlong(walk, field, x, y, l); cr = lowestAlong(walk, field, x, y, r);
    if (Math.min(cl, cr) >= fieldAt(field, x, y)) return null;
  }
  const d = cr < cl || (cr === cl && dot(r, was) > 0) ? r : l;
  return walk.ok(x + d[0] * ST, y + d[1] * ST) ? d : null;
}
// the way to the goal by the top's end along d: the first point along d (over open floor, at most FLAT_REACH steps)
// from where the floor goes on FLAT_DEPTH steps along h; the walk there (in walking-distance units) plus the walking
// distance to the goal from there; Infinity if a wall across comes first or no end is within reach
function toFlatEnd(walk: Walk, field: Field, x: number, y: number, h: Vec, d: Vec): number {
  for (let k = 1; k <= FLAT_REACH; k++) {
    const px = x + d[0] * ST * k, py = y + d[1] * ST * k;
    if (!walk.ok(px, py)) return Infinity;
    if (openFloorUpTo(walk, px, py, h, FLAT_DEPTH) === FLAT_DEPTH) return k * ST * ORTHO / WC + fieldAt(field, px, py);
  }
  return Infinity;
}
// the lowest walking distance to the goal over the open floor along d from (x, y), at most FLAT_REACH steps; Infinity
// if the first step is blocked
function lowestAlong(walk: Walk, field: Field, x: number, y: number, d: Vec): number {
  let low = Infinity;
  for (let k = 1; k <= FLAT_REACH && walk.ok(x + d[0] * ST * k, y + d[1] * ST * k); k++) low = Math.min(low, fieldAt(field, x + d[0] * ST * k, y + d[1] * ST * k));
  return low;
}
// the first of the unit directions whose step lands on open floor: the direction and where it lands
function firstStep(walk: Walk, x: number, y: number, tries: Vec[]): Step | null {
  for (const u of tries) {
    if (u[0] === 0 && u[1] === 0) continue;
    if (walk.ok(x + u[0] * ST, y + u[1] * ST)) return { u, p: [x + u[0] * ST, y + u[1] * ST] };
  }
  return null;
}
function firstOpen(walk: Walk, x: number, y: number, tries: Vec[]): Vec | null {
  return firstStep(walk, x, y, tries)?.p ?? null;
}
// the step turned 45° each way, the turn toward the side with more open floor first; side: that side (1 left, -1 right),
// 0 when both sides are equally open (the left turn first)
function turns(walk: Walk, x: number, y: number, h: Vec): Turns {
  const [hx, hy] = h;
  const left: Vec = [hx * C45 - hy * C45, hx * C45 + hy * C45], right: Vec = [hx * C45 + hy * C45, -hx * C45 + hy * C45];
  const gl = openFloor(walk, x, y, [-hy, hx]), gr = openFloor(walk, x, y, [hy, -hx]);
  if (gr > gl) return { near: right, far: left, side: -1 };
  return { near: left, far: right, side: gl > gr ? 1 : 0 };
}
// a diagonal h blocked ahead: its two axis parts (unit steps), the one that gains more along h first (a tie keeps the
// order of the turns, t)
function partsByGain(walk: Walk, x: number, y: number, h: Vec, t: Turns): Vec[] {
  const px: Vec = [Math.sign(h[0]), 0], py: Vec = [0, Math.sign(h[1])];
  const gx = gain(walk, x, y, h, px), gy = gain(walk, x, y, h, py);
  if (gx === gy) return [t.near, t.far];
  return gx > gy ? [px, py] : [py, px];
}
// how far along h (in steps) the light gets in AROUND frames by walking along the axis part p, then on along h from the
// best point on the way: the part that leads past a small block gains more than the one along its long side
function gain(walk: Walk, x: number, y: number, h: Vec, p: Vec): number {
  let best = 0;
  for (let k = 1; k <= AROUND; k++) {
    const qx = x + p[0] * ST * k, qy = y + p[1] * ST * k;
    if (!walk.ok(qx, qy)) break;
    best = Math.max(best, k * dot(p, h) + openFloorUpTo(walk, qx, qy, h, AROUND - k));
  }
  return best;
}
// a diagonal h whose way straight ahead ends within AROUND steps in a concave corner (from where it ends, both of its
// axis parts are blocked within a walk cell): where the step along the axis part that gets further along h (gain())
// than going straight lands, taken now; null when the way ahead ends elsewhere, neither part gets further, or that
// step is blocked
const CELL_STEPS = Math.ceil(WC / ST);
function pocketDodge(walk: Walk, x: number, y: number, h: Vec): Vec | null {
  const run = openFloorUpTo(walk, x, y, h, AROUND);
  if (run >= AROUND) return null;
  const ex = x + h[0] * ST * run, ey = y + h[1] * ST * run;
  const px: Vec = [Math.sign(h[0]), 0], py: Vec = [0, Math.sign(h[1])];
  if (openFloorUpTo(walk, ex, ey, px, CELL_STEPS) === CELL_STEPS || openFloorUpTo(walk, ex, ey, py, CELL_STEPS) === CELL_STEPS) return null;
  const gx = gain(walk, x, y, h, px), gy = gain(walk, x, y, h, py);
  if (Math.max(gx, gy) <= run) return null;
  return firstOpen(walk, x, y, [gx >= gy ? px : py]);
}
// the axis parts of the turn toward the more open side, none when both sides are equally open
function turnParts(t: Turns): Vec[] {
  return t.side === 0 ? [] : [[t.near[0], 0], [0, t.near[1]]];
}
// the way around: the one going on across the way it went last frame, else the arrow's own, else the nearer of the
// other headings' (x first on a tie): a diagonal's axis parts (it is blocked both ways, a concave pocket), or for an
// arrow up, down, left or right in a dead end (or already backing out of one) the two headings across it, so the light
// backs out of the dead end; null if none has one within reach
function around(walk: Walk, x: number, y: number, h: Vec, was: Vec): Around | null {
  const backOut = dot(was, h) < 0 || deadEnd(walk, x, y, h);
  const heads: Vec[] = h[0] && h[1] ? [h, [Math.sign(h[0]), 0], [0, Math.sign(h[1])]]
    : backOut ? [h, [-h[1], h[0]], [h[1], -h[0]]] : [h];
  const ways = heads.map(a => wayAround(walk, x, y, h, a, was)).filter(w => w !== null) as Around[];
  const going = ways.find(w => dot(w.d, was) > 0.99);
  if (going) return going;
  if (ways[0]?.a === h) return ways[0];
  return ways.reduce<Around | null>((best, w) => (!best || w.k < best.k ? w : best), null);
}
// for heading a (the arrow h, or one tried in its place), the step across (left or right) whose way around is nearer:
// the first point straight across, over open floor, from where the step along a is open, at most AROUND steps away;
// null if neither side has one; a tie keeps last frame's side (left if none)
function wayAround(walk: Walk, x: number, y: number, h: Vec, a: Vec, was: Vec): Around | null {
  const l: Vec = [-a[1], a[0]], r: Vec = [a[1], -a[0]];
  const kl = stepsAround(walk, x, y, h, a, l), kr = stepsAround(walk, x, y, h, a, r);
  if (kl > AROUND && kr > AROUND) return null;
  if (kr < kl || (kr === kl && dot(r, was) > 0)) return { a, d: r, k: kr };
  return { a, d: l, k: kl };
}
// steps along d (1..AROUND) to the first point from where the step along a is open and leads on (along a, or on across
// along d, the next step of a staircase, unless d goes back against the arrow h); AROUND + 1 if none or d hits a wall
// first
function stepsAround(walk: Walk, x: number, y: number, h: Vec, a: Vec, d: Vec): number {
  const on: Vec[] = dot(d, h) >= 0 ? [a, d] : [a];
  for (let k = 1; k <= AROUND; k++) {
    const qx = x + d[0] * ST * k, qy = y + d[1] * ST * k;
    if (!walk.ok(qx, qy)) break;
    if (passes(walk, qx + a[0] * ST, qy + a[1] * ST, on)) return k;
  }
  return AROUND + 1;
}
// (x, y) is open and leads on: a walk cell further along one of the directions is open too (a dead-end notch one cell
// wide has none)
function passes(walk: Walk, x: number, y: number, dirs: Vec[]): boolean {
  return walk.ok(x, y) && dirs.some(d => walk.ok(x + d[0] * WC, y + d[1] * WC));
}
// walls close the floor across h on both sides, at most AROUND steps apart in all (a dead end up to 4 walk cells wide)
function deadEnd(walk: Walk, x: number, y: number, h: Vec): boolean {
  return openFloorUpTo(walk, x, y, [-h[1], h[0]], AROUND) + openFloorUpTo(walk, x, y, [h[1], -h[0]], AROUND) < AROUND;
}
// how many steps in a row are walkable from (x, y) along unit direction d, up to LOOK
function openFloor(walk: Walk, x: number, y: number, d: Vec): number {
  return openFloorUpTo(walk, x, y, d, LOOK);
}
function openFloorUpTo(walk: Walk, x: number, y: number, d: Vec, most: number): number {
  let k = 0;
  while (k < most && walk.ok(x + d[0] * ST * (k + 1), y + d[1] * ST * (k + 1))) k++;
  return k;
}

// The warning a stranger can read (display and sound only: the rules and scores never use it). Per enemy player and
// standing enemy tower: gap, the distance from (x, y) to its sight edge now (negative inside); reachIn, the seconds
// until its sight reaches (x, y) within WARN_AHEAD s along its recorded path, the light standing still (0 when it
// already does; a tower never moves, so only 0 or null), else null; ahead, the centre of its sight circle WARN_AHEAD s
// from now. Towers warn as enemy players do: they end the run the same way.
export const WARN_GAP = 250;     // a sight edge this close warns
export const WARN_CLOSE = 100;   // this close the warning pulses faster and ticks
export const WARN_AHEAD = 1.0;   // seconds looked ahead along the recorded paths
export interface Threat { kind: 'enemy' | 'tower'; name: string; r: number; gap: number; reachIn: number | null; ahead: [number, number] }
export type Alert = 0 | 1 | 2;   // none, warned, close
const enemyTrackCache = new WeakMap<LevelData, { tr: Track; name: string }[]>();
function enemyTracks(L: LevelData) {
  let e = enemyTrackCache.get(L);
  if (!e) { e = L.players.filter(p => p.team === 'enemy').map(p => ({ tr: new Track(p), name: p.name })); enemyTrackCache.set(L, e); }
  return e;
}
// which of these enemy players (alive) and enemy towers (standing) sees point (x, y) at time t, or null; with `wider`,
// which would with every sight that much wider (Run.seenBy, and replayRoute, which plays without a Run)
function seenAmong(enemies: { tr: Track; name: string }[], towers: TowerData[], x: number, y: number, t: number, wider = 0): string | null {
  for (const e of enemies) {
    if (!e.tr.isAlive(t)) continue;
    const [ex, ey] = e.tr.at(t);
    if (Number.isNaN(ex)) continue;
    if (Math.hypot(x - ex, y - ey) < RC + wider) return e.name;
  }
  for (const w of towers) {
    if (w.team === 'enemy' && (w.falls === null || w.falls > t) && Math.hypot(x - w.x, y - w.y) < RT + wider) return 'tower';
  }
  return null;
}
export function danger(L: LevelData, t: number, x: number, y: number): Threat[] {
  const out: Threat[] = [];
  for (const e of enemyTracks(L)) {
    if (!e.tr.isAlive(t)) continue;
    const [ex, ey] = e.tr.at(t);
    if (Number.isNaN(ex)) continue;
    out.push({ kind: 'enemy', name: e.name, r: RC, gap: Math.hypot(x - ex, y - ey) - RC, reachIn: reachIn(e.tr, t, x, y), ahead: e.tr.at(t + WARN_AHEAD) });
  }
  for (const w of L.towers) {
    if (w.team !== 'enemy' || (w.falls !== null && w.falls <= t)) continue;
    const gap = Math.hypot(x - w.x, y - w.y) - RT;
    out.push({ kind: 'tower', name: 'tower', r: RT, gap, reachIn: gap < 0 ? 0 : null, ahead: [w.x, w.y] });
  }
  return out;
}
// the first engine frame within `ahead` s at which the enemy, alive, sees (x, y), in seconds from t; with `walk` (map
// units per second) its sight counts that much wider per second, as far as the light could walk into it by then
export function reachIn(tr: Track, t: number, x: number, y: number, ahead = WARN_AHEAD, walk = 0): number | null {
  for (let k = 0; k <= Math.round(ahead * FPS); k++) {
    const s = t + k / FPS;
    if (!tr.isAlive(s)) continue;
    const [ex, ey] = tr.at(s);
    if (Math.hypot(x - ex, y - ey) < RC + walk * k / FPS) return k / FPS;
  }
  return null;
}
// Task 34 (display only): every enemy player (alive by then) and standing enemy tower whose sight can reach the light
// at (x, y) within MARK_AHEAD s, the light standing still or walking straight into it at SPEED; the light moves at
// most SPEED, so any catch is in this list for the MARK_AHEAD s before it. at: the sight's centre now; r: its radius;
// reachIn: the seconds until then, soonest first.
export const MARK_AHEAD = 3;
export interface Closing { name: string; at: [number, number]; r: number; reachIn: number }
export function closingSights(L: LevelData, t: number, x: number, y: number): Closing[] {
  const out: Closing[] = [];
  for (const e of enemyTracks(L)) {
    const k = reachIn(e.tr, t, x, y, MARK_AHEAD, SPEED);
    if (k === null) continue;
    const at = e.tr.at(e.tr.isAlive(t) ? t : t + k);   // one dead now: where it is back
    if (!Number.isNaN(at[0])) out.push({ name: e.name, at, r: RC, reachIn: k });
  }
  for (const w of L.towers) {
    if (w.team !== 'enemy' || (w.falls !== null && w.falls <= t)) continue;
    const gap = Math.hypot(x - w.x, y - w.y) - RT;
    if (gap < SPEED * MARK_AHEAD) out.push({ name: 'tower', at: [w.x, w.y], r: RT, reachIn: Math.max(0, gap / SPEED) });
  }
  return out.sort((a, b) => a.reachIn - b.reachIn);
}
// Where an enemy is heading (display only): its real path from t to secs (HEADING_S) s later, one point per engine frame,
// from the same Track positions the rules use. It ends early where the enemy dies or blinks (recall, flash), so it never
// draws a line across the map; empty when the enemy is not alive at t. An enemy the line pinged gets a longer one.
export const HEADING_S = 1.0;
export function headingTail(tr: Track, t: number, secs = HEADING_S): Vec[] {
  const out: Vec[] = [];
  for (let k = 0; k <= Math.round(secs * FPS); k++) {
    const s = t + k / FPS;
    if (!tr.isAlive(s)) break;
    const p = tr.at(s), last = out[out.length - 1];
    if (Number.isNaN(p[0]) || (last && Math.hypot(p[0] - last[0], p[1] - last[1]) > SNAP / FPS)) break;
    out.push(p);
  }
  return out;
}
// Task 59.3: the real pro's path as sampled (L.fan_path) up to `until`, and where he stands then, in pieces (display
// only). It breaks where he dies (and so respawns), where two samples are more than PATH_GAP_S apart or further apart
// than SNAP covers in that time (a recall, a flash), and where the straight line between them crosses a wall, so no
// piece joins two places across the map. Samples while he is dead and pieces of one point are left out.
export const PATH_GAP_S = 2;
export const WALL_SLACK = WC;   // a line may run this far over unwalkable ground (a corner cut between two samples)
export function realPieces(samples: [number, number, number][], tr: Track | null, walk: Walk, until: number): Vec[][] {
  const pts = samples.filter(p => p[0] <= until && (!tr || tr.isAlive(p[0])));
  const end = tr && tr.isAlive(until) ? tr.at(until) : null;
  if (end && !Number.isNaN(end[0])) pts.push([until, end[0], end[1]]);
  const pieces: Vec[][] = [];
  let piece: Vec[] = [];
  pts.forEach((b, i) => {
    if (i && !joined(pts[i - 1], b, tr, walk)) { pieces.push(piece); piece = []; }
    piece.push([b[1], b[2]]);
  });
  pieces.push(piece);
  return pieces.filter(p => p.length > 1);
}
function joined(a: [number, number, number], b: [number, number, number], tr: Track | null, walk: Walk): boolean {
  const dt = b[0] - a[0], d = Math.hypot(b[1] - a[1], b[2] - a[2]);
  if (dt > PATH_GAP_S || d > SNAP * Math.max(dt, 1 / FPS)) return false;
  if (tr && tr.alive.some(([ts, v]) => !v && ts > a[0] && ts <= b[0])) return false;
  return !crossesWall(walk, [a[1], a[2]], [b[1], b[2]]);
}
// whether the straight line from a to b runs more than WALL_SLACK over unwalkable ground in a row
export function crossesWall(walk: Walk, a: Vec, b: Vec): boolean {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(len / (WC / 4));
  let off = 0;
  for (let k = 1; k < n; k++) {
    off = walk.ok(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n) ? 0 : off + len / n;
    if (off > WALL_SLACK) return true;
  }
  return false;
}
// The smallest gap, map units, from the start point to any living enemy player's or standing enemy tower's sight edge
// over the first secs s of play, standing still (negative inside); Infinity with nothing to see it. The twin of
// pipeline/publish.py start_gap, which writes it to the index as start_gap_5s and start_gap_6s for the daily pick.
export function startGap(L: LevelData, secs: number): number {
  let g = Infinity;
  for (let k = 0; k <= Math.round(secs * FPS); k++) {
    for (const th of danger(L, k / FPS, L.start[0], L.start[1])) g = Math.min(g, th.gap);
  }
  return g;
}
export const warns = (th: Threat) => th.gap <= WARN_GAP || th.reachIn !== null;
export function alertLevel(threats: Threat[]): Alert {
  if (threats.some(th => th.gap < WARN_CLOSE)) return 2;
  return threats.some(warns) ? 1 : 0;
}

export type Outcome = { kind: 'reached'; t: number } | { kind: 'caught'; t: number; by: string; x: number; y: number } | { kind: 'time'; t: number };
export type Catch = Extract<Outcome, { kind: 'caught' }>;
// one enemy player passed close: t is the time of the pass, k the enemy's index in Run.enemies, gap the units outside
// its sight edge then (the result screen's closest call, lesson.ts), along the units of the route gained by then
export type NearMiss = { k: number; name: string; t: number; frame: number; gap: number; along: number };
// Task 50.2: a run given rewinds (record.ts rewindsFor: level 1's, two since Task 61.3) is not ended by a catch while
// it has one left. Task 51.1: each goes back to a real second chance, not 3 s before the catch (often a catch already
// certain, and a fan who follows the gold ghost walked into it again): to the latest frame, before the catch and at
// least REWIND_S s before the route arrives, at which the level's route stands at least REWIND_GAP outside every sight
// for the REWIND_S s after it. The light is put on the route there and the clock goes back with it (so every enemy,
// and the gold ghost, which walks the route on the level clock, start from there with it). Without a route (or no such
// frame): the start. Near misses not yet counted then are dropped, and none is noted again until the clock is past the
// latest catch taken back.
export const REWIND_S = 3;
export const REWIND_GAP = 400;
const REWIND_FRAMES = REWIND_S * FPS;
// Task 61.2: the line's assists. A phone's ping on an enemy player (his dot or sight dome holds the spot) marks him for
// LINE_MARK_S s of play. A light that then slips past his sight edge, within ASSIST_NEAR outside it, having gained
// NEAR_GAIN along the route since the mark (so drifting beside him pays nothing), and stays unseen NEAR_HOLD frames
// after (or to an unseen end), scores a LINE ASSIST: ASSIST_POINTS, once per mark, at most ASSIST_MAX a level, so a level
// not made still scores under REACHED_POINTS. Marks count Run.steps (every step taken, a rewind's too), so the replay of
// the recorded pings (record.ts) marks the same enemy at the same step. A ping never moves an enemy or changes his sight.
export const LINE_MARK_S = 5;
export const ASSIST_NEAR = 300;
export const ASSIST_POINTS = 50;
export const ASSIST_MAX = 5;
const MARK_STEPS = LINE_MARK_S * FPS;
// k: the enemy's index in Run.enemies; until: the Run.steps it lasts to; phones: the numbers of the phones that pinged
// it (the server's, one per phone on that level); along: the route gained when it was made; used: it gave its assist
export type LineMark = { k: number; name: string; until: number; phones: number[]; along: number; used: boolean };
// phones: how many phones pinged the enemy for this assist
export type Assist = { k: number; name: string; t: number; frame: number; phones: number };

export class Run {
  t = 0;               // seconds since the level started
  frame = 0;
  x: number; y: number;
  outcome: Outcome | null = null;
  tracks: Track[];
  enemies: { tr: Track; name: string }[];
  allies: { tr: Track; name: string; fan: boolean }[];
  towers: TowerData[];
  path: [number, number, number][] = [];
  gainedTo: [number, number] = [0, 0];   // the route gained over path[0 .. n): [n, units] (gained)
  moved = false;       // the light ever left its start
  blocked = false;     // this frame an arrow was held and the light could not move at all
  across: Vec = [0, 0]; // the step across slide() took last frame to go around an obstacle; [0, 0] after the arrows change
  arrows: Vec = [0, 0];
  nearMisses: NearMiss[] = [];   // counted: passed close and stayed unseen NEAR_HOLD frames (or to an unseen end)
  nearPending: NearMiss[] = [];  // passed close, not yet held long enough
  rewinds: number;     // rewinds left (Task 50.2)
  steps = 0;           // step calls so far, rewinds or not: the line's marks count these (Task 61.2)
  marks: LineMark[] = [];
  assists: Assist[] = [];        // counted as near misses are
  assistPending: Assist[] = [];
  rewound: Catch | null = null;  // the latest catch a rewind took back
  quietUntil = 0;      // no near miss is noted up to this frame: the span a rewind took back
  route: Route | null; // where a rewind puts the light (the level's own route unless given)
  L: LevelData;
  walk: Walk;
  field: Field;        // the walking distance to this level's goal (goalField)
  constructor(L: LevelData, walk: Walk, rewinds = 0, route: Route | null = rewinds > 0 ? replayRoute(L, walk) : null) {
    this.L = L; this.walk = walk;
    this.rewinds = rewinds; this.route = route;
    this.field = goalField(walk, L.goal);
    this.x = L.start[0]; this.y = L.start[1];
    this.tracks = L.players.map(p => new Track(p));
    this.enemies = []; this.allies = [];
    L.players.forEach((p, i) => {
      if (p.team === 'enemy') this.enemies.push({ tr: this.tracks[i], name: p.name });
      else this.allies.push({ tr: this.tracks[i], name: p.name, fan: p.fan });
    });
    this.towers = L.towers;
    this.path.push([0, this.x, this.y]);
  }
  goalDist() { return Math.hypot(this.x - this.L.goal[0], this.y - this.L.goal[1]); }
  enemyTowersAt(t: number) { return this.towers.filter(w => w.team === 'enemy' && (w.falls === null || w.falls > t)); }
  // who sees point (x,y) at time t, or null; with `wider`, who would with every sight that much wider
  seenBy(x: number, y: number, t: number, wider = 0): string | null {
    return seenAmong(this.enemies, this.towers, x, y, t, wider);
  }
  // one fixed step of 1/FPS s; dx, dy in {-1,0,1} (arrow keys)
  step(dx: number, dy: number) {
    if (this.outcome) return;
    this.steps++;
    if (dx !== this.arrows[0] || dy !== this.arrows[1]) { this.arrows = [dx, dy]; this.across = [0, 0]; }
    const [nx, ny, across] = slide(this.walk, this.x, this.y, dx, dy, this.across, this.field);
    this.across = across;
    const still = nx === this.x && ny === this.y;
    if (!still) this.moved = true;
    this.blocked = still && (dx !== 0 || dy !== 0);
    this.x = nx; this.y = ny;
    this.frame++;
    this.t = this.frame / FPS;
    if (this.frame % 3 === 0) this.path.push([this.t, this.x, this.y]);
    const by = this.seenBy(this.x, this.y, this.t);
    if (by && this.rewinds > 0) { this.rewind({ kind: 'caught', t: this.t, by, x: this.x, y: this.y }); return; }
    if (by) { this.outcome = { kind: 'caught', t: this.t, by, x: this.x, y: this.y }; return; }
    this.noteNearMisses();
    this.noteAssists();
    if (this.goalDist() < GOALR) this.outcome = { kind: 'reached', t: this.t };
    else if (this.t >= this.L.dur) this.outcome = { kind: 'time', t: this.t };
    this.countNearMisses(this.outcome !== null);
    this.countAssists(this.outcome !== null);
  }
  // back to rewindFrame, the light on the route there (or the start)
  rewind(caught: Catch) {
    const f = this.rewindFrame();
    const [x, y] = f > 0 && this.route ? this.route.pts[f] : this.L.start;
    this.rewinds--; this.rewound = caught; this.quietUntil = Math.max(this.quietUntil, this.frame);
    this.frame = f; this.t = f / FPS;
    this.x = x; this.y = y; this.across = [0, 0]; this.arrows = [0, 0]; this.blocked = false;
    const later = this.path.findIndex(([t]) => t > this.t);
    if (later > 0) this.path.length = later;
    this.gainedTo = [0, 0];
    this.nearMisses = this.nearMisses.filter(n => n.frame + NEAR_HOLD <= f); this.nearPending = [];
    this.assists = this.assists.filter(a => a.frame + NEAR_HOLD <= f); this.assistPending = [];
  }
  // the latest frame before now and REWIND_S s before the route arrives at which the route stays clear (clearFrom), else 0
  rewindFrame(): number {
    const pts = this.route?.pts ?? [];
    for (let f = Math.min(this.frame - 1, pts.length - 1 - REWIND_FRAMES); f > 0; f--) if (this.clearFrom(pts[f][0], pts[f][1], f)) return f;
    return 0;
  }
  // the light standing at (x, y) from frame f is at least REWIND_GAP outside every sight for the next REWIND_S s
  clearFrom(x: number, y: number, f: number): boolean {
    for (let k = 0; k <= REWIND_FRAMES; k++) if (this.seenBy(x, y, (f + k) / FPS, REWIND_GAP)) return false;
    return true;
  }
  // the first pass of each live enemy player within NEAR outside its sight edge (this frame is unseen), made while
  // progressing: the light has gained NEAR_GAIN along the route since the last pass noted (or the start), so standing
  // or wandering beside a sight pays nothing (Task 56.4)
  noteNearMisses() {
    if (this.frame <= this.quietUntil) return;
    this.enemies.forEach((e, k) => {
      if (this.nearMisses.some(n => n.k === k) || this.nearPending.some(n => n.k === k) || !e.tr.isAlive(this.t)) return;
      const [ex, ey] = e.tr.at(this.t);
      const d = Math.hypot(this.x - ex, this.y - ey);
      if (d < RC || d >= RC + NEAR) return;
      const along = this.gained();
      if (along < this.lastNearAlong() + NEAR_GAIN) return;
      this.nearPending.push({ k, name: e.name, t: this.t, frame: this.frame, gap: d - RC, along });
    });
  }
  lastNearAlong(): number {
    return Math.max(0, ...this.nearMisses.map(n => n.along), ...this.nearPending.map(n => n.along));
  }
  // a pass counts once the light has stayed unseen NEAR_HOLD frames since, or the level ended unseen; at most NEAR_MAX
  countNearMisses(endedUnseen: boolean) {
    const due = this.nearPending.filter(n => endedUnseen || this.frame - n.frame >= NEAR_HOLD);
    this.nearPending = this.nearPending.filter(n => !due.includes(n));
    for (const n of due) if (this.nearMisses.length < NEAR_MAX) this.nearMisses.push(n);
  }
  // the enemy a ping at (x, y) is on now: the nearest living enemy player whose dot or sight dome holds it, else -1
  enemyAt(x: number, y: number): number {
    let best = -1, bestD = RC;
    this.enemies.forEach((e, k) => {
      if (!e.tr.isAlive(this.t)) return;
      const [ex, ey] = e.tr.at(this.t);
      const d = Math.hypot(ex - x, ey - y);
      if (d <= bestD) { best = k; bestD = d; }
    });
    return best;
  }
  // a phone's ping (by: its number on this level) marks the enemy it is on, or renews his mark; his name, or null
  ping(x: number, y: number, by: number): string | null {
    const k = this.outcome ? -1 : this.enemyAt(x, y);
    if (k < 0) return null;
    const m = this.marks.find(n => n.k === k && !n.used && n.until > this.steps);
    if (m) { m.until = this.steps + MARK_STEPS; if (!m.phones.includes(by)) m.phones.push(by); }
    else this.marks.push({ k, name: this.enemies[k].name, until: this.steps + MARK_STEPS, phones: [by], along: this.gained(), used: false });
    return this.enemies[k].name;
  }
  // the names of the enemies marked now (none once the level ended: its steps stop there)
  markedNow(): string[] {
    if (this.outcome) return [];
    return [...new Set(this.marks.filter(m => m.until > this.steps).map(m => m.name))];
  }
  // the first pass of a marked enemy within ASSIST_NEAR outside his sight edge, made while progressing (this frame is unseen)
  noteAssists() {
    if (this.frame <= this.quietUntil) return;
    for (const m of this.marks) {
      const e = this.enemies[m.k];
      if (m.used || m.until <= this.steps || !e.tr.isAlive(this.t)) continue;
      const [ex, ey] = e.tr.at(this.t);
      if (!(Math.hypot(this.x - ex, this.y - ey) < RC + ASSIST_NEAR) || this.gained() < m.along + NEAR_GAIN) continue;
      m.used = true;
      this.assistPending.push({ k: m.k, name: m.name, t: this.t, frame: this.frame, phones: m.phones.length });
    }
  }
  // an assist counts as a near miss does: once the light stayed unseen NEAR_HOLD frames since, or ended unseen
  countAssists(endedUnseen: boolean) {
    const due = this.assistPending.filter(a => endedUnseen || this.frame - a.frame >= NEAR_HOLD);
    this.assistPending = this.assistPending.filter(a => !due.includes(a));
    for (const a of due) if (this.assists.length < ASSIST_MAX) this.assists.push(a);
  }
  // the units of the level's route the light has gained: its path walked in order, then where it is now (gainAt);
  // standing still or wandering off the way on adds nothing
  gained(): number {
    const marks = routeMarks(this.L, this.walk);
    let [n, best] = this.gainedTo;
    for (; n < this.path.length; n++) best = gainAt(marks, this.path[n][1], this.path[n][2], best);
    this.gainedTo = [n, best];
    return gainAt(marks, this.x, this.y, best);
  }
  // progress 0..1 toward the goal along the level's route
  progress() {
    const length = routeLength(routeMarks(this.L, this.walk));
    return length > 0 ? Math.min(1, this.gained() / length) : 0;
  }
  // a light that never left its start scores nothing; caught or out of time pays for the most of the route it gained,
  // the same either way, so hiding until the time runs out never beats trying (Task 41.2); each counted near miss adds
  // NEAR_POINTS on top (a caught run keeps those counted before it was seen), and each line assist ASSIST_POINTS (Task
  // 61.2). Task 56.4: short of the goal, at most PROGRESS_POINTS + NEAR_MAX * NEAR_POINTS + ASSIST_MAX * ASSIST_POINTS,
  // under REACHED_POINTS, so a level made always outscores one not made.
  score(): number {
    const o = this.outcome;
    if (!o || !this.moved) return 0;
    return this.outcomePoints(o) + NEAR_POINTS * this.nearMisses.length + ASSIST_POINTS * this.assists.length;
  }
  outcomePoints(o: Outcome): number {
    if (o.kind === 'reached') return REACHED_POINTS + Math.round((this.L.dur - o.t) * 20);
    return Math.round(PROGRESS_POINTS * this.progress());
  }
  // a copy that plays on from here on its own (the tracks, walk and field are shared, they never change)
  fork(): Run {
    const r: Run = Object.assign(Object.create(Run.prototype), this);
    r.path = [...this.path]; r.nearMisses = [...this.nearMisses]; r.nearPending = [...this.nearPending];
    r.marks = this.marks.map(m => ({ ...m, phones: [...m.phones] })); r.assists = [...this.assists]; r.assistPending = [...this.assistPending];
    return r;
  }
}

// The route that existed: every level ships because the level search (pipeline/lib.py oracle) found an unseen way
// to the goal, stored as oracle_path, one arrow held for ORACLE_STEP frames per move. Replayed through the engine
// it gives the positions the light passes and its arrival time. tests/parity.test.ts checks that arrival against the pipeline.
export const ORACLE_STEP = 7;   // engine frames per oracle_path move (step_frames in pipeline/lib.py)
export interface Route { pts: Vec[]; arrival: number }

// Task 57.1: the route and its marks are made once per level and walk mask and kept (a level and the mask never change
// once loaded), from the level data alone: no Run plays them, so a Run's score (gained, which reads the marks) never
// replays the route with another Run. The server's replay scores with the same kept marks.
function keptPerLevel<T>(make: (L: LevelData, walk: Walk) => T): (L: LevelData, walk: Walk) => T {
  const kept = new WeakMap<LevelData, WeakMap<Walk, T>>();
  return (L, walk) => {
    let byWalk = kept.get(L);
    if (!byWalk) { byWalk = new WeakMap(); kept.set(L, byWalk); }
    if (!byWalk.has(walk)) byWalk.set(walk, make(L, walk));
    return byWalk.get(walk) as T;
  };
}

// the light's position on every frame (the start first) up to the goal; null when the level has no route
// or the replay does not reach the goal unseen
export function replayRoute(L: LevelData, walk: Walk): Route | null { return keptRoute(L, walk); }
const keptRoute = keptPerLevel(walkRoute);
// oracle_path held as Run.step holds arrows (slide, then seen, then the goal ring, then the time), without a Run
function walkRoute(L: LevelData, walk: Walk): Route | null {
  if (!L.oracle_path?.length) return null;
  const field = goalField(walk, L.goal), enemies = enemyTracks(L);
  let [x, y] = L.start, across: Vec = [0, 0], arrows: Vec = [0, 0], frame = 0;
  const pts: Vec[] = [[x, y]];
  for (const [dx, dy] of L.oracle_path) {
    if (dx !== arrows[0] || dy !== arrows[1]) { arrows = [dx, dy]; across = [0, 0]; }
    for (let k = 0; k < ORACLE_STEP; k++) {
      [x, y, across] = slide(walk, x, y, dx, dy, across, field);
      pts.push([x, y]);
      const t = ++frame / FPS;
      if (seenAmong(enemies, L.towers, x, y, t)) return null;
      if (Math.hypot(x - L.goal[0], y - L.goal[1]) < GOALR) return { pts, arrival: t };
      if (t >= L.dur) return null;
    }
  }
  return null;
}

// Task 41.2: how far the light has got, measured along the route: the route's marks are its point at every oracle
// move and its end (the straight line from the start to the goal, marked as often, on a level with no route that
// replays). Task 56.4: the route is gained in order, never by wandering near a stretch of it far ahead (a route that
// turns back past its start paid a light drifting about there): a point claims the route's length up to a mark, less
// the straight way to that mark, for marks within ROUTE_NEAR of it and at most ROUTE_NEAR on from the best so far.
type Mark = [number, number, number];   // x, y, the route's length from its start to there
const MARK_STEP = SPEED * ORACLE_STEP / FPS;
const routeMarks = keptPerLevel(marksOf);
function marksOf(L: LevelData, walk: Walk): Mark[] {
  const route = replayRoute(L, walk)?.pts.filter((_, f, all) => f % ORACLE_STEP === 0 || f === all.length - 1);
  const pts = route ?? straightMarks(L.start, L.goal);
  let along = 0;
  return pts.map(([x, y], i): Mark => {
    if (i > 0) along += Math.hypot(x - pts[i - 1][0], y - pts[i - 1][1]);
    return [x, y, along];
  });
}
const routeLength = (marks: Mark[]) => marks[marks.length - 1][2];
function straightMarks([sx, sy]: Vec, [gx, gy]: Vec): Vec[] {
  const n = Math.max(1, Math.ceil(Math.hypot(gx - sx, gy - sy) / MARK_STEP));
  return Array.from({ length: n + 1 }, (_, k): Vec => [sx + (gx - sx) * k / n, sy + (gy - sy) * k / n]);
}
function gainAt(marks: Mark[], x: number, y: number, best: number): number {
  const reach = best + ROUTE_NEAR;
  let gain = best;
  for (const [mx, my, along] of marks) {
    if (along > reach) break;
    const d = Math.hypot(x - mx, y - my);
    if (d <= ROUTE_NEAR) gain = Math.max(gain, along - d);
  }
  return gain;
}

// The hold player (pipeline/lib.py hold() is the twin): one of the 8 arrows held for t seconds, then another of the 8
// until the level ends, for every t in HOLD_STEP steps shorter than the level. The hold rate is the share of these
// plans that reach the goal unseen.
export const HOLD_STEP = 0.5;
export const HOLD_DIRS: Vec[] = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];

export function holdSwitches(dur: number): number[] {
  const out: number[] = [];
  for (let k = 1; k * HOLD_STEP < dur; k++) out.push(Math.round(k * HOLD_STEP * FPS));
  return out;
}

function holdOn(r: Run, [dx, dy]: Vec): boolean {
  while (!r.outcome) r.step(dx, dy);
  return r.outcome.kind === 'reached';
}

export function holdRate(L: LevelData, walk: Walk): { n: number; wins: number; rate: number } {
  const switches = holdSwitches(Math.floor(L.dur * FPS) / FPS);
  let n = 0, wins = 0;
  for (const first of HOLD_DIRS) {
    const r = new Run(L, walk);
    for (const s of switches) {
      while (!r.outcome && r.frame < s) r.step(first[0], first[1]);
      for (const then of HOLD_DIRS) {
        if (then === first) continue;
        n++;
        if (r.outcome ? r.outcome.kind === 'reached' : holdOn(r.fork(), then)) wins++;
      }
    }
  }
  return { n, wins, rate: Math.round(wins / Math.max(1, n) * 1000) / 1000 };
}
