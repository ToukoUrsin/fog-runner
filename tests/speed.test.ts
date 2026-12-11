// The speed guard: a slow slab falls back to the flat view; the URL can force either view.
import { describe, it, expect } from 'vitest';
import { startView, guarded, verdict, median, GUARD_S, SLOW_MS } from '../web/src/speed';

const frames = (ms: number, seconds = GUARD_S) => Array.from({ length: Math.ceil(seconds * 1000 / ms) }, () => ms);

describe('the view to start in', () => {
  it('takes ?view first, whatever the device remembered', () => {
    expect(startView('slab', 'flat')).toBe('slab');
    expect(startView('flat', null)).toBe('flat');
  });
  it('then what the device remembered, then the slab', () => {
    expect(startView(null, 'flat')).toBe('flat');
    expect(startView(null, null)).toBe('slab');
    expect(startView('nonsense', 'slab')).toBe('slab');
  });
  it('watches the frames only when the URL did not choose the view', () => {
    expect(guarded(null)).toBe(true);
    expect(guarded('other')).toBe(true);
    expect(guarded('slab')).toBe(false);
    expect(guarded('flat')).toBe(false);
  });
});

describe('the verdict on the first seconds of the slab', () => {
  it('waits until the frames cover the whole window', () => {
    expect(verdict([])).toBeNull();
    expect(verdict(frames(100, GUARD_S - 0.2))).toBeNull();
  });
  it('keeps the slab at 60 fps and at exactly the limit', () => {
    expect(verdict(frames(1000 / 60))).toBe('ok');
    expect(verdict(frames(SLOW_MS))).toBe('ok');
  });
  it('falls back when the median frame is slower than the limit', () => {
    expect(verdict(frames(SLOW_MS + 5))).toBe('slow');
  });
  it('judges the median: a few long hitches do not count, mostly slow frames do', () => {
    expect(verdict([...frames(16), 900, 900, 900])).toBe('ok');
    expect(verdict([...frames(60), 5, 5, 5])).toBe('slow');
  });
  it('takes the middle of an odd list and the mean of the middle two of an even one', () => {
    expect(median([3, 1, 2])).toBe(2);
    expect(median([4, 1, 3, 2])).toBe(2.5);
  });
});
