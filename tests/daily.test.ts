// The daily pick (web/src/daily.ts): level 1 is always a quick level, never the same two days running; level 2 is
// drawn from the date as before; the featured moment stays third. The same file runs in the game, the server and
// scripts/runlength.mjs, so one pick here is the pick everywhere.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import {
  pickLevels, isQuick, isOpener, openerArrival, QUICK_ARRIVAL_S, QUICK_ARRIVAL_MAX_S, QUICK_CASUAL, OPENERS_MIN, OPENERS_FLOOR, NEAR_GAP, NEAR_CLOSE,
  DailyEntry,
} from '../web/src/daily';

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

describe('the daily pick on the shipped index', () => {
  if (!hasIndex) it.skip('needs the GRID-derived level data in web/public/data (pipeline/run_data.sh)', () => {});
  else it('opens 60 consecutive days on a quick level, never the same one two days running', () => {
    const ix = JSON.parse(fs.readFileSync(path.join(DATA, 'index.json'), 'utf8')) as { levels: DailyEntry[]; featured: string | null };
    expect(ix.levels.some(l => l.arrival !== undefined), 'index.json has no arrival field: cd pipeline && python3 publish.py --index').toBe(true);
    expectQuickFirstLevels(ix.levels, ix.featured, days('2026-12-11', 60));
  });
  if (hasIndex) it('every first level of 60 days meets all limits, the near miss included, from at least OPENERS_FLOOR openers', () => {
    const ix = JSON.parse(fs.readFileSync(path.join(DATA, 'index.json'), 'utf8')) as { levels: DailyEntry[]; featured: string | null };
    expect(ix.levels.some(l => l.close_median !== undefined), 'index.json has no close_median field: cd pipeline && python3 rebot.py && python3 publish.py --chase').toBe(true);
    const limit = openerArrival(ix.levels);
    expect(limit).toBeLessThanOrEqual(QUICK_ARRIVAL_MAX_S);
    expect(ix.levels.filter(l => l.tier === 1 && isOpener(l, limit)).length).toBeGreaterThanOrEqual(OPENERS_FLOOR);
    const byId = new Map(ix.levels.map(l => [l.id, l]));
    for (const d of days('2026-12-11', 60)) {
      const l = byId.get(pickLevels(ix.levels, ix.featured, d)[0])!;
      expect(l.tier, `${d} ${l.id}`).toBe(1);
      expect(isOpener(l, limit), `${d} ${l.id}`).toBe(true);
      expect(l.arrival, `${d} ${l.id}`).toBeLessThanOrEqual(limit);
      expect(l.route_min_gap_8s, `${d} ${l.id}`).toBeLessThanOrEqual(NEAR_GAP);
      expect(l.close_median, `${d} ${l.id}`).toBeLessThanOrEqual(NEAR_CLOSE);
    }
  });
});
