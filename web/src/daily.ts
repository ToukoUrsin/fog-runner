// Everyone plays the same three levels on the same day, so today's board is a fair race:
// a quick level that hooks a stranger, a pro level drawn from the date, then the real moment.
// The game picks them here and server/server.mjs imports this file as it is (Node type stripping) to refuse
// runs on other levels: types only, no TypeScript-only syntax and no imports.

export const LEVELS_PER_RUN = 3;

// casual: the casual bot's win rate; arrival: seconds the proven route takes; route_min_gap_8s: the smallest gap
// between the proven route and any sight edge in its first 8 s, map units; close_median: the median closest call of
// the casual bot's wins, map units; start_gap_5s: the smallest gap between the start point, standing still, and any
// sight edge in the first 5 s, map units (engine.ts startGap); arrow_rate: the share of jittered starts the arrow
// follower gets out from (scripts/arrow.mjs; null: no route or no start); ghost_rate: the same for the ghost follower,
// without the rewind (Task 51.3) (all from pipeline/publish.py)
export type DailyEntry = {
  id: string; tier: number; casual?: number; arrival?: number; route_min_gap_8s?: number | null; close_median?: number | null;
  start_gap_5s?: number | null; arrow_rate?: number | null; ghost_rate?: number | null;
};

// Task 28: level 1 is fair to a first-timer: the casual bot wins it at least FAIR_CASUAL of the time and a fan who
// stands still on its start stays at least START_GAP_MIN outside every sight for its first 5 s. When the index has such
// levels, level 1 is drawn only from them; an index without start_gap_5s falls back to the openers below.
export const FAIR_CASUAL = 0.6;
export const START_GAP_MIN = 400;

export function isFairStart(l: DailyEntry, casual = FAIR_CASUAL) {
  return (l.casual ?? 0) >= casual && l.start_gap_5s != null && l.start_gap_5s >= START_GAP_MIN;
}

// Task 42.2: level 1 is also one the gold arrow leads out of: the arrow follower gets out from at least ARROW_RATE_MIN
// of its jittered starts. Never relaxed: the arrival and route gap limits below relax counting only these levels. A
// level not measured (an index without arrow_rate) passes; with no rookie fair start passing, every one stays.
export const ARROW_RATE_MIN = 0.8;

export function isGuided(l: DailyEntry) {
  return l.arrow_rate === undefined || (l.arrow_rate !== null && l.arrow_rate >= ARROW_RATE_MIN);
}

// Task 51.3: level 1 is also one a fan who follows the gold ghost gets out of: the ghost follower (scripts/bots.ts
// ghostRate, without the rewind) gets out from at least GHOST_RATE_MIN of its jittered starts. Never relaxed while
// MOVING_MIN levels that could be level 1 (tiers 1 and 2, couldOpen) reach it: to keep them, the tier rule relaxes
// first (a tier-2 level may be level 1, FirstRule.top), then the fair-start rules as below. Task 52.4: when fewer reach
// it, Task 48's rule stands (rookie, fair, moving, clear, guided by the arrow follower) and level 1 is never a level
// whose ghost rate is under the best MOVING_MIN of the rookie levels that rule could open (FirstRule.ghost: their
// third-best rate). A level not measured (no ghost_rate) passes, and an index without ghost_rate keeps level 1 rookie.
export const GHOST_RATE_MIN = 0.8;
export type FirstRule = { top: number; ghost: number };   // the highest tier level 1 may be; the ghost rate it needs

export function isFollowable(l: DailyEntry, ghost = GHOST_RATE_MIN) {
  return l.ghost_rate === undefined || (l.ghost_rate !== null && l.ghost_rate >= ghost);
}

export function firstRule(levels: DailyEntry[]): FirstRule {
  if (levels.every(l => l.ghost_rate === undefined)) return { top: 1, ghost: GHOST_RATE_MIN };
  const reach = ghostRates(couldOpen(levels, 2)).filter(r => r >= GHOST_RATE_MIN).length;
  if (reach < MOVING_MIN) return { top: 1, ghost: ghostRates(couldOpen(levels, 1))[MOVING_MIN - 1] ?? 0 };
  const strict = levels.filter(l => l.tier === 1 && isGuided(l) && isMovingStart(l) && keepsClear(l) && isFollowable(l));
  return { top: strict.length >= MOVING_MIN ? 1 : 2, ghost: GHOST_RATE_MIN };
}
// these levels' ghost rates, best first (not measured: 0)
function ghostRates(levels: DailyEntry[]): number[] {
  return levels.map(l => l.ghost_rate ?? 0).sort((a, b) => b - a);
}
// the guided levels up to tier `top` that could be level 1 with every fair-start rule relaxed as far as it goes
export function couldOpen(levels: DailyEntry[], top: number): DailyEntry[] {
  const casual = FAIR_CASUAL_RELAXED[FAIR_CASUAL_RELAXED.length - 1];
  return levels.filter(l => l.tier <= top && isGuided(l) && isMovingStart(l, FAIR_ARRIVAL_MAX_S, casual) && keepsClear(l, ROUTE_GAP_FLOOR));
}

