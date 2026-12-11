// The gamepad reaches the game as arrow directions: left stick past a 0.4 dead zone, the d-pad, and A as a plain press.
import { describe, it, expect } from 'vitest';
import { stickDirs, readPad, readPads, DEAD_ZONE, PadLike } from '../web/src/pad';

const sorted = (d: Iterable<string>) => [...d].sort();
function fakePad(axes: number[] = [0, 0, 0, 0], pressed: number[] = []): PadLike {
  return { axes, buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: pressed.includes(i) })) };
}

describe('left stick', () => {
  it('at rest gives no direction', () => {
    expect(stickDirs(0, 0)).toEqual([]);
  });
  it('a nudge inside the dead zone gives no direction', () => {
    expect(DEAD_ZONE).toBe(0.4);
    expect(stickDirs(0.39, -0.39)).toEqual([]);
    expect(stickDirs(-0.4, 0.4)).toEqual([]);
  });
  it('just past the dead zone gives the arrow on that side', () => {
    expect(stickDirs(0.41, 0)).toEqual(['r']);
    expect(stickDirs(-0.41, 0)).toEqual(['l']);
    expect(stickDirs(0, -0.41)).toEqual(['u']);   // stick y is down-positive
    expect(stickDirs(0, 0.41)).toEqual(['d']);
  });
  it('a full diagonal holds two arrows, a near-straight push only one', () => {
    expect(sorted(stickDirs(0.71, -0.71))).toEqual(['r', 'u']);
    expect(sorted(stickDirs(-0.71, 0.71))).toEqual(['d', 'l']);
    expect(stickDirs(0.94, 0.34)).toEqual(['r']);
  });
  it('a missing or broken axis reads as centred', () => {
    expect(stickDirs(NaN, NaN)).toEqual([]);
    expect(sorted(readPad({ axes: [], buttons: [] }).dirs)).toEqual([]);
  });
});

describe('d-pad and A', () => {
  it('maps standard buttons 12-15 to up, down, left, right', () => {
    expect(sorted(readPad(fakePad(undefined, [12])).dirs)).toEqual(['u']);
    expect(sorted(readPad(fakePad(undefined, [13])).dirs)).toEqual(['d']);
    expect(sorted(readPad(fakePad(undefined, [14])).dirs)).toEqual(['l']);
    expect(sorted(readPad(fakePad(undefined, [15])).dirs)).toEqual(['r']);
  });
  it('d-pad and stick together merge without duplicates', () => {
    expect(sorted(readPad(fakePad([1, 0], [15, 12])).dirs)).toEqual(['r', 'u']);
  });
  it('A is a press, not a direction', () => {
    const p = readPad(fakePad(undefined, [0]));
    expect(p.a).toBe(true);
    expect(sorted(p.dirs)).toEqual([]);
    expect(readPad(fakePad(undefined, [1, 2, 3])).a).toBe(false);
  });
});

describe('all pads', () => {
  it('no pads: nothing held, nothing connected', () => {
    expect(readPads([null, null, null, null])).toEqual({ dirs: new Set(), a: false, connected: false });
    expect(readPads([]).connected).toBe(false);
  });
  it('any connected pad counts, empty slots are skipped', () => {
    const all = readPads([null, fakePad([0, 0.9]), null, fakePad(undefined, [0, 14])]);
    expect(sorted(all.dirs)).toEqual(['d', 'l']);
    expect(all.a).toBe(true);
    expect(all.connected).toBe(true);
  });
});
