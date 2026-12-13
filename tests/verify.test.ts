// The public check of the numbers (scripts/verify.mjs) on the local level files: every shipped route reaches the goal
// unseen, no single held arrow clears a level, and the two-arrow plans and the casual bot agree with index.json, the
// level file's stats.hold and numbers.json within the tolerances in scripts/checks.ts. Skips without level data.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { readData, shippedIds, checkLevel, claimOf, problems, moreCloseMedians, inSeedRange, casualTol, closeStats, closeBand, TOL } from '../scripts/checks';
import type { Check, Claim } from '../scripts/checks';

const DATA = path.join(__dirname, '..', 'web', 'public', 'data');
const hasData = fs.existsSync(path.join(DATA, 'index.json')) && fs.existsSync(path.join(DATA, 'walk.bin'));
const numbers = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'numbers.json'), 'utf8'));

describe('verify on the local level files', () => {
  if (!hasData) it.skip('needs the GRID-derived level data in web/public/data (pipeline/run_data.sh)', () => {});
  const data = hasData ? readData(DATA) : null;
  for (const id of data ? shippedIds(data.index) : []) {
    it(`${id}: route holds, no single arrow clears, numbers agree`, () => {
      const L = data!.levels.get(id)!;
      expect(problems(checkLevel(L, data!.walk), claimOf(L, data!.index, numbers), () => moreCloseMedians(L, data!.walk))).toEqual([]);
    }, 600_000);
  }
});

describe('verify reports what differs', () => {
  const good: Check = { id: 'x', arrival: 20, singles: 0, plans: { n: 100, wins: 3 }, casual: 0.4, close: 200, closeBand: null };
  const claim: Claim = { arrival: 20, casual: 0.4, close: 200, plans: { n: 100, wins: 3 } };

  it('passes a level whose numbers agree within the tolerances', () => {
    expect(problems({ ...good, casual: 0.4 + casualTol(0.4) - 0.001, close: 200 + TOL.close }, claim)).toEqual([]);
  });

  it('allows the casual win rate three standard deviations of two 400-run samples, at least 3 points', () => {
    expect(casualTol(0.45)).toBeCloseTo(3 * Math.sqrt(0.45 * 0.55 * (2 / 400)), 6);
    expect(casualTol(0.45)).toBeCloseTo(0.1055, 4);
    expect(casualTol(0)).toBe(TOL.casualFloor);
    expect(casualTol(1)).toBe(TOL.casualFloor);
  });

  it('fails a route that does not reach the goal and a single arrow that clears', () => {
    expect(problems({ ...good, arrival: null, singles: 1 }, claim)).toHaveLength(2);
  });

  it('fails a casual win rate beyond its tolerance and a missing claim', () => {
    expect(problems({ ...good, casual: 0.4 + casualTol(0.4) + 0.001 }, claim)).toHaveLength(1);
    expect(problems({ ...good, casual: 0.031 }, { ...claim, casual: 0 })).toHaveLength(1);
    expect(problems({ ...good, casual: 0.029 }, { ...claim, casual: 0 })).toEqual([]);
    expect(problems(good, { ...claim, casual: undefined })).toHaveLength(1);
  });

  it('fails two-arrow plans that differ in count or beyond one in a hundred', () => {
    expect(problems({ ...good, plans: { n: 99, wins: 3 } }, claim)).toHaveLength(1);
    expect(problems({ ...good, plans: { n: 100, wins: 5 } }, claim)).toHaveLength(1);
  });
});

