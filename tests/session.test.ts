// A whole booth session's length: each level's play time from the engine plus the game's own screen times
// (web/src/session.ts), as scripts/runlength.mjs adds them up. A tiny hand-made level, so no level data is needed.
import { describe, it, expect } from 'vitest';
import { Walk, NWC, SPEED, GOALR, FPS, LevelData } from '../web/src/engine';
import { sessionSeconds, introSeconds, runLine, frameSeconds, INTRO_S, WALK_OFF_S, INTRO_PRESS_S, INTRO_DEAF_S, INITIALS_DEAF_S, RESULT_DEAF_S, RESULT_PRESS_S, RESULT_WAIT_S, FINAL_WAIT_S, FINAL_PRESS_S, FINAL_DEAF_S, INITIALS_S, MAX_FRAME_S, SPED_FRAME_S } from '../web/src/session';
import { playLevel, random } from '../scripts/bots';

const open = new Walk(new Uint8Array(NWC * NWC).fill(1));

// an empty room: no players, no towers; the goal 1500 units north of the start
function room(dur: number): LevelData {
  return {
    id: 'room', series: '0', game: 1, event: '', stage: '', date: '', teams: '', fan_team: '', opponent: '', fan_side: '',
    winner: '', game_end: '', clock_start: '0:00', t0: 0, dur, kind: 'take', goal_kind: 'pit', fan: 'Nobody',
    start: [5000, 5000], goal: [5000, 6500], moment: { t: 0, clock: '0:00' },
    players: [], towers: [], events: [], fan_path: [], stats: {}, oracle_path: null,
  };
}

describe('session length', () => {
  it('adds every level, its intro and its result screen, then the final and initials screens', () => {
    const play = [10, 20, 30];
    expect(sessionSeconds(play)).toBeCloseTo(60 + 3 * (INTRO_S + RESULT_PRESS_S) + 2 * INTRO_PRESS_S + FINAL_PRESS_S + INITIALS_S, 6);
  });

  // Task 22: YOUR RUN waits for the fan's press (about 3 s in), or 6 s for one who walked off
  it("counts YOUR RUN to the fan's press, or its whole wait for a fan who never presses", () => {
    expect(sessionSeconds([0, 0, 0], FINAL_WAIT_S) - sessionSeconds([0, 0, 0])).toBeCloseTo(FINAL_WAIT_S - FINAL_PRESS_S, 6);
    expect([FINAL_DEAF_S, FINAL_PRESS_S, FINAL_WAIT_S]).toEqual([0.5, 3, 6]);
  });

  // Task 21: after a result the next intro waits for a press (a fan's, about 1 s in), then counts down 3 s
  it('keeps the screens outside play to 35 s a session: a 3 s intro, a 1 s wait for a press before the later ones, a press 3 s into each result and into YOUR RUN, 12 s initials', () => {
    expect([INTRO_S, INTRO_PRESS_S, RESULT_PRESS_S, FINAL_PRESS_S, INITIALS_S]).toEqual([3, 1, 3, 3, 12]);
    expect([introSeconds(0), introSeconds(1), introSeconds(2)]).toEqual([3, 4, 4]);
    expect(sessionSeconds([0, 0, 0])).toBeCloseTo(35, 6);
  });

  // Task 23: a waiting intro never starts by itself; Task 39.3: after 45 s without input it asks "Still playing?"
  it('asks "Still playing?" on an intro after 45 s without input and keeps the initials deaf for their first 0.5 s', () => {
    expect(WALK_OFF_S).toBe(45);
    expect(INTRO_PRESS_S).toBeLessThan(WALK_OFF_S);
    expect(INITIALS_DEAF_S).toBe(0.5);
  });

  // Task 28: the result waits for the fan, and one press never both leaves it and starts the next countdown
  it('keeps the result 20 s for a fan who never presses, deaf for 0.8 s; the next intro deaf for 0.5 s', () => {
    expect([RESULT_DEAF_S, RESULT_WAIT_S, INTRO_DEAF_S]).toEqual([0.8, 20, 0.5]);
    expect(RESULT_DEAF_S).toBeLessThan(RESULT_PRESS_S);
    expect(INTRO_DEAF_S).toBeLessThan(INTRO_PRESS_S);
    expect(RESULT_WAIT_S).toBeLessThan(WALK_OFF_S);
  });

  it('counts a sharp bot walking straight to the goal of a hand-made level', () => {
    const r = playLevel(room(60), open, 'sharp', random(1));
    expect(r.outcome?.kind).toBe('reached');
    const walkS = (1500 - GOALR) / SPEED;
    expect(r.outcome!.t).toBeGreaterThan(walkS - 1 / FPS);
    expect(r.outcome!.t).toBeLessThan(walkS + 2 / FPS);
    const t = r.outcome!.t;
    expect(sessionSeconds([t, t, t])).toBeCloseTo(3 * (INTRO_S + t + RESULT_PRESS_S) + 2 * INTRO_PRESS_S + FINAL_PRESS_S + INITIALS_S, 6);
  });

  it('counts the whole level timer when the goal cannot be reached', () => {
    const L = room(5);
    L.goal = [5000, 14000];
    const r = playLevel(L, open, 'casual', random(2));
    expect(r.outcome?.kind).toBe('time');
    expect(r.outcome!.t).toBeCloseTo(5, 6);
    expect(sessionSeconds([r.outcome!.t])).toBeCloseTo(5 + INTRO_S + RESULT_PRESS_S + FINAL_PRESS_S + INITIALS_S, 6);
  });
});

