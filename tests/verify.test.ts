// The public check of the numbers (scripts/verify.mjs) on the local level files: every shipped route reaches the goal
// unseen, no single held arrow clears a level, and the two-arrow plans and the casual bot agree with index.json, the
// level file's stats.hold and numbers.json within the tolerances in scripts/checks.ts. Skips without level data.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { readData, shippedIds, checkLevel, claimOf, problems, casualTol, TOL } from '../scripts/checks';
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
      expect(problems(checkLevel(L, data!.walk), claimOf(L, data!.index, numbers))).toEqual([]);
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
