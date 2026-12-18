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
// without the rewind (Task 51.3); start_gap_6s: start_gap_5s over 6 s (Task 56.7); end_sights_5s: how many enemy sights
// come within END_SIGHTS_NEAR of the proven route in its last 5 s (Task 65.1; null: no route) (all from pipeline/publish.py)
export type DailyEntry = {
  id: string; tier: number; casual?: number; arrival?: number; route_min_gap_8s?: number | null; close_median?: number | null;
  start_gap_5s?: number | null; start_gap_6s?: number | null; arrow_rate?: number | null; ghost_rate?: number | null;
  end_sights_5s?: number | null;
};

// Task 28: level 1 is fair to a first-timer: the casual bot wins it at least FAIR_CASUAL of the time and a fan who
// stands still on its start stays at least START_GAP_MIN outside every sight for its first 5 s. When the index has such
// levels, level 1 is drawn only from them; an index without start_gap_5s falls back to the openers below.
export const FAIR_CASUAL = 0.6;
export const START_GAP_MIN = 400;

export function isFairStart(l: DailyEntry, casual = FAIR_CASUAL) {
  return (l.casual ?? 0) >= casual && hasQuietStart(l);
}

// Task 42.2: level 1 is also one the gold arrow leads out of: the arrow follower gets out from at least ARROW_RATE_MIN
// of its jittered starts. Never relaxed: the arrival and route gap limits below relax counting only these levels. A
// level not measured (an index without arrow_rate) passes; with no rookie fair start passing, every one stays.
export const ARROW_RATE_MIN = 0.8;

export function isGuided(l: DailyEntry) {
  return l.arrow_rate === undefined || (l.arrow_rate !== null && l.arrow_rate >= ARROW_RATE_MIN);
}

// Task 54: level 1 is chosen by the ghost. It is drawn from every shipped level but the featured one, of any tier,
// whose ghost follower (scripts/bots.ts ghostRate: 0.3 s late, without the rewind; measured, ghost_rate) gets out from
// at least GHOST_RATE_MIN of its jittered starts and whose start is quiet (nobody sees it for 5 s). The casual,
// arrival, clear-route and arrow limits do not apply to it. While fewer than GHOST_POOL_MIN levels qualify, Task 48's
// rule below stands as the fallback (rookie, fair, moving, clear, guided by the arrow), and Task 52.4 keeps it from a
// level whose ghost rate is under the best MOVING_MIN of the rookie levels it could open (fallbackGhost). Task 67:
// two are enough (the shipped index has two short, clear levels): level 1 alternates between them day by day.
export const GHOST_RATE_MIN = 0.8;
export const GHOST_POOL_MIN = 2;

export function hasQuietStart(l: DailyEntry) {
  return l.start_gap_5s != null && l.start_gap_5s >= START_GAP_MIN && startsClear(l);
}

// Task 56.7: "level 1 starts under four enemy sight domes moving toward the player; holding Down got caught about 5 s
// in, twice". Level 1 is never a level where a sight comes within START_CLEAR_MIN of the start in its first
// START_CLEAR_S s (start_gap_6s; null: nothing sees it). Never relaxed: a quiet start needs it, so the ghost pool and
// every fair start do, and the openers fallback keeps only those that pass while any does. Not measured (an index
// without start_gap_6s): passes; the shipped index is checked to carry it (tests/daily.test.ts).
export const START_CLEAR_S = 6;
export const START_CLEAR_MIN = 300;

export function startsClear(l: DailyEntry) {
  return l.start_gap_6s === undefined || l.start_gap_6s === null || l.start_gap_6s >= START_CLEAR_MIN;
}

// the levels level 1 is drawn from by the ghost
export function ghostPool(levels: DailyEntry[], featured: string | null = null): DailyEntry[] {
  return levels.filter(l => l.id !== featured && l.ghost_rate != null && l.ghost_rate >= GHOST_RATE_MIN && hasQuietStart(l));
}

