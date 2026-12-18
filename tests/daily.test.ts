// The daily pick (web/src/daily.ts): level 1 is a level the ghost follower gets out of from a quiet start (Task 54;
// else a fair start, else, for an older index, a quick level), never the same two days running; level 2 is drawn from
// the date as before and is never level 1; the featured moment stays third. The same file runs in the game, the server
// and scripts/runlength.mjs, so one pick here is the pick everywhere.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import {
  pickLevels, isQuick, isOpener, openerArrival, isFairStart, firstPool, QUICK_ARRIVAL_S, QUICK_ARRIVAL_MAX_S, QUICK_CASUAL,
  OPENERS_MIN, NEAR_GAP, NEAR_CLOSE, FAIR_CASUAL, START_GAP_MIN, isMovingStart, fairArrival, FAIR_ARRIVAL_S,
  FAIR_ARRIVAL_MAX_S, MOVING_MIN, keepsClear, clearGap, ROUTE_GAP_MIN, ROUTE_GAP_FLOOR, CLEAR_MIN, DailyEntry,
  ARROW_RATE_MIN, isGuided, fairCasual, FAIR_CASUAL_RELAXED, GHOST_RATE_MIN, isFollowable, fallbackGhost, ghostPool,
  hasQuietStart, GHOST_POOL_MIN, startsClear, START_CLEAR_S, START_CLEAR_MIN, SHORT_ARRIVAL_S, SHORT_ARRIVAL_MAX_S,
  END_SIGHTS_S, END_SIGHTS_NEAR, END_SIGHTS_MAX, endsClear, shortArrival, shortPool, END_SIGHTS_RELAXED, shortEnds,
} from '../web/src/daily';
import { startGap, LevelData } from '../web/src/engine';

const DATA = path.join(__dirname, '..', 'web', 'public', 'data');
const hasIndex = fs.existsSync(path.join(DATA, 'index.json'));

function days(first: string, n: number): string[] {
  const t0 = Date.parse(first);
  return Array.from({ length: n }, (_, i) => new Date(t0 + i * 86400000).toISOString().slice(0, 10));
}

// the tier-2 pick as it was before level 1 became quick: the second step of the date's seed
function tier2Before(levels: DailyEntry[], day: string): string {
  let s = 2166136261;
  for (const c of day) s = Math.imul(s ^ c.charCodeAt(0), 16777619);
  s >>>= 0;
  for (let k = 0; k < 2; k++) s = Math.imul(s ^ (s >>> 15), 2246822519) >>> 0;
  const pool = levels.filter(l => l.tier === 2);
  return pool[s % pool.length].id;
}

function expectQuickFirstLevels(levels: DailyEntry[], featured: string | null, dates: string[]) {
  const byId = new Map(levels.map(l => [l.id, l]));
  const firsts = dates.map(d => pickLevels(levels, featured, d)[0]);
  const limit = openerArrival(levels);
  expect(limit).toBeLessThanOrEqual(QUICK_ARRIVAL_MAX_S);
  for (const id of firsts) {
    const l = byId.get(id)!;
    expect(l.arrival, id).toBeLessThanOrEqual(limit);
    expect(l.casual, id).toBeGreaterThanOrEqual(QUICK_CASUAL);
  }
  for (let i = 1; i < firsts.length; i++) expect(firsts[i], `${dates[i - 1]} and ${dates[i]}`).not.toBe(firsts[i - 1]);
  return firsts;
}

describe('the daily pick on a hand-made index', () => {
  const levels: DailyEntry[] = [
    { id: 'quick-a', tier: 1, casual: 0.8, arrival: 9 },
    { id: 'quick-b', tier: 1, casual: 0.5, arrival: 20 },
    { id: 'quick-c', tier: 1, casual: 0.6, arrival: 12.5 },
    { id: 'slow-rookie', tier: 1, casual: 0.9, arrival: 24.1 },
    { id: 'hard-rookie', tier: 1, casual: 0.49, arrival: 8 },
    { id: 'quick-pro', tier: 2, casual: 0.52, arrival: 9 },
    { id: 'pro-a', tier: 2, casual: 0.4, arrival: 10 },
    { id: 'pro-b', tier: 2, casual: 0.35, arrival: 20 },
    { id: 'pro-c', tier: 2, casual: 0.31, arrival: 30 },
    { id: 'hard', tier: 3, casual: 0.1, arrival: 25 },
  ];
  const dates = days('2026-12-11', 60);

  it('calls a level quick only within both limits', () => {
    expect(levels.filter(l => isQuick(l)).map(l => l.id)).toEqual(['quick-a', 'quick-b', 'quick-c', 'quick-pro']);
    expect(isQuick({ id: 'no-fields', tier: 1 })).toBe(false);
    expect(QUICK_ARRIVAL_S).toBe(20);
  });

  it('opens 60 consecutive days on a quick rookie level (no openers: within the relaxed 24 s), never the same one two days running', () => {
    expect(openerArrival(levels)).toBe(QUICK_ARRIVAL_MAX_S);
    const firsts = expectQuickFirstLevels(levels, 'feat', dates);
    expect(new Set(firsts)).toEqual(new Set(['quick-a', 'quick-b', 'quick-c']));
  });

  it('never plays one level twice in a day', () => {
    for (const d of dates) expect(new Set(pickLevels(levels, 'feat', d)).size).toBe(3);
  });

  it('keeps the second level as it was and the featured level third', () => {
    for (const d of dates) {
      const [, second, third] = pickLevels(levels, 'feat', d);
      expect(second).toBe(tier2Before(levels, d));
      expect(third).toBe('feat');
    }
  });

  it('is the same pick whatever order the index lists the levels in', () => {
    const shuffled = [...levels].reverse();
    for (const d of dates) expect(pickLevels(shuffled, 'feat', d)[0]).toBe(pickLevels(levels, 'feat', d)[0]);
  });

  it('falls back to a tier-1 level for an index without the fields', () => {
    const old = levels.map(({ id, tier }) => ({ id, tier }));
    for (const d of dates) expect(old.find(l => l.id === pickLevels(old, null, d)[0])!.tier).toBe(1);
  });
});

