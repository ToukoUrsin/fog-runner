// Task 56.4: "blind alternating taps earned 288-396 points without ever nearing a goal". Short of the goal, points
// come only from progress along the level's route toward it, and close calls only while progressing; standing or
// wandering earns nothing; a level made always outscores one not made; the server's replay scores the same.
import { describe, it, expect } from 'vitest';
import { Run, Walk, NWC, RC, LevelData, PlayerData, REACHED_POINTS, PROGRESS_POINTS, NEAR_POINTS, NEAR_MAX } from '../web/src/engine';
import { Recorder, replay } from '../web/src/record';

// walk cells x, y 2000..8000
function room(): Walk {
  const m = new Uint8Array(NWC * NWC);
  for (let i = 20; i < 80; i++) for (let j = 20; j < 80; j++) m[i * NWC + j] = 1;
  return new Walk(m);
}
const OPEN = room();
function level(start: [number, number], goal: [number, number], dur: number, players: PlayerData[] = []): LevelData {
  return { id: 'drift', start, goal, dur, players, towers: [], events: [], fan_path: [], oracle_path: null, stats: {} } as unknown as LevelData;
}
// the route turns back past its start: 2012.5 units up, 805 right, then down past the start's row into the goal ring
function uTurn(): LevelData {
  const L = level([3000, 6000], [3805, 6805], 20);
  const moves = (n: number, d: [number, number]) => Array.from({ length: n }, () => d);
  L.oracle_path = [...moves(25, [0, -1]), ...moves(10, [1, 0]), ...moves(35, [0, 1])];
  return L;
}
// a run played and recorded as the game does
function played(L: LevelData, plan: (go: (dx: number, dy: number, frames: number) => void) => void): { live: Run; input: string } {
  const live = new Run(L, OPEN), rec = new Recorder();
  const go = (dx: number, dy: number, frames: number) => {
    for (let i = 0; i < frames && !live.outcome; i++) { live.step(dx, dy); rec.push(dx, dy); }
  };
  plan(go);
  while (!live.outcome) go(0, 0, 1);
  return { live, input: rec.text() };
}
// blind alternating taps: right, left, down, up, a few frames each, until the level ends
const taps = (go: (dx: number, dy: number, frames: number) => void) => {
  for (let k = 0; k < 200; k++) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) go(dx, dy, 5);
};
// a 12 s level, straight right to the goal, with an enemy walking west 30 units outside sight of the light's row, at
// 400 units a second from x = 7000: it passes a light standing at the start at about 10 s, one walking right at 5.4 s
const PASS = level([3000, 5000], [7000, 5000], 12, [{ name: 'Busio', team: 'enemy', fan: false, samples: [[0, 7000, 5000 + RC + 30], [12, 2200, 5000 + RC + 30]], alive: [] }]);

describe('drifting earns nothing', () => {
  it('wandering beside a later stretch of a route that turns back pays nothing (the rule before paid over 500)', () => {
    const { live } = played(uTurn(), go => { go(1, 0, 70); taps(go); });
    expect(Math.hypot(live.x - 3805, live.y - 6000)).toBeLessThan(200);   // beside the route's way back down
    expect(live.outcome?.kind).toBe('time');
    expect(live.progress()).toBe(0);
    expect(live.score()).toBe(0);
  });

  it('blind taps at the start of a straight level pay at most the few steps gained toward the goal', () => {
    const { live } = played(level([3000, 5000], [7000, 5000], 20), taps);
    expect(live.outcome?.kind).toBe('time');
    expect(live.score()).toBeLessThanOrEqual(Math.round(PROGRESS_POINTS * 60 / 4000));
  });

  it('an enemy passing close while the light stands or taps back and forth is no close call', () => {
    const stood = played(PASS, go => go(1, 0, 1)).live;
    const tapped = played(PASS, go => { for (let k = 0; k < 30; k++) { go(1, 0, 10); go(-1, 0, 10); } }).live;
    for (const r of [stood, tapped]) {
      expect(r.outcome?.kind).toBe('time');
      expect(r.nearMisses).toEqual([]);
      expect(r.score()).toBe(r.outcomePoints(r.outcome!));
      expect(r.score()).toBeLessThan(NEAR_POINTS);
    }
  });

  it('the same pass counts while the light makes its way toward the goal', () => {
    const r = played(PASS, go => go(1, 0, 200)).live;
    expect(r.outcome?.kind).toBe('time');
    expect(r.nearMisses.map(n => n.name)).toEqual(['Busio']);
    expect(r.score()).toBe(r.outcomePoints(r.outcome!) + NEAR_POINTS);
  });
});

describe('a level made outscores any level not made', () => {
  it('the most a level not made can pay is under the least a level made pays', () => {
    expect(PROGRESS_POINTS + NEAR_MAX * NEAR_POINTS).toBeLessThan(REACHED_POINTS);
    const r = new Run(level([3000, 5000], [7000, 5000], 20), OPEN);
    expect(r.outcomePoints({ kind: 'reached', t: 20 })).toBe(REACHED_POINTS);
  });

  it('just short of the goal with five close calls scores less than arriving on the last frame', () => {
    const standers = [3600, 4200, 4800, 5400, 6000].map((x, i): PlayerData =>
      ({ name: `E${i}`, team: 'enemy', fan: false, samples: [[0, x, 5000 + RC + 30]], alive: [] }));
    // the goal ring is 4500 units away: 13.04 s of holding right
    const short = played(level([3000, 5000], [7800, 5000], 13, standers), go => go(1, 0, 1000)).live;
    const made = played(level([3000, 5000], [7800, 5000], 13.1, standers), go => go(1, 0, 1000)).live;
    expect(short.outcome?.kind).toBe('time');
    expect(short.nearMisses.length).toBe(NEAR_MAX);
    expect(made.outcome?.kind).toBe('reached');
    expect(made.score()).toBeGreaterThan(short.score());
  });
});

describe("the server's replay", () => {
  it('scores drifting and progressing runs as the game did', () => {
    const runs = [
      [uTurn(), played(uTurn(), go => { go(1, 0, 70); taps(go); })],
      [PASS, played(PASS, go => go(1, 0, 1))],
      [PASS, played(PASS, go => go(1, 0, 200))],
    ] as const;
    for (const [lv, { live, input }] of runs) {
      const again = replay(lv, OPEN, input);
      expect([again.score(), again.nearMisses.length]).toEqual([live.score(), live.nearMisses.length]);
    }
  });
});
