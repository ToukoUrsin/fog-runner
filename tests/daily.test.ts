// The daily pick (web/src/daily.ts): level 1 is a level with a fair start (else, for an older index, a quick level),
// never the same two days running; level 2 is drawn from the date as before; the featured moment stays third. The same
// file runs in the game, the server and scripts/runlength.mjs, so one pick here is the pick everywhere.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import {
  pickLevels, isQuick, isOpener, openerArrival, isFairStart, firstPool, QUICK_ARRIVAL_S, QUICK_ARRIVAL_MAX_S, QUICK_CASUAL,
  OPENERS_MIN, NEAR_GAP, NEAR_CLOSE, FAIR_CASUAL, START_GAP_MIN, isMovingStart, fairArrival, FAIR_ARRIVAL_S,
  FAIR_ARRIVAL_MAX_S, MOVING_MIN, keepsClear, clearGap, ROUTE_GAP_MIN, ROUTE_GAP_FLOOR, CLEAR_MIN, DailyEntry,
  ARROW_RATE_MIN, isGuided, fairCasual, FAIR_CASUAL_RELAXED, GHOST_RATE_MIN, isFollowable, firstRule,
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

// Task 51.3: level 1 is one a fan who follows the gold ghost gets out of: ghost_rate at least GHOST_RATE_MIN. To keep
// three, a tier-2 level that qualifies may be level 1 first, then the fair-start rules relax as before; when fewer than
// three reach it even then, the best three do.
const ghosted = (id: string, ghost_rate: number | null, tier = 1, casual = 0.7): DailyEntry =>
  ({ ...clearOf(id, 1301, 22, tier), casual, arrow_rate: 1, ghost_rate });