// Task 65.1: "each time it was led to the top edge of the map, where six enemy sights converge with about 10 s left"
// (a 45 s route). Level 1 is drawn only from the ghost pool's levels whose proven route arrives within SHORT_ARRIVAL_S
// (while fewer than GHOST_POOL_MIN do, relaxed a second at a time up to SHORT_ARRIVAL_MAX_S, never further) and that
// end clear: no more than END_SIGHTS_MAX enemy sights come within END_SIGHTS_NEAR of the route in its last END_SIGHTS_S
// s (end_sights_5s; null or not measured: passes; the shipped index is checked to carry it). Task 66: while fewer than
// GHOST_POOL_MIN do even at SHORT_ARRIVAL_MAX_S, the end limit relaxes to the first of END_SIGHTS_RELAXED that makes
// GHOST_POOL_MIN (none does: it stays). The ghost rate never relaxes. While fewer than GHOST_POOL_MIN levels are that
// short and clear, Task 54's fallback below stands, ending clear where any does.
export const SHORT_ARRIVAL_S = 30;
export const SHORT_ARRIVAL_MAX_S = 36;
export const END_SIGHTS_S = 5;
export const END_SIGHTS_NEAR = 800;
export const END_SIGHTS_MAX = 2;
export const END_SIGHTS_RELAXED = [3, 4];

export function endsClear(l: DailyEntry, most = END_SIGHTS_MAX) {
  return l.end_sights_5s == null || l.end_sights_5s <= most;
}

function arrivesBy(l: DailyEntry, arrival: number) {
  return l.arrival !== undefined && l.arrival <= arrival;
}

// the ghost pool's levels within an arrival limit and an end-sights limit
function shortOnes(levels: DailyEntry[], featured: string | null, arrival: number, most: number): DailyEntry[] {
  return ghostPool(levels, featured).filter(l => arrivesBy(l, arrival) && endsClear(l, most));
}

// the arrival limit for the ghost pool's levels that end clear
export function shortArrival(levels: DailyEntry[], featured: string | null = null): number {
  let a = SHORT_ARRIVAL_S;
  while (a < SHORT_ARRIVAL_MAX_S && shortOnes(levels, featured, a, END_SIGHTS_MAX).length < GHOST_POOL_MIN) a++;
  return a;
}

// the end-sights limit at that arrival limit
export function shortEnds(levels: DailyEntry[], featured: string | null = null): number {
  const a = shortArrival(levels, featured);
  const keeps = (most: number) => shortOnes(levels, featured, a, most).length >= GHOST_POOL_MIN;
  if (keeps(END_SIGHTS_MAX)) return END_SIGHTS_MAX;
  return END_SIGHTS_RELAXED.find(keeps) ?? END_SIGHTS_MAX;
}

// the levels level 1 is drawn from by the ghost, short and ending clear
export function shortPool(levels: DailyEntry[], featured: string | null = null): DailyEntry[] {
  return shortOnes(levels, featured, shortArrival(levels, featured), shortEnds(levels, featured));
}

export function isFollowable(l: DailyEntry, ghost = GHOST_RATE_MIN) {
  return l.ghost_rate === undefined || (l.ghost_rate !== null && l.ghost_rate >= ghost);
}

// the ghost rate the fallback needs: the third best of the rookie levels it could open (not measured: 0; a level not
// measured passes isFollowable, so an index without ghost_rate keeps Task 48's rule as it was)
export function fallbackGhost(levels: DailyEntry[]): number {
  return couldOpen(levels).map(l => l.ghost_rate ?? 0).sort((a, b) => b - a)[MOVING_MIN - 1] ?? 0;
}
// the guided rookie levels that could be level 1 with every fair-start rule relaxed as far as it goes
export function couldOpen(levels: DailyEntry[]): DailyEntry[] {
  const casual = FAIR_CASUAL_RELAXED[FAIR_CASUAL_RELAXED.length - 1];
  return levels.filter(l => l.tier === 1 && isGuided(l) && isMovingStart(l, FAIR_ARRIVAL_MAX_S, casual) && keepsClear(l, ROUTE_GAP_FLOOR));
}