describe('verify allows the close median its bootstrap interval', () => {
  const good: Check = { id: 'x', arrival: 20, singles: 0, plans: { n: 100, wins: 3 }, casual: 0.4, close: null, closeBand: null };
  const claim: Claim = { arrival: 20, casual: 0.4, close: null, plans: { n: 100, wins: 3 } };
  const spread = (n: number, lo: number, hi: number) => Array.from({ length: n }, (_, i) => lo + i * (hi - lo) / (n - 1));
  // 90 wins, two ways round: 45 passing a sight at 150-450 units, 45 at 1,400-1,900; the median falls between, at 925
  const bimodal = [...spread(45, 150, 450), ...spread(45, 1400, 1900)];
  const tight = spread(90, 190, 210);
  const closeProblems = (xs: number[], close: number) => problems({ ...good, ...closeStats(xs) }, { ...claim, close });

  it('passes a claim at the inner edge of either cluster of a bimodal sample', () => {
    expect(closeStats(bimodal).close).toBe(925);
    expect(closeProblems(bimodal, 450)).toEqual([]);
    expect(closeProblems(bimodal, 1400)).toEqual([]);
  });

  it('fails a claim outside the interval and names the interval', () => {
    expect(closeProblems(bimodal, 2100)).toHaveLength(1);
    expect(closeProblems(bimodal, 100)).toHaveLength(1);
    const [p] = closeProblems(tight, 400);
    const [lo, hi] = closeBand(tight);
    expect(p).toBe(`casual median close distance (units) 200, the site says 400 (tolerance ${TOL.close}), outside the bot's 99% bootstrap interval ${lo} to ${hi}`);
  });

  it('keeps a tight sample to its median: within the tolerance, not 200 units off', () => {
    expect(closeProblems(tight, 200 + TOL.close)).toEqual([]);
    expect(closeProblems(tight, 200 - TOL.close)).toEqual([]);
    expect(closeProblems(tight, 0)).toHaveLength(1);
    const [lo, hi] = closeBand(tight);
    expect(lo).toBeGreaterThanOrEqual(190);
    expect(hi).toBeLessThanOrEqual(210);
  });

  it('draws the same interval every time (seeded)', () => {
    expect(closeBand(bimodal)).toEqual(closeBand(bimodal));
    expect(closeStats([Infinity])).toEqual({ close: null, closeBand: null });
  });
});

describe('verify allows the close median the range of the bot\'s medians over 5 seeds', () => {
  // the first seed's median is 200 with a tight bootstrap interval; four more seeds, made up, give 380, 300, 250, 210
  const tight = Array.from({ length: 90 }, (_, i) => 190 + i * 20 / 89);
  const first: Check = { id: 'x', arrival: 20, singles: 0, plans: { n: 100, wins: 3 }, casual: 0.4, ...closeStats(tight) };
  const claim: Claim = { arrival: 20, casual: 0.4, close: 200, plans: { n: 100, wins: 3 } };
  const more = [380, 300, 250, 210];
  const closeProblems = (close: number) => problems(first, { ...claim, close }, () => more);

  it('passes a claim inside the range of the 5 medians, or within the tolerance of its ends', () => {
    expect(closeProblems(300)).toEqual([]);
    expect(closeProblems(380 + TOL.close)).toEqual([]);
    expect(inSeedRange(160 - TOL.close, [200, 160, 380, 300, 250])).toBe(true);
    expect(inSeedRange(212, [424, 394, 214, 411, 209])).toBe(true);
  });

  it('fails a claim beyond the tolerance of the range and names the 5 medians', () => {
    expect(inSeedRange(380 + TOL.close + 1, [200, ...more])).toBe(false);
    expect(inSeedRange(200 - TOL.close - 1, [200, ...more])).toBe(false);
    expect(inSeedRange(200, [null, null])).toBe(false);
    const [p] = closeProblems(500);
    const [lo, hi] = first.closeBand!;
    expect(p).toBe(`casual median close distance (units) 200, the site says 500 (tolerance ${TOL.close}), outside the bot's 99% bootstrap interval ${lo} to ${hi} and beyond ${TOL.close} of its medians over seeds 21 to 25: 200, 380, 300, 250, 210`);
  });

  it('plays the extra seeds only for a close median that would otherwise fail', () => {
    let played = 0;
    const count = () => { played++; return more; };
    expect(problems(first, { ...claim, close: 200 + TOL.close }, count)).toEqual([]);
    expect(played).toBe(0);
    expect(problems(first, { ...claim, close: 300 }, count)).toEqual([]);
    expect(played).toBe(1);
  });
});
