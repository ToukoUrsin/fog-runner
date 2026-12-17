// Task 61.2: the line's assists. A phone's ping on an enemy marks him for 5 s; a light that slips past a marked enemy
// within 300 units outside his sight, unseen, scores a LINE ASSIST (+50), and the server's replay of the recorded
// pings scores the same. Tiny made-up rooms, so these run without level data.
import { describe, it, expect } from 'vitest';
import { Run, Walk, NWC, RC, FPS, LevelData, PlayerData, PROGRESS_POINTS, NEAR_MAX, NEAR_POINTS, REACHED_POINTS, ASSIST_POINTS, ASSIST_MAX, ASSIST_NEAR, LINE_MARK_S } from '../web/src/engine';
import { replay, pingsText, heardPings, isPingsText, pingStepper, HeardPing, MAX_LEVEL_PINGS } from '../web/src/record';

function room(): Walk {
  const m = new Uint8Array(NWC * NWC);
  for (let i = 20; i < 80; i++) for (let j = 20; j < 80; j++) m[i * NWC + j] = 1;
  return new Walk(m);
}
const open = room();
// an enemy standing at x, off units outside his sight edge from the light's line y = 5000
const ENEMY_Y = (off: number) => 5000 + RC + off;
const stander = (name: string, x: number, off: number): PlayerData =>
  ({ name, team: 'enemy', fan: false, samples: [[0, x, ENEMY_Y(off)]], alive: [] });
function level(players: PlayerData[], goal: [number, number] = [7000, 5000]): LevelData {
  return { id: 'test', start: [3000, 5000], goal, dur: 60, players, towers: [], events: [], fan_path: [], oracle_path: null, stats: {} } as unknown as LevelData;
}
// the light walks east from x = 3000 (11.5 units a frame), hearing the pings at their steps
function walkEast(L: LevelData, pings: HeardPing[], frames = 1000): Run {
  const r = new Run(L, open);
  const step = pingStepper(r, pings);
  for (let i = 0; i < frames && !r.outcome; i++) step(1, 0);
  return r;
}