describe('the frame clock', () => {
  it('moves game time with the wall clock, at most a quarter second a frame', () => {
    expect(MAX_FRAME_S).toBe(0.25);
    expect(frameSeconds(16)).toBeCloseTo(0.016, 9);
    expect(frameSeconds(250)).toBe(0.25);
    expect(frameSeconds(2000)).toBe(0.25);
    expect(frameSeconds(-5)).toBe(0);
  });

  // the soak at 30x under software WebGL: a 10 s screen must last several frames, never pass inside one
  it('runs a sped-up test clock faster, but never more than SPED_FRAME_S a frame', () => {
    expect(frameSeconds(16, 30)).toBeCloseTo(0.48, 9);
    expect(frameSeconds(250, 30)).toBe(SPED_FRAME_S);
    expect(frameSeconds(2000, 30)).toBe(SPED_FRAME_S);
    expect(frameSeconds(2000, 1)).toBe(MAX_FRAME_S);
    expect(10 / SPED_FRAME_S).toBeGreaterThanOrEqual(3);
  });

  // main.ts update(): the frame's seconds go into an accumulator, the engine takes fixed 1/FPS steps out of it
  it('keeps a 60 s level at 60 real seconds and every engine step at 4 fps', () => {
    let t = 0, acc = 0, steps = 0;
    for (let f = 0; f < 4 * 60; f++) {
      const dt = frameSeconds(250);
      t += dt; acc += dt;
      while (acc >= 1 / FPS) { acc -= 1 / FPS; steps++; }
    }
    expect(t).toBeCloseTo(60, 6);
    expect(steps, 'at most one step still in the accumulator').toBeGreaterThanOrEqual(60 * FPS - 1);
    expect(steps).toBeLessThanOrEqual(60 * FPS);
  });
});

describe('the attract line', () => {
  it('says the levels and the rounded minutes', () => {
    expect(runLine(3, 130)).toBe('Three levels · about 2 minutes');
    expect(runLine(3, 151.6)).toBe('Three levels · about 2½ minutes');
    expect(runLine(3, 170)).toBe('Three levels · about 3 minutes');
    expect(runLine(3, 70)).toBe('Three levels · about a minute');
  });
});