// the fair starts level 1 may be (rookie unless the rule relaxed the tier, at the ghost rate it needs) the arrow leads
// out of, else every one of those fair starts
function guidedFair(levels: DailyEntry[], casual: number, rule: FirstRule): DailyEntry[] {
  const fair = levels.filter(l => l.tier <= rule.top && isFairStart(l, casual) && isFollowable(l, rule.ghost));
  const guided = fair.filter(isGuided);
  return guided.length ? guided : fair;
}

// Task 34: level 1 also moves: a fair start whose proven route arrives within FAIR_ARRIVAL_S (Task 46.2: a fast first
// win, 25 s). While fewer than MOVING_MIN fair starts do, the limit relaxes a second at a time up to
// FAIR_ARRIVAL_MAX_S, and never further; with none even then, every fair start stays in the pool. Task 47.5: only those
// whose route keeps clear at ROUTE_GAP_FLOOR count (one under it, dropped below, held the limit at 25 s with two left).
export const FAIR_ARRIVAL_S = 25;
export const FAIR_ARRIVAL_MAX_S = 30;
export const MOVING_MIN = 3;

export function isMovingStart(l: DailyEntry, arrival = FAIR_ARRIVAL_S, casual = FAIR_CASUAL) {
  return isFairStart(l, casual) && l.arrival !== undefined && l.arrival <= arrival;
}

// Task 48: level 1's pool keeps MOVING_MIN. When even FAIR_ARRIVAL_MAX_S leaves fewer guided fair starts that keep clear
// at ROUTE_GAP_FLOOR, the casual win rate a fair start needs relaxes a step at a time through FAIR_CASUAL_RELAXED, and
// only as far as the step that makes three; when no step does, it stays at FAIR_CASUAL. The arrow rate, the start gap,
// the route gap floor and the arrival cap never relax (Tasks 39.3, 42.2, 46.2: the levels they keep out caught players).
export const FAIR_CASUAL_RELAXED = [0.55, 0.5];

// the casual win rate these levels' fair starts need
export function fairCasual(levels: DailyEntry[], rule = firstRule(levels)): number {
  const makesThree = (c: number) => clearFair(levels, c, rule).filter(l => isMovingStart(l, FAIR_ARRIVAL_MAX_S, c)).length >= MOVING_MIN;
  return [FAIR_CASUAL, ...FAIR_CASUAL_RELAXED].find(makesThree) ?? FAIR_CASUAL;
}

// the guided fair starts at this casual rate whose route keeps clear at the floor
function clearFair(levels: DailyEntry[], casual: number, rule: FirstRule): DailyEntry[] {
  return guidedFair(levels, casual, rule).filter(l => keepsClear(l, ROUTE_GAP_FLOOR));
}

// the arrival limit for these levels' fair starts (the guided ones while there are any)
export function fairArrival(levels: DailyEntry[], rule = firstRule(levels)): number {
  const casual = fairCasual(levels, rule), fair = clearFair(levels, casual, rule);
  let a = FAIR_ARRIVAL_S;
  while (a < FAIR_ARRIVAL_MAX_S && fair.filter(l => isMovingStart(l, a, casual)).length < MOVING_MIN) a++;
  return a;
}

// Task 39.3: level 1's proven route also keeps clear: at least ROUTE_GAP_MIN from every sight edge in its first 8 s
// (route_min_gap_8s; null: no sight could see it). While fewer than CLEAR_MIN of the fair starts level 1 would be drawn
// from do, the limit relaxes by ROUTE_GAP_STEP down to ROUTE_GAP_FLOOR; with none even then, they all stay.
export const ROUTE_GAP_MIN = 300;
export const ROUTE_GAP_STEP = 25;
export const ROUTE_GAP_FLOOR = 150;
export const CLEAR_MIN = 3;

export function keepsClear(l: DailyEntry, gap = ROUTE_GAP_MIN) {
  return l.route_min_gap_8s === null || (l.route_min_gap_8s !== undefined && l.route_min_gap_8s >= gap);
}

// the route gap limit for these levels' fair starts (the guided, moving ones while there are any)
export function clearGap(levels: DailyEntry[]): number {
  return gapFor(fairStarts(levels, firstRule(levels)));
}
function gapFor(fairs: DailyEntry[]): number {
  let g = ROUTE_GAP_MIN;
  while (g > ROUTE_GAP_FLOOR && fairs.filter(l => keepsClear(l, g)).length < CLEAR_MIN) g -= ROUTE_GAP_STEP;
  return g;
}