describe('line assists', () => {
  it('a ping on an enemy, then a pass within 300 units outside his sight while marked, scores one LINE ASSIST', () => {
    const r = walkEast(level([stander('Busio', 5000, 200)]), [[0, 5000, ENEMY_Y(200), 1]]);
    expect(r.outcome?.kind).toBe('reached');
    expect(r.nearMisses).toEqual([]);                 // 200 out is no near miss
    expect(r.assists.map(a => [a.name, a.phones])).toEqual([['Busio', 1]]);
    expect(r.score()).toBe(r.outcomePoints(r.outcome!) + ASSIST_POINTS);
  });

  it('no ping, a pass farther than 300 out, or a ping on no enemy scores none', () => {
    expect(walkEast(level([stander('Busio', 5000, 200)]), []).assists).toEqual([]);
    expect(walkEast(level([stander('Far', 5000, ASSIST_NEAR + 20)]), [[0, 5000, ENEMY_Y(ASSIST_NEAR + 20), 1]]).assists).toEqual([]);
    const r = new Run(level([stander('Busio', 5000, 200)]), open);
    expect(r.ping(3000, 3000, 1)).toBeNull();
    expect(r.marks).toEqual([]);
  });

  it('a ping marks the enemy whose dot or dome holds the spot, the nearer of two, for 5 s of play', () => {
    const r = new Run(level([stander('Busio', 5000, 0), stander('Quid', 6000, 0)]), open);
    const y = ENEMY_Y(0);
    expect(r.ping(5400, y, 1)).toBe('Busio');
    expect(r.ping(5000, y + RC, 1)).toBe('Busio');
    expect(r.ping(5000, y + RC + 1, 1)).toBeNull();
    expect(r.ping(5600, y, 2)).toBe('Quid');
    expect(r.markedNow()).toEqual(['Busio', 'Quid']);
    for (let i = 0; i < LINE_MARK_S * FPS - 1; i++) r.step(0, 0);
    expect(r.markedNow()).toEqual(['Busio', 'Quid']);
    r.step(0, 0);
    expect(r.markedNow()).toEqual([]);
  });

  it('a mark lasts 5 s; a new ping renews it and adds its phone to the count', () => {
    const L = () => level([stander('Busio', 6500, 200)], [7800, 5000]);   // the pass starts about 258 steps in
    const at: [number, number] = [6500, ENEMY_Y(200)];
    expect(walkEast(L(), [[0, ...at, 1]]).assists).toEqual([]);
    const r = walkEast(L(), [[0, ...at, 1], [120, ...at, 2], [130, ...at, 2]]);
    expect(r.assists.map(a => [a.name, a.phones])).toEqual([['Busio', 2]]);
  });

  it('a ping never changes what an enemy sees: a caught run is caught at the same frame and spot', () => {
    const L = () => level([stander('Eye', 5000, -400)]);
    const plain = walkEast(L(), []), pinged = walkEast(L(), [[0, 5000, ENEMY_Y(-400), 1], [60, 5000, ENEMY_Y(-400), 2]]);
    expect(plain.outcome?.kind).toBe('caught');
    expect(pinged.outcome).toEqual(plain.outcome);
    expect([pinged.frame, pinged.x, pinged.y]).toEqual([plain.frame, plain.x, plain.y]);
  });

  it('at most 5 a level, and a level not made still scores under one made', () => {
    const xs = [3600, 4200, 4800, 5400, 6000, 6600, 7200];
    const pings = xs.map((x, i): HeardPing => [Math.round((x - 3600) / 11.5), x, ENEMY_Y(200), i + 1]);
    const r = walkEast(level(xs.map((x, i) => stander(`E${i}`, x, 200)), [7800, 5000]), pings);
    expect(r.outcome?.kind).toBe('reached');
    expect(r.assists.map(a => a.name)).toEqual(['E0', 'E1', 'E2', 'E3', 'E4']);
    expect(r.score()).toBe(r.outcomePoints(r.outcome!) + ASSIST_MAX * ASSIST_POINTS);
    expect(PROGRESS_POINTS + NEAR_MAX * NEAR_POINTS + ASSIST_MAX * ASSIST_POINTS).toBeLessThan(REACHED_POINTS);
  });

  it('the replay of the recorded input and pings scores the assist as the game did', () => {
    const L = level([stander('Busio', 5000, 200)]);
    const pings: HeardPing[] = [[0, 5000, ENEMY_Y(200), 1]];
    const live = walkEast(L, pings);
    const again = replay(L, open, `${live.frame}f`, 0, pingsText(pings));
    expect(again.assists.length).toBe(1);
    expect(again.score()).toBe(live.score());
    expect(replay(L, open, `${live.frame}f`).score()).toBe(live.score() - ASSIST_POINTS);
  });
});

describe('recorded pings', () => {
  it('round-trips as text', () => {
    const p: HeardPing[] = [[0, 5000, 6350, 1], [120, 15000, 0, 2], [120, 7, 8, 3]];
    expect(pingsText(p)).toBe('0:5000:6350:1;120:15000:0:2;120:7:8:3');
    expect(heardPings(pingsText(p))).toEqual(p);
    expect(heardPings('')).toEqual([]);
  });

  it('refuses anything else: steps going down, off the map, too many, not text', () => {
    for (const bad of ['5:1:1:1;4:1:1:1', '0:15001:0:1', '0:1:1', '0:-1:1:1', 'x', ';', 7, null])
      expect(isPingsText(bad), String(bad)).toBe(false);
    expect(isPingsText(Array.from({ length: MAX_LEVEL_PINGS + 1 }, () => '0:1:1:1').join(';'))).toBe(false);
  });
});