// Tasks 21 and 24: level 1 has a real near miss: its proven route within NEAR_GAP of a sight edge in its first 8 s and
// the casual bot's wins within NEAR_CLOSE of one. While fewer than OPENERS_MIN levels are openers, the arrival limit
// relaxes a second at a time up to QUICK_ARRIVAL_MAX_S; the near miss never relaxes.
const near = (id: string, arrival = 10, route_min_gap_8s: number | null = 100, close_median: number | null = 100): DailyEntry =>
  ({ id, tier: 1, casual: 0.7, arrival, route_min_gap_8s, close_median });

describe('the first level has a near miss', () => {
  const levels: DailyEntry[] = [
    { id: 'near-a', tier: 1, casual: 0.8, arrival: 9, route_min_gap_8s: 301, close_median: 200 },
    { id: 'near-b', tier: 1, casual: 0.6, arrival: QUICK_ARRIVAL_S, route_min_gap_8s: NEAR_GAP, close_median: NEAR_CLOSE },
    near('far-route', 10, NEAR_GAP + 1),
    near('far-bot', 10, 100, NEAR_CLOSE + 1),
    near('no-gap', 10, null),
    near('no-close', 10, 100, null),
    near('near-late', 22),
    near('near-slow', 24.5),
    { id: 'pro', tier: 2, casual: 0.4, arrival: 10, route_min_gap_8s: 50, close_median: 50 },
  ];
  const firstsOf = (ls: DailyEntry[]) => new Set(days('2026-12-11', 60).map(d => pickLevels(ls, 'feat', d)[0]));

  it('calls a level an opener only when it is quick and both its near misses are within the limits', () => {
    expect(levels.filter(l => isOpener(l)).map(l => l.id)).toEqual(['near-a', 'near-b']);
  });

  it('relaxes the arrival limit to 24 s at most while fewer than six levels are openers', () => {
    expect(openerArrival(levels)).toBe(QUICK_ARRIVAL_MAX_S);
    expect(firstsOf(levels)).toEqual(new Set(['near-a', 'near-b', 'near-late']));
  });

  it('relaxes it a second at a time, and not at all with six openers', () => {
    const five = Array.from({ length: OPENERS_MIN - 1 }, (_, k) => near(`o-${k}`));
    expect(openerArrival([...five, near('late', 21.5)])).toBe(22);
    expect(openerArrival([...five, near('o-5'), near('late', 21.5)])).toBe(QUICK_ARRIVAL_S);
    expect(firstsOf([...five, near('o-5'), near('late', 21.5)]).has('late')).toBe(false);
  });

  it('never relaxes the near miss', () => {
    const wide = Array.from({ length: 9 }, (_, k) => near(`w-${k}`, 10, 100, NEAR_CLOSE + 1));
    expect(openerArrival(wide)).toBe(QUICK_ARRIVAL_MAX_S);
    expect(wide.some(l => isOpener(l, QUICK_ARRIVAL_MAX_S))).toBe(false);
  });

  it('falls back to the quick levels when none has a near miss', () => {
    const none = levels.map(l => ({ ...l, route_min_gap_8s: 5000 }));
    for (const d of days('2026-12-11', 60)) {
      expect(isQuick(none.find(l => l.id === pickLevels(none, 'feat', d)[0])!, QUICK_ARRIVAL_MAX_S)).toBe(true);
    }
  });
});

// Task 28: level 1 is fair to a first-timer: casual rate at least FAIR_CASUAL and the start at least START_GAP_MIN
// outside every sight for its first 5 s. Those levels, when the index has any, are the only level-1 pool.
const fair = (id: string, casual = 0.7, start_gap_5s: number | null = 1000, tier = 1): DailyEntry =>
  ({ id, tier, casual, arrival: 40, route_min_gap_8s: 3000, close_median: 300, start_gap_5s });

describe('the first level has a fair start', () => {
  const levels: DailyEntry[] = [
    fair('fair-a'), fair('fair-b', FAIR_CASUAL, START_GAP_MIN), fair('fair-c', 0.9, 5000),
    fair('lucky-rim', 0.8, START_GAP_MIN - 1), fair('hard-start', FAIR_CASUAL - 0.01), fair('unmeasured', 0.8, null),
    { id: 'quick-opener', tier: 1, casual: 0.7, arrival: 9, route_min_gap_8s: 100, close_median: 100, start_gap_5s: 120 },
    fair('fair-pro', 0.65, 3000, 2), fair('pro', 0.4, 3000, 2), fair('hard', 0.2, 3000, 3),
  ];
  const dates = days('2026-12-11', 60);

  it('calls a start fair only at both limits or beyond', () => {
    expect(levels.filter(l => isFairStart(l)).map(l => l.id)).toEqual(['fair-a', 'fair-b', 'fair-c', 'fair-pro']);
  });

  it('draws level 1 only from the fair rookie levels, every one of them, never the same two days running', () => {
    const firsts = dates.map(d => pickLevels(levels, 'feat', d)[0]);
    expect(new Set(firsts)).toEqual(new Set(['fair-a', 'fair-b', 'fair-c']));
    for (let i = 1; i < firsts.length; i++) expect(firsts[i], dates[i]).not.toBe(firsts[i - 1]);
  });

  it('keeps the featured level third and the second level as it was', () => {
    for (const d of dates) {
      const [, second, third] = pickLevels(levels, 'feat', d);
      expect(second).toBe(tier2Before(levels, d));
      expect(third).toBe('feat');
    }
  });

  it('falls back to the openers when no level has a fair start', () => {
    const none = levels.map(l => ({ ...l, start_gap_5s: null }));
    expect(firstPool(none).map(l => l.id)).toEqual(['quick-opener']);
  });
});

// Task 34: level 1 moves: a fair start whose proven route arrives within FAIR_ARRIVAL_S (25 s since Task 46.2). While
// fewer than MOVING_MIN fair starts do, the limit relaxes a second at a time up to FAIR_ARRIVAL_MAX_S (30 s); with none
// even then, every fair start.
const moving = (id: string, arrival: number, casual = 0.7, tier = 1): DailyEntry => ({ ...fair(id, casual, 1000, tier), arrival });

