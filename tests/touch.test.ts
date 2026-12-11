// A finger reaches the game as arrow directions: held, it steers in 8 directions past a 24 px dead zone;
// lifted, it is a tap or a swipe.
import { describe, it, expect } from 'vitest';
import { touchDirs, touchEnd, stickKnob, keepClear, TOUCH_DEAD_ZONE } from '../web/src/touch';

const sorted = (d: Iterable<string>) => [...d].sort();
const at = (deg: number, r = 100): [number, number] => [r * Math.cos(deg * Math.PI / 180), r * Math.sin(deg * Math.PI / 180)];

describe('held finger', () => {
  it('inside the dead zone gives no direction', () => {
    expect(TOUCH_DEAD_ZONE).toBe(24);
    expect(touchDirs(0, 0)).toEqual([]);
    expect(touchDirs(23, 0)).toEqual([]);
    expect(touchDirs(16, -16)).toEqual([]);        // 22.6 px on the diagonal
    expect(touchDirs(NaN, NaN)).toEqual([]);
  });
  it('just past the dead zone gives the arrow on that side (screen y is down)', () => {
    expect(touchDirs(25, 0)).toEqual(['r']);
    expect(touchDirs(-25, 0)).toEqual(['l']);
    expect(touchDirs(0, -25)).toEqual(['u']);
    expect(touchDirs(0, 25)).toEqual(['d']);
  });
  it('steers in 8 directions: each diagonal holds two arrows', () => {
    expect(sorted(touchDirs(...at(45)))).toEqual(['d', 'r']);
    expect(sorted(touchDirs(...at(135)))).toEqual(['d', 'l']);
    expect(sorted(touchDirs(...at(-135)))).toEqual(['l', 'u']);
    expect(sorted(touchDirs(...at(-45)))).toEqual(['r', 'u']);
  });
  it('each direction owns a 45° sector', () => {
    expect(touchDirs(...at(22))).toEqual(['r']);
    expect(sorted(touchDirs(...at(23)))).toEqual(['d', 'r']);
    expect(touchDirs(...at(180))).toEqual(['l']);
    expect(touchDirs(...at(-180))).toEqual(['l']);
    expect(touchDirs(...at(-68))).toEqual(['u']);
  });
});

describe('lifted finger', () => {
  it('a touch that never left the dead zone is a tap', () => {
    expect(touchEnd(0, 0, 0)).toBe('tap');
    expect(touchEnd(10, -5, 20)).toBe('tap');
  });
  it('a swipe goes along its longer axis', () => {
    expect(touchEnd(80, 30, 85)).toBe('r');
    expect(touchEnd(-80, 30, 85)).toBe('l');
    expect(touchEnd(20, -60, 63)).toBe('u');
    expect(touchEnd(-20, 60, 63)).toBe('d');
  });
  it('a finger that wandered off and came back is neither a tap nor a swipe', () => {
    expect(touchEnd(3, 2, 120)).toBeNull();
  });
});

describe('virtual stick', () => {
  it('the knob sits under the finger inside the ring', () => {
    expect(stickKnob(0, 0, 110)).toEqual([0, 0]);
    expect(stickKnob(30, -40, 110)).toEqual([30, -40]);
    expect(stickKnob(110, 0, 110)).toEqual([110, 0]);
  });
  it('past the ring the knob stays on it, toward the finger', () => {
    const [x, y] = stickKnob(300, -400, 110);
    expect(Math.hypot(x, y)).toBeCloseTo(110, 9);
    expect(x / y).toBeCloseTo(300 / -400, 9);
  });
  it('a broken offset gives a centred knob', () => {
    expect(stickKnob(NaN, 5, 110)).toEqual([0, 0]);
  });
});

// the knob never hides the runner: pushed out to the clearance, straight away from it
describe('keepClear', () => {
  const runner: [number, number] = [960, 540];
  it('leaves a knob that is already clear where it is', () => {
    expect(keepClear([960, 700], runner, 150, [960, 800])).toEqual([960, 700]);
    expect(keepClear([960, 690], runner, 150, [960, 800])).toEqual([960, 690]);
  });
  it('pushes a knob near the runner out along the line from it', () => {
    const [x, y] = keepClear([1000, 570], runner, 150, [960, 800]);
    expect(Math.hypot(x - 960, y - 540)).toBeCloseTo(150, 6);
    expect((x - 960) / (y - 540)).toBeCloseTo(40 / 30, 6);
  });
  it('pushes a knob right on the runner toward the ring, or down when the ring is there too', () => {
    expect(keepClear(runner, runner, 150, [1260, 540])).toEqual([1110, 540]);
    expect(keepClear(runner, runner, 150, runner)).toEqual([960, 690]);
  });
});