// the fair starts (the guided ones while there are any) that move, else all of those
function fairStarts(levels: DailyEntry[], rule: FirstRule): DailyEntry[] {
  const casual = fairCasual(levels, rule), fair = guidedFair(levels, casual, rule);
  const limit = fairArrival(levels, rule), moving = fair.filter(l => isMovingStart(l, limit, casual));
  return moving.length ? moving : fair;
}
// those of these fair starts that keep clear at their relaxed limit, else all of them
function clearOnes(fairs: DailyEntry[]): DailyEntry[] {
  const gap = gapFor(fairs), clear = fairs.filter(l => keepsClear(l, gap));
  return clear.length ? clear : fairs;
}

// without fair starts, level 1 is quick: a proven route this fast and a casual bot this lucky. While fewer than OPENERS_MIN levels
// are openers, the arrival limit relaxes a second at a time up to QUICK_ARRIVAL_MAX_S (publish.py opener_arrival)
export const QUICK_ARRIVAL_S = 20;
export const QUICK_ARRIVAL_MAX_S = 24;
export const QUICK_CASUAL = 0.5;
export const OPENERS_MIN = 6;
// the fewest openers a shipped index may have: below OPENERS_MIN the near miss still holds, level 1 just repeats sooner
export const OPENERS_FLOOR = 3;
// and it has a real near miss, never relaxed: its proven route passes within NEAR_GAP of a sight edge in its first
// 8 s, and the casual bot's wins pass within NEAR_CLOSE of one
export const NEAR_GAP = 400;
export const NEAR_CLOSE = 350;

// the board's day: UTC, the same on the server and on every booth screen
export function today(): string { return new Date().toISOString().slice(0, 10); }

function daySeed(day: string) { let h = 2166136261; for (const c of day) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; }

function dayNumber(day: string) { return Math.floor(Date.parse(day) / 86400000); }

export function isQuick(l: DailyEntry, arrival = QUICK_ARRIVAL_S) {
  return l.arrival !== undefined && l.arrival <= arrival && (l.casual ?? 0) >= QUICK_CASUAL;
}

export function isOpener(l: DailyEntry, arrival = QUICK_ARRIVAL_S) {
  return isQuick(l, arrival) && l.route_min_gap_8s != null && l.route_min_gap_8s <= NEAR_GAP
    && l.close_median != null && l.close_median <= NEAR_CLOSE;
}

// the arrival limit for these levels' rookie openers
export function openerArrival(levels: DailyEntry[]): number {
  const rookie = levels.filter(l => l.tier === 1);
  let a = QUICK_ARRIVAL_S;
  while (a < QUICK_ARRIVAL_MAX_S && rookie.filter(l => isOpener(l, a)).length < OPENERS_MIN) a++;
  return a;
}

// the rookie levels with a fair start the arrow leads out of (Task 42.2; else every fair start) that moves (else all of
// those), only those whose route keeps clear when any does; else, for an index without start_gap_5s, the quick ones
// with a near miss, else the quick ones, else every rookie level; else every level. Task 46.2: no slow level joins to
// make up a count (Task 42.2 let one in to keep three); Task 48: the casual rate relaxes to keep three (fairCasual),
// and when even that cannot, the pool may hold two. Task 51.3: only levels the ghost follower gets out of (firstRule),
// a tier-2 one among them when rookies alone do not make three; Task 52.4: when fewer than three that could be level 1
// do, the rookie levels Task 48 picks at its best three's ghost rate. In a fixed shuffled order, one step a day: the
// same on every machine, never the same level two days running while the pool has two or more. Level 2 is never level 1.
function firstLevel(levels: DailyEntry[], day: string): string {
  const pool = firstPool(levels).map(l => l.id);
  pool.sort((a, b) => daySeed(a) - daySeed(b) || (a < b ? -1 : 1));
  const n = dayNumber(day) % pool.length;
  return pool[n < 0 ? n + pool.length : n];
}

export function firstPool(levels: DailyEntry[]): DailyEntry[] {
  const fairs = fairStarts(levels, firstRule(levels));
  if (fairs.length) return clearOnes(fairs);
  const rookie = levels.filter(l => l.tier === 1);
  const quickLimit = openerArrival(levels);
  const quick = rookie.filter(l => isQuick(l, quickLimit)), near = quick.filter(l => isOpener(l, quickLimit));
  return near.length ? near : quick.length ? quick : rookie.length ? rookie : levels;
}

export function pickLevels(levels: DailyEntry[], featured: string | null, day: string): string[] {
  const out: string[] = [];
  let s = daySeed(day);
  for (let tier = 1; tier <= LEVELS_PER_RUN; tier++) {
    if (tier === LEVELS_PER_RUN && featured) { out.push(featured); break; }
    const pool = levels.filter(l => l.tier === tier && !out.includes(l.id));
    const p = pool.length ? pool : levels;
    s = Math.imul(s ^ (s >>> 15), 2246822519) >>> 0;
    out.push(tier === 1 ? firstLevel(levels, day) : p[s % p.length].id);
  }
  return out;
}