describe('the first level moves', () => {
  const levels: DailyEntry[] = [
    moving('m-a', 12), moving('m-b', FAIR_ARRIVAL_S), moving('m-c', 24.5), moving('m-late', 25.5), moving('slow-fair', 44),
    moving('quick-unfair', 10, FAIR_CASUAL - 0.01), moving('quick-pro', 10, 0.7, 2), fair('pro', 0.4, 3000, 2),
  ];
  const firstsOf = (ls: DailyEntry[]) => new Set(days('2026-12-11', 60).map(d => pickLevels(ls, 'feat', d)[0]));

  it('calls a start moving only when it is fair and arrives within the limit', () => {
    expect(levels.filter(l => isMovingStart(l)).map(l => l.id)).toEqual(['m-a', 'm-b', 'm-c', 'quick-pro']);
    expect(isMovingStart({ id: 'no-arrival', tier: 1, casual: 0.9, start_gap_5s: 1000 })).toBe(false);
  });

  it('draws level 1 only from the moving fair starts, every one of them, never the same two days running', () => {
    expect(fairArrival(levels)).toBe(FAIR_ARRIVAL_S);
    expect(firstsOf(levels)).toEqual(new Set(['m-a', 'm-b', 'm-c']));
    const firsts = days('2026-12-11', 60).map(d => pickLevels(levels, 'feat', d)[0]);
    for (let i = 1; i < firsts.length; i++) expect(firsts[i]).not.toBe(firsts[i - 1]);
  });

  it('relaxes the limit a second at a time up to 30 s while fewer than three fair starts move, never further', () => {
    expect(FAIR_ARRIVAL_S).toBe(25); expect(FAIR_ARRIVAL_MAX_S).toBe(30);
    const two = [moving('m-a', 12), moving('m-b', 20)];
    expect(fairArrival([...two, moving('late', 26.5)])).toBe(27);
    expect(firstsOf([...two, moving('late', 26.5), moving('later', 28)])).toEqual(new Set(['m-a', 'm-b', 'late']));
    expect(fairArrival([...two, moving('too-late', 30.5)])).toBe(FAIR_ARRIVAL_MAX_S);
    // Task 46.2: a fast first win: with only two moving even at 30 s, the slow fair start does not join them
    expect(firstsOf([...two, moving('too-late', 30.5)])).toEqual(new Set(['m-a', 'm-b']));
  });

  it('does not count tier-2 levels towards the three', () => {
    expect(fairArrival([moving('m-a', 12), moving('m-b', 20), moving('quick-pro', 10, 0.7, 2)])).toBe(FAIR_ARRIVAL_MAX_S);
  });

  it('keeps every fair start when none arrives within 30 s', () => {
    const slow = [moving('s-a', 40), moving('s-b', 36), moving('unfair', 10, 0.3)];
    expect(firstPool(slow).map(l => l.id)).toEqual(['s-a', 's-b']);
  });
});

// Task 39.3: "Rookie level 1 (2796218-g1-3351-thanatos-home) caught me about 3 s after I started moving": its proven
// route comes within 136 units of a sight in its first 8 s. Level 1's route keeps ROUTE_GAP_MIN clear; while fewer than
// CLEAR_MIN fair starts do, the limit relaxes by 25 down to ROUTE_GAP_FLOOR; with none even then, every fair start.
const clearOf = (id: string, route_min_gap_8s: number | null, arrival = 20, tier = 1): DailyEntry =>
  ({ ...moving(id, arrival, 0.7, tier), route_min_gap_8s });

describe('the first level keeps clear of the sights', () => {
  const firstsOf = (ls: DailyEntry[]) => new Set(days('2026-12-11', 60).map(d => pickLevels(ls, 'feat', d)[0]));

  it('calls a route clear at the limit or beyond, or with no sight to see it', () => {
    expect(keepsClear(clearOf('at', ROUTE_GAP_MIN))).toBe(true);
    expect(keepsClear(clearOf('under', ROUTE_GAP_MIN - 1))).toBe(false);
    expect(keepsClear(clearOf('unseen', null))).toBe(true);
    expect(keepsClear({ id: 'unmeasured', tier: 1 })).toBe(false);
    expect(keepsClear(clearOf('relaxed', 175), 175)).toBe(true);
  });

  it('draws level 1 only from the fair starts that keep 300 units clear, every one of them', () => {
    const ls = [clearOf('c-a', 2940), clearOf('c-b', 4808), clearOf('c-c', ROUTE_GAP_MIN), clearOf('near', 136), clearOf('pro', 5000, 20, 2)];
    expect(clearGap(ls)).toBe(ROUTE_GAP_MIN);
    expect(firstPool(ls).map(l => l.id)).toEqual(['c-a', 'c-b', 'c-c']);
    expect(firstsOf(ls)).toEqual(new Set(['c-a', 'c-b', 'c-c']));
  });

  it('relaxes the limit by 25 units at a time down to 150 while fewer than three fair starts keep clear', () => {
    const two = [clearOf('c-a', 2940), clearOf('c-b', 988)];
    expect(clearGap([...two, clearOf('close', 240), clearOf('closer', 210)])).toBe(225);
    expect(firstPool([...two, clearOf('close', 240), clearOf('closer', 210)]).map(l => l.id)).toEqual(['c-a', 'c-b', 'close']);
    expect(clearGap([...two, clearOf('rim', ROUTE_GAP_FLOOR)])).toBe(ROUTE_GAP_FLOOR);
    expect(firstPool([...two, clearOf('rim', ROUTE_GAP_FLOOR)]).length).toBe(CLEAR_MIN);
    expect(clearGap([...two, clearOf('near', 136)])).toBe(ROUTE_GAP_FLOOR);
    expect(firstPool([...two, clearOf('near', 136)]).map(l => l.id)).toEqual(['c-a', 'c-b']);
  });

  it('counts only the fair starts level 1 is drawn from: rookie, and moving while any moves', () => {
    const ls = [clearOf('c-a', 2940), clearOf('c-b', 988), clearOf('slow', 4000, 44), clearOf('pro', 5000, 20, 2), clearOf('near', 200)];
    expect(clearGap(ls)).toBe(200);
    expect(firstPool(ls).map(l => l.id)).toEqual(['c-a', 'c-b', 'near']);
  });

  // Task 47.5: a fast route under the floor held the arrival limit at 25 s and left level 1 two levels
  it('relaxes the arrival limit past a fast fair start whose route is under the floor', () => {
    const ls = [clearOf('c-a', 2940, 12), clearOf('c-b', 988, 20), clearOf('near', 136, 17), clearOf('late', 3000, 27)];
    expect(fairArrival(ls)).toBe(27);
    expect(firstPool(ls).map(l => l.id)).toEqual(['c-a', 'c-b', 'late']);
    expect(fairArrival(ls.slice(0, 3))).toBe(FAIR_ARRIVAL_MAX_S);
    expect(firstPool(ls.slice(0, 3)).map(l => l.id)).toEqual(['c-a', 'c-b']);
  });

  it('keeps every fair start when none keeps 150 units clear', () => {
    const ls = [clearOf('n-a', 136), clearOf('n-b', 100), clearOf('n-c', 149)];
    expect(firstPool(ls).map(l => l.id)).toEqual(['n-a', 'n-b', 'n-c']);
  });
});

