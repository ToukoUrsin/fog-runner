// Task 46.5: a reload during a run resumes it. The run kept in this tab's storage is read back only when it is
// today's, on known levels, with valid inputs; the finished levels' scores are the replay the server scores with.
import { describe, it, expect } from 'vitest';
import { Run, Walk, LevelData, PlayerData, NWC } from '../web/src/engine';
import { Recorder, pingStepper } from '../web/src/record';
import { RESUME_KEY, RESUME_S, KeptRun, keepRun, dropRun, keptRun, replayed, comesBack } from '../web/src/resume';

// sessionStorage as the game uses it
function store() {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => { m.set(k, v); },
    removeItem: (k: string) => { m.delete(k); },
  };
}
const DAY = '2026-12-15';
const known = (id: string) => ['a', 'b', 'c'].includes(id);
const kept: KeptRun = { day: DAY, ids: ['a', 'b', 'c'], inputs: ['45e120f'] };

describe('the run kept for a reload', () => {
  it('reads back what was kept, and nothing once dropped', () => {
    const s = store();
    expect(keptRun(s, DAY, known)).toBeNull();
    keepRun(s, kept);
    expect(keptRun(s, DAY, known)).toEqual(kept);
    keepRun(s, { ...kept, inputs: [] });   // the run just started: resumes at level 1
    expect(keptRun(s, DAY, known)?.inputs).toEqual([]);
    dropRun(s);
    expect(keptRun(s, DAY, known)).toBeNull();
  });

  it("is not resumed on another day: the server takes only today's levels", () => {
    const s = store();
    keepRun(s, kept);
    expect(keptRun(s, '2026-12-16', known)).toBeNull();
  });

  it('is not resumed when it is broken or names a level the game does not have', () => {
    const s = store();
    const bad = (v: unknown) => { s.setItem(RESUME_KEY, typeof v === 'string' ? v : JSON.stringify(v)); return keptRun(s, DAY, known); };
    expect(bad('{not json')).toBeNull();
    expect(bad(null)).toBeNull();
    expect(bad({ ...kept, ids: ['a', 'x', 'c'] })).toBeNull();
    expect(bad({ ...kept, ids: [] })).toBeNull();
    expect(bad({ ...kept, inputs: ['not an input!'] })).toBeNull();
    expect(bad({ ...kept, inputs: ['5e', '5e', '5e', '5e'] })).toBeNull();
    expect(bad({ day: DAY, ids: kept.ids })).toBeNull();
    expect(bad({ ...kept, at: 'board' })).toBeNull();
    expect(bad({ ...kept, at: 'play', level: 'not an input!' })).toBeNull();
    expect(bad({ ...kept, left: 'yesterday' })).toBeNull();
    // Task 61.2: one recorded ping text per finished level, and one for the level in play
    expect(bad({ ...kept, pings: ['', ''] })).toBeNull();
    expect(bad({ ...kept, pings: ['x'] })).toBeNull();
    expect(bad({ ...kept, at: 'play', levelPings: '5:1:1:1;4:1:1:1' })).toBeNull();
  });

  it("keeps the line's pings of each finished level and of the level in play (Task 61.2)", () => {
    const s = store(), withPings = { ...kept, pings: ['0:4000:6180:1'], at: 'play' as const, level: '30e', levelPings: '12:5000:5000:2', left: 1 };
    keepRun(s, withPings);
    expect(keptRun(s, DAY, known)).toEqual(withPings);
  });

  it('keeps the moment the page left: the screen, the level in play so far, the time', () => {
    const s = store(), left = { ...kept, at: 'play' as const, level: '30e45f', left: 1_000_000 };
    keepRun(s, left);
    expect(keptRun(s, DAY, known)).toEqual(left);
  });

  it('a storage that refuses writes never stops the game', () => {
    const full = { ...store(), setItem: () => { throw new Error('QuotaExceededError'); }, removeItem: () => { throw new Error('blocked'); } };
    expect(() => keepRun(full, kept)).not.toThrow();
    expect(() => dropRun(full)).not.toThrow();
  });
});

