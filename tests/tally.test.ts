// Task 39.4: the events team's counts, the pure part (web/src/tally.ts): runs, the line of phones, the summary /staff
// shows and the one-day CSV.
import { describe, it, expect } from 'vitest';
import {
  ACTIVE_MS, CSV_HEAD, HOURS, MAX_RUNS, asTally, count, hourOf, lineNow, medianS, newHeard, newTally, phoneHeard, runHeard,
  runnerOut, sharePct, startRun, summary, tallyCsv,
} from '../web/src/tally';

const DAY = '2026-03-14';
const at = (hh: number, mm = 0, ss = 0) => Date.UTC(2026, 2, 14, hh, mm, ss);
const MIN = 60000;

describe('runs', () => {
  it('starts each run with no runner out, lengthens it with each message and marks the levels got out', () => {
    const t = newTally(DAY);
    const r = startRun(t, at(12))!;
    expect(r).toEqual({ at: at(12), ms: 0, out: [false, false, false] });
    runHeard(r, at(12, 1, 30));
    runHeard(r, at(12, 1));           // a message out of order never shortens it
    runnerOut(r, 0); runnerOut(r, 2);
    runnerOut(r, 3); runnerOut(r, -1); // no such level
    expect(r).toEqual({ at: at(12), ms: 90000, out: [true, false, true] });
    expect(t.runs).toEqual([r]);
  });

  it(`keeps at most ${MAX_RUNS} runs a day`, () => {
    const t = newTally(DAY);
    for (let i = 0; i < MAX_RUNS; i++) startRun(t, at(9));
    expect(startRun(t, at(9))).toBeNull();
    expect(t.runs.length).toBe(MAX_RUNS);
  });
});

describe('the line of phones', () => {
  it('counts each phone once a day, in the hour it joined', () => {
    const t = newTally(DAY), h = newHeard();
    phoneHeard(t, h, 'phone0001', at(12, 59));
    phoneHeard(t, h, 'phone0001', at(13, 1));
    phoneHeard(t, h, 'phone0002', at(13, 2));
    phoneHeard(t, h, 'phone0001', at(16));
    expect(t.phones[12]).toBe(1);
    expect(t.phones[13]).toBe(1);
    expect(t.phones[16]).toBe(0);
  });

  it(`keeps each hour's peak line: the phones heard in the last ${ACTIVE_MS / MIN} minutes`, () => {
    const t = newTally(DAY), h = newHeard();
    for (let i = 0; i < 4; i++) phoneHeard(t, h, `phone000${i}`, at(12, 50 + i));
    expect(t.peak[12]).toBe(4);
    expect(lineNow(h, at(12, 54))).toBe(4);
    // a minute later the first has gone quiet for 5 minutes
    expect(lineNow(h, at(12, 55))).toBe(3);
    // three phones polling from before the hour into it are the next hour's line too
    for (let i = 1; i < 4; i++) phoneHeard(t, h, `phone000${i}`, at(12, 58));
    for (let i = 1; i < 4; i++) phoneHeard(t, h, `phone000${i}`, at(13, 0, 10 * i));
    expect(t.peak[13]).toBe(3);
    // one back after a quiet spell makes the line grow again
    phoneHeard(t, h, 'phone0000', at(13, 1));
    expect(t.peak[13]).toBe(4);
    expect(lineNow(h, at(13, 20))).toBe(0);
    expect(t.peak[12]).toBe(4);
  });

  it('keeps no phone id in the tally', () => {
    const t = newTally(DAY), h = newHeard();
    phoneHeard(t, h, 'phone0secret', at(12));
    expect(JSON.stringify(t)).not.toContain('phone0secret');
  });
});