// Task 42.2: level 1 is one the gold arrow leads out of: arrow_rate at least ARROW_RATE_MIN (never relaxed); the
// arrival and route gap limits relax counting only those. Task 46.2: no slow one joins to make up three.
const rated = (l: DailyEntry, arrow_rate: number | null): DailyEntry => ({ ...l, arrow_rate });

describe('the first level is one the gold arrow leads out of', () => {
  it('calls a level guided at the limit or beyond, or when it was not measured', () => {
    expect(isGuided(rated(clearOf('at', 3000), ARROW_RATE_MIN))).toBe(true);
    expect(isGuided(rated(clearOf('under', 3000), ARROW_RATE_MIN - 0.01))).toBe(false);
    expect(isGuided(rated(clearOf('no-route', 3000), null))).toBe(false);
    expect(isGuided(clearOf('unmeasured', 3000))).toBe(true);
  });

  it('draws level 1 only from the guided fair starts', () => {
    const ls = [rated(clearOf('g-a', 3000), 1), rated(clearOf('g-b', 3000), ARROW_RATE_MIN), rated(clearOf('g-c', 3000), 0.95),
      rated(clearOf('lost', 3000), 0.02)];
    expect(firstPool(ls).map(l => l.id)).toEqual(['g-a', 'g-b', 'g-c']);
  });

  it('relaxes the arrival limit counting only the guided fair starts', () => {
    const ls = [rated(moving('g-a', 12), 1), rated(moving('g-b', 20), 1), rated(moving('lost', 10), 0.1), rated(moving('late', 28), 1)];
    expect(fairArrival(ls)).toBe(28);
    expect(firstPool(ls).map(l => l.id)).toEqual(['g-a', 'g-b', 'late']);
  });

  it('relaxes the route gap limit counting only the guided fair starts', () => {
    const ls = [rated(clearOf('g-a', 2940), 1), rated(clearOf('g-b', 988), 1), rated(clearOf('lost', 3000), 0.1), rated(clearOf('close', 240), 1)];
    expect(clearGap(ls)).toBe(225);
    expect(firstPool(ls).map(l => l.id)).toEqual(['g-a', 'g-b', 'close']);
  });

  // Task 46.2: the judges' 45 s level 1 was a slow guided level Task 42.2 let in to keep three
  it('never lets a slow guided fair start in to make up three', () => {
    const ls = [rated(clearOf('g-a', 2940), 1), rated(clearOf('g-b', 988), 1), rated(clearOf('slow', 5868, 44.8), 1), rated(clearOf('lost', 4808), 0.02)];
    expect(firstPool(ls).map(l => l.id)).toEqual(['g-a', 'g-b']);
  });

  it('never relaxes the route gap floor to keep three', () => {
    const ls = [rated(clearOf('g-a', 2940), 1), rated(clearOf('g-b', 988), 1), rated(clearOf('near', 136), 1), rated(clearOf('slow-near', 136, 44), 1)];
    expect(firstPool(ls).map(l => l.id)).toEqual(['g-a', 'g-b']);
  });

  it('keeps every fair start when none is guided', () => {
    const ls = [rated(clearOf('lost-a', 3000), 0.1), rated(clearOf('lost-b', 3000), null)];
    expect(firstPool(ls).map(l => l.id)).toEqual(['lost-a', 'lost-b']);
  });
});

// Task 48: level 1's pool keeps three. When even 30 s leaves two guided fair starts that keep clear at the floor, the
// casual rate relaxes a step at a time (0.55, then 0.5), only as far as the step that makes three, never when none does.
const casualOf = (id: string, casual: number, arrival = 22, route_min_gap_8s: number | null = 1301): DailyEntry =>
  ({ ...clearOf(id, route_min_gap_8s, arrival), casual, arrow_rate: 1 });

describe('the first level keeps three by relaxing the casual rate', () => {
  const two = [casualOf('g-a', 0.69, 22, 2940), casualOf('g-b', 0.62, 22.2, 988)];

  it('relaxes it to the first step that makes three, no further', () => {
    expect(FAIR_CASUAL_RELAXED).toEqual([0.55, 0.5]);
    const ls = [...two, casualOf('tactical', 0.56, 22.9), casualOf('lower', 0.52, 20)];
    expect(fairCasual(ls)).toBe(0.55);
    expect(fairArrival(ls)).toBe(FAIR_ARRIVAL_S);
    expect(firstPool(ls).map(l => l.id)).toEqual(['g-a', 'g-b', 'tactical']);
    expect(fairCasual([...two, casualOf('lower', 0.52, 20)])).toBe(0.5);
    expect(firstPool([...two, casualOf('lower', 0.52, 20)]).map(l => l.id)).toEqual(['g-a', 'g-b', 'lower']);
  });

  it('does not relax it with three already', () => {
    const ls = [...two, casualOf('g-c', 0.7, 28), casualOf('tactical', 0.56, 12)];
    expect(fairCasual(ls)).toBe(FAIR_CASUAL);
    expect(firstPool(ls).map(l => l.id)).toEqual(['g-a', 'g-b', 'g-c']);
  });

  it('stays at 0.6 when no step makes three, and never lets in a slow, unclear, unguided or hopeless one', () => {
    const ls = [...two, casualOf('slow', 0.578, 33.4), casualOf('near', 0.55, 17, 136), { ...casualOf('lost', 0.56, 20), arrow_rate: 0.02 },
      casualOf('hopeless', 0.49, 20)];
    expect(fairCasual(ls)).toBe(FAIR_CASUAL);
    expect(firstPool(ls).map(l => l.id)).toEqual(['g-a', 'g-b']);
  });
});

