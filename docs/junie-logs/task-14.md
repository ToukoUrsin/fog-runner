# Junie log, task-14

Junie (the CLI build, connected to JetBrains Air through Air's agent protocol) with Claude Opus 5.5, run as a task in JetBrains Air on this repo. Transcript as Air's session stores it, local paths shortened.

# Session transcript

## User

Do Task 14 in docs/junie-tasks.md (the last section). Follow .junie/AGENTS.md. node_modules and web/public/data (level files, not in git; never commit them) are present. Do not run npm install, pip, builds or tests on this machine; list the commands to run at the end. Commit after each working step and when done.

### Searched ^#+

```text
docs/junie-tasks.md [1—3]
docs/junie-tasks.md [1—5]
docs/junie-tasks.md [11—15]
docs/junie-tasks.md [14—18]
docs/junie-tasks.md [20—24]
docs/junie-tasks.md [27—31]
docs/junie-tasks.md [41—45]
docs/junie-tasks.md [49—53]
docs/junie-tasks.md [56—60]
docs/junie-tasks.md [59—63]
docs/junie-tasks.md [67—71]
docs/junie-tasks.md [78—82]
docs/junie-tasks.md [89—93]
docs/junie-tasks.md [98—102]
docs/junie-tasks.md [107—111]
```

### Read docs/junie-tasks.md

### Ran cat .junie/AGENTS.md; git log --oneline | head -5; git status --short | head; ls scripts web web/src web/public web/public/data | head -80; wc -l web/src/*.ts pipeline/*.py scripts/*; cat package.json

```text
# Fog Runner — guidelines for Junie

Project: an arcade game for a Cloud9 fan booth. The player is one small light on a top-down map of a five-a-side arena game and must reach a goal while the real players of a real Cloud9 Kia game move around them, replayed from GRID position data. Enemy players and towers see a fixed radius; being seen ends the run. Three levels per session, then initials and today's top 10. Arrow keys or a gamepad.

Layout
- pipeline/ (Python 3, numpy/scipy): turns GRID series files into levels. Runs on a remote machine, never needs to run locally.
- web/src/engine.ts: the rules (pure, no DOM). render.ts draws on one 1920x1080 canvas. audio.ts is WebAudio synthesis only. main.ts is the booth state machine.
- server/server.mjs: plain Node http server (no dependencies) that serves web/dist and the daily scoreboard at /api/scores.
- tests/: vitest unit tests (tests/*.test.ts), Playwright booth tests (tests/e2e).

Rules
- TypeScript strict, no framework, no runtime dependencies. Node 20+ built-ins only on the server.
- GRID data and anything derived from it (pipeline/out, web/public/data) are never committed (licence). Tests that need level data skip cleanly when it is absent.
- Original art only: no Riot names, champion art, icons or logos anywhere in the game.
- Booth first: arrow keys or a gamepad only, readable from two metres, every screen leads back to the attract loop without a key press.
- Do not run npm install, builds or tests on this machine. Write the code and the tests; say which commands to run (they run on a remote sandbox).
- Keep functions small and named plainly. No dead code, no console debugging left behind.
67dcd02 Task 14 for Junie in JetBrains Air: a whole run under three minutes
11a208b Merge Task 13 (Junie): input queue, labels, phone HUD, service worker
2df76d1 booth.spec: the levels are over on the final or the initials screen (final can be one slow frame at 30x in slab)
7570eb2 booth e2e: play levels by the screen shown, not a level count (at 30x a queued arrow can land after a screen moved on by itself)
72af03d offline e2e: the test build never registers the worker; add __fog.offline() so the offline tests start it as the public build does
scripts:
booth.mjs
film.mjs
film.sh
measure.py
shots.mjs
shots.sh
stuck.mjs

web:
board.html
index.html
public
src
sw.js
tsconfig.json
vite.config.ts

web/public:
data
fonts

web/public/data:
index.json
levels
map.png
walk.bin

web/src:
audio.ts
board.ts
bump.ts
daily.ts
engine.ts
hud.ts
labels.ts
lesson.ts
main.ts
offline.ts
pad.ts
presses.ts
record.ts
render.ts
route.ts
scores.ts
slabgeo.ts
slab.ts
touch.ts
vite-env.d.ts
walls.ts
    77 web/src/audio.ts
   102 web/src/board.ts
    23 web/src/bump.ts
    26 web/src/daily.ts
   214 web/src/engine.ts
    23 web/src/hud.ts
    55 web/src/labels.ts
    98 web/src/lesson.ts
   797 web/src/main.ts
    16 web/src/offline.ts
    35 web/src/pad.ts
    20 web/src/presses.ts
    51 web/src/record.ts
   362 web/src/render.ts
    21 web/src/route.ts
    98 web/src/scores.ts
   191 web/src/slabgeo.ts
   347 web/src/slab.ts
    29 web/src/touch.ts
     1 web/src/vite-env.d.ts
   145 web/src/walls.ts
    97 pipeline/extract.py
    55 pipeline/footprints.py
   301 pipeline/levels.py
   302 pipeline/lib.py
    95 pipeline/publish.py
     8 scripts/booth.mjs
    52 scripts/film.mjs
    14 scripts/film.sh
    39 scripts/measure.py
    58 scripts/shots.mjs
     9 scripts/shots.sh
    76 scripts/stuck.mjs
  3837 total
{
  "name": "fog-runner",
  "private": true,
  "version": "0.1.0",
  "type": "module",
  "license": "MIT",
  "engines": {
    "node": ">=22.18"
  },
  "scripts": {
    "dev": "vite web",
    "build": "vite build web",
    "build:test": "VITE_TEST=1 vite build web --outDir dist-test",
    "start": "node server/server.mjs",
    "booth": "npm run build && node scripts/booth.mjs",
    "test": "vitest run",
    "typecheck": "tsc -p web/tsconfig.json",
    "e2e": "playwright test"
  },
  "devDependencies": {
    "@playwright/test": "^1.48.0",
    "@types/node": "^22.9.0",
    "typescript": "^5.6.0",
    "vite": "^5.4.0",
    "vitest": "^2.1.0"
  },
  "dependencies": {
    "@types/three": "^0.171.0",
    "three": "^0.171.0"
  }
}
```

```text
The command ran successfully, showing the project's agent guidelines, recent git history, working tree status, file listings, line counts, and package configuration.
```

### Ran cat scripts/measure.py scripts/stuck.mjs web/src/daily.ts web/src/engine.ts numbers.json; cat web/public/data/index.json | head -c 1500; echo; ls web/public/data/levels | head; ls web/public/data/levels | wc -l

```text
#!/usr/bin/env python3
"""Every number the README, the Devpost text and the film may state, measured from this checkout's data.
usage: python3 scripts/measure.py [DATA_DIR] > numbers.json   (DATA_DIR = web/public/data by default)"""
import json, pathlib, subprocess, sys
from statistics import median

ROOT = pathlib.Path(__file__).resolve().parents[1]
data = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "web/public/data"
out = ROOT / "pipeline/out"
ix = json.loads((data / "index.json").read_text())
levels = [json.loads((data / "levels" / (l["id"] + ".json")).read_text()) for l in ix["levels"]]
feat = json.loads((data / "levels" / (ix["featured"] + ".json")).read_text())
foot = json.loads((out / "foot_stats.json").read_text())
search = json.loads((out / "levels_numbers.json").read_text())
tiers = {}
for l in ix["levels"]:
    tiers[str(l["tier"])] = tiers.get(str(l["tier"]), 0) + 1
def rate(k): return [l["stats"][k]["rate"] for l in levels if l["stats"].get(k)]
series = sorted({l["series"] for l in levels} | {feat["series"]})
fan_death = next((e for e in feat["events"] if e["kind"] == "death" and e["text"].startswith(feat["fan"] + " ")), None)
commit = subprocess.run(["git", "-C", str(ROOT), "rev-parse", "--short", "HEAD"], capture_output=True, text=True).stdout.strip()
print(json.dumps({
    "commit": commit,
    "grid": {"lol_series": foot["series"], "lol_games": foot["games"], "position_samples": foot["position_samples"],
             "c9_games_searched": search["n_games"], "moments_considered": search["n_candidates"],
             "moments_simulated": search["n_scanned"], "finalists": search["n_final"]},
    "levels": {"shipped": len(levels), "featured": ix["featured"],
               "playable": len(levels) + (0 if ix["featured"] in {l["id"] for l in ix["levels"]} else 1), "by_tier": tiers, "series": len(series),
               "with_oracle_route": sum(1 for l in levels if l.get("oracle_path")) + (1 if feat.get("oracle_path") else 0),
               "oracle_exact_start": sum(1 for l in levels if l["stats"]["oracle"]["exact_start"]) + (1 if feat["stats"]["oracle"]["exact_start"] else 0),
               "casual_bot_win_rate_median": round(median(rate("casual")), 3),
               "random_bot_win_rate_median": round(median(rate("random")), 3),
               "players_per_level": 10, "run_levels": 3, "level_seconds_max": max(l["dur"] for l in levels)},
    "featured": {"id": feat["id"], "teams": feat["teams"], "game": feat["game"], "date": feat["date"], "event": feat["event"],
                 "fan": feat["fan"], "clock_start": feat["clock_start"], "caught": fan_death and fan_death["clock"],
                 "caught_text": fan_death and fan_death["text"], "winner": feat["winner"], "game_end": feat["game_end"],
                 "oracle_arrival_s": feat["stats"]["oracle"]["arrival_s"], "casual": feat["stats"]["casual"],
                 "sharp": feat["stats"]["sharp"], "random": feat["stats"]["random"]},
}, indent=1))
// Where does the light stick? For walkable points around every shipped level and all 8 arrow headings, hold the arrow
// for HOLD frames through engine.ts slide() and count stalls: STALL+ frames in a row without moving, at a spot where open
// floor lies ahead (within 90 degrees of the heading) and can be reached around the obstacle within REACH walk cells.
// A head-on stop at a long wall has nothing reachable ahead, so it is not a stall.
// usage: node scripts/stuck.mjs [web/public/data]   (Node 22.18+, which strips the types of engine.ts)
import fs from 'node:fs';
import path from 'node:path';
import { slide, Walk, NWC, WC } from '../web/src/engine.ts';

const HOLD = 60, STALL = 10, REACH = 3;
const GRID = 400;          // map units between sample points
const PAD = 1000;          // sample box around the level's start, goal and real path
const MAX_POINTS = 300;    // per level
const HEADINGS = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];

const dir = process.argv[2] ?? path.join('web', 'public', 'data');
if (!fs.existsSync(path.join(dir, 'index.json'))) {
  console.log(`no level data in ${dir}: nothing to measure`);
  process.exit(0);
}
const walk = new Walk(new Uint8Array(fs.readFileSync(path.join(dir, 'walk.bin'))));
const index = JSON.parse(fs.readFileSync(path.join(dir, 'index.json'), 'utf8'));

// walkable sample points in the box around the level's start, goal and the real player's path, evenly thinned
function samples(L) {
  const pts = [L.start, L.goal, ...L.fan_path.map(p => [p[1], p[2]])];
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
  const out = [];
  for (let x = Math.min(...xs) - PAD; x <= Math.max(...xs) + PAD; x += GRID) {
    for (let y = Math.min(...ys) - PAD; y <= Math.max(...ys) + PAD; y += GRID) if (walk.ok(x, y)) out.push([x, y]);
  }
  const every = Math.max(1, Math.ceil(out.length / MAX_POINTS));
  return out.filter((_, i) => i % every === 0);
}

// open floor ahead: a walk cell at least one cell further along h, reached over open cells (4-connected) without
// leaving the REACH-cell box around the light
function floorAhead(x, y, h) {
  const i0 = Math.floor(x / WC), j0 = Math.floor(y / WC);
  const seen = new Set([i0 * NWC + j0]), queue = [[i0, j0]];
  while (queue.length) {
    const [i, j] = queue.shift();
    if (((i + 0.5) * WC - x) * h[0] + ((j + 0.5) * WC - y) * h[1] >= WC) return true;
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const ni = i + a, nj = j + b;
      if (Math.abs(ni - i0) > REACH || Math.abs(nj - j0) > REACH || seen.has(ni * NWC + nj)) continue;
      if (!walk.ok((ni + 0.5) * WC, (nj + 0.5) * WC)) continue;
      seen.add(ni * NWC + nj); queue.push([ni, nj]);
    }
  }
  return false;
}

// 1 if holding (dx, dy) from (x, y) stalls where it should not, else 0
function stallsOnce(x, y, dx, dy) {
  const n = Math.hypot(dx, dy), h = [dx / n, dy / n];
  let still = 0;
  for (let f = 0; f < HOLD; f++) {
    const [nx, ny] = slide(walk, x, y, dx, dy);
    still = nx === x && ny === y ? still + 1 : 0;
    x = nx; y = ny;
    if (still >= STALL) return floorAhead(x, y, h) ? 1 : 0;
  }
  return 0;
}

let holds = 0, stalls = 0;
for (const { id } of index.levels) {
  const L = JSON.parse(fs.readFileSync(path.join(dir, 'levels', `${id}.json`), 'utf8'));
  const pts = samples(L);
  let s = 0;
  for (const [x, y] of pts) for (const [dx, dy] of HEADINGS) s += stallsOnce(x, y, dx, dy);
  holds += pts.length * HEADINGS.length; stalls += s;
  console.log(`${id.padEnd(40)} points ${String(pts.length).padStart(4)}  holds ${String(pts.length * HEADINGS.length).padStart(5)}  stalls ${s}`);
}
console.log(`${'total'.padEnd(40)} holds ${String(holds).padStart(5)}  stalls ${stalls}`);
// Everyone plays the same three levels on the same day, so today's board is a fair race:
// a rookie level and a pro level drawn from the date, then the real moment.
// The game picks them here and server/server.mjs imports this file as it is (Node type stripping) to refuse
// runs on other levels: types only, no TypeScript-only syntax and no imports.

export const LEVELS_PER_RUN = 3;

export type DailyEntry = { id: string; tier: number };

// the board's day: UTC, the same on the server and on every booth screen
export function today(): string { return new Date().toISOString().slice(0, 10); }

function daySeed(day: string) { let h = 2166136261; for (const c of day) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; }

export function pickLevels(levels: DailyEntry[], featured: string | null, day: string): string[] {
  const out: string[] = [];
  let s = daySeed(day);
  for (let tier = 1; tier <= LEVELS_PER_RUN; tier++) {
    if (tier === LEVELS_PER_RUN && featured) { out.push(featured); break; }
    const pool = levels.filter(l => l.tier === tier);
    const p = pool.length ? pool : levels;
    s = Math.imul(s ^ (s >>> 15), 2246822519) >>> 0;
    out.push(p[s % p.length].id);
  }
  return out;
}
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
export const AROUND = 18;      // steps looked across, on each side, for a way past a small wall blob (about 2 walk cells)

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
const ST = SPEED / FPS;

// Where one frame of movement takes the light from (x, y) with arrows (dx, dy). pipeline/lib.py move() is the same rule.
// The straight step; if a wall blocks it, the same step turned 45° toward the side with more open floor, then the other turn;
// then the arrow's axis parts; then, when one side is clearly more open, the axis parts of that turn (so a single arrow
// climbs a 45° staircase of walk cells). When all of that is blocked (head-on into a small blob, where both sides look
// equally open), the step across toward the side whose way around is nearer (aroundSide), then that step's axis parts;
// a long wall has no way around within reach, so the light stays. Stateless: the side stepped toward only gets nearer,
// so the choice holds frame after frame. One step a frame at most, never onto a blocked cell.
export function slide(walk: Walk, x: number, y: number, dx: number, dy: number): Vec {
  const n = Math.hypot(dx, dy);
  if (n === 0) return [x, y];
  const h: Vec = [dx / n, dy / n];
  const moved = firstOpen(walk, x, y, [h, ...wallTries(walk, x, y, h)]);
  if (moved) return moved;
  const s = aroundSide(walk, x, y, h);
  if (!s) return [x, y];
  const across: Vec = [-s * h[1], s * h[0]];
  return firstOpen(walk, x, y, [across, [across[0], 0], [0, across[1]]]) ?? [x, y];
}
// the first of the unit directions whose step lands on open floor
function firstOpen(walk: Walk, x: number, y: number, tries: Vec[]): Vec | null {
  for (const [ux, uy] of tries) {
    if (ux === 0 && uy === 0) continue;
    if (walk.ok(x + ux * ST, y + uy * ST)) return [x + ux * ST, y + uy * ST];
  }
  return null;
}
// a wall in the way: the turns toward the more open side first, then the axis parts
function wallTries(walk: Walk, x: number, y: number, h: Vec): Vec[] {
  const [hx, hy] = h;
  const a: Vec = [hx * C45 - hy * C45, hx * C45 + hy * C45], b: Vec = [hx * C45 + hy * C45, -hx * C45 + hy * C45];
  const ga = openFloor(walk, x, y, [-hy, hx]), gb = openFloor(walk, x, y, [hy, -hx]);
  const [t1, t2] = gb > ga ? [b, a] : [a, b];
  const tries: Vec[] = [t1, t2, [hx, 0], [0, hy]];
  if (ga !== gb) tries.push([t1[0], 0], [0, t1[1]]);
  return tries;
}
// the side (1 left, -1 right) whose way around is nearer: the first point straight across, over open floor, from where
// the step along h is open, at most AROUND steps away; 0 if neither side has one; the left side wins a tie
function aroundSide(walk: Walk, x: number, y: number, h: Vec): number {
  let best = AROUND + 1, side = 0;
  for (const s of [1, -1]) {
    const k = stepsAround(walk, x, y, h, [-s * h[1], s * h[0]], best - 1);
    if (k < best) { best = k; side = s; }
  }
  return side;
}
// steps along d (1..most) to the first point from where the step along h is open; most + 1 if none or d hits a wall first
function stepsAround(walk: Walk, x: number, y: number, h: Vec, d: Vec, most: number): number {
  for (let k = 1; k <= most; k++) {
    const qx = x + d[0] * ST * k, qy = y + d[1] * ST * k;
    if (!walk.ok(qx, qy)) break;
    if (walk.ok(qx + h[0] * ST, qy + h[1] * ST)) return k;
  }
  return most + 1;
}
// how many steps in a row are walkable from (x, y) along unit direction d, up to LOOK
function openFloor(walk: Walk, x: number, y: number, d: Vec): number {
  let k = 0;
  while (k < LOOK && walk.ok(x + d[0] * ST * (k + 1), y + d[1] * ST * (k + 1))) k++;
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
  blocked = false;     // this frame an arrow was held and the light could not move at all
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
    const still = nx === this.x && ny === this.y;
    if (!still) this.moved = true;
    this.blocked = still && (dx !== 0 || dy !== 0);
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
{
 "commit": "607fc93",
 "grid": {
  "lol_series": 745,
  "lol_games": 1741,
  "position_samples": 9299735,
  "c9_games_searched": 142,
  "moments_considered": 2458,
  "moments_simulated": 2121,
  "finalists": 173
 },
 "levels": {
  "shipped": 129,
  "featured": "2825047-g5-2831-loki-pit",
  "playable": 130,
  "by_tier": {
   "2": 40,
   "1": 40,
   "3": 49
  },
  "series": 41,
  "with_oracle_route": 130,
  "oracle_exact_start": 130,
  "casual_bot_win_rate_median": 0.395,
  "random_bot_win_rate_median": 0.098,
  "players_per_level": 10,
  "run_levels": 3,
  "level_seconds_max": 60
 },
 "featured": {
  "id": "2825047-g5-2831-loki-pit",
  "teams": "100 Thieves vs Cloud9 Kia",
  "game": 5,
  "date": "2025-09-05",
  "event": "LTA North - Split 3 2025",
  "fan": "Loki",
  "clock_start": "28:31",
  "caught": "29:29",
  "caught_text": "Loki caught by Quid, River, FBI, Eyla",
  "winner": "100 Thieves",
  "game_end": "30:28",
  "oracle_arrival_s": 20.366666666666667,
  "casual": {
   "n": 400,
   "wins": 111,
   "rate": 0.278,
   "wilson95": [
    0.236,
    0.323
   ],
   "median_time_s": 22.033333333333303
  },
  "sharp": {
   "n": 200,
   "wins": 50,
   "rate": 0.25,
   "wilson95": [
    0.195,
    0.314
   ],
   "median_time_s": 19.533333333333303
  },
  "random": {
   "n": 400,
   "wins": 20,
   "rate": 0.05,
   "wilson95": [
    0.033,
    0.076
   ],
   "median_time_s": 43.76666666666665
  }
 }
}
{
 "levels": [
  {
   "id": "2754509-g1-3906-loki-home",
   "tier": 2,
   "title": "Cloud9 Kia vs FlyQuest G1 39:06",
   "casual": 0.487,
   "kind": "catch",
   "series": "2754509"
  },
  {
   "id": "2825047-g3-3011-vulcan-home",
   "tier": 2,
   "title": "100 Thieves vs Cloud9 Kia G3 30:11",
   "casual": 0.375,
   "kind": "catch",
   "series": "2825047"
  },
  {
   "id": "2842357-g5-2123-vulcan-home",
   "tier": 2,
   "title": "Cloud9 Kia vs Shopify Rebellion G5 21:23",
   "casual": 0.422,
cat: write error: Broken pipe
   "kind": "catch",
   "series": "2842357"
  },
  {
   "id": "2911104-g1-2337-blaber-pit",
   "tier": 2,
   "title": "Cloud9 Kia vs LYON G1 23:37",
   "casual": 0.355,
   "kind": "catch",
   "series": "2911104"
  },
  {
   "id": "2953533-g2-2652-thanatos-pit",
   "tier": 2,
   "title": "Cloud9 Kia vs FlyQuest G2 26:52",
   "casual": 0.487,
   "kind": "catch",
   "series": "2953533"
  },
  {
   "id": "2964609-g2-3301-tactical-home",
   "tier": 2,
   "title": "Cloud9 Kia vs LYON G2 33:01",
   "casual": 0.468,
   "kind": "catch",
   "series": "2964609"
  },
  {
   "id": "2796218-g2-1959-blaber-home",
   "tier": 1,
   "title": "FlyQuest vs Cloud9 Kia G2 19:59",
   "casual": 0.585,
   "kind": "catch",
   "series": "2796218"
  },
  {
   "id": "2796222-g5-3941-thanatos-home",
   "tier": 1,
   "title": "Cloud9 Kia vs FlyQuest G5 39:41",
   "casual": 0.63,
   "kind": "catch",
   "series": "2796222"
  },
  {
   "id": "2825044-g2-2400-blaber-pit",
   "tier": 1,
   "title": "Cloud9 Kia vs Disguised G2
2754509-g1-3906-loki-home.json
2754510-g1-2036-zven-pit.json
2754510-g1-2527-thanatos-home.json
2764759-g1-3227-vulcan-home.json
2764759-g3-2820-thanatos-pit.json
2764759-g3-3130-loki-pit.json
2783608-g1-1841-loki-home.json
2783610-g1-2651-blaber-pit.json
2796171-g2-2345-loki-pit.json
2796178-g1-2659-loki-pit.json
131
```

```text
The shell command ran successfully, printing the contents of several scripts, source files, and a data index, and listing 131 level files in the data directory.
```

### Read web/src/engine.ts

### Ran cat scripts/measure.py; echo ----; cat scripts/stuck.mjs; echo ----; cat web/src/daily.ts

```text
#!/usr/bin/env python3
"""Every number the README, the Devpost text and the film may state, measured from this checkout's data.
usage: python3 scripts/measure.py [DATA_DIR] > numbers.json   (DATA_DIR = web/public/data by default)"""
import json, pathlib, subprocess, sys
from statistics import median

ROOT = pathlib.Path(__file__).resolve().parents[1]
data = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "web/public/data"
out = ROOT / "pipeline/out"
ix = json.loads((data / "index.json").read_text())
levels = [json.loads((data / "levels" / (l["id"] + ".json")).read_text()) for l in ix["levels"]]
feat = json.loads((data / "levels" / (ix["featured"] + ".json")).read_text())
foot = json.loads((out / "foot_stats.json").read_text())
search = json.loads((out / "levels_numbers.json").read_text())
tiers = {}
for l in ix["levels"]:
    tiers[str(l["tier"])] = tiers.get(str(l["tier"]), 0) + 1
def rate(k): return [l["stats"][k]["rate"] for l in levels if l["stats"].get(k)]
series = sorted({l["series"] for l in levels} | {feat["series"]})
fan_death = next((e for e in feat["events"] if e["kind"] == "death" and e["text"].startswith(feat["fan"] + " ")), None)
commit = subprocess.run(["git", "-C", str(ROOT), "rev-parse", "--short", "HEAD"], capture_output=True, text=True).stdout.strip()
print(json.dumps({
    "commit": commit,
    "grid": {"lol_series": foot["series"], "lol_games": foot["games"], "position_samples": foot["position_samples"],
             "c9_games_searched": search["n_games"], "moments_considered": search["n_candidates"],
             "moments_simulated": search["n_scanned"], "finalists": search["n_final"]},
    "levels": {"shipped": len(levels), "featured": ix["featured"],
               "playable": len(levels) + (0 if ix["featured"] in {l["id"] for l in ix["levels"]} else 1), "by_tier": tiers, "series": len(series),
               "with_oracle_route": sum(1 for l in levels if l.get("oracle_path")) + (1 if feat.get("oracle_path") else 0),
               "oracle_exact_start": sum(1 for l in levels if l["stats"]["oracle"]["exact_start"]) + (1 if feat["stats"]["oracle"]["exact_start"] else 0),
               "casual_bot_win_rate_median": round(median(rate("casual")), 3),
               "random_bot_win_rate_median": round(median(rate("random")), 3),
               "players_per_level": 10, "run_levels": 3, "level_seconds_max": max(l["dur"] for l in levels)},
    "featured": {"id": feat["id"], "teams": feat["teams"], "game": feat["game"], "date": feat["date"], "event": feat["event"],
                 "fan": feat["fan"], "clock_start": feat["clock_start"], "caught": fan_death and fan_death["clock"],
                 "caught_text": fan_death and fan_death["text"], "winner": feat["winner"], "game_end": feat["game_end"],
                 "oracle_arrival_s": feat["stats"]["oracle"]["arrival_s"], "casual": feat["stats"]["casual"],
                 "sharp": feat["stats"]["sharp"], "random": feat["stats"]["random"]},
}, indent=1))
----
// Where does the light stick? For walkable points around every shipped level and all 8 arrow headings, hold the arrow
// for HOLD frames through engine.ts slide() and count stalls: STALL+ frames in a row without moving, at a spot where open
// floor lies ahead (within 90 degrees of the heading) and can be reached around the obstacle within REACH walk cells.
// A head-on stop at a long wall has nothing reachable ahead, so it is not a stall.
// usage: node scripts/stuck.mjs [web/public/data]   (Node 22.18+, which strips the types of engine.ts)
import fs from 'node:fs';
import path from 'node:path';
import { slide, Walk, NWC, WC } from '../web/src/engine.ts';

const HOLD = 60, STALL = 10, REACH = 3;
const GRID = 400;          // map units between sample points
const PAD = 1000;          // sample box around the level's start, goal and real path
const MAX_POINTS = 300;    // per level
const HEADINGS = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];

const dir = process.argv[2] ?? path.join('web', 'public', 'data');
if (!fs.existsSync(path.join(dir, 'index.json'))) {
  console.log(`no level data in ${dir}: nothing to measure`);
  process.exit(0);
}
const walk = new Walk(new Uint8Array(fs.readFileSync(path.join(dir, 'walk.bin'))));
const index = JSON.parse(fs.readFileSync(path.join(dir, 'index.json'), 'utf8'));

// walkable sample points in the box around the level's start, goal and the real player's path, evenly thinned
function samples(L) {
  const pts = [L.start, L.goal, ...L.fan_path.map(p => [p[1], p[2]])];
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
  const out = [];
  for (let x = Math.min(...xs) - PAD; x <= Math.max(...xs) + PAD; x += GRID) {
    for (let y = Math.min(...ys) - PAD; y <= Math.max(...ys) + PAD; y += GRID) if (walk.ok(x, y)) out.push([x, y]);
  }
  const every = Math.max(1, Math.ceil(out.length / MAX_POINTS));
  return out.filter((_, i) => i % every === 0);
}

// open floor ahead: a walk cell at least one cell further along h, reached over open cells (4-connected) without
// leaving the REACH-cell box around the light
function floorAhead(x, y, h) {
  const i0 = Math.floor(x / WC), j0 = Math.floor(y / WC);
  const seen = new Set([i0 * NWC + j0]), queue = [[i0, j0]];
  while (queue.length) {
    const [i, j] = queue.shift();
    if (((i + 0.5) * WC - x) * h[0] + ((j + 0.5) * WC - y) * h[1] >= WC) return true;
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const ni = i + a, nj = j + b;
      if (Math.abs(ni - i0) > REACH || Math.abs(nj - j0) > REACH || seen.has(ni * NWC + nj)) continue;
      if (!walk.ok((ni + 0.5) * WC, (nj + 0.5) * WC)) continue;
      seen.add(ni * NWC + nj); queue.push([ni, nj]);
    }
  }
  return false;
}

// 1 if holding (dx, dy) from (x, y) stalls where it should not, else 0
function stallsOnce(x, y, dx, dy) {
  const n = Math.hypot(dx, dy), h = [dx / n, dy / n];
  let still = 0;
  for (let f = 0; f < HOLD; f++) {
    const [nx, ny] = slide(walk, x, y, dx, dy);
    still = nx === x && ny === y ? still + 1 : 0;
    x = nx; y = ny;
    if (still >= STALL) return floorAhead(x, y, h) ? 1 : 0;
  }
  return 0;
}

let holds = 0, stalls = 0;
for (const { id } of index.levels) {
  const L = JSON.parse(fs.readFileSync(path.join(dir, 'levels', `${id}.json`), 'utf8'));
  const pts = samples(L);
  let s = 0;
  for (const [x, y] of pts) for (const [dx, dy] of HEADINGS) s += stallsOnce(x, y, dx, dy);
  holds += pts.length * HEADINGS.length; stalls += s;
  console.log(`${id.padEnd(40)} points ${String(pts.length).padStart(4)}  holds ${String(pts.length * HEADINGS.length).padStart(5)}  stalls ${s}`);
}
console.log(`${'total'.padEnd(40)} holds ${String(holds).padStart(5)}  stalls ${stalls}`);
----
// Everyone plays the same three levels on the same day, so today's board is a fair race:
// a rookie level and a pro level drawn from the date, then the real moment.
// The game picks them here and server/server.mjs imports this file as it is (Node type stripping) to refuse
// runs on other levels: types only, no TypeScript-only syntax and no imports.

export const LEVELS_PER_RUN = 3;

export type DailyEntry = { id: string; tier: number };

// the board's day: UTC, the same on the server and on every booth screen
export function today(): string { return new Date().toISOString().slice(0, 10); }

function daySeed(day: string) { let h = 2166136261; for (const c of day) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; }

export function pickLevels(levels: DailyEntry[], featured: string | null, day: string): string[] {
  const out: string[] = [];
  let s = daySeed(day);
  for (let tier = 1; tier <= LEVELS_PER_RUN; tier++) {
    if (tier === LEVELS_PER_RUN && featured) { out.push(featured); break; }
    const pool = levels.filter(l => l.tier === tier);
    const p = pool.length ? pool : levels;
    s = Math.imul(s ^ (s >>> 15), 2246822519) >>> 0;
    out.push(p[s % p.length].id);
  }
  return out;
}
```

```text
The bash command printed the contents of three files: a Python measurement script, a Node stuck-check script, and a TypeScript daily-level module. The output was partially truncated, and the command exited with code 0.
```

### Read pipeline/lib.py

### Ran grep -n "sim(" pipeline/*.py; grep -n "dur\b\|'dur'\|\"dur\"" pipeline/levels.py | head; python3 -c " import json;ix=json.load(open('web/public/data/index.json'));print({k:(v if k!='levels' else v[:2]) for k,v in ix.items()}); L=json.load(open('web/public/data/levels/'+ix['levels'][0]['id']+'.json'));print(L['dur'],L['stats'], L['start'],L['goal'],len(L['players']))"

```text
pipeline/levels.py:141:    r = sim('greedy', lv, 48, 11)
pipeline/levels.py:154:    cas = sim('greedy', lv, 400, 21)
pipeline/levels.py:155:    shp = sim('greedy', lv, 200, 22, sigma=0, margin=400, react=0.0)
pipeline/levels.py:156:    rnd = sim('random', lv, 400, 23)
pipeline/lib.py:179:def sim(bot, lvl, N, seed, sigma=25.0, margin=300.0, L=1.0, react=0.25):
127:                out.append(dict(series=G['series'], num=G['num'], gid=G['gid'], kind=m['kind'], goal_kind=gk, t_m=float(m['t']), t0=float(t0), dur=D,
134:    times, E, A, Tw, en = level_arrays(G, c['t0'], c['dur'], C9)
171:    t0, D = c['t0'], c['dur']
221:                clock_start=clock(t0), t0=t0, dur=D, kind=c['kind'], goal_kind=c['goal_kind'], fan=fan_name,
278:        order = {(c['gid'], c['t0'], c['goal_kind'], c.get('dur')): i for i, c in enumerate(pick)}
279:        fin.sort(key=lambda c: order.get((c['gid'], c['t0'], c['goal_kind'], c.get('dur')), 1e9))
298:        allout.append({k: L[k] for k in ('id', 'series', 'game', 'event', 'date', 'teams', 'opponent', 'winner', 'clock_start', 'dur', 'kind', 'goal_kind', 'fan', 'moment', 'stats')} | dict(n_events=len(L['events'])))
{'levels': [{'id': '2754509-g1-3906-loki-home', 'tier': 2, 'title': 'Cloud9 Kia vs FlyQuest G1 39:06', 'casual': 0.487, 'kind': 'catch', 'series': '2754509'}, {'id': '2825047-g3-3011-vulcan-home', 'tier': 2, 'title': '100 Thieves vs Cloud9 Kia G3 30:11', 'casual': 0.375, 'kind': 'catch', 'series': '2825047'}], 'featured': '2825047-g5-2831-loki-pit', 'attract': '2825047-g5-2831-loki-pit'}
60 {'casual': {'n': 400, 'wins': 195, 'rate': 0.487, 'wilson95': [0.439, 0.536], 'median_time_s': 13.633333333333212}, 'sharp': {'n': 200, 'wins': 68, 'rate': 0.34, 'wilson95': [0.278, 0.408], 'median_time_s': 12.5}, 'random': {'n': 400, 'wins': 148, 'rate': 0.37, 'wilson95': [0.324, 0.418], 'median_time_s': 41.58333333333326}, 'oracle': {'exact_start': True, 'arrival_s': 16.0}, 'oracle_jitter': {'n': 10, 'winnable': 10}} [11151, 10178] [8536, 13502] 10
```

```text
The command completed successfully, showing a level with a 60-second duration and 10 players, with simulated win rates of 48.7% for casual, 34% for sharp, and 37% for random play.
```

### Read web/src/main.ts

### Ran python3 -c " import json,collections;ix=json.load(open('web/public/data/index.json')) ids=[l['id'] for l in ix['levels']]+[ix['featured']] c=collections.Counter();m=[] for i in ids:   L=json.load(open('web/public/data/levels/'+i+'.json'));c[L['dur']]+=1;s=L['stats'];m.append((s['casual']['rate'],s['casual']['median_time_s'])) print(c);print(sorted(m)[:5],sorted(m)[-5:]);print(collections.Counter(l['tier'] for l in ix['levels'])) L=json.load(open('web/public/data/levels/'+ix['featured']+'.json'));print(L['dur'],L['stats'],L['players'][0]['samples'][:3], L['t0'], L['players'][0]['alive'][:3]) "; ls tests tests/e2e; cat vitest.config.ts; cat ci.sh

```text
Counter({50: 55, 40: 38, 60: 37})
[(0.117, 16.799999999999955), (0.125, 31.649999999999864), (0.128, 32.16666666666674), (0.128, 39.23333333333335), (0.133, 27.566666666666606)] [(0.797, 8.13333333333344), (0.835, 20.666666666666742), (0.84, 36.40000000000009), (0.858, 7.7666666666666515), (0.858, 9.200000000000045)]
Counter({3: 49, 2: 40, 1: 40})
60 {'casual': {'n': 400, 'wins': 111, 'rate': 0.278, 'wilson95': [0.236, 0.323], 'median_time_s': 22.033333333333303}, 'sharp': {'n': 200, 'wins': 50, 'rate': 0.25, 'wilson95': [0.195, 0.314], 'median_time_s': 19.533333333333303}, 'random': {'n': 400, 'wins': 20, 'rate': 0.05, 'wilson95': [0.033, 0.076], 'median_time_s': 43.76666666666665}, 'oracle': {'exact_start': True, 'arrival_s': 20.366666666666667}, 'oracle_jitter': {'n': 10, 'winnable': 10}} [[-6.0, 9776, 4756], [4.0, 9883, 4692], [8.0, 9952, 4787]] 1711.0 [[-1709.8, True], [-755.0, False], [-720.0, True]]
tests:
bump.test.ts
e2e
engine.test.ts
labels.test.ts
lesson.test.ts
pad.test.ts
parity.test.ts
presses.test.ts
record.test.ts
route.test.ts
scores.test.ts
server.test.ts
slab.test.ts
support
text.test.ts
touch.test.ts
walls.test.ts

tests/e2e:
board.spec.ts
booth.spec.ts
offline.spec.ts
slab.spec.ts
walls.spec.ts
import { defineConfig } from 'vitest/config';
export default defineConfig({ test: { include: ['tests/**/*.test.ts'], testTimeout: 60000 } });
#!/bin/bash
# Checks run on a clean remote machine: type check, builds, unit tests, then the browser tests when data exists.
set -e
npm install --no-audit --no-fund >/dev/null 2>&1 || npm install --no-audit --no-fund
npm run typecheck
npm run build
npm run build:test
# the scoreboard server and the pipeline tests need no GRID data, so they always run
npx vitest run tests/server.test.ts
python3 -m pip install -q pytest numpy >/dev/null 2>&1 || true
python3 -m pytest -q pipeline/tests
if [ -f web/public/data/index.json ]; then
  npx vitest run
  if [ "${E2E:-1}" = "1" ]; then
    npx playwright install --with-deps chromium >/dev/null 2>&1 || npx playwright install chromium
    npx playwright test
  fi
fi
```

```text
The command ran successfully, reporting level duration counts and casual, sharp, and random win rates for the featured level, and it listed the test directory and CI configuration files.
```

### Ran cat web/vite.config.ts web/src/vite-env.d.ts web/tsconfig.json; head -30 tests/engine.test.ts; cat .gitignore

```text
import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';

const here = (f: string) => fileURLToPath(new URL(f, import.meta.url));

// two pages (the game and the second-monitor board) and the service worker, kept at the site root as sw.js
export default defineConfig({
  base: './',
  build: {
    outDir: 'dist',
    target: 'es2020',
    rollupOptions: {
      input: { main: here('index.html'), board: here('board.html'), sw: here('sw.js') },
      output: { entryFileNames: chunk => (chunk.name === 'sw' ? 'sw.js' : 'assets/[name]-[hash].js') },
    },
  },
});
/// <reference types="vite/client" />
{
 "compilerOptions": {
  "target": "ES2020",
  "module": "ESNext",
  "moduleResolution": "Bundler",
  "strict": true,
  "lib": [
   "ES2020",
   "DOM",
   "DOM.Iterable"
  ],
  "skipLibCheck": true,
  "noEmit": true,
  "allowImportingTsExtensions": true,
  "types": [
   "vite/client",
   "node"
  ]
 },
 "include": [
  "src",
  "../tests"
 ]
}// Every shipped level is winnable in the real game engine: the oracle's winning moves, found offline by
// pipeline/lib.py, are replayed here as arrow-key presses through web/src/engine.ts.
// The wall and scoring rules are checked on tiny made-up rooms, so they run without level data.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { Run, Walk, Track, RC, NWC, LevelData } from '../web/src/engine';

const DATA = path.join(__dirname, '..', 'web', 'public', 'data');
const hasData = fs.existsSync(path.join(DATA, 'index.json')) && fs.existsSync(path.join(DATA, 'walk.bin'));
const index = hasData ? JSON.parse(fs.readFileSync(path.join(DATA, 'index.json'), 'utf8')) : { levels: [] };
const walk = hasData ? new Walk(new Uint8Array(fs.readFileSync(path.join(DATA, 'walk.bin')))) : new Walk(new Uint8Array(NWC * NWC));
const load = (id: string): LevelData => JSON.parse(fs.readFileSync(path.join(DATA, 'levels', id + '.json'), 'utf8'));

describe('levels', () => {
  if (!hasData) it.skip('needs the GRID-derived level data in web/public/data (pipeline/run_data.sh)', () => {});
  it.skipIf(!hasData)('ships at least one level per tier', () => {
    for (const t of [1, 2, 3]) expect(index.levels.filter((l: any) => l.tier === t).length).toBeGreaterThan(0);
  });
  const all = [...index.levels, ...(index.featured ? [{ id: index.featured, tier: 0 }] : [])];
  for (const l of all) {
    it(`${l.id} (tier ${l.tier}) is beaten by replaying the oracle's moves`, () => {
      const L = load(l.id);
      expect(L.oracle_path, 'oracle path').toBeTruthy();
      const r = new Run(L, walk);
      for (const [dx, dy] of L.oracle_path as unknown as [number, number][]) {
        for (let k = 0; k < 7 && !r.outcome; k++) r.step(dx, dy);
        if (r.outcome) break;
      }
      // after the planned moves the light sits inside the goal ring
node_modules/
dist/
web/dist/
web/dist-test/
dist-test/
test-results/
playwright-report/
# GRID-derived files are never committed (licence): build them with pipeline/run_data.sh
pipeline/out/
pipeline/web_data/
web/public/data
*.pyc
__pycache__/
.env
docs/junie-logs/*.raw.log
shots/
# the booth laptop's own scoreboard (npm run booth)
booth-data/
```

```text
The command displayed the web Vite config, TypeScript environment and config files, the start of an engine test file, and the .gitignore contents, finishing with exit code 0.
```

### Edited web/src/session.ts +25

#### web/src/session.ts

```diff
--- a/web/src/session.ts
+++ b/web/src/session.ts
@@ -1,0 +1,25 @@
+// How long a booth session takes, screen by screen. main.ts runs the screens with these times; scripts/runlength.mjs
+// adds them to the play time of headless bot sessions. scripts/runlength.mjs imports this file as it is (Node type
+// stripping): types only, no TypeScript-only syntax and no imports.
+
+export const INTRO_S = 4.5;       // the intro counts down and starts the level by itself (a bot waits for it)
+export const RESULT_PRESS_S = 3;  // a fan presses for the next level about 3 s into the result screen
+export const FINAL_S = 3;         // the final score, then the initials screen by itself
+export const INITIALS_S = 12;     // a fan picks three letters
+
+// one session: each level's intro, play (seconds until it ended, the wait before the first move included) and
+// result screen, then the final screen and the initials
+export function sessionSeconds(playSeconds: number[]): number {
+  const levels = playSeconds.reduce((sum, t) => sum + INTRO_S + t + RESULT_PRESS_S, 0);
+  return levels + FINAL_S + INITIALS_S;
+}
+
+const COUNT = ['Zero', 'One', 'Two', 'Three', 'Four', 'Five'];
+
+// the attract screen's line from the measured median session, e.g. "Three levels · about 2 minutes"
+export function runLine(levels: number, medianSeconds: number): string {
+  const min = Math.round(medianSeconds / 60);
+  const about = min <= 1 ? 'about a minute' : `about ${min} minutes`;
+  return `${COUNT[levels] ?? String(levels)} levels · ${about}`;
+}
+
```

### Edited scripts/bots.ts +112

#### scripts/bots.ts

```diff
--- a/scripts/bots.ts
+++ b/scripts/bots.ts
@@ -1,0 +1,112 @@
+// The pipeline's three bots (pipeline/lib.py sim()), ported to play one fan's level through web/src/engine.ts:
+// casual = greedy with heading noise and a reaction delay, sharp = greedy without either, random = a goal-biased walk.
+// The same costs, decision rate and noise as the pipeline; the engine moves the light and decides catches, so a run here
+// is a run at the booth. Differences: one bot from the exact start (the pipeline starts many, jittered by up to 150
+// units), and this file's own random numbers. Node type stripping imports this file: types only, no TypeScript-only syntax.
+import { Run, LevelData, Walk, SPEED, FPS, RC, RT } from '../web/src/engine.ts';
+
+export type BotKind = 'casual' | 'sharp' | 'random';
+export const BOTS: BotKind[] = ['casual', 'sharp', 'random'];
+type Vec = [number, number];
+type Greedy = { sigma: number; margin: number; react: number };
+type Seen = { now: Vec; ahead: Vec };
+
+const GREEDY: Record<string, Greedy> = {
+  casual: { sigma: 25, margin: 300, react: 0.25 },
+  sharp: { sigma: 0, margin: 400, react: 0 },
+};
+const DECIDE = Math.floor(0.25 * FPS);   // frames between decisions
+const LOOKAHEAD = 1;                     // seconds the greedy bot looks ahead
+const NEAR = 0.25;                       // seconds to the near point that must be walkable
+const TRACK = Math.floor(0.5 * FPS);     // frames over which an enemy's velocity is read
+const TOO_FAST = 800;                    // an enemy faster than this blinked: no velocity
+const DIRS: Vec[] = [...Array.from({ length: 16 }, (_, i): Vec => [Math.cos(i * Math.PI / 8), Math.sin(i * Math.PI / 8)]), [0, 0]];
+
+// seeded random numbers in [0, 1) (mulberry32)
+export function random(seed: number): () => number {
+  let s = seed >>> 0;
+  return () => {
+    s = (s + 0x6d2b79f5) >>> 0;
+    let t = Math.imul(s ^ (s >>> 15), 1 | s);
+    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
+    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
+  };
+}
+function gauss(rand: () => number): number {
+  return Math.sqrt(-2 * Math.log(1 - rand())) * Math.cos(2 * Math.PI * rand());
+}
+
+// one bot plays one level from its start until it is reached, caught or out of time
+export function playLevel(L: LevelData, walk: Walk, kind: BotKind, rand: () => number): Run {
+  const run = new Run(L, walk);
+  let h: Vec = [0, 0];
+  for (let f = 0; !run.outcome; f++) {
+    if (f % DECIDE === 0) h = decide(kind, run, f, h, rand);
+    run.step(h[0], h[1]);
+  }
+  return run;
+}
+
+function decide(kind: BotKind, run: Run, f: number, h: Vec, rand: () => number): Vec {
+  if (kind === 'random') return f % FPS === 0 ? randomHeading(run, rand) : h;
+  return greedyHeading(run, f, GREEDY[kind], rand);
+}
+
+// toward the goal, turned by up to 100 degrees either way
+function randomHeading(run: Run, rand: () => number): Vec {
+  const [gx, gy] = run.L.goal;
+  const a = Math.atan2(gy - run.y, gx - run.x) + (rand() * 200 - 100) * Math.PI / 180;
+  return [Math.cos(a), Math.sin(a)];
+}
+
+// the cheapest of 16 headings (or standing still), as seen REACT seconds ago, turned by the heading noise
+function greedyHeading(run: Run, f: number, b: Greedy, rand: () => number): Vec {
+  const fr = Math.max(0, f - Math.floor(b.react * FPS));
+  const enemies = enemiesSeen(run, fr, Math.max(0, fr - TRACK));
+  const towers = run.enemyTowersAt(0);
+  let best = 0, bestCost = Infinity;
+  DIRS.forEach((d, k) => {
+    const c = headingCost(run, d, enemies, towers, b.margin);
+    if (c < bestCost) { bestCost = c; best = k; }
+  });
+  const noise = gauss(rand) * b.sigma * Math.PI / 180;
+  const [dx, dy] = DIRS[best];
+  if (dx === 0 && dy === 0) return [0, 0];
+  const a = Math.atan2(dy, dx) + noise;
+  return [Math.cos(a), Math.sin(a)];
+}
+
+// every living enemy at frame fr, and where it will be LOOKAHEAD seconds on at the speed it had since frame fr2
+function enemiesSeen(run: Run, fr: number, fr2: number): Seen[] {
+  const out: Seen[] = [];
+  for (const e of run.enemies) {
+    const t = fr / FPS;
+    const now = e.tr.at(t);
+    if (Number.isNaN(now[0]) || !e.tr.isAlive(t)) continue;
+    out.push({ now, ahead: ahead(now, fr > fr2 ? e.tr.at(fr2 / FPS) : now, (fr - fr2) / FPS) });
+  }
+  return out;
+}
+function ahead(now: Vec, before: Vec, dt: number): Vec {
+  if (dt <= 0 || Number.isNaN(before[0])) return now;
+  const vx = (now[0] - before[0]) / dt, vy = (now[1] - before[1]) / dt;
+  if (Math.hypot(vx, vy) > TOO_FAST) return now;
+  return [now[0] + vx * LOOKAHEAD, now[1] + vy * LOOKAHEAD];
+}
+
+// distance left to the goal plus how deep the heading's points go into any sight (with a margin); a wall near is out
+function headingCost(run: Run, d: Vec, enemies: Seen[], towers: { x: number; y: number }[], margin: number): number {
+  const cx = run.x + d[0] * SPEED * LOOKAHEAD, cy = run.y + d[1] * SPEED * LOOKAHEAD;
+  const nx = run.x + d[0] * SPEED * NEAR, ny = run.y + d[1] * SPEED * NEAR;
+  let c = Math.hypot(cx - run.L.goal[0], cy - run.L.goal[1]);
+  for (const e of enemies) {
+    for (const [qx, qy] of [e.now, e.ahead]) {
+      c += 4 * Math.max(0, RC + margin - Math.hypot(cx - qx, cy - qy));
+      c += 8 * Math.max(0, RC + margin - Math.hypot(nx - qx, ny - qy));
+    }
+  }
+  for (const w of towers) c += 4 * Math.max(0, RT + margin - Math.hypot(cx - w.x, cy - w.y));
+  if (!run.walk.ok(nx, ny)) c += 1e7;
+  return c;
+}
+
```

### Edited scripts/bots.ts +2 -1

#### scripts/bots.ts

```diff
--- a/scripts/bots.ts
+++ b/scripts/bots.ts
@@ -3,7 +3,8 @@
 // The same costs, decision rate and noise as the pipeline; the engine moves the light and decides catches, so a run here
 // is a run at the booth. Differences: one bot from the exact start (the pipeline starts many, jittered by up to 150
 // units), and this file's own random numbers. Node type stripping imports this file: types only, no TypeScript-only syntax.
-import { Run, LevelData, Walk, SPEED, FPS, RC, RT } from '../web/src/engine.ts';
+import { Run, SPEED, FPS, RC, RT } from '../web/src/engine.ts';
+import type { LevelData, Walk } from '../web/src/engine.ts';
 
 export type BotKind = 'casual' | 'sharp' | 'random';
 export const BOTS: BotKind[] = ['casual', 'sharp', 'random'];
```

### Edited scripts/runlength.mjs +69

#### scripts/runlength.mjs

```diff
--- a/scripts/runlength.mjs
+++ b/scripts/runlength.mjs
@@ -1,0 +1,69 @@
+// How long a whole booth session takes. The pipeline's casual, sharp and random bots (ported in scripts/bots.ts, not
+// replayed: the pipeline stores no bot input) play the daily three levels of DAYS consecutive days, SESSIONS times a day
+// each, through web/src/engine.ts with no browser; the game's own screen times (web/src/session.ts) are added.
+// Prints the median and p90 session length per player; --json prints them for scripts/measure.py (run_length_s).
+// usage: node scripts/runlength.mjs [web/public/data] [--json]   (Node 22.18+, which strips the types)
+import fs from 'node:fs';
+import path from 'node:path';
+import { Walk } from '../web/src/engine.ts';
+import { pickLevels } from '../web/src/daily.ts';
+import { sessionSeconds } from '../web/src/session.ts';
+import { BOTS, playLevel, random } from './bots.ts';
+
+const FIRST_DAY = '2027-01-01';   // a fixed start, so the numbers repeat run after run
+const DAYS = 60;
+const SESSIONS = 10;              // per player and day
+const BUDGET_S = 180;             // the brief: a whole run ideally under three minutes
+
+const args = process.argv.slice(2);
+const json = args.includes('--json');
+const dir = args.find(a => !a.startsWith('--')) ?? path.join('web', 'public', 'data');
+if (!fs.existsSync(path.join(dir, 'index.json'))) {
+  console.log(json ? 'null' : `no level data in ${dir}: nothing to measure`);
+  process.exit(0);
+}
+const walk = new Walk(new Uint8Array(fs.readFileSync(path.join(dir, 'walk.bin'))));
+const index = JSON.parse(fs.readFileSync(path.join(dir, 'index.json'), 'utf8'));
+const levels = new Map();
+const level = id => {
+  if (!levels.has(id)) levels.set(id, JSON.parse(fs.readFileSync(path.join(dir, 'levels', `${id}.json`), 'utf8')));
+  return levels.get(id);
+};
+
+function days() {
+  const t0 = Date.parse(`${FIRST_DAY}T00:00:00Z`);
+  return Array.from({ length: DAYS }, (_, i) => new Date(t0 + i * 86400000).toISOString().slice(0, 10));
+}
+// seconds of one session: the bot plays the day's levels in order, each until it ends
+function session(ids, kind, rand) {
+  return sessionSeconds(ids.map(id => playLevel(level(id), walk, kind, rand).outcome.t));
+}
+function quantile(xs, q) {
+  const s = [...xs].sort((a, b) => a - b);
+  return s[Math.max(0, Math.ceil(q * s.length) - 1)];
+}
+function median(xs) {
+  const s = [...xs].sort((a, b) => a - b), m = s.length >> 1;
+  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
+}
+const round1 = x => Math.round(x * 10) / 10;
+
+const out = {};
+BOTS.forEach((kind, k) => {
+  const lengths = [];
+  days().forEach((day, d) => {
+    const ids = pickLevels(index.levels, index.featured ?? null, day);
+    for (let i = 0; i < SESSIONS; i++) lengths.push(session(ids, kind, random(1 + k * 1000003 + d * 1009 + i)));
+  });
+  out[kind] = { median: round1(median(lengths)), p90: round1(quantile(lengths, 0.9)), sessions: lengths.length };
+});
+const result = { first_day: FIRST_DAY, days: DAYS, ...out };
+
+if (json) console.log(JSON.stringify(result));
+else {
+  console.log(`${DAYS} days from ${FIRST_DAY}, ${SESSIONS} sessions a day per player`);
+  for (const kind of BOTS) console.log(`${kind.padEnd(8)} median ${String(out[kind].median).padStart(6)} s   p90 ${String(out[kind].p90).padStart(6)} s`);
+  const over = out.casual.p90 > BUDGET_S;
+  console.log(`casual p90 ${over ? 'is over' : 'is within'} ${BUDGET_S} s${over ? ': shorten what is not play (intro, result, final)' : ''}`);
+}
+
```

### Edited scripts/measure.py +4

#### scripts/measure.py

```diff
--- a/scripts/measure.py
+++ b/scripts/measure.py
@@ -18,6 +18,9 @@
 def rate(k): return [l["stats"][k]["rate"] for l in levels if l["stats"].get(k)]
 series = sorted({l["series"] for l in levels} | {feat["series"]})
 fan_death = next((e for e in feat["events"] if e["kind"] == "death" and e["text"].startswith(feat["fan"] + " ")), None)
+# whole booth sessions played headless by the pipeline's bots (scripts/runlength.mjs): median and p90 seconds per player
+run_length = json.loads(subprocess.run(["node", str(ROOT / "scripts/runlength.mjs"), str(data), "--json"],
+                                       capture_output=True, text=True, check=True).stdout)
 commit = subprocess.run(["git", "-C", str(ROOT), "rev-parse", "--short", "HEAD"], capture_output=True, text=True).stdout.strip()
 print(json.dumps({
     "commit": commit,

@@ -36,5 +39,6 @@
                  "caught_text": fan_death and fan_death["text"], "winner": feat["winner"], "game_end": feat["game_end"],
                  "oracle_arrival_s": feat["stats"]["oracle"]["arrival_s"], "casual": feat["stats"]["casual"],
                  "sharp": feat["stats"]["sharp"], "random": feat["stats"]["random"]},
+    "run_length_s": run_length,
 }, indent=1))
```

### Edited tests/session.test.ts +53

#### tests/session.test.ts

```diff
--- a/tests/session.test.ts
+++ b/tests/session.test.ts
@@ -1,0 +1,53 @@
+// A whole booth session's length: each level's play time from the engine plus the game's own screen times
+// (web/src/session.ts), as scripts/runlength.mjs adds them up. A tiny hand-made level, so no level data is needed.
+import { describe, it, expect } from 'vitest';
+import { Walk, NWC, SPEED, GOALR, FPS, LevelData } from '../web/src/engine';
+import { sessionSeconds, runLine, INTRO_S, RESULT_PRESS_S, FINAL_S, INITIALS_S } from '../web/src/session';
+import { playLevel, random } from '../scripts/bots';
+
+const open = new Walk(new Uint8Array(NWC * NWC).fill(1));
+
+// an empty room: no players, no towers; the goal 1500 units north of the start
+function room(dur: number): LevelData {
+  return {
+    id: 'room', series: '0', game: 1, event: '', stage: '', date: '', teams: '', fan_team: '', opponent: '', fan_side: '',
+    winner: '', game_end: '', clock_start: '0:00', t0: 0, dur, kind: 'take', goal_kind: 'pit', fan: 'Nobody',
+    start: [5000, 5000], goal: [5000, 6500], moment: { t: 0, clock: '0:00' },
+    players: [], towers: [], events: [], fan_path: [], stats: {}, oracle_path: null,
+  };
+}
+
+describe('session length', () => {
+  it('adds every level, its intro and its result screen, then the final and initials screens', () => {
+    const play = [10, 20, 30];
+    expect(sessionSeconds(play)).toBeCloseTo(60 + 3 * (INTRO_S + RESULT_PRESS_S) + FINAL_S + INITIALS_S, 6);
+  });
+
+  it('counts a sharp bot walking straight to the goal of a hand-made level', () => {
+    const r = playLevel(room(60), open, 'sharp', random(1));
+    expect(r.outcome?.kind).toBe('reached');
+    const walkS = (1500 - GOALR) / SPEED;
+    expect(r.outcome!.t).toBeGreaterThan(walkS - 1 / FPS);
+    expect(r.outcome!.t).toBeLessThan(walkS + 2 / FPS);
+    const t = r.outcome!.t;
+    expect(sessionSeconds([t, t, t])).toBeCloseTo(3 * (INTRO_S + t + RESULT_PRESS_S) + FINAL_S + INITIALS_S, 6);
+  });
+
+  it('counts the whole level timer when the goal cannot be reached', () => {
+    const L = room(5);
+    L.goal = [5000, 14000];
+    const r = playLevel(L, open, 'casual', random(2));
+    expect(r.outcome?.kind).toBe('time');
+    expect(r.outcome!.t).toBeCloseTo(5, 6);
+    expect(sessionSeconds([r.outcome!.t])).toBeCloseTo(5 + INTRO_S + RESULT_PRESS_S + FINAL_S + INITIALS_S, 6);
+  });
+});
+
+describe('the attract line', () => {
+  it('says the levels and the rounded minutes', () => {
+    expect(runLine(3, 130)).toBe('Three levels · about 2 minutes');
+    expect(runLine(3, 155)).toBe('Three levels · about 3 minutes');
+    expect(runLine(3, 70)).toBe('Three levels · about a minute');
+  });
+});
+
```

### Ran git add web/src/session.ts scripts/bots.ts scripts/runlength.mjs scripts/measure.py tests/session.test.ts && git commit -q -m "Task 14: measure whole booth sessions headless (runlength.mjs, ported pipeline bots, run_length_s in numbers)" --trailer "Co-authored-by: Junie <junie@jetbrains.com>" && git log --oneline -1

```text
16ff182 Task 14: measure whole booth sessions headless (runlength.mjs, ported pipeline bots, run_length_s in numbers)
```

```text
The git commit "Task 14: measure whole booth sessions headless" was created successfully with the staged session, bot, and measurement files.
```

### Edited web/src/main.ts +4 -2

#### web/src/main.ts

```diff
--- a/web/src/main.ts
+++ b/web/src/main.ts
@@ -13,6 +13,7 @@
 import { Entry, loadBoard, signRun, keepSending, clearDeviceBoard } from './scores';
 import { cacheForOffline } from './offline';
 import { lesson, clockAt } from './lesson';
+import { INTRO_S, FINAL_S, runLine } from './session';
 
 type IndexEntry = { id: string; tier: number; title: string };
 type State = 'loading' | 'attract' | 'intro' | 'play' | 'result' | 'final' | 'initials' | 'unsigned' | 'board';

@@ -28,8 +29,6 @@
 const ORBIT = Math.PI * 2 / 150;  // attract: one slow turn every 150 s
 let slab: Slab | null = null;
 const IDLE_S = 10;
-const INTRO_S = 4.5;      // the intro counts down and starts the level by itself
-const FINAL_S = 3;        // the final score, then the initials screen by itself
 const SIGN_S = 30;        // the initials screen signs (or gives up) after this long without a press
 const UNSIGNED_S = 2;
 

@@ -532,6 +531,8 @@
   slab!.render({ cam: c, tilt, yaw, run: r, t, circles, runner, pulse });
 }
 const onSlab: Project = (x, y, z) => slab!.project(x, y, z);
+// how long a session takes, from the median measured by scripts/runlength.mjs (numbers.json, read at build time)
+const RUN_LINE = __RUN_MEDIAN_S__ === null ? '' : runLine(LEVELS_PER_RUN, __RUN_MEDIAN_S__);
 function drawAttract() {
   const r = attractRun!;
   const c: Cam = { cx: 7500, cy: 7500, span: 15600 };

@@ -541,6 +542,7 @@
   g.fillStyle = 'rgba(3,5,10,0.55)'; g.fillRect(0, 0, W, H);
   text(g, 'FOG RUNNER', W / 2, 330, 150, COL.text, 800, 'center');
   text(g, 'Real Cloud9 games. Ten real pros. Stay unseen.', W / 2, 410, 40, COL.dim, 600, 'center');
+  if (RUN_LINE) text(g, RUN_LINE, W / 2, 470, 32, COL.goal, 700, 'center');
   if (Math.floor(stateT * 1.6) % 2 === 0) text(g, cue('PRESS ANY ARROW KEY', 'PRESS A OR ANY DIRECTION', 'TAP TO PLAY'), W / 2, 560, 46, COL.gold, 800, 'center');
   text(g, `Replaying: ${r.L.teams}, game ${r.L.game}, ${clockAt(r.L, r.t)}`, W / 2, 1040, 24, COL.faint, 500, 'center', FONT.mono);
   if (board.length) {
```

### Edited web/vite.config.ts +11

#### web/vite.config.ts

```diff
--- a/web/vite.config.ts
+++ b/web/vite.config.ts
@@ -1,11 +1,22 @@
 import { defineConfig } from 'vite';
 import { fileURLToPath } from 'node:url';
+import fs from 'node:fs';
 
 const here = (f: string) => fileURLToPath(new URL(f, import.meta.url));
 
+// the casual player's median session in seconds, measured by scripts/runlength.mjs into numbers.json (scripts/measure.py);
+// null until it has been measured, and the attract screen then leaves its run-length line out
+function runMedian(): number | null {
+  const file = here('../numbers.json');
+  if (!fs.existsSync(file)) return null;
+  const m = JSON.parse(fs.readFileSync(file, 'utf8')).run_length_s?.casual?.median;
+  return typeof m === 'number' ? m : null;
+}
+
 // two pages (the game and the second-monitor board) and the service worker, kept at the site root as sw.js
 export default defineConfig({
   base: './',
+  define: { __RUN_MEDIAN_S__: JSON.stringify(runMedian()) },
   build: {
     outDir: 'dist',
     target: 'es2020',
```

### Edited web/src/vite-env.d.ts +3

#### web/src/vite-env.d.ts

```diff
--- a/web/src/vite-env.d.ts
+++ b/web/src/vite-env.d.ts
@@ -1,2 +1,5 @@
 /// <reference types="vite/client" />
 
+// the casual player's median session in seconds, from numbers.json at build time (web/vite.config.ts)
+declare const __RUN_MEDIAN_S__: number | null;
+
```

### Ran ls docs docs/junie-logs | tail -20; grep -n "runlength\|stuck.mjs\|measure.py" README.md ci.sh AI_SHOWCASE.md docs/*.md | head -20

```text
docs/junie-logs:
task-10b.md
task-10c.md
task-10.md
task-11b.md
task-11c.md
task-11d.md
task-11e.md
task-11.md
task-1.md
task-2.md
task-3.md
task-4.md
task-5.md
task-6b.md
task-6c.md
task-6.md
task-7.md
task-8.md
task-9.md
README.md:18:The game ships 130 levels from 41 real series, each with its proven route: the featured real moment, which is always level 3, and a daily pool of 129 (tier 1: 40, tier 2: 40, tier 3: 49). Every number here comes from `scripts/measure.py` (output: `numbers.json`).
AI_SHOWCASE.md:15:| 9. The runner never sticks | `scripts/stuck.mjs` measures stalls: every shipped level, sampled floor points, all 8 arrows held for 60 frames. A wider slide rule in `engine.ts` and the same in `pipeline/lib.py` (around blobs up to two cells, out of concave corners along the open axis), one wall look for every blocking area, and a bump ring when a wall stops you. | Stalls with open floor ahead fell from 11,614 to 5,652 of 218,360 held arrows; pushing straight into a long wall still stops, by design. The parity test kept passing, and re-running the bots under the new rule left every level's win rates unchanged. |
docs/junie-tasks.md:63:1. Measure first. Add scripts/stuck.mjs (Node, type stripping, reads web/public/data when present): for a sample of walkable points on every shipped level and all 8 arrow headings, hold the arrow for 60 frames through slide() and count stalls (10+ frames without moving) where open floor exists within 90 degrees of the heading. Print counts per level and in total. Run it in your head on the code; I run it on CI and paste the numbers into the task log.
docs/junie-tasks.md:111:1. Measure. Add scripts/runlength.mjs: play whole booth sessions headless through web/src/engine.ts (no browser) on the daily level sets of 60 consecutive days, with three players: the pipeline's casual, sharp and random bots ported or replayed as they are (find how pipeline/lib.py moves them; if a faithful port is too large, replay each level with the input the pipeline already stores, and say which you did). Add the game's own screen times from main.ts (intro until the first move, the result screen until a press 3 s in, the final screen, 12 s on the initials screen). Write the median and p90 session length per player to numbers.json through scripts/measure.py (key run_length_s).
```

```text
The command listed the 19 junie log files and found matches for "runlength", "stuck.mjs", and "measure.py" in the README, AI_SHOWCASE, and task docs.
```

### Ran cat docs/junie-logs/task-9.md | head -60

````text
# Junie CLI log, task-9

Headless run of the Junie CLI on this repo (task text: docs/junie-tasks.md). Colour codes stripped, local paths shortened.

```text
Junie 26.11.4 (4231.3)
- Opened file
docs/junie-tasks.md
The file docs/junie-tasks.md was opened.
! Running: cat .junie/AGENTS.md; git status; git log --oneline | head -15; git ls-files | grep -v '^pipeline/out' | head -100; ls web/public 2>/dev/null; ls web/public/data 2>/dev/null | head
- cat .junie/AGENTS.md; git status; git log --oneline | head -15; git ls-files | grep -v '^pipeline/out' | head -100; ls web/public 2>/dev/null; ls web/public/data 2>/dev/null | head
| # Fog Runner — guidelines for Junie
| ...
| web/vite.config.ts
| fonts
The guidelines file was read, the git status and recent commit history were listed, and the project's tracked files were enumerated, all completing successfully.
- Opened file
web/src/engine.ts
The game rules file was opened and read, showing the engine's constants and scoring logic, with the middle portion of the file truncated in the output.
- Opened file
pipeline/lib.py
The file `pipeline/lib.py` was opened and displayed in full, showing 270 lines of shared level calculation code.
- Opened file
tests/engine.test.ts
The test file tests/engine.test.ts was opened, showing 151 lines in total, with the middle portion truncated from the display.
- Opened file
pipeline/tests/test_move.py
The test file for the wall-movement rule was opened and read in full.
- Found "slide|\.step\(|dirFrom|keys|ArrowDown|held" in web/src/main.ts
web/src/main.ts [42—46]
web/src/main.ts [100—104]
web/src/main.ts [105—109]
web/src/main.ts [106—110]
web/src/main.ts [110—114]
...
12 files more
- Found "\bslide\(|lib\.move\(|\bmove\(P|from lib import|import lib" 
pipeline/levels.py [6—11]
pipeline/lib.py [47—52]
pipeline/lib.py [184—188]
pipeline/tests/test_levels.py [3—7]
pipeline/tests/test_levels.py [71—75]
...
5 files more
- Opened file
web/src/walls.ts
The file web/src/walls.ts was opened in full, showing 125 lines, though part of its content was truncated in the output.
- Found "wall|groove|worn|walk|heat|footprint|export function|^function|^const|^let" in web/src/render.ts
web/src/render.ts [1—4]
web/src/render.ts [12—16]
web/src/render.ts [17—21]
web/src/render.ts [22—26]
web/src/render.ts [23—27]
...
36 files more
- Opened file
web/src/render.ts [1 - 111]
The file was opened at the first line, showing 264 lines total with part of the content truncated from the view.
- Found "setMap|map\.png|map\.webp|map\.jpg|footprint|groove" 
docs/junie-logs/task-5.md [41—45]
cat: write error: Broken pipe
````

```text
The command printed the first 60 lines of a Junie CLI run log, showing the opening events of a headless run with some content truncated.
```

### Ran git add web/src/main.ts web/vite.config.ts web/src/vite-env.d.ts && git commit -q -m "Task 14: attract line from the measured median session (numbers.json at build time); screen times shared from session.ts" --trailer "Co-authored-by: Junie <junie@jetbrains.com>" && git log --oneline -1 && git status --short

```text
06951c8 Task 14: attract line from the measured median session (numbers.json at build time); screen times shared from session.ts
```

```text
The changes to the web main, Vite config, and Vite environment type files were committed as "Task 14," and the commit completed successfully.
```

## Task result

I've done Task 14: a script now times whole booth sessions without a browser, and the attract screen gets a run-length line built from the measured median. Nothing was built, tested or run on this machine, so I don't have the numbers yet; the commands to run are listed below.

### Changes
- **The bots are ported, not replayed.** The pipeline stores no bot input, so I ported the casual, sharp and random bots from `pipeline/lib.py` `sim()` into `scripts/bots.ts`, with the same costs, decision rate and noise. `web/src/engine.ts` moves the light and decides catches. Two differences from the pipeline: each bot starts at the exact level start rather than within 150 units of it, and it uses its own seeded random numbers.
- **The measuring script:** `scripts/runlength.mjs` plays the daily three levels for 60 days in a row from a fixed date (2027-01-01), 10 sessions a day per bot. It prints the median and p90 per bot and says whether the casual p90 is over 180 s. With `--json`, `scripts/measure.py` stores the result under `run_length_s`.
- **Screen times:** they now live in one file, `web/src/session.ts` (intro 4.5 s, result screen 3 s, final screen 3 s, initials 12 s), along with the function that adds them up. `main.ts` uses the same intro and final constants.
- **Attract line:** "Three levels · about N minutes" sits under the title. At build time, `web/vite.config.ts` takes the casual median from `numbers.json`. Until `numbers.json` is regenerated, the line is hidden.
- **Unit test:** `tests/session.test.ts` checks the session-length sum on a small hand-made level (a sharp bot reaching the goal, a level that runs out of time) and the wording of the line.

### Verification
- Run on the sandbox:
  - `node scripts/runlength.mjs` (prints the per-bot table and the 180 s check)
  - `python3 scripts/measure.py > numbers.json` (needs `pipeline/out`)
  - `npm run typecheck && npx vitest run tests/session.test.ts && npm run build && npx playwright test`

### Notes
- **Shortening screens (part 2):** I changed no screen times. Screens outside play add 37.5 s per session and levels last 40–60 s, so the casual p90 would only pass 180 s if almost every level ran out of time. If the script reports "is over", shorten the intro, result or final screen in `web/src/session.ts`.
- **Not committed:** `numbers.json` and a task log in `docs/junie-logs`, because I couldn't run the measurement here. Commit the regenerated `numbers.json` after running it on the sandbox.
