// The daily pick (web/src/daily.ts): level 1 is a level with a fair start (else, for an older index, a quick level),
// never the same two days running; level 2 is drawn from the date as before; the featured moment stays third. The same
// file runs in the game, the server and scripts/runlength.mjs, so one pick here is the pick everywhere.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import {
  pickLevels, isQuick, isOpener, openerArrival, isFairStart, firstPool, QUICK_ARRIVAL_S, QUICK_ARRIVAL_MAX_S, QUICK_CASUAL,
  OPENERS_MIN, NEAR_GAP, NEAR_CLOSE, FAIR_CASUAL, START_GAP_MIN, DailyEntry,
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
    expect(levels.filter(isFairStart).map(l => l.id)).toEqual(['fair-a', 'fair-b', 'fair-c', 'fair-pro']);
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
    expect(firstPool(ix.levels).length).toBeGreaterThanOrEqual(2);
    picks.forEach(([first, , third], i) => {
      const l = byId.get(first)!;
      expect(isFairStart(l), first).toBe(true);
      expect(l.casual!, first).toBeGreaterThanOrEqual(FAIR_CASUAL);
      expect(startGap(readLevel(first), 5), first).toBeGreaterThanOrEqual(START_GAP_MIN);
      if (ix.featured) expect(third).toBe(ix.featured);
      if (i > 0) expect(first).not.toBe(picks[i - 1][0]);
    });
  });
});