// Task 54: level 1 is chosen by the ghost: every level but the featured one, of any tier, whose ghost follower gets
// out at least GHOST_RATE_MIN of the time and whose start is quiet (start_gap_5s >= START_GAP_MIN); the casual,
// arrival, clear-route and arrow limits do not apply. With fewer than GHOST_POOL_MIN such levels, Task 48's rule
// (Task 52.4: at the rookies' best three's ghost rate) is the fallback.
const ghosted = (id: string, ghost_rate: number | null, tier = 1, casual = 0.7): DailyEntry =>
  ({ ...clearOf(id, 1301, 22, tier), casual, arrow_rate: 1, ghost_rate });
// a level every old level-1 limit keeps out (casual, route gap, arrow), with a quiet start and (Task 65.1) a short route
const followed = (id: string, ghost_rate: number | null, tier = 1, start_gap_5s: number | null = 1000, arrival = 20): DailyEntry =>
  ({ id, tier, casual: 0.1, arrival, route_min_gap_8s: 10, close_median: 900, start_gap_5s, arrow_rate: 0, ghost_rate });
const firstsOf = (ls: DailyEntry[], featured: string | null = 'feat') => days('2026-12-11', 60).map(d => pickLevels(ls, featured, d)[0]);

describe('the first level is chosen by the gold ghost', () => {
  it('calls a level followable at the limit or beyond, or when it was not measured', () => {
    expect(GHOST_RATE_MIN).toBe(0.8);
    expect(isFollowable(ghosted('at', GHOST_RATE_MIN))).toBe(true);
    expect(isFollowable(ghosted('under', GHOST_RATE_MIN - 0.01))).toBe(false);
    expect(isFollowable(ghosted('no-route', null))).toBe(false);
    expect(isFollowable(clearOf('unmeasured', 3000))).toBe(true);
  });

  it(`calls a start quiet when nobody sees it for 5 s from ${START_GAP_MIN} units`, () => {
    expect(hasQuietStart(followed('at', 1, 1, START_GAP_MIN))).toBe(true);
    expect(hasQuietStart(followed('loud', 1, 1, START_GAP_MIN - 1))).toBe(false);
    expect(hasQuietStart(followed('unseen', 1, 1, null))).toBe(false);
  });

  // the judges were caught on 3000378-g2-3235-tactical-pit in 8 of 9 tries; the ghost follower got out 0-14% of the time
  it('draws level 1 from every level of any tier the ghost follower gets out of 80% of the time from a quiet start', () => {
    const ls = [followed('pro', 0.98, 2), followed('rookie', 0.86), followed('hard', 0.84, 3), followed('at', GHOST_RATE_MIN, 2),
      followed('under', GHOST_RATE_MIN - 0.01), followed('loud', 0.95, 2, START_GAP_MIN - 1), followed('no-route', null),
      ghosted('tactical', 0.14)];
    expect(GHOST_POOL_MIN).toBe(2);
    expect(ghostPool(ls).map(l => l.id)).toEqual(['pro', 'rookie', 'hard', 'at']);
    expect(firstPool(ls).map(l => l.id)).toEqual(['pro', 'rookie', 'hard', 'at']);
    expect(new Set(firstsOf(ls))).toEqual(new Set(['pro', 'rookie', 'hard', 'at']));
  });

  it('never draws the featured level as level 1', () => {
    const ls = [followed('a', 1), followed('b', 0.9, 2), followed('c', 0.85, 3), followed('feat', 1, 3)];
    expect(ghostPool(ls, 'feat').map(l => l.id)).toEqual(['a', 'b', 'c']);
    expect(new Set(firstsOf(ls))).toEqual(new Set(['a', 'b', 'c']));
    expect(new Set(firstsOf(ls, null))).toEqual(new Set(['a', 'b', 'c', 'feat']));
  });

  it('never draws level 1 again as level 2, even when it is the only level of tier 2', () => {
    const ls = [followed('pro', 1, 2), followed('a', 0.9), followed('b', 0.85, 3), ghosted('r', 0.1)];
    const picks = days('2026-12-11', 60).map(d => pickLevels(ls, 'feat', d));
    expect(new Set(picks.map(p => p[0]))).toEqual(new Set(['pro', 'a', 'b']));
    for (const p of picks) {
      expect(p[1], p.join(' ')).not.toBe(p[0]);
      expect(new Set(p).size, p.join(' ')).toBe(3);
    }
  });

  // Task 52.4 as the fallback: Task 48's rule, at the ghost rate of the arrow-guided rookie levels' best three
  it('falls back to rookie levels and their best three ghost rates when fewer than two qualify by the ghost', () => {
    const unguided = { ...ghosted('unguided', 1), arrow_rate: ARROW_RATE_MIN - 0.1 };
    const ls = [ghosted('a', 0.9), ghosted('b', 0.5), ghosted('c', 0.4), ghosted('d', 0.1), ghosted('pro', 0.7, 2), unguided];
    const unfollowed = ls.filter(l => l.id !== 'unguided').map(l => l.id === 'a' ? ghosted('a', GHOST_RATE_MIN - 0.01) : l);
    expect(ghostPool(unfollowed)).toEqual([]);
    expect(fallbackGhost(unfollowed)).toBe(0.4);
    expect(firstPool(unfollowed).map(l => l.id)).toEqual(['a', 'b', 'c']);
    // Task 66: with a level the ghost gets out of, level 1 stays on it rather than fall back under GHOST_RATE_MIN
    const one = ls.filter(l => l.id !== 'unguided');
    expect(ghostPool(one).map(l => l.id)).toEqual(['a']);
    expect(fallbackGhost(one)).toBe(0.4);
    expect(firstPool(one).map(l => l.id)).toEqual(['a']);
    // Task 67: two are a pool of their own
    expect(firstPool(ls).map(l => l.id)).toEqual(['a', 'unguided']);
  });

  it('falls back when the featured level is the second that qualifies', () => {
    const ls = [followed('x', 1, 2), followed('feat', 1, 3), casualOf('a', 0.7), casualOf('b', 0.65), casualOf('c', 0.62)];
    expect(firstPool(ls).map(l => l.id)).toEqual(['x', 'feat']);
    expect(firstPool(ls, 'feat').map(l => l.id)).toEqual(['a', 'b', 'c']);
    expect(new Set(firstsOf(ls))).toEqual(new Set(['a', 'b', 'c']));
  });

  it("falls back to Task 48's casual rate relaxing to keep three, never taking a level under the best three's ghost rate", () => {
    const ls = [ghosted('a', 0.79), ghosted('b', 0.6), ghosted('casual-55', 0.5, 1, 0.56), ghosted('d', 0.1), ghosted('pro', 0.79, 2)];
    expect(fallbackGhost(ls)).toBe(0.5);
    expect(fairCasual(ls)).toBe(0.55);
    expect(firstPool(ls).map(l => l.id)).toEqual(['a', 'b', 'casual-55']);
  });

  // Task 66: the shipped index's fallback drew 2911104-g2-2325-blaber-pit, ghost follower 10%
  it('never falls back to a level under the ghost rate while any level reaches it', () => {
    const ls = [followed('x', 0.86, 3), ghosted('a', 0.24), ghosted('b', 0.14), ghosted('c', 0.1)];
    expect(fallbackGhost(ls)).toBe(0.1);
    expect(firstPool(ls).map(l => l.id)).toEqual(['x']);
    expect(new Set(firstsOf(ls))).toEqual(new Set(['x']));
    const long = [...ls, followed('y', 0.98, 2)].map(l => l.id === 'x' || l.id === 'y' ? { ...l, arrival: 44.8 } : l);
    expect(shortPool(long)).toEqual([]);
    expect(firstPool(long).map(l => l.id)).toEqual(['x', 'y']);   // the ghost pool before a level under the rate
  });

  it('keeps the fallback rule as it was for an index without ghost_rate', () => {
    const ls = [casualOf('g-a', 0.69), casualOf('g-b', 0.62), { ...clearOf('pro', 1301, 22, 2), arrow_rate: 1 }];
    expect(ghostPool(ls)).toEqual([]);
    expect(firstPool(ls).map(l => l.id)).toEqual(['g-a', 'g-b']);
  });
});

