import { describe, it, expect } from 'vitest';
import { justSigned, freshRow } from '../web/src/rows';

// Task 35.2: /board highlights the run just signed, found by its time on the clock that stamped the rows
describe('justSigned', () => {
  const NOW = 1_000_000, KEEP = 120000;
  const rows = [
    { initials: 'TOP', score: 900, at: NOW - 500000 },
    { initials: 'NEW', score: 400, at: NOW - 3000 },
    { initials: 'MID', score: 600, at: NOW - 60000 },
  ];

  it('is the run signed last, wherever it ranks', () => {
    expect(justSigned(rows, NOW, KEEP)?.initials).toBe('NEW');
  });

  it('is none once the newest run is keepMs old', () => {
    expect(justSigned(rows, NOW - 3000 + KEEP, KEEP)).toBeNull();
    expect(justSigned(rows, NOW - 3000 + KEEP - 1, KEEP)?.initials).toBe('NEW');
  });

  it('is none on an empty board or a board with no times', () => {
    expect(justSigned([], NOW, KEEP)).toBeNull();
    expect(justSigned([{ initials: 'OLD', score: 1 }], NOW, KEEP)).toBeNull();
  });
});

// Task 37: a board beside its game highlights that game's run, even when another booth signed after it
describe('freshRow', () => {
  const NOW = 1_000_000, KEEP = 120000, OWN = NOW + 2000;   // this device's clock runs 2 s ahead of the server's
  const rows = [
    { initials: 'TOP', score: 900, at: NOW - 500000 },
    { initials: 'NEW', score: 400, at: NOW - 3000 },
    { initials: 'MID', score: 600, at: NOW - 60000 },
  ];

  it("is this device's run signed last, found on the board by initials, score and time", () => {
    expect(freshRow(rows, [{ initials: 'MID', score: 600, at: OWN - 59000 }], NOW, OWN, KEEP)?.initials).toBe('MID');
  });

  it("is none when this device's new run is not on the board", () => {
    expect(freshRow(rows, [{ initials: 'LOW', score: 10, at: OWN - 1000 }], NOW, OWN, KEEP)).toBeNull();
  });

  it('is the run signed last on the board when this device signed none that new', () => {
    expect(freshRow(rows, [], NOW, OWN, KEEP)?.initials).toBe('NEW');
    expect(freshRow(rows, [{ initials: 'MID', score: 600, at: OWN - KEEP }], NOW, OWN, KEEP)?.initials).toBe('NEW');
  });
});
