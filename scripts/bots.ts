// The pipeline's three bots (pipeline/lib.py sim()), ported to play one fan's level through web/src/engine.ts:
// casual = greedy with heading noise and a reaction delay, sharp = greedy without either, random = a goal-biased walk.
// The same costs, decision rate and noise as the pipeline; the engine moves the light and decides catches, so a run here
// is a run at the booth. Differences: one bot from the exact start (the pipeline starts many, jittered by up to 150
// units), and this file's own random numbers. Also the arrow follower (Task 41.1), a fan who only follows the gold arrow,
// and the ghost follower (Task 50), a fan who only follows level 1's gold ghost.
// Node type stripping imports this file: types only, no TypeScript-only syntax.
import { Run, SPEED, FPS, RC, RT } from '../web/src/engine.ts';
import type { LevelData, Walk } from '../web/src/engine.ts';
import { guide, ghostKeeper, GHOST_TUNE } from '../web/src/route.ts';
import type { Route, Guide, GhostTune, Ghost } from '../web/src/route.ts';
import { ARROW_RATE_MIN, GHOST_RATE_MIN } from '../web/src/daily.ts';
export { ARROW_RATE_MIN, GHOST_RATE_MIN };

export type BotKind = 'casual' | 'sharp' | 'random';
export const BOTS: BotKind[] = ['casual', 'sharp', 'random'];
type Vec = [number, number];
type Greedy = { sigma: number; margin: number; react: number };
type Seen = { now: Vec; ahead: Vec };

const GREEDY: Record<string, Greedy> = {
  casual: { sigma: 25, margin: 300, react: 0.25 },
  sharp: { sigma: 0, margin: 400, react: 0 },
};
const DECIDE = Math.floor(0.25 * FPS);   // frames between decisions
const LOOKAHEAD = 1;                     // seconds the greedy bot looks ahead
const NEAR = 0.25;                       // seconds to the near point that must be walkable
const TRACK = Math.floor(0.5 * FPS);     // frames over which an enemy's velocity is read
const TOO_FAST = 800;                    // an enemy faster than this blinked: no velocity
const DIRS: Vec[] = [...Array.from({ length: 16 }, (_, i): Vec => [Math.cos(i * Math.PI / 8), Math.sin(i * Math.PI / 8)]), [0, 0]];