describe('summary', () => {
  function day() {
    const t = newTally(DAY);
    const runs: [number, number, boolean[]][] = [[at(10, 5), 60000, [true, true, false]], [at(10, 40), 100000, [true, false, false]],
      [at(14), 80000, [false, false, false]], [at(14, 30), 121000, [true, true, true]]];
    for (const [start, ms, out] of runs) {
      const r = startRun(t, start)!;
      runHeard(r, start + ms);
      out.forEach((o, i) => { if (o) runnerOut(r, i); });
    }
    count(t, 'calls', at(10, 6)); count(t, 'calls', at(10, 7)); count(t, 'pings', at(14, 1));
    const h = newHeard();
    phoneHeard(t, h, 'phone0001', at(10, 6)); phoneHeard(t, h, 'phone0002', at(10, 7));
    return t;
  }

  it("counts today's runs, the runners each level got out, the median run, the phones, calls, pings and the peak line", () => {
    const s = summary(day(), 2);
    expect(s).toMatchObject({ day: DAY, runs: 4, out: [3, 2, 1], medianS: 90, phones: 2, calls: 2, pings: 1, peak: 2, peakHour: 10, lineNow: 2 });
    expect(s.hours.length).toBe(HOURS);
    expect(s.hours[10]).toEqual({ hour: 10, runs: 2, out: [2, 1, 0], medianS: 80, phones: 2, calls: 2, pings: 0, peak: 2 });
    expect(s.hours[14]).toMatchObject({ runs: 2, out: [1, 1, 1], pings: 1 });
    expect(s.hours[11]).toEqual({ hour: 11, runs: 0, out: [0, 0, 0], medianS: null, phones: 0, calls: 0, pings: 0, peak: 0 });
  });

  it('is all zeros on a day with nothing', () => {
    expect(summary(newTally(DAY), 0)).toMatchObject({ runs: 0, out: [0, 0, 0], medianS: null, peak: 0, peakHour: null });
  });

  it('takes the median of an odd and an even number of runs, in whole seconds', () => {
    expect(medianS([])).toBeNull();
    expect(medianS([3000, 1000, 2400])).toBe(2);
    expect(medianS([1000, 4000, 2000, 9000])).toBe(3);
  });

  // Task 47.6: each run is rounded to whole seconds first, so a run a few ms short of 90 s is 90 s in its hour and in the
  // day alike, however the clock that timed it ran
  it("takes the median over each run's own length in whole seconds", () => {
    expect(medianS([89600])).toBe(90);
    expect(medianS([89600, 29600])).toBe(60);
    expect(medianS([89400, 30400])).toBe(60);
    expect(medianS([1400, 2400])).toBe(2);
    expect(medianS([1600, 2600])).toBe(3);  // 2 s and 3 s, not the 2.1 s mean of the raw lengths
  });

  it('gives shares in whole percent, none with no runs', () => {
    expect(sharePct(1, 3)).toBe(33);
    expect(sharePct(2, 3)).toBe(67);
    expect(sharePct(0, 0)).toBeNull();
  });

  describe('the one-day CSV', () => {
    const lines = tallyCsv(day()).split('\r\n');

    it('has the head, a row per hour and the day, and ends with a line break', () => {
      expect(lines[0]).toBe(CSV_HEAD);
      expect(CSV_HEAD).toBe('day,hour_utc,runs,level_1_out,level_2_out,level_3_out,level_1_out_pct,level_2_out_pct,level_3_out_pct,'
        + 'median_run_s,phones_joined,calls,pings,peak_line');
      expect(lines.length).toBe(1 + HOURS + 1 + 1);
      expect(lines[lines.length - 1]).toBe('');
      const cols = CSV_HEAD.split(',').length;
      for (const l of lines.slice(1, -1)) expect(l.split(',').length).toBe(cols);
    });

    it('says what each hour and the day counted', () => {
      expect(lines[1]).toBe(`${DAY},00,0,0,0,0,,,,,0,0,0,0`);
      expect(lines[1 + 10]).toBe(`${DAY},10,2,2,1,0,100,50,0,80,2,2,0,2`);
      expect(lines[1 + HOURS]).toBe(`${DAY},all,4,3,2,1,75,50,25,90,2,2,1,2`);
    });
  });
});

describe('asTally (a saved day, read back)', () => {
  it('reads back a saved day as it was', () => {
    const t = newTally(DAY);
    const r = startRun(t, at(12))!;
    runnerOut(r, 1);
    count(t, 'pings', at(12));
    expect(asTally(JSON.parse(JSON.stringify(t)), DAY)).toEqual(t);
  });

  it('is null for another day or anything damaged', () => {
    const good = JSON.parse(JSON.stringify(newTally(DAY)));
    expect(asTally(good, '2026-03-15')).toBeNull();
    for (const bad of [null, 'x', [], { ...good, runs: 'no' }, { ...good, calls: [1, 2] }, { ...good, pings: Array(HOURS).fill(-1) },
      { ...good, runs: [{ at: 1, ms: 2, out: [true] }] }, { ...good, runs: [{ at: 'x', ms: 2, out: [true, false, false] }] }]) {
      expect(asTally(bad, DAY)).toBeNull();
    }
  });
});

describe('hourOf', () => {
  it('is the UTC hour, as the board\'s day is the UTC date', () => {
    expect(hourOf(at(0))).toBe(0);
    expect(hourOf(at(23, 59, 59))).toBe(23);
  });
});
