import { describe, it, expect } from 'vitest';
import { justSigned } from '../web/src/rows';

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