// seeded random numbers in [0, 1) (mulberry32)
export function random(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function gauss(rand: () => number): number {
  return Math.sqrt(-2 * Math.log(1 - rand())) * Math.cos(2 * Math.PI * rand());
}

// one bot plays one level from its start until it is reached, caught or out of time; watch, when given, sees the run
// after every engine frame
export function playLevel(L: LevelData, walk: Walk, kind: BotKind, rand: () => number, watch?: (run: Run) => void): Run {
  const run = new Run(L, walk);
  const steer = botSteer(kind, rand);
  while (!run.outcome) {
    const [dx, dy] = steer(run);
    run.step(dx, dy);
    watch?.(run);
  }
  return run;
}
// the bot's heading for the run's next engine frame, decided every DECIDE frames of the run's clock; the booth's test
// build drives a real session with it (main.ts __fog.bot)
export function botSteer(kind: BotKind, rand: () => number): (run: Run) => Vec {
  let h: Vec = [0, 0];
  return run => {
    if (run.frame % DECIDE === 0) h = decide(kind, run, run.frame, h, rand);
    return h;
  };
}

// Task 41.1: a fan who only follows the gold arrow: every DECIDE frames, of the 8 arrows the one nearest the way the
// arrow points (route.ts guide), held until the next decision; no arrow while it shows WAIT (Task 42.1)
export function arrowSteer(route: Route): (run: Run) => Vec {
  let h: Vec = [0, 0];
  return run => {
    if (run.frame % DECIDE === 0) h = arrowFor(guide(route, run.L.goal, run.x, run.y, run.frame), run.x, run.y);
    return h;
  };
}
function arrowFor(g: Guide, x: number, y: number): Vec {
  return g.wait ? [0, 0] : nearestArrow(g.to, x, y);
}
function nearestArrow(to: Vec, x: number, y: number): Vec {
  const k = Math.round(Math.atan2(to[1] - y, to[0] - x) / (Math.PI / 4));
  return [Math.round(Math.cos(k * Math.PI / 4)), Math.round(Math.sin(k * Math.PI / 4))];
}
// the arrow follower on L from `start` (the level's own when not given) until it is reached, caught or out of time
export function playByArrow(L: LevelData, walk: Walk, route: Route, start: Vec = L.start): Run {
  return playBy(L, walk, arrowSteer(route), start);
}
// up to n floor points within JITTER of the level start, uniform over the disc, that no one sees at the first moment
// (pipeline/lib.py starts())
const JITTER = 150;
export function startsNear(L: LevelData, walk: Walk, rand: () => number, n: number): Vec[] {
  const look = new Run(L, walk);
  const out: Vec[] = [];
  for (let tries = 0; out.length < n && tries < n * 200; tries++) {
    const r = JITTER * Math.sqrt(rand()), a = rand() * 2 * Math.PI;
    const x = L.start[0] + r * Math.cos(a), y = L.start[1] + r * Math.sin(a);
    if (walk.ok(x, y) && !look.seenBy(x, y, 0)) out.push([x, y]);
  }
  return out;
}
// the share of ARROW_STARTS seeded jittered starts from which the arrow follower reaches L's goal unseen; null with
// no start to play from (level 1 needs daily.ts ARROW_RATE_MIN)
export const ARROW_STARTS = 50, ARROW_SEED = 41;
export function arrowRate(L: LevelData, walk: Walk, route: Route, seed = ARROW_SEED): number | null {
  return rateFrom(L, walk, seed, s => playBy(L, walk, arrowSteer(route), s));
}
function rateFrom(L: LevelData, walk: Walk, seed: number, play: (start: Vec) => Run): number | null {
  const starts = startsNear(L, walk, random(seed), ARROW_STARTS);
  if (!starts.length) return null;
  return starts.filter(s => play(s).outcome?.kind === 'reached').length / starts.length;
}
// a rewind puts the light on `route`, the level's own from its own start (the jittered start has none of its own)
function playBy(L: LevelData, walk: Walk, steer: (run: Run) => Vec, start: Vec, rewinds = 0, route: Route | null = null): Run {
  const run = new Run({ ...L, start }, walk, rewinds, route);
  while (!run.outcome) { const [dx, dy] = steer(run); run.step(dx, dy); }
  return run;
}

// Task 50: a fan who only follows level 1's gold ghost. Task 52.2: a person holding keys: every engine frame, the
// nearest of the 8 arrows toward the ghost as the booth showed it GHOST_REACT_S ago (route.ts ghostKeeper, which waits
// for a light that fell behind; a person's reaction), nothing within GHOST_RELEASE of it, nothing while it showed WAIT
// then, and nothing before the first GHOST_REACT_S has passed. Without the rewind (Task 50.2) at least daily.ts
// GHOST_RATE_MIN of the jittered starts get out of every level in level 1's pool (Task 51.3: daily.ts reads it as
// ghost_rate), with them (level 1's rewinds, two since Task 61.3: the follower plays on from where engine.ts rewind
// puts it, the ghost with it) GHOST_RATE_MIN too and no less than without (Task 55.1). `tune`: the ghost's lead and
// early WAIT (ghostTune.ts unless scripts/ghosttune.mjs tries others). `saw`, when given, is told the ghost the fan
// acts on every frame (null before the first GHOST_REACT_S).
// Task 53.1: it releases only within GHOST_RELEASE (12 units, about one frame's walk) of the ghost, THIS WAY or not:
// at 40 it stood still beside a ghost that waited the lead's walk on, until a sight came.
export const GHOST_REACT_S = 0.3, GHOST_RELEASE = 12;
const REACT_FRAMES = Math.round(GHOST_REACT_S * FPS);
export function ghostSteer(route: Route, tune: GhostTune = GHOST_TUNE, saw?: (g: Ghost | null) => void): (run: Run) => Vec {
  const keep = ghostKeeper(route, tune), shown: Ghost[] = [];
  return run => {
    shown.push(keep(run.frame, run.x, run.y));
    const seen = shown.length > REACT_FRAMES ? shown[shown.length - 1 - REACT_FRAMES] : null;
    saw?.(seen);
    return seen ? holdToward(seen, run.x, run.y) : [0, 0];
  };
}
// the arrow a person holds toward the ghost they see, or none
export function holdToward(g: Ghost, x: number, y: number): Vec {
  if (g.wait || Math.hypot(g.at[0] - x, g.at[1] - y) <= GHOST_RELEASE) return [0, 0];
  return nearestArrow(g.at, x, y);
}
export function ghostRate(L: LevelData, walk: Walk, route: Route, rewinds = 0, seed = ARROW_SEED, tune: GhostTune = GHOST_TUNE): number | null {
  return rateFrom(L, walk, seed, s => playByGhost(L, walk, route, s, rewinds, tune));
}
// the ghost follower on L from `start` until it is reached, caught or out of time (scripts/ghostcatch.mjs reads its
// catch, and with `saw` what the fan saw)
export function playByGhost(L: LevelData, walk: Walk, route: Route, start: Vec, rewinds = 0, tune: GhostTune = GHOST_TUNE, saw?: (g: Ghost | null) => void): Run {
  return playBy(L, walk, ghostSteer(route, tune, saw), start, rewinds, route);
}

function decide(kind: BotKind, run: Run, f: number, h: Vec, rand: () => number): Vec {
  if (kind === 'random') return f % FPS === 0 ? randomHeading(run, rand) : h;
  return greedyHeading(run, f, GREEDY[kind], rand);
}

// toward the goal, turned by up to 100 degrees either way
function randomHeading(run: Run, rand: () => number): Vec {
  const [gx, gy] = run.L.goal;
  const a = Math.atan2(gy - run.y, gx - run.x) + (rand() * 200 - 100) * Math.PI / 180;
  return [Math.cos(a), Math.sin(a)];
}

// the cheapest of 16 headings (or standing still), as seen REACT seconds ago, turned by the heading noise
function greedyHeading(run: Run, f: number, b: Greedy, rand: () => number): Vec {
  const fr = Math.max(0, f - Math.floor(b.react * FPS));
  const enemies = enemiesSeen(run, fr, Math.max(0, fr - TRACK));
  const towers = run.enemyTowersAt(0);
  let best = 0, bestCost = Infinity;
  DIRS.forEach((d, k) => {
    const c = headingCost(run, d, enemies, towers, b.margin);
    if (c < bestCost) { bestCost = c; best = k; }
  });
  const noise = gauss(rand) * b.sigma * Math.PI / 180;
  const [dx, dy] = DIRS[best];
  if (dx === 0 && dy === 0) return [0, 0];
  const a = Math.atan2(dy, dx) + noise;
  return [Math.cos(a), Math.sin(a)];
}

// every living enemy at frame fr, and where it will be LOOKAHEAD seconds on at the speed it had since frame fr2
function enemiesSeen(run: Run, fr: number, fr2: number): Seen[] {
  const out: Seen[] = [];
  for (const e of run.enemies) {
    const t = fr / FPS;
    const now = e.tr.at(t);
    if (Number.isNaN(now[0]) || !e.tr.isAlive(t)) continue;
    out.push({ now, ahead: ahead(now, fr > fr2 ? e.tr.at(fr2 / FPS) : now, (fr - fr2) / FPS) });
  }
  return out;
}
function ahead(now: Vec, before: Vec, dt: number): Vec {
  if (dt <= 0 || Number.isNaN(before[0])) return now;
  const vx = (now[0] - before[0]) / dt, vy = (now[1] - before[1]) / dt;
  if (Math.hypot(vx, vy) > TOO_FAST) return now;
  return [now[0] + vx * LOOKAHEAD, now[1] + vy * LOOKAHEAD];
}

// distance left to the goal plus how deep the heading's points go into any sight (with a margin); a wall near is out
function headingCost(run: Run, d: Vec, enemies: Seen[], towers: { x: number; y: number }[], margin: number): number {
  const cx = run.x + d[0] * SPEED * LOOKAHEAD, cy = run.y + d[1] * SPEED * LOOKAHEAD;
  const nx = run.x + d[0] * SPEED * NEAR, ny = run.y + d[1] * SPEED * NEAR;
  let c = Math.hypot(cx - run.L.goal[0], cy - run.L.goal[1]);
  for (const e of enemies) {
    for (const [qx, qy] of [e.now, e.ahead]) {
      c += 4 * Math.max(0, RC + margin - Math.hypot(cx - qx, cy - qy));
      c += 8 * Math.max(0, RC + margin - Math.hypot(nx - qx, ny - qy));
    }
  }
  for (const w of towers) c += 4 * Math.max(0, RT + margin - Math.hypot(cx - w.x, cy - w.y));
  if (!run.walk.ok(nx, ny)) c += 1e7;
  return c;
}