// Task 56.7: "level 1 starts under four enemy sight domes moving toward the player; holding Down got caught about 5 s
// in, twice": level 1 never has a sight within START_CLEAR_MIN of its start in its first START_CLEAR_S s, never relaxed
describe('the first level starts clear of every sight for 6 s', () => {
  const domed = (l: DailyEntry, start_gap_6s: number | null = 120): DailyEntry => ({ ...l, start_gap_6s });

  it(`calls a start clear from ${START_CLEAR_MIN} units over ${START_CLEAR_S} s, or when nothing sees it or it was not measured`, () => {
    expect([START_CLEAR_S, START_CLEAR_MIN]).toEqual([6, 300]);
    expect(startsClear(domed(followed('at', 1), START_CLEAR_MIN))).toBe(true);
    expect(startsClear(domed(followed('in', 1), START_CLEAR_MIN - 1))).toBe(false);
    expect(startsClear(domed(followed('unseen', 1), null))).toBe(true);
    expect(startsClear(followed('unmeasured', 1))).toBe(true);
    // quiet for 5 s and yet closed in on by 6 s: not a quiet start
    expect(hasQuietStart(domed(followed('domes', 1, 1, 1000), 299))).toBe(false);
  });

  it('keeps a level the domes close in on out of the ghost pool, however well the ghost does on it', () => {
    const ls = [domed(followed('a', 0.9), 1000), domed(followed('b', 0.85, 2), 300), followed('c', 0.82, 3), domed(followed('domes', 0.99))];
    expect(ghostPool(ls).map(l => l.id)).toEqual(['a', 'b', 'c']);
    expect(new Set(firstsOf(ls))).toEqual(new Set(['a', 'b', 'c']));
  });

  it('keeps three by the existing fallback and relaxing, never letting a domed start in', () => {
    const ls = [followed('a', 0.9), domed(followed('domes', 0.99)),
      casualOf('g-a', 0.7), casualOf('g-b', 0.62), domed(casualOf('g-domes', 0.9)), casualOf('g-c', 0.56)];
    expect(ghostPool(ls).map(l => l.id)).toEqual(['a']);
    expect(fairCasual(ls)).toBe(0.55);
    expect(firstPool(ls).map(l => l.id)).toEqual(['g-a', 'g-b', 'g-c']);
    expect(firstsOf(ls)).not.toContain('g-domes');
  });

  it('keeps a domed start out of the openers an older index falls back to, while any other opener is clear', () => {
    const opener = (id: string): DailyEntry => ({ id, tier: 1, casual: 0.7, arrival: 9, route_min_gap_8s: 100, close_median: 100 });
    expect(firstPool([opener('o-a'), domed(opener('o-domes')), opener('o-b')]).map(l => l.id)).toEqual(['o-a', 'o-b']);
    expect(firstPool([domed(opener('o-domes'))]).map(l => l.id)).toEqual(['o-domes']);   // never an empty pool
  });
});