describe('the first level is one the gold ghost leads out of', () => {
  it('calls a level followable at the limit or beyond, or when it was not measured', () => {
    expect(GHOST_RATE_MIN).toBe(0.8);
    expect(isFollowable(ghosted('at', GHOST_RATE_MIN))).toBe(true);
    expect(isFollowable(ghosted('under', GHOST_RATE_MIN - 0.01))).toBe(false);
    expect(isFollowable(ghosted('no-route', null))).toBe(false);
    expect(isFollowable(clearOf('unmeasured', 3000))).toBe(true);
  });

  it('draws level 1 only from the rookie levels the ghost follower gets out of while three do', () => {
    const ls = [ghosted('a', 1), ghosted('b', 0.9), ghosted('c', GHOST_RATE_MIN), ghosted('lost', 0.08), ghosted('pro', 1, 2)];
    expect(firstRule(ls)).toEqual({ top: 1, ghost: GHOST_RATE_MIN });
    expect(firstPool(ls).map(l => l.id)).toEqual(['a', 'b', 'c']);
  });

  // the judges were caught on 3000378-g2-3235-tactical-pit in 8 of 9 tries; the ghost follower got out 0% of the time
  it('lets a tier-2 level that qualifies be level 1 before any fair-start rule relaxes', () => {
    const ls = [ghosted('a', 1), ghosted('b', 0.9), ghosted('tactical', 0), ghosted('casual-55', 1, 1, 0.56), ghosted('pro', 0.85, 2),
      ghosted('pro-lost', 0.1, 2)];
    expect(firstRule(ls)).toEqual({ top: 2, ghost: GHOST_RATE_MIN });
    expect(fairCasual(ls)).toBe(FAIR_CASUAL);
    expect(firstPool(ls).map(l => l.id)).toEqual(['a', 'b', 'pro']);
  });

  it('then relaxes the fair-start rules as before', () => {
    const ls = [ghosted('a', 1), ghosted('b', 0.9), ghosted('tactical', 0), ghosted('casual-55', 1, 1, 0.56), ghosted('pro-lost', 0.1, 2)];
    expect(firstRule(ls)).toEqual({ top: 2, ghost: GHOST_RATE_MIN });
    expect(fairCasual(ls)).toBe(0.55);
    expect(firstPool(ls).map(l => l.id)).toEqual(['a', 'b', 'casual-55']);
  });

  // Task 52.4: fewer than three levels that could be level 1 reach the rate: Task 48's rule, at the ghost rate of the
  // arrow-guided rookie levels' best three
  it('falls back to rookie levels and their best three ghost rates when fewer than three reach the rate', () => {
    const unguided = { ...ghosted('unguided', 1), arrow_rate: ARROW_RATE_MIN - 0.1 };
    const ls = [ghosted('a', 0.9), ghosted('b', 0.5), ghosted('c', 0.4), ghosted('d', 0.1), ghosted('pro', 0.7, 2), unguided];
    expect(firstRule(ls)).toEqual({ top: 1, ghost: 0.4 });
    expect(firstPool(ls).map(l => l.id)).toEqual(['a', 'b', 'c']);
  });

  it("falls back to Task 48's casual rate relaxing to keep three, never taking a level under the best three's ghost rate", () => {
    const ls = [ghosted('a', 0.9), ghosted('b', 0.6), ghosted('casual-55', 0.5, 1, 0.56), ghosted('d', 0.1), ghosted('pro', 0.85, 2)];
    expect(firstRule(ls)).toEqual({ top: 1, ghost: 0.5 });
    expect(fairCasual(ls)).toBe(0.55);
    expect(firstPool(ls).map(l => l.id)).toEqual(['a', 'b', 'casual-55']);
  });

  it('uses the ghost rule once three levels that could be level 1 reach the rate, a tier-2 one among them', () => {
    const ls = [ghosted('a', 0.9), ghosted('b', 0.5), ghosted('c', 0.4), ghosted('pro', 0.85, 2), ghosted('pro-2', 0.8, 2)];
    expect(firstRule(ls)).toEqual({ top: 2, ghost: GHOST_RATE_MIN });
    expect(firstPool(ls).map(l => l.id)).toEqual(['a', 'pro', 'pro-2']);
  });

  it('keeps level 1 rookie for an index without ghost_rate', () => {
    const ls = [casualOf('g-a', 0.69), casualOf('g-b', 0.62), { ...clearOf('pro', 1301, 22, 2), arrow_rate: 1 }];
    expect(firstRule(ls)).toEqual({ top: 1, ghost: GHOST_RATE_MIN });
    expect(firstPool(ls).map(l => l.id)).toEqual(['g-a', 'g-b']);
  });

  it('never draws a tier-2 level 1 again as level 2', () => {
    const ls = [ghosted('a', 1), ghosted('b', 0.9), ghosted('pro', 0.85, 2), ghosted('pro-lost', 0.1, 2)];
    const picks = days('2026-12-11', 60).map(d => pickLevels(ls, 'feat', d));
    expect(new Set(picks.map(p => p[0]))).toEqual(new Set(['a', 'b', 'pro']));
    for (const p of picks) expect(new Set(p).size, p.join(' ')).toBe(3);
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
  if (hasIndex) it('opens 60 consecutive days on a fair start, never the same level two days running, the featured level third', () => {
    const ix = readIndex();
    const byId = new Map(ix.levels.map(l => [l.id, l]));
    const picks = days('2026-12-11', 60).map(d => pickLevels(ix.levels, ix.featured, d));
    const casual = fairCasual(ix.levels);
    expect(firstPool(ix.levels).length).toBeGreaterThanOrEqual(MOVING_MIN);
    expect(casual).toBeGreaterThanOrEqual(FAIR_CASUAL_RELAXED[FAIR_CASUAL_RELAXED.length - 1]);
    picks.forEach(([first, , third], i) => {
      const l = byId.get(first)!;
      expect(isFairStart(l, casual), first).toBe(true);
      expect(l.casual!, first).toBeGreaterThanOrEqual(casual);
      expect(startGap(readLevel(first), 5), first).toBeGreaterThanOrEqual(START_GAP_MIN);
      if (ix.featured) expect(third).toBe(ix.featured);
      if (i > 0) expect(first).not.toBe(picks[i - 1][0]);
    });
  });
  // Task 46.2: a fast first win. On the shipped index level 1 is 2825044-g4-2404-thanatos-pit (22 s),
  // 2911104-g2-2325-blaber-pit (22.2 s) or, since Task 48, 3000378-g2-3235-tactical-pit (22.9 s);
  // 2764759-g3-2820-thanatos-pit (45 s), let in by Task 42.2 to keep three, is out
  if (hasIndex) it('opens every day on a fair start whose proven route arrives within 25 s (30 s at most), never a slower one', () => {
    const ix = readIndex();
    const limit = fairArrival(ix.levels), pool = firstPool(ix.levels), casual = fairCasual(ix.levels), rule = firstRule(ix.levels);
    expect(limit).toBeLessThanOrEqual(FAIR_ARRIVAL_MAX_S);
    const counted = ix.levels.filter(l => l.tier <= rule.top && isGuided(l) && isFollowable(l, rule.ghost) && keepsClear(l, ROUTE_GAP_FLOOR)
      && isMovingStart(l, limit, casual));
    if (counted.length < MOVING_MIN) expect(limit).toBe(FAIR_ARRIVAL_MAX_S);
    for (const l of pool) expect(l.arrival!, l.id).toBeLessThanOrEqual(limit);
    const firsts = new Set(days('2026-12-11', 60).map(d => pickLevels(ix.levels, ix.featured, d)[0]));
    expect(firsts).toEqual(new Set(pool.map(l => l.id)));
  });
  // Task 46.2: the third guided fair start within 25 s (2796218-g1-3351-thanatos-home) passes 136 units from a sight,
  // under the route gap floor, and slower ones no longer join; no other guided fair start that keeps clear arrives
  // within 30 s at a casual rate of 0.6 (2825047-g3-2113-blaber-pit, 28.6 s: the arrow gets out 2% of the time). Task 48:
  // at 0.55, 3000378-g2-3235-tactical-pit (casual 0.56, 22.9 s, arrow 100%) makes three
  if (hasIndex) it('opens every day on a level the arrow follower gets out of 80% of the time, from at least three', () => {
    const ix = readIndex();
    expect(ix.levels.every(l => l.arrow_rate !== undefined), 'index.json has no arrow_rate field: node scripts/arrow.mjs && cd pipeline && python3 publish.py --index').toBe(true);
    const pool = firstPool(ix.levels);
    expect(pool.length).toBeGreaterThanOrEqual(MOVING_MIN);
    for (const l of pool) expect(l.arrow_rate!, l.id).toBeGreaterThanOrEqual(ARROW_RATE_MIN);
  });
  // Task 39.3: on the shipped index 2825044-g4-2404-thanatos-pit, 2911104-g2-2325-blaber-pit and
  // 3000378-g2-3235-tactical-pit keep 300 units clear; 2796218-g1-3351-thanatos-home (136) is no longer a level 1
  if (hasIndex) it('opens every day on a fair start whose route keeps 300 units clear (150 at most relaxed), from at least three', () => {
    const ix = readIndex();
    const gap = clearGap(ix.levels), pool = firstPool(ix.levels);
    expect(gap).toBeGreaterThanOrEqual(ROUTE_GAP_FLOOR);
    expect(pool.length).toBeGreaterThanOrEqual(CLEAR_MIN);
    expect(pool.every(l => keepsClear(l, gap)), pool.map(l => `${l.id} ${l.route_min_gap_8s}`).join(', ')).toBe(true);
    const firsts = new Set(days('2026-12-11', 60).map(d => pickLevels(ix.levels, ix.featured, d)[0]));
    expect(firsts).toEqual(new Set(pool.map(l => l.id)));
  });
});
