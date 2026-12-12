// Everyone plays the same three levels on the same day, so today's board is a fair race:
// a quick level that hooks a stranger, a pro level drawn from the date, then the real moment.
// The game picks them here and server/server.mjs imports this file as it is (Node type stripping) to refuse
// runs on other levels: types only, no TypeScript-only syntax and no imports.

export const LEVELS_PER_RUN = 3;

// casual: the casual bot's win rate; arrival: seconds the proven route takes; route_min_gap_8s: the smallest gap
// between the proven route and any sight edge in its first 8 s, map units; close_median: the median closest call of
// the casual bot's wins, map units (all from pipeline/publish.py)
export type DailyEntry = {
  id: string; tier: number; casual?: number; arrival?: number; route_min_gap_8s?: number | null; close_median?: number | null;
};

// level 1 is always quick: a proven route this fast and a casual bot this lucky. While fewer than OPENERS_MIN levels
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

// the quick rookie levels with a near miss (else the quick ones, else every rookie level, for an index without the
// fields; else every level) in a fixed shuffled order, one step a day: the same on every machine, never the same level
// two days running while the pool has two or more. Rookie only, so level 1 can never be the day's tier-2 level as well.
function firstLevel(levels: DailyEntry[], day: string): string {
  const rookie = levels.filter(l => l.tier === 1), limit = openerArrival(levels);
  const quick = rookie.filter(l => isQuick(l, limit)), near = quick.filter(l => isOpener(l, limit));
  const pool = (near.length ? near : quick.length ? quick : rookie.length ? rookie : levels).map(l => l.id);
  pool.sort((a, b) => daySeed(a) - daySeed(b) || (a < b ? -1 : 1));
  const n = dayNumber(day) % pool.length;
  return pool[n < 0 ? n + pool.length : n];
}

export function pickLevels(levels: DailyEntry[], featured: string | null, day: string): string[] {
  const out: string[] = [];
  let s = daySeed(day);
  for (let tier = 1; tier <= LEVELS_PER_RUN; tier++) {
    if (tier === LEVELS_PER_RUN && featured) { out.push(featured); break; }
    const pool = levels.filter(l => l.tier === tier);
    const p = pool.length ? pool : levels;
    s = Math.imul(s ^ (s >>> 15), 2246822519) >>> 0;
    out.push(tier === 1 ? firstLevel(levels, day) : p[s % p.length].id);
  }
  return out;
}
