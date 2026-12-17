// Task 50.2: one rewind on level 1: the first catch does not end the run; a second catch ends the level; the replay
// with the same rewinds scores what the game did. Task 61.3: level 1 forgives twice (two rewinds, the third catch ends
// it). Task 51.1: the rewind goes back to the latest frame before the catch at which the level's route stands at least
// REWIND_GAP outside every sight for REWIND_S s, the light on the route there (the start without a route), so following
// the gold ghost from there is a real second chance.
import { describe, it, expect } from 'vitest';
import { Run, Walk, LevelData, NWC, RC, FPS, NEAR_HOLD, REWIND_GAP, replayRoute } from '../web/src/engine.ts';
import { Recorder, replay, rewindsFor } from '../web/src/record.ts';

const OPEN = new Walk(new Uint8Array(NWC * NWC).fill(1));
// an open floor, the goal far to the right; one enemy standing at x = 6000 on the way, so holding right is seen once the
// light is within RC of it (about 8 s in); no route
function level(enemyY = 1000): LevelData {
  return {
    id: 'rewind', start: [1000, 1000], goal: [9000, 1000], dur: 40, towers: [], events: [], oracle_path: null,
    players: [{ name: 'Busio', team: 'enemy', fan: false, samples: [[0, 6000, enemyY]], alive: [] }],
  } as unknown as LevelData;
}
// the same floor with the enemy SIDE above the way and a route straight right to the goal, which passes it unseen
const SIDE = RC + 200;
function routed(): LevelData {
  return { ...level(1000 + SIDE), oracle_path: Array.from({ length: 110 }, () => [1, 0]) } as unknown as LevelData;
}
// holds (dx, dy) until the run is caught or its rewind is used; the position it had at each frame on the way
function holdUntilSeen(r: Run, dx: number, dy: number): Map<number, [number, number]> {
  const at = new Map<number, [number, number]>();
  while (!r.outcome && !r.rewound) { at.set(r.frame, [r.x, r.y]); r.step(dx, dy); }
  return at;
}
// right below the enemy, then up into its sight
function walkIntoIt(r: Run) {
  while (r.x < 6000) r.step(1, 0);
  holdUntilSeen(r, 0, 1);
}
const fromEnemy = (x: number, y: number) => Math.hypot(x - 6000, y - 1000 - SIDE);

describe('the rewind', () => {
  it('gives level 1 two rewinds and the other levels none', () => {
    expect([0, 1, 2].map(rewindsFor)).toEqual([2, 0, 0]);
  });

  it('a run without one ends at the first catch, as before', () => {
    const r = new Run(level(), OPEN);
    holdUntilSeen(r, 1, 0);
    expect(r.outcome?.kind).toBe('caught');
    expect(r.rewound).toBeNull();
  });

  it('puts the light on the route at the latest frame before the catch where it stays REWIND_GAP clear of every sight', () => {
    const route = replayRoute(routed(), OPEN)!;
    expect(route, 'the route passes the enemy unseen').not.toBeNull();
    const r = new Run(routed(), OPEN, 1);
    walkIntoIt(r);
    const caught = r.rewound!;
    expect(r.outcome).toBeNull();
    expect(caught).toMatchObject({ kind: 'caught', by: 'Busio' });
    expect(r.frame).toBeGreaterThan(0);
    expect(r.frame).toBeLessThan(Math.round(caught.t * FPS));
    expect(r.t).toBeCloseTo(r.frame / FPS, 9);
    expect([r.x, r.y]).toEqual(route.pts[r.frame]);
    expect(fromEnemy(r.x, r.y)).toBeGreaterThanOrEqual(RC + REWIND_GAP);
    const [nx, ny] = route.pts[r.frame + 1];
    expect(fromEnemy(nx, ny), 'the route is no longer that clear a frame later').toBeLessThan(RC + REWIND_GAP);
    expect(r.path.every(([t]) => t <= r.t)).toBe(true);
    expect(r.rewinds).toBe(0);
  });

  it('standing still where it put the light is not seen', () => {
    const r = new Run(routed(), OPEN, 1);
    walkIntoIt(r);
    while (!r.outcome) r.step(0, 0);
    expect(r.outcome?.kind).toBe('time');
  });

  it('without a route goes back to the start', () => {
    const r = new Run(level(), OPEN, 1);
    expect(r.route).toBeNull();
    holdUntilSeen(r, 1, 0);
    expect(r.rewound).not.toBeNull();
    expect([r.frame, r.x, r.y]).toEqual([0, ...level().start]);
  });

  it('a catch before the route is ever clear goes back to the start', () => {
    const near: LevelData = { ...routed(), start: [6000 - 400, 1000] };
    const r = new Run(near, OPEN, 1);
    holdUntilSeen(r, 0, 1);
    expect(r.rewound).not.toBeNull();
    expect([r.frame, r.x, r.y]).toEqual([0, ...near.start]);
  });

  it('a second catch ends the level', () => {
    const r = new Run(level(), OPEN, 1);
    holdUntilSeen(r, 1, 0);
    expect(r.rewound).not.toBeNull();
    expect(r.rewinds).toBe(0);
    while (!r.outcome) r.step(1, 0);
    expect(r.outcome?.kind).toBe('caught');
    expect(r.outcome!.t).toBeCloseTo(r.rewound!.t, 9);
  });

  it("level 1's two rewinds take back two catches; the third ends the level", () => {
    const r = new Run(level(), OPEN, rewindsFor(0));
    const catches: number[] = [];
    while (!r.outcome) {
      const left = r.rewinds;
      r.step(1, 0);
      if (r.rewinds < left) { catches.push(r.rewound!.t); expect([r.frame, r.x, r.y]).toEqual([0, ...level().start]); }
    }
    expect(catches).toHaveLength(2);
    expect(r.rewinds).toBe(0);
    expect(r.outcome?.kind).toBe('caught');
    expect(catches[1]).toBeCloseTo(catches[0], 9);
    expect(r.outcome!.t).toBeCloseTo(catches[0], 9);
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
  // as the game plays level 1: right under the enemy, up until seen, then the rewind, then standing still to the end
  function played(): { live: Run; input: string } {
    const live = new Run(routed(), OPEN, rewindsFor(0)), rec = new Recorder();
    const go = (dx: number, dy: number) => { live.step(dx, dy); rec.push(dx, dy); };
    while (live.x < 6000) go(1, 0);
    while (!live.outcome && !live.rewound) go(0, 1);
    while (!live.outcome) go(0, 0);
    return { live, input: rec.text() };
  }

  it('scores the same as the game when given the same rewind', () => {
    const { live, input } = played();
    expect(live.outcome?.kind).toBe('time');
    const again = replay(routed(), OPEN, input, rewindsFor(0));
    expect(again.outcome).toEqual(live.outcome);
    expect(again.score()).toBe(live.score());
    expect(again.score()).toBeGreaterThan(0);
  });

  it('without the rewind the same input is caught', () => {
    const { input } = played();
    expect(replay(routed(), OPEN, input).outcome?.kind).toBe('caught');
  });
});