// Task 59.6: "Reload (F5) during a level restarts that level from its intro" and "a fresh page load picks up the
// previous visitor's unfinished run"
describe('a kept run comes back', () => {
  const LEFT = 1_000_000;
  const leaving: KeptRun = { ...kept, at: 'play', level: '30e45f', left: LEFT };
  it('on a reload of the tab within 20 s of the page leaving', () => {
    expect(RESUME_S).toBe(20);
    expect(comesBack(leaving, true, LEFT)).toBe(true);
    expect(comesBack(leaving, true, LEFT + 20_000)).toBe(true);
  });
  it('not on a reload more than 20 s after it left: the next visitor starts at attract', () => {
    expect(comesBack(leaving, true, LEFT + 20_001)).toBe(false);
    expect(comesBack(leaving, true, LEFT + 3_600_000)).toBe(false);
  });
  it('not on a new navigation, however soon', () => {
    expect(comesBack(leaving, false, LEFT + 1)).toBe(false);
  });
  it('not when the page never noted leaving (a crash), nor with the clock set back', () => {
    expect(comesBack(kept, true, LEFT)).toBe(false);
    expect(comesBack(leaving, true, LEFT - 1)).toBe(false);
  });
});

// walk cells x, y 2000..8000
function room(): Walk {
  const m = new Uint8Array(NWC * NWC);
  for (let i = 20; i < 80; i++) for (let j = 20; j < 80; j++) m[i * NWC + j] = 1;
  return new Walk(m);
}
function level(players: PlayerData[]): LevelData {
  return {
    id: 'test', start: [3000, 5000], goal: [5000, 5000], dur: 20, t0: 0, fan_side: 'blue', players, towers: [], events: [],
    fan_path: [], oracle_path: null, stats: {},
  } as unknown as LevelData;
}
// played live as main.ts plays it: one recorded move per engine frame
function playLive(L: LevelData, walk: Walk, move: (f: number) => [number, number]) {
  const r = new Run(L, walk), rec = new Recorder();
  for (let f = 0; !r.outcome; f++) { const [dx, dy] = move(f); r.step(dx, dy); rec.push(dx, dy); }
  return { r, input: rec.text() };
}

describe('the finished levels of a resumed run', () => {
  it('score what they scored live, as the server replays them', () => {
    const walk = room();
    const won = level([{ name: 'Busio', team: 'enemy', fan: false, samples: [[0, 4000, 5000 + 1150 + 30]], alive: [] }]);
    const caught = level([{ name: 'Quid', team: 'enemy', fan: false, samples: [[0, 4200, 6000]], alive: [] }]);
    const a = playLive(won, walk, () => [1, 0]);
    const b = playLive(caught, walk, f => (f < 30 ? [0, 0] : [1, 0]));
    expect([a.r.outcome!.kind, b.r.outcome!.kind]).toEqual(['reached', 'caught']);
    expect(replayed([won, caught, won], walk, [a.input, b.input])).toEqual({
      scores: [a.r.score(), b.r.score()], outcomes: ['reached', 'caught'], assists: [0, 0],
    });
  });

  it("score the line's assists from the pings each level heard, as the server replays them (Task 61.2)", () => {
    const walk = room();
    const won = level([{ name: 'Busio', team: 'enemy', fan: false, samples: [[0, 4000, 5000 + 1150 + 30]], alive: [] }]);
    const r = new Run(won, walk), rec = new Recorder(), step = pingStepper(r, [[0, 4000, 6180, 1]]);
    while (!r.outcome) { step(1, 0); rec.push(1, 0); }
    expect(r.assists.length).toBe(1);
    expect(replayed([won], walk, [rec.text()], ['0:4000:6180:1'])).toEqual({ scores: [r.score()], outcomes: ['reached'], assists: [1] });
    expect(replayed([won], walk, [rec.text()]).assists).toEqual([0]);
  });

  it('none finished: nothing scored yet', () => {
    expect(replayed([level([])], room(), [])).toEqual({ scores: [], outcomes: [], assists: [] });
  });
});
