// Task 39.1: the line's pings, the pure part (web/src/pings.ts): what a screen keeps, how the ring pulses, the result line.
import { describe, it, expect } from 'vitest';
import { asPingView, keepPings, pingPulse, pingedLine, pingNote, isMapSpot, pingedEnemy, markEnemies, PING_MS, MAX_PINGS, MARK_MS } from '../web/src/pings';
import { LIVE_MAP, fromLiveMap } from '../web/src/livemap';

describe('asPingView', () => {
  it("takes the server's answer as it is", () => {
    const v = { run: 2, level: 1, id: 'L7', pinged: 4, live: { runner: [1, 2] }, pings: [{ id: 9, x: 100, y: 200, age: 300 }] };
    expect(asPingView(v)).toEqual(v);
  });

  it('gives the empty view for anything else, and drops pings that are bad, too old or too many', () => {
    const empty = { run: null, level: null, id: null, pinged: 0, live: null, pings: [] };
    for (const v of [null, 'x', 7, {}, { pings: 'no' }]) expect(asPingView(v)).toEqual(empty);
    const pings = [
      { id: 1, x: 1, y: 1, age: 0 }, { id: 2, x: -1, y: 1, age: 0 }, { id: 3, x: 1, y: 1, age: PING_MS },
      { id: 4, x: 1, y: 1, age: 10 }, { id: 5.5, x: 1, y: 1, age: 0 }, { id: 6, x: 1, y: 1, age: 20 }, { id: 7, x: 1, y: 1, age: 30 },
    ];
    expect(asPingView({ pings }).pings.map(p => p.id)).toEqual([1, 4, 6]);
  });

  it("keeps a ping's phone number (Task 61.2) and drops a ping whose number is bad", () => {
    const pings = [{ id: 1, x: 1, y: 1, by: 2, age: 0 }, { id: 2, x: 1, y: 1, by: 0, age: 0 }, { id: 3, x: 1, y: 1, by: 1.5, age: 0 }, { id: 4, x: 1, y: 1, by: '1', age: 0 }];
    expect(asPingView({ pings }).pings).toEqual([{ id: 1, x: 1, y: 1, by: 2, age: 0 }]);
  });
});

describe('isMapSpot', () => {
  it('is a spot on the 15000-unit map', () => {
    expect(isMapSpot(0, 15000)).toBe(true);
    expect(isMapSpot(7500.5, 3)).toBe(true);
    expect(isMapSpot(-0.1, 3)).toBe(false);
    expect(isMapSpot(3, 15000.1)).toBe(false);
    expect(isMapSpot('3', 3)).toBe(false);
    expect(isMapSpot(Number.NaN, 3)).toBe(false);
  });
});

describe('keepPings', () => {
  it('adds each ping heard once, dated by its age', () => {
    const held = keepPings([], [{ id: 1, x: 10, y: 20, age: 500 }], 10000);
    expect(held).toEqual([{ id: 1, x: 10, y: 20, at: 9500 }]);
    expect(keepPings(held, [{ id: 1, x: 10, y: 20, age: 700 }], 10200)).toEqual(held);
  });

  it(`drops a ping ${PING_MS} ms old, and keeps the newest ${MAX_PINGS}`, () => {
    const held = [{ id: 1, x: 0, y: 0, at: 0 }];
    expect(keepPings(held, [], PING_MS - 1)).toEqual(held);
    expect(keepPings(held, [], PING_MS)).toEqual([]);
    const heard = [4, 3, 2, 1].map(id => ({ id, x: 0, y: 0, age: id * 100 }));
    expect(keepPings([], heard, 1000).map(p => p.id)).toEqual([3, 2, 1]);
  });
});

