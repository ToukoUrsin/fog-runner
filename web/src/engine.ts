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

type Vec = [number, number];
const C45 = Math.SQRT1_2;

// Where one frame of movement takes the light from (x, y) with arrows (dx, dy). pipeline/lib.py move() is the same rule.
// The straight step; if a wall blocks it, the same step turned 45° toward the side with more open floor, then the other turn;
// then the arrow's axis parts; then, when one side is clearly more open, the axis parts of that turn (so a single arrow
// climbs a 45° staircase of walk cells); else the light stays.
export function slide(walk: Walk, x: number, y: number, dx: number, dy: number): Vec {
  const n = Math.hypot(dx, dy);
  if (n === 0) return [x, y];
  const st = SPEED / FPS, hx = dx / n, hy = dy / n;
  const a: Vec = [hx * C45 - hy * C45, hx * C45 + hy * C45], b: Vec = [hx * C45 + hy * C45, -hx * C45 + hy * C45];
  const ga = openFloor(walk, x, y, [-hy, hx]), gb = openFloor(walk, x, y, [hy, -hx]);
  const [t1, t2] = gb > ga ? [b, a] : [a, b];
  const tries: Vec[] = [[hx, hy], t1, t2, [hx, 0], [0, hy]];
  if (ga !== gb) tries.push([t1[0], 0], [0, t1[1]]);
  for (const [ux, uy] of tries) {
    if (ux === 0 && uy === 0) continue;
    if (walk.ok(x + ux * st, y + uy * st)) return [x + ux * st, y + uy * st];
  }
  return [x, y];
}
// how many steps in a row are walkable from (x, y) along unit direction d, up to LOOK
function openFloor(walk: Walk, x: number, y: number, d: Vec): number {
  const st = SPEED / FPS;
  let k = 0;
  while (k < LOOK && walk.ok(x + d[0] * st * (k + 1), y + d[1] * st * (k + 1))) k++;
  return k;
}

export type Outcome = { kind: 'reached'; t: number } | { kind: 'caught'; t: number; by: string; x: number; y: number } | { kind: 'time'; t: number };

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
  best: number;        // closest distance to the goal so far
  moved = false;       // the light ever left its start
  L: LevelData;
  walk: Walk;
  constructor(L: LevelData, walk: Walk) {
    this.L = L; this.walk = walk;
    this.x = L.start[0]; this.y = L.start[1];
    this.tracks = L.players.map(p => new Track(p));
    this.enemies = []; this.allies = [];
    L.players.forEach((p, i) => {
      if (p.team === 'enemy') this.enemies.push({ tr: this.tracks[i], name: p.name });
      else this.allies.push({ tr: this.tracks[i], name: p.name, fan: p.fan });
    });
    this.towers = L.towers;
    this.best = this.goalDist();
    this.path.push([0, this.x, this.y]);
  }
  goalDist() { return Math.hypot(this.x - this.L.goal[0], this.y - this.L.goal[1]); }
  enemyTowersAt(t: number) { return this.towers.filter(w => w.team === 'enemy' && (w.falls === null || w.falls > t)); }
  // who sees point (x,y) at time t, or null
  seenBy(x: number, y: number, t: number): string | null {
    for (const e of this.enemies) {
      if (!e.tr.isAlive(t)) continue;
      const [ex, ey] = e.tr.at(t);
      if (Number.isNaN(ex)) continue;
      if (Math.hypot(x - ex, y - ey) < RC) return e.name;
    }
    for (const w of this.enemyTowersAt(t)) if (Math.hypot(x - w.x, y - w.y) < RT) return 'tower';
    return null;
  }
  // one fixed step of 1/FPS s; dx, dy in {-1,0,1} (arrow keys)
  step(dx: number, dy: number) {
    if (this.outcome) return;
    const [nx, ny] = slide(this.walk, this.x, this.y, dx, dy);
    if (nx !== this.x || ny !== this.y) this.moved = true;
    this.x = nx; this.y = ny;
    this.frame++;
    this.t = this.frame / FPS;
    if (this.frame % 3 === 0) this.path.push([this.t, this.x, this.y]);
    this.best = Math.min(this.best, this.goalDist());
    const by = this.seenBy(this.x, this.y, this.t);
    if (by) { this.outcome = { kind: 'caught', t: this.t, by, x: this.x, y: this.y }; return; }
    if (this.goalDist() < GOALR) { this.outcome = { kind: 'reached', t: this.t }; return; }
    if (this.t >= this.L.dur) this.outcome = { kind: 'time', t: this.t };
  }
  // progress 0..1 toward the goal from the start
  progress() {
    const d0 = Math.hypot(this.L.start[0] - this.L.goal[0], this.L.start[1] - this.L.goal[1]);
    return Math.max(0, Math.min(1, 1 - this.best / d0));
  }
  // a light that never left its start scores nothing; caught or out of time pays for the closest it got
  score(): number {
    const o = this.outcome;
    if (!o || !this.moved) return 0;
    if (o.kind === 'reached') return 1000 + Math.round((this.L.dur - o.t) * 20);
    return Math.round(600 * this.progress());
  }
}