// Task 65.1: "each time it was led to the top edge of the map, where six enemy sights converge with about 10 s left":
// level 1 is drawn only from the ghost pool's levels whose route arrives within 30 s (relaxed a second at a time to 36 s
// while fewer than two do: Task 67) and where no more than 2 enemy sights come within 800 units of the route's last 5 s
describe('the first level is short and ends clear', () => {
  const ending = (l: DailyEntry, end_sights_5s: number | null): DailyEntry => ({ ...l, end_sights_5s });

  it(`calls a level clear at the end with at most ${END_SIGHTS_MAX} sights within ${END_SIGHTS_NEAR} units of its last ${END_SIGHTS_S} s`, () => {
    expect([SHORT_ARRIVAL_S, SHORT_ARRIVAL_MAX_S, END_SIGHTS_S, END_SIGHTS_NEAR, END_SIGHTS_MAX]).toEqual([30, 36, 5, 800, 2]);
    expect(endsClear(ending(followed('two', 1), END_SIGHTS_MAX))).toBe(true);
    expect(endsClear(ending(followed('three', 1), END_SIGHTS_MAX + 1))).toBe(false);
    expect(endsClear(ending(followed('none', 1), 0))).toBe(true);
    expect(endsClear(ending(followed('no-route', 1), null))).toBe(true);
    expect(endsClear(followed('unmeasured', 1))).toBe(true);
  });

  // the judges' level: a 45 s route ending past six sights at the top edge, ghost follower 86%
  it('keeps a long level and one that ends among the sights out of level 1, however well the ghost does on them', () => {
    const ls = [followed('a', 0.9, 1, 1000, 23.1), followed('b', 0.85, 2, 1000, 24), followed('c', 0.82, 3, 1000, 30),
      followed('long', 0.86, 1, 1000, 44.833), ending(followed('converge', 0.99, 2, 1000, 20), 6), followed('slow', 0.98, 2, 1000, 30.1)];
    expect(shortArrival(ls)).toBe(SHORT_ARRIVAL_S);
    expect(shortPool(ls).map(l => l.id)).toEqual(['a', 'b', 'c']);
    expect(firstPool(ls).map(l => l.id)).toEqual(['a', 'b', 'c']);
    expect(new Set(firstsOf(ls))).toEqual(new Set(['a', 'b', 'c']));
  });

  it('relaxes the arrival a second at a time to keep two, only as far as it takes, never past 36 s', () => {
    const one = [followed('a', 0.9, 1, 1000, 23.1)];
    const ls = [...one, followed('c', 0.98, 2, 1000, 31.5), followed('d', 0.9, 2, 1000, 33), followed('long', 0.86, 1, 1000, 44.833)];
    expect(shortArrival(ls)).toBe(32);
    expect(firstPool(ls).map(l => l.id)).toEqual(['a', 'c']);
    const far = [...one, followed('e', 0.9, 2, 1000, 36), followed('long', 0.86, 1, 1000, 36.5)];
    expect(shortArrival(far)).toBe(SHORT_ARRIVAL_MAX_S);
    expect(firstPool(far).map(l => l.id)).toEqual(['a', 'e']);
  });

  it('does not let a level that ends among the sights count toward the two that hold the arrival limit', () => {
    const ls = [followed('a', 0.9, 1, 1000, 23), ending(followed('converge', 0.9, 2, 1000, 26), 3), followed('c', 0.9, 3, 1000, 32.4)];
    expect(shortArrival(ls)).toBe(33);
    expect(firstPool(ls).map(l => l.id)).toEqual(['a', 'c']);
  });

  it('falls back when fewer than two are short and clear, keeping those that end clear while any does', () => {
    const ls = [followed('a', 0.9, 1, 1000, 23), followed('long', 0.9, 2, 1000, 44.8),
      casualOf('g-a', 0.7), casualOf('g-b', 0.62), ending(casualOf('g-converge', 0.9), 5), casualOf('g-c', 0.65)];
    expect(shortPool(ls).map(l => l.id)).toEqual(['a']);
    expect(firstPool(ls).map(l => l.id)).toEqual(['g-a', 'g-b', 'g-c']);
    expect(firstsOf(ls)).not.toContain('g-converge');
    expect(firstPool([ending(casualOf('g-only', 0.9), 5)]).map(l => l.id)).toEqual(['g-only']);   // never an empty pool
  });

  // Task 66: the shipped short pool held two (2842357-g2-2807-vulcan-home 86%, 2911104-g1-2337-blaber-pit 98%); Task 67:
  // two are enough, so the end limit relaxes only while one or none is short and clear
  it('relaxes the end limit to 3, then 4, once the arrival is at 36 s, only as far as it takes, never the ghost rate', () => {
    const one = [followed('a', 0.86, 3, 1000, 23.967)];
    const crowded = ending(followed('crowded', 0.9, 2, 1000, 20), 5);
    expect(END_SIGHTS_RELAXED).toEqual([3, 4]);
    const three = [...one, ending(followed('c', 0.84, 3, 1000, 23.1), 3), crowded, ghosted('under', 0.1)];
    expect(shortArrival(three)).toBe(SHORT_ARRIVAL_MAX_S);
    expect(shortEnds(three)).toBe(3);
    expect(firstPool(three).map(l => l.id)).toEqual(['a', 'c']);
    const four = [...one, ending(followed('c', 0.84, 3, 1000, 23.1), 4), crowded];
    expect(shortEnds(four)).toBe(4);
    expect(shortPool(four).map(l => l.id)).toEqual(['a', 'c']);
    const none = [...one, crowded, followed('long', 0.9, 1, 1000, 36.5), ending(followed('slow', 0.7, 2, 1000, 20), 0)];
    expect(shortEnds(none)).toBe(END_SIGHTS_MAX);
    expect(shortPool(none).map(l => l.id)).toEqual(['a']);
    const two = [...one, followed('b', 0.98, 2, 1000, 31.5), ending(followed('c', 0.84, 3, 1000, 23.1), 3)];
    expect(shortArrival(two)).toBe(32);
    expect(shortEnds(two)).toBe(END_SIGHTS_MAX);
    expect(firstPool(two).map(l => l.id)).toEqual(['a', 'b']);
  });

  it('relaxes the arrival before the end limit', () => {
    const ls = [followed('a', 0.9, 1, 1000, 23), ending(followed('crowd', 0.9, 2, 1000, 21), 3), followed('c', 0.9, 3, 1000, 34)];
    expect(shortArrival(ls)).toBe(34);
    expect(shortEnds(ls)).toBe(END_SIGHTS_MAX);
    expect(shortPool(ls).map(l => l.id)).toEqual(['a', 'c']);
  });
});

type Index = { levels: DailyEntry[]; featured: string | null };
const readIndex = () => JSON.parse(fs.readFileSync(path.join(DATA, 'index.json'), 'utf8')) as Index;
const readLevel = (id: string) => JSON.parse(fs.readFileSync(path.join(DATA, 'levels', `${id}.json`), 'utf8')) as LevelData;