describe('pingPulse', () => {
  it('pulses twice a second, full until its last half second, then fades out', () => {
    expect(pingPulse(0)).toEqual({ grow: 0.4, alpha: 1 });
    expect(pingPulse(250).grow).toBeCloseTo(0.7);
    expect(pingPulse(500).grow).toBeCloseTo(0.4);
    expect(pingPulse(1500).alpha).toBe(1);
    expect(pingPulse(1750).alpha).toBeCloseTo(0.5);
    expect(pingPulse(PING_MS).alpha).toBe(0);
  });
});

describe('pingNote', () => {
  it('asks for a tap, counts down to the next ping, and says when the screen is full', () => {
    expect(pingNote(-Infinity, 1000, false)).toBe('Tap the map to ping the danger');
    expect(pingNote(5000, 1000, false)).toBe('Pinged! Next ping in 4 s');
    expect(pingNote(5000, 4100, true)).toBe('Pinged! Next ping in 1 s');
    expect(pingNote(5000, 5000, true)).toBe('3 pings up: tap again in a moment');
  });
});

describe("fromLiveMap (a tap on /call's map)", () => {
  const { x, y, size } = LIVE_MAP;
  it('turns the square back into map units, y up', () => {
    expect(fromLiveMap(x, y)).toEqual([0, 15000]);
    expect(fromLiveMap(x + size, y + size)).toEqual([15000, 0]);
    expect(fromLiveMap(x + size / 2, y + size / 4)).toEqual([7500, 11250]);
  });
  it('is null off the square (its frame)', () => {
    expect(fromLiveMap(x - 4, y + 10)).toBeNull();
    expect(fromLiveMap(x + 10, y + size + 4)).toBeNull();
  });
});

// Task 46.3: a ping on an enemy's dot or dome marks that enemy for MARK_MS
describe('pingedEnemy', () => {
  const dots = [{ name: 'Busio', x: 1000, y: 1000 }, { name: 'Quid', x: 2000, y: 1000 }];
  it('is the enemy whose dot or dome holds the spot, the nearer of two', () => {
    expect(pingedEnemy(dots, 1000, 1000, 600)).toBe('Busio');
    expect(pingedEnemy(dots, 1590, 1000, 600)).toBe('Quid');
    expect(pingedEnemy(dots, 1400, 1000, 600)).toBe('Busio');
    expect(pingedEnemy(dots, 1000, 1600, 600)).toBe('Busio');
  });
  it('is null off every dome, or with no enemy alive', () => {
    expect(pingedEnemy(dots, 1000, 1601, 600)).toBeNull();
    expect(pingedEnemy([], 1000, 1000, 600)).toBeNull();
  });
});

describe('markEnemies', () => {
  it(`marks the enemy a ping hit for ${MARK_MS} ms from the ping, and drops it then`, () => {
    const marked = markEnemies([], [{ name: 'Busio', at: 1000 }, { name: null, at: 1000 }], 1200);
    expect(marked).toEqual([{ name: 'Busio', until: 1000 + MARK_MS }]);
    expect(markEnemies(marked, [], 1000 + MARK_MS - 1)).toEqual(marked);
    expect(markEnemies(marked, [], 1000 + MARK_MS)).toEqual([]);
  });
  it('a newer ping on the same enemy keeps it marked longer; an older one never shortens it', () => {
    const marked = [{ name: 'Busio', until: 4000 }];
    expect(markEnemies(marked, [{ name: 'Busio', at: 2500 }], 3000)).toEqual([{ name: 'Busio', until: 2500 + MARK_MS }]);
    expect(markEnemies(marked, [{ name: 'Busio', at: 0 }], 3000)).toEqual(marked);
    expect(markEnemies(marked, [{ name: 'Quid', at: 2900 }], 3000).map(m => m.name)).toEqual(['Busio', 'Quid']);
  });
});

describe('pingedLine', () => {
  it('says how many times the line pinged, and nothing for none', () => {
    expect(pingedLine(0)).toBeNull();
    expect(pingedLine(1)).toBe('The line pinged 1 time');
    expect(pingedLine(7)).toBe('The line pinged 7 times');
  });
});
