// Task 21.1: the warning a stranger can read (web/src/engine.ts danger(), alertLevel()). Display only: these are made-up
// levels, no GRID data.
import { describe, it, expect } from 'vitest';
import { danger, alertLevel, warns, RC, RT, FPS, WARN_GAP, WARN_CLOSE, LevelData, PlayerData, TowerData } from '../web/src/engine';

function enemy(name: string, samples: [number, number, number][], alive: [number, boolean][] = []): PlayerData {
  return { name, team: 'enemy', fan: false, samples, alive };
}
function level(players: PlayerData[], towers: TowerData[] = []): LevelData {
  return { id: 'test', start: [0, 0], goal: [9000, 9000], dur: 60, players, towers, events: [], fan_path: [], oracle_path: null, stats: {} } as unknown as LevelData;
}
const still = (name: string, x: number, y: number) => enemy(name, [[0, x, y], [60, x, y]]);

describe('danger()', () => {
  it('gives the distance to each sight edge now, negative inside', () => {
    const [a, b] = danger(level([still('A', 5000, 5000), still('B', 5000, 8000)]), 0, 5000 + RC + 400, 5000);
    expect(a).toMatchObject({ kind: 'enemy', name: 'A', r: RC, reachIn: null, ahead: [5000, 5000] });
    expect(a.gap).toBeCloseTo(400);
    expect(b.gap).toBeCloseTo(Math.hypot(RC + 400, 3000) - RC);
    expect(danger(level([still('A', 5000, 5000)]), 0, 5100, 5000)[0].gap).toBeCloseTo(100 - RC);
  });

  it('gives the time until a moving enemy\'s sight reaches the light within 1 s, and where its circle will be', () => {
    // walks right at 600 units/s (20 a frame): its edge, 310 away now, is past the light at the 16th frame
    const L = level([enemy('A', [[0, 5000, 5000], [10, 11000, 5000]])]);
    const [a] = danger(L, 0, 5000 + RC + 310, 5000);
    expect(a.reachIn).toBeCloseTo(16 / FPS, 6);
    expect(a.ahead[0]).toBeCloseTo(5600); expect(a.ahead[1]).toBeCloseTo(5000);
    // 1000 away: not within the next second
    expect(danger(L, 0, 5000 + RC + 1000, 5000)[0].reachIn).toBeNull();
    // already inside: now
    expect(danger(L, 0, 5000, 5000)[0].reachIn).toBe(0);
  });

  it('leaves out dead enemies, allies and fallen towers; an enemy dying within the second does not reach', () => {
    const ally: PlayerData = { ...still('Ally', 5000, 5000), team: 'ally' };
    const dead = enemy('Dead', [[0, 5000, 5000], [60, 5000, 5000]], [[0, false]]);
    const towers: TowerData[] = [{ x: 5000, y: 5000, team: 'enemy', falls: 1 }, { x: 5000, y: 5000, team: 'ally', falls: null }];
    expect(danger(level([ally, dead], towers), 2, 5000, 5000)).toEqual([]);
    const dying = enemy('Dying', [[0, 5000, 5000], [10, 11000, 5000]], [[0.2, false]]);
    expect(danger(level([dying]), 0, 5000 + RC + 300, 5000)[0].reachIn).toBeNull();
  });

  it('warns for standing enemy towers too', () => {
    const [w] = danger(level([], [{ x: 5000, y: 5000, team: 'enemy', falls: null }]), 0, 5000 + RT + 200, 5000);
    expect(w).toMatchObject({ kind: 'tower', r: RT, reachIn: null, ahead: [5000, 5000] });
    expect(w.gap).toBeCloseTo(200);
    expect(warns(w)).toBe(true);
  });
});

describe('alertLevel()', () => {
  const at = (gap: number) => danger(level([still('A', 5000, 5000)]), 0, 5000 + RC + gap, 5000);
  it('is quiet past WARN_GAP, warns within it, and is close under WARN_CLOSE', () => {
    expect(alertLevel(at(WARN_GAP + 1))).toBe(0);
    expect(alertLevel(at(WARN_GAP))).toBe(1);
    expect(alertLevel(at(WARN_CLOSE))).toBe(1);
    expect(alertLevel(at(WARN_CLOSE - 1))).toBe(2);
    expect(alertLevel([])).toBe(0);
  });
  it('warns for an edge further than WARN_GAP that reaches the light within 1 s', () => {
    const fast = danger(level([enemy('A', [[0, 5000, 5000], [1, 5900, 5000]])]), 0, 5000 + RC + 600, 5000);
    expect(fast[0].gap).toBeGreaterThan(WARN_GAP);
    expect(alertLevel(fast)).toBe(1);
  });
});
