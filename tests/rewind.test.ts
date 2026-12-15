// Task 50.2: one rewind on level 1. The first catch takes the run back REWIND_S s (the light, its path and the clock,
// so every enemy with it); a second catch ends the level; the replay with the same rewinds scores what the game did.
import { describe, it, expect } from 'vitest';
import { Run, Walk, LevelData, NWC, RC, FPS, NEAR_HOLD, REWIND_S } from '../web/src/engine.ts';
import { Recorder, replay, rewindsFor } from '../web/src/record.ts';

const OPEN = new Walk(new Uint8Array(NWC * NWC).fill(1));
const BACK = REWIND_S * FPS;
// an open floor, the goal far to the right; one enemy standing at x = 6000 on the way, so holding right is seen once the
// light is within RC of it (about 8 s in)
function level(enemyY = 1000): LevelData {
  return {
    id: 'rewind', start: [1000, 1000], goal: [9000, 1000], dur: 40, towers: [], events: [], oracle_path: null,
    players: [{ name: 'Busio', team: 'enemy', fan: false, samples: [[0, 6000, enemyY]], alive: [] }],
  } as unknown as LevelData;
}
// holds (dx, dy) until the run is caught or its rewind is used; the position it had at each frame on the way
function holdUntilSeen(r: Run, dx: number, dy: number): Map<number, [number, number]> {
  const at = new Map<number, [number, number]>();
  while (!r.outcome && !r.rewound) { at.set(r.frame, [r.x, r.y]); r.step(dx, dy); }
  return at;
}

describe('the rewind', () => {
  it('gives level 1 one rewind and the other levels none', () => {
    expect([0, 1, 2].map(rewindsFor)).toEqual([1, 0, 0]);
  });

  it('a run without one ends at the first catch, as before', () => {
    const r = new Run(level(), OPEN);
    holdUntilSeen(r, 1, 0);
    expect(r.outcome?.kind).toBe('caught');
    expect(r.rewound).toBeNull();
  });

  it('takes the first catch back REWIND_S s: the light, the clock and the path as they were then', () => {
    const r = new Run(level(), OPEN, 1);
    const at = holdUntilSeen(r, 1, 0);
    const caught = r.rewound!;
    expect(r.outcome).toBeNull();
    expect(caught).toMatchObject({ kind: 'caught', by: 'Busio' });
    const caughtFrame = Math.round(caught.t * FPS);
    expect(r.frame).toBe(caughtFrame - BACK);
    expect(r.t).toBeCloseTo(caught.t - REWIND_S, 9);
    expect([r.x, r.y]).toEqual(at.get(r.frame));
    expect(r.path.every(([t]) => t <= r.t)).toBe(true);
    expect(r.rewinds).toBe(0);
  });

  it('a second catch ends the level', () => {
    const r = new Run(level(), OPEN, 1);
    holdUntilSeen(r, 1, 0);
    holdUntilSeen(r, 1, 0);
    expect(r.outcome?.kind).toBe('caught');
    expect(r.outcome!.t).toBeCloseTo(r.rewound!.t, 9);
  });

  it('a catch within the first REWIND_S s goes back to the start', () => {
    const near: LevelData = { ...level(), start: [6000 - RC - 40, 1000] };
    const r = new Run(near, OPEN, 1);
    holdUntilSeen(r, 1, 0);
    expect(r.rewound).not.toBeNull();
    expect([r.frame, r.x, r.y]).toEqual([0, ...near.start]);
  });

  it('pays no close call for the part taken back, nor for playing it again; a pass after the catch counts', () => {
    // the enemy stands 30 units outside sight of the walk right: the pass is counted by x = 5950, then up is seen
    const r = new Run(level(1000 + RC + 30), OPEN, 1);
    while (r.x < 5950) r.step(1, 0);
    expect(r.nearMisses.map(n => n.name)).toEqual(['Busio']);
    holdUntilSeen(r, 0, 1);
    expect(r.rewound).not.toBeNull();
    expect(r.nearMisses).toEqual([]);
    expect(r.nearPending).toEqual([]);
    while (r.frame < r.quietUntil) r.step(1, 0);
    expect(r.outcome).toBeNull();
    expect(r.nearMisses).toEqual([]);
    expect(r.nearPending).toEqual([]);
    for (let k = 0; k <= NEAR_HOLD; k++) r.step(1, 0);
    expect(r.outcome).toBeNull();
    expect(r.nearMisses.map(n => n.name)).toEqual(['Busio']);
  });
});

describe('the replay of a rewound run', () => {
  // as the game plays level 1: right until seen, then the rewind, then standing still until the time runs out
  function played(): { live: Run; input: string } {
    const live = new Run(level(), OPEN, rewindsFor(0)), rec = new Recorder();
    while (!live.outcome && !live.rewound) { live.step(1, 0); rec.push(1, 0); }
    while (!live.outcome) { live.step(0, 0); rec.push(0, 0); }
    return { live, input: rec.text() };
  }

  it('scores the same as the game when given the same rewind', () => {
    const { live, input } = played();
    expect(live.outcome?.kind).toBe('time');
    const again = replay(level(), OPEN, input, rewindsFor(0));
    expect(again.outcome).toEqual(live.outcome);
    expect(again.score()).toBe(live.score());
    expect(again.score()).toBeGreaterThan(0);
  });

  it('without the rewind the same input is caught', () => {
    const { input } = played();
    expect(replay(level(), OPEN, input).outcome?.kind).toBe('caught');
  });
});