// the rookie fair starts at the ghost rate the fallback needs the arrow leads out of, else every one of those
function guidedFair(levels: DailyEntry[], casual: number, ghost: number): DailyEntry[] {
  const fair = levels.filter(l => l.tier === 1 && isFairStart(l, casual) && isFollowable(l, ghost));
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
export function fairCasual(levels: DailyEntry[], ghost = fallbackGhost(levels)): number {
  const makesThree = (c: number) => clearFair(levels, c, ghost).filter(l => isMovingStart(l, FAIR_ARRIVAL_MAX_S, c)).length >= MOVING_MIN;
  return [FAIR_CASUAL, ...FAIR_CASUAL_RELAXED].find(makesThree) ?? FAIR_CASUAL;
}

// the guided fair starts at this casual rate whose route keeps clear at the floor
function clearFair(levels: DailyEntry[], casual: number, ghost: number): DailyEntry[] {
  return guidedFair(levels, casual, ghost).filter(l => keepsClear(l, ROUTE_GAP_FLOOR));
}

// the arrival limit for these levels' fair starts (the guided ones while there are any)
export function fairArrival(levels: DailyEntry[], ghost = fallbackGhost(levels)): number {
  const casual = fairCasual(levels, ghost), fair = clearFair(levels, casual, ghost);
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
  return gapFor(fairStarts(levels, fallbackGhost(levels)));
}
function gapFor(fairs: DailyEntry[]): number {
  let g = ROUTE_GAP_MIN;
  while (g > ROUTE_GAP_FLOOR && fairs.filter(l => keepsClear(l, g)).length < CLEAR_MIN) g -= ROUTE_GAP_STEP;
  return g;
}

// the fair starts (the guided ones while there are any) that move, else all of those
function fairStarts(levels: DailyEntry[], ghost: number): DailyEntry[] {
  const casual = fairCasual(levels, ghost), fair = guidedFair(levels, casual, ghost);
  const limit = fairArrival(levels, ghost), moving = fair.filter(l => isMovingStart(l, limit, casual));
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
// and when even that cannot, the pool may hold two. Task 52.4: only those at the rookies' best three's ghost rate
// (fallbackGhost). Task 54: all of this is the fallback: while GHOST_POOL_MIN levels qualify, level 1 is drawn from
// the ghost pool alone (Task 65.1: its short levels that end clear, shortPool), and the fallback keeps those that end
// clear while any does. Task 66: the fallback never draws a level measured under GHOST_RATE_MIN while any level
// reaches it: then level 1 is drawn from the short pool's fewer levels, else from the whole ghost pool. In a fixed
// shuffled order, one step a day: the same on every machine, never the same level two days running while the pool has
// two or more. Level 2 is never level 1.
function firstLevel(levels: DailyEntry[], featured: string | null, day: string): string {
  const pool = firstPool(levels, featured).map(l => l.id);
  pool.sort((a, b) => daySeed(a) - daySeed(b) || (a < b ? -1 : 1));
  const n = dayNumber(day) % pool.length;
  return pool[n < 0 ? n + pool.length : n];
}

export function firstPool(levels: DailyEntry[], featured: string | null = null): DailyEntry[] {
  const short = shortPool(levels, featured);
  if (short.length >= GHOST_POOL_MIN) return short;
  const pool = fallbackPool(levels), clear = pool.filter(l => endsClear(l)), fallback = clear.length ? clear : pool;
  if (fallback.every(l => isFollowable(l))) return fallback;
  const ghost = short.length ? short : ghostPool(levels, featured);
  return ghost.length ? ghost : fallback;
}

function fallbackPool(levels: DailyEntry[]): DailyEntry[] {
  const fairs = fairStarts(levels, fallbackGhost(levels));
  if (fairs.length) return clearOnes(fairs);
  const rookie = levels.filter(l => l.tier === 1);
  const quickLimit = openerArrival(levels);
  const quick = rookie.filter(l => isQuick(l, quickLimit)), near = quick.filter(l => isOpener(l, quickLimit));
  const pool = near.length ? near : quick.length ? quick : rookie.length ? rookie : levels;
  const clear = pool.filter(startsClear);
  return clear.length ? clear : pool;
}

export function pickLevels(levels: DailyEntry[], featured: string | null, day: string): string[] {
  const out: string[] = [];
  let s = daySeed(day);
  for (let tier = 1; tier <= LEVELS_PER_RUN; tier++) {
    if (tier === LEVELS_PER_RUN && featured) { out.push(featured); break; }
    // Task 54: level 1 may be of any tier, so a tier with no level left draws from the others (a one-level index repeats)
    const others = levels.filter(l => !out.includes(l.id)), pool = others.filter(l => l.tier === tier);
    const p = pool.length ? pool : others.length ? others : levels;
    s = Math.imul(s ^ (s >>> 15), 2246822519) >>> 0;
    out.push(tier === 1 ? firstLevel(levels, featured, day) : p[s % p.length].id);
  }
  return out;
}