describe('the daily pick on the shipped index', () => {
  if (!hasIndex) it.skip('needs the GRID-derived level data in web/public/data (pipeline/run_data.sh)', () => {});
  else it('index start gaps are the engine\'s own (startGap over 5 s, standing on the start)', () => {
    const ix = readIndex();
    expect(ix.levels.every(l => l.start_gap_5s !== undefined), 'index.json has no start_gap_5s field: cd pipeline && python3 publish.py --index').toBe(true);
    for (const l of ix.levels) {
      const g = startGap(readLevel(l.id), 5);
      if (l.start_gap_5s === null) expect(g, l.id).toBe(Infinity);
      else expect(Math.abs(g - l.start_gap_5s!), l.id).toBeLessThanOrEqual(1);
    }
  });
  if (hasIndex) it(`index start gaps over ${START_CLEAR_S} s are the engine's own too (Task 56.7)`, () => {
    const ix = readIndex();
    expect(ix.levels.every(l => l.start_gap_6s !== undefined), 'index.json has no start_gap_6s field: cd pipeline && python3 publish.py --index').toBe(true);
    for (const l of ix.levels) {
      const g = startGap(readLevel(l.id), START_CLEAR_S);
      if (l.start_gap_6s === null) expect(g, l.id).toBe(Infinity);
      else expect(Math.abs(g - l.start_gap_6s!), l.id).toBeLessThanOrEqual(1);
    }
  });
  if (hasIndex) it('keeps at least two levels to open on, each clear of every sight for 6 s', () => {
    const ix = readIndex();
    const pool = firstPool(ix.levels, ix.featured);
    expect(pool.length, pool.map(l => l.id).join(', ')).toBeGreaterThanOrEqual(GHOST_POOL_MIN);
    for (const l of pool) expect(startGap(readLevel(l.id), START_CLEAR_S), l.id).toBeGreaterThanOrEqual(START_CLEAR_MIN);
  });
  // Task 54: by docs/ghosttune.txt (lead 0.9 s, no early WAIT) level 1 is 2911104-g1-2337-blaber-pit (98%),
  // 2764759-g3-2820-thanatos-pit (86%), 2842357-g2-2807-vulcan-home (86%) or 2825047-g2-2618-zven-pit (84%); the old
  // pool (2825044-g4-2404, 2911104-g2-2325, 3000378-g2-3235) got 10-24% and is out. Task 65.1: 2764759-g3-2820 (a
  // 44.8 s route, the judges' level) is out on its length; the others arrive in 23.1, 24.0 and 31.5 s (a 32 s limit),
  // and stay in while their end_sights_5s (measured remotely) is 2 or fewer. Task 66: the remote index left two at 2
  // (2825047-g2-2618 out on its end), so the arrival relaxes to 36 s and then the end limit to 3, then 4. Task 67: even
  // that left two (2842357-g2-2807-vulcan-home 86%, 2911104-g1-2337-blaber-pit 98%); two are enough, and level 1
  // alternates between them
  if (hasIndex) it('chooses level 1 by the ghost: at least two levels the ghost follower gets out of 80% of the time', () => {
    const ix = readIndex();
    const refresh = 'node scripts/arrow.mjs && cd pipeline && python3 publish.py --index';
    expect(ix.levels.some(l => l.ghost_rate != null), `index.json has no measured ghost_rate: ${refresh}`).toBe(true);
    const pool = shortPool(ix.levels, ix.featured);
    expect(pool.length, pool.map(l => `${l.id} ${l.ghost_rate}`).join(', ')).toBeGreaterThanOrEqual(GHOST_POOL_MIN);
    expect(firstPool(ix.levels, ix.featured)).toEqual(pool);
  });
  const endMost = END_SIGHTS_RELAXED[END_SIGHTS_RELAXED.length - 1];
  if (hasIndex) it(`level 1 is short (within ${SHORT_ARRIVAL_MAX_S} s) and ends clear of all but ${endMost} sights (Tasks 65.1, 66)`, () => {
    const ix = readIndex();
    expect(ix.levels.every(l => l.end_sights_5s !== undefined), 'index.json has no end_sights_5s field: cd pipeline && python3 publish.py --index').toBe(true);
    const limit = shortArrival(ix.levels, ix.featured);
    expect(limit).toBeLessThanOrEqual(SHORT_ARRIVAL_MAX_S);
    for (const l of firstPool(ix.levels, ix.featured)) {
      expect(l.arrival ?? Infinity, l.id).toBeLessThanOrEqual(limit);
      expect(l.end_sights_5s ?? 0, l.id).toBeLessThanOrEqual(shortEnds(ix.levels, ix.featured));
    }
    expect(shortEnds(ix.levels, ix.featured)).toBeLessThanOrEqual(endMost);
  });
  if (hasIndex) it('opens 60 consecutive days on a level from that pool, never the same two days running, level 2 another, the featured level third', () => {
    const ix = readIndex();
    const byId = new Map(ix.levels.map(l => [l.id, l]));
    const pool = firstPool(ix.levels, ix.featured);
    const picks = days('2026-12-11', 60).map(d => pickLevels(ix.levels, ix.featured, d));
    expect(new Set(picks.map(p => p[0]))).toEqual(new Set(pool.map(l => l.id)));
    picks.forEach(([first, second, third], i) => {
      const l = byId.get(first)!;
      expect(l.ghost_rate ?? 0, first).toBeGreaterThanOrEqual(GHOST_RATE_MIN);
      expect(hasQuietStart(l), first).toBe(true);
      expect(first).not.toBe(ix.featured);
      expect(second, `${first} ${second}`).not.toBe(first);
      expect(startGap(readLevel(first), 5), first).toBeGreaterThanOrEqual(START_GAP_MIN);
      expect(startGap(readLevel(first), START_CLEAR_S), first).toBeGreaterThanOrEqual(START_CLEAR_MIN);
      if (ix.featured) expect(third).toBe(ix.featured);
      if (i > 0) expect(first).not.toBe(picks[i - 1][0]);
    });
  });
});
