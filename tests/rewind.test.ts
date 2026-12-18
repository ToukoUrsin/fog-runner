// Task 50.2: one rewind on level 1: the first catch does not end the run; a second catch ends the level; the replay
// with the same rewinds scores what the game did. Task 61.3: level 1 forgives twice (two rewinds, the third catch ends
// it). Task 51.1: a real second chance, REWIND_GAP outside every sight for REWIND_S s. Task 69.1: it goes back in time,
// never forward: the clock and the light return to the latest moment of the light's own path before the catch from
// which it stays that clear, where the light was then (the start at 0 s without one), never onto the route ahead.
import { describe, it, expect } from 'vitest';
import { Run, Walk, LevelData, NWC, RC, FPS, NEAR_HOLD, REWIND_GAP, REWIND_S, replayRoute } from '../web/src/engine.ts';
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
// holds (dx, dy) until the run is caught or its rewind is used, noting in `at` the position it had at each frame
function holdUntilSeen(r: Run, dx: number, dy: number, at = new Map<number, [number, number]>()): Map<number, [number, number]> {
  while (!r.outcome && !r.rewound) { at.set(r.frame, [r.x, r.y]); r.step(dx, dy); }
  return at;
}
// right below the enemy, then up into its sight; the position it had at each frame on the way
function walkIntoIt(r: Run): Map<number, [number, number]> {
  const at = new Map<number, [number, number]>();
  while (r.x < 6000) { at.set(r.frame, [r.x, r.y]); r.step(1, 0); }
  return holdUntilSeen(r, 0, 1, at);
}
const fromEnemy = (x: number, y: number) => Math.hypot(x - 6000, y - 1000 - SIDE);
// Task 69.1: the judge's idle exploit. A route straight right from the start; one enemy walks up toward the start at
// 200 units a second and sees a light left standing there at 15 s; the route ahead is far from him all the while
const IDLE_START: [number, number] = [1000, 5000];
function idleLevel(): LevelData {
  return {
    id: 'idle', start: IDLE_START, goal: [9000, 5000], dur: 40, towers: [], events: [],
    oracle_path: Array.from({ length: 110 }, () => [1, 0]),
    players: [{ name: 'Busio', team: 'enemy', fan: false, samples: [[0, 1000, 5000 - RC - 3000], [20, 1000, 5000 - RC + 1000]], alive: [] }],
  } as unknown as LevelData;
}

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

  it('goes back in time to where the light itself was at the latest moment it stayed REWIND_GAP clear of every sight', () => {
    const r = new Run(routed(), OPEN, 1);
    const at = walkIntoIt(r);
    const caught = r.rewound!;
    expect(r.outcome).toBeNull();
    expect(caught).toMatchObject({ kind: 'caught', by: 'Busio' });
    expect(r.frame).toBeGreaterThan(0);
    expect(r.frame).toBeLessThan(Math.round(caught.t * FPS));
    expect(r.t).toBeCloseTo(r.frame / FPS, 9);
    expect([r.x, r.y], 'where the light was at that frame').toEqual(at.get(r.frame));
    expect(fromEnemy(r.x, r.y)).toBeGreaterThanOrEqual(RC + REWIND_GAP);
    const [nx, ny] = at.get(r.frame + 3)!;
    expect(fromEnemy(nx, ny), 'its next path point is no longer that clear').toBeLessThan(RC + REWIND_GAP);
    expect(r.path.every(([t]) => t <= r.t)).toBe(true);
    expect(r.path[r.path.length - 1]).toEqual([r.t, r.x, r.y]);
    expect(r.rewinds).toBe(0);
  });

  it('an idle light seen at 15 s goes back to its own spot at an earlier time, never forward along the route', () => {
    expect(replayRoute(idleLevel(), OPEN), 'the route reaches the goal unseen').not.toBeNull();
    const r = new Run(idleLevel(), OPEN, 1);
    while (!r.outcome && !r.rewound) r.step(0, 0);
    const caught = r.rewound!;
    expect(caught.t).toBeGreaterThan(14.9);
    expect(caught.t).toBeLessThan(15.1);
    expect([r.x, r.y]).toEqual(IDLE_START);
    expect(r.t).toBeGreaterThan(9);
    expect(r.t).toBeLessThanOrEqual(caught.t - REWIND_S);
    expect(r.frame).toBe(Math.round(r.t * FPS));
  });

  it('standing still where it put the light is not seen', () => {
    const r = new Run(routed(), OPEN, 1);
    walkIntoIt(r);
    while (!r.outcome) r.step(0, 0);
    expect(r.outcome?.kind).toBe('time');
  });

  it('needs no route: on a level without one it goes back along the light\'s own path the same way', () => {
    const r = new Run(level(), OPEN, 1);
    const at = holdUntilSeen(r, 1, 0);
    expect(r.rewound).not.toBeNull();
    expect(r.frame).toBeGreaterThan(0);
    expect([r.x, r.y]).toEqual(at.get(r.frame));
    expect(r.x).toBeLessThanOrEqual(6000 - RC - REWIND_GAP);
  });

  it('a catch before the light was ever clear goes back to the start at 0 s', () => {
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
    const catches: number[] = [], at = new Map<number, [number, number]>();
    while (!r.outcome) {
      const left = r.rewinds;
      if (!at.has(r.frame)) at.set(r.frame, [r.x, r.y]);
      r.step(1, 0);
      if (r.rewinds < left) {
        catches.push(r.rewound!.t);
        expect(r.t).toBeLessThan(r.rewound!.t);
        expect([r.x, r.y]).toEqual(at.get(r.frame));
      }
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

  it('rewinds an idle light as the game does: back to its own spot, so it is seen there again at 15 s and scores 0', () => {
    const again = replay(idleLevel(), OPEN, '', 1);
    expect(again.rewound).not.toBeNull();
    expect(again.outcome).toMatchObject({ kind: 'caught', x: IDLE_START[0], y: IDLE_START[1] });
    expect(again.outcome!.t).toBeCloseTo(again.rewound!.t, 9);
    expect(again.score()).toBe(0);
  });
});
