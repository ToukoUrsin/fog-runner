// The route that existed: the level search's moves (oracle_path) replayed through the engine into the positions the
// result screen draws green. Checked on a tiny made-up room, and on every shipped level when the level data is here.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { Run, Walk, LevelData, PlayerData, FPS, SPEED, GOALR, NWC, RC, NEAR } from '../web/src/engine';
import { replayRoute, ORACLE_STEP } from '../web/src/route';

// a room of walk cells x, y 2000..8000 (cell i, j = 20..79)
function room(): Walk {
  const m = new Uint8Array(NWC * NWC);
  for (let i = 20; i < 80; i++) for (let j = 20; j < 80; j++) m[i * NWC + j] = 1;
  return new Walk(m);
}
function level(moves: [number, number][] | null, players: PlayerData[] = []): LevelData {
  return { id: 'test', start: [3000, 5000], goal: [5000, 5000], dur: 60, players, towers: [], events: [], fan_path: [], oracle_path: moves, stats: {} } as unknown as LevelData;
}
const right = (n: number) => Array.from({ length: n }, () => [1, 0] as [number, number]);
const watcher = (x: number, y: number): PlayerData => ({ name: 'Watcher', team: 'enemy', fan: false, samples: [[0, x, y]], alive: [] });

describe('replayRoute', () => {
  const walk = room();

  it('gives the position on every frame from the start to the goal, and the arrival time', () => {
    const r = replayRoute(level(right(30)), walk)!;
    expect(r).not.toBeNull();
    // 1700 units to the goal ring at SPEED / FPS a frame: inside it on frame 148
    const frames = Math.ceil((2000 - GOALR) / (SPEED / FPS));
    expect(r.pts.length).toBe(frames + 1);
    expect(r.pts[0]).toEqual([3000, 5000]);
    expect(r.arrival).toBeCloseTo(frames / FPS, 9);
    for (let i = 1; i < r.pts.length; i++) {
      expect(Math.hypot(r.pts[i][0] - r.pts[i - 1][0], r.pts[i][1] - r.pts[i - 1][1])).toBeCloseTo(SPEED / FPS, 9);
    }
    const [x, y] = r.pts[r.pts.length - 1];
    expect(Math.hypot(x - 5000, y - 5000)).toBeLessThan(GOALR);
    expect(Math.hypot(r.pts[r.pts.length - 2][0] - 5000, r.pts[r.pts.length - 2][1] - 5000)).toBeGreaterThanOrEqual(GOALR);
  });

  it('holds each move for ORACLE_STEP frames', () => {
    const r = replayRoute(level([[0, 1], ...right(30)]), walk)!;
    for (let f = 1; f <= ORACLE_STEP; f++) expect(r.pts[f]).toEqual([3000, 5000 + f * SPEED / FPS]);
    expect(r.pts[ORACLE_STEP + 1][0]).toBeGreaterThan(3000);
  });

  it('is the same light the engine moves when the arrows are held by hand', () => {
    const moves: [number, number][] = [[1, 1], [1, 1], [1, -1], [1, -1], ...right(30)];
    const r = replayRoute(level(moves), walk)!;
    const run = new Run(level(moves), walk);
    const pts: [number, number][] = [[run.x, run.y]];
    for (const [dx, dy] of moves) for (let k = 0; k < ORACLE_STEP && !run.outcome; k++) { run.step(dx, dy); pts.push([run.x, run.y]); }
    expect(r.pts).toEqual(pts);
    expect(r.arrival).toBe(run.outcome!.t);
  });

  it('is null when the level has no route', () => {
    expect(replayRoute(level(null), walk)).toBeNull();
    expect(replayRoute(level([]), walk)).toBeNull();
  });

  it('is null when the moves run out before the goal', () => {
    expect(replayRoute(level(right(3)), walk)).toBeNull();
  });

  it('is null when the replay is seen on the way', () => {
    expect(replayRoute(level(right(30), [watcher(4200, 6000)]), walk)).toBeNull();
    expect(replayRoute(level(right(30), [watcher(4200, 7500)]), walk)).not.toBeNull();   // too far off the line to see it
  });

  // Task 57.1: a route passing just outside a sight is a close call; noting it reads the route's marks, which replayed
  // the route with a Run that noted it again (Maximum call stack size exceeded)
  it('replays a route that passes close to a sight, and a run along it scores that pass', () => {
    const close = () => level(right(30), [watcher(4200, 5000 + RC + NEAR / 2)]);
    const r = replayRoute(close(), walk);
    expect(r).not.toBeNull();
    const run = new Run(close(), walk);
    while (!run.outcome) run.step(1, 0);
    expect(run.outcome?.kind).toBe('reached');
    expect(run.nearMisses.map(n => n.name)).toEqual(['Watcher']);
  });

  it('is made once per level and walk mask', () => {
    const L = level(right(30));
    expect(replayRoute(L, walk)).toBe(replayRoute(L, walk));
    expect(replayRoute(L, room())).not.toBe(replayRoute(L, walk));
    expect(replayRoute(L, room())).toEqual(replayRoute(L, walk));
  });
});

const DATA = path.join(__dirname, '..', 'web', 'public', 'data');
const hasData = fs.existsSync(path.join(DATA, 'index.json')) && fs.existsSync(path.join(DATA, 'walk.bin'));

describe('the route that existed, on every shipped level', () => {
  it.skipIf(!hasData)('starts at the start, stays on the floor and unseen, and ends in the goal ring', () => {
    const index = JSON.parse(fs.readFileSync(path.join(DATA, 'index.json'), 'utf8'));
    const walk = new Walk(new Uint8Array(fs.readFileSync(path.join(DATA, 'walk.bin'))));
    const ids: string[] = [...index.levels.map((l: { id: string }) => l.id), ...(index.featured ? [index.featured] : [])];
    for (const id of ids) {
      const L: LevelData = JSON.parse(fs.readFileSync(path.join(DATA, 'levels', id + '.json'), 'utf8'));
      const r = replayRoute(L, walk);
      expect(r, id).not.toBeNull();
      expect(r!.pts[0], id).toEqual(L.start);
      const run = new Run(L, walk);
      r!.pts.forEach(([x, y], f) => {
        expect(walk.ok(x, y), `${id} frame ${f} on the floor`).toBe(true);
        if (f) expect(run.seenBy(x, y, f / FPS), `${id} frame ${f} unseen`).toBeNull();
      });
      const [x, y] = r!.pts[r!.pts.length - 1];
      expect(Math.hypot(x - L.goal[0], y - L.goal[1]), id).toBeLessThan(GOALR);
    }
  });
});
