// How long a booth session takes, screen by screen. main.ts runs the screens with these times; scripts/runlength.mjs
// adds them to the play time of headless bot sessions. scripts/runlength.mjs imports this file as it is (Node type
// stripping): types only, no TypeScript-only syntax and no imports.

export const INTRO_S = 3;         // the intro counts down and starts the level by itself; on level 1 a press starts it
                                  // at once (a bot never presses: it waits the whole intro)
                                  // after a result, the next level's intro waits for a press with no time limit, then
                                  // counts down; no press cuts the countdown short, and the level clock starts after it
export const INTRO_PRESS_S = 1;   // a fan presses about 1 s into such a waiting intro
export const INTRO_DEAF_S = 0.5;  // such an intro ignores presses this long after it opens (a double tap meant for the
                                  // result, or a bouncing key or button, never also starts the countdown)
export const WALK_OFF_S = 45;     // an intro waiting for its press with no new press this long asks "Still playing?"
                                  // (a held key is no press, Task 61.4); only no answer lets the run go (Task 39.3)
export const INITIALS_DEAF_S = 0.5;   // the initials screen ignores presses this long after it opens
export const RESULT_DEAF_S = 0.8;  // the result screen ignores presses this long after it opens, and this long after any
                                  // arrow it ignored or saw let go (its prompt shows then): taps or a hold that go on
                                  // across the end of a level never skip it (Task 46.3); a held arrow is never a
                                  // press, only a new one leaves it (Task 56.1)
export const RESULT_PRESS_S = 3;  // a fan presses for the next level about 3 s into the result screen
export const RESULT_WAIT_S = 20;  // the result waits for a press, or this long with no input (a fan who walked off)
export const FINAL_WAIT_S = 6;    // YOUR RUN waits for a press, or this long (a fan who walked off), before the initials
export const FINAL_PRESS_S = 3;   // a fan reads the score and presses about 3 s into it
export const FINAL_DEAF_S = 0.5;  // YOUR RUN ignores presses this long after it opens (a double tap meant for the result)
export const INITIALS_S = 12;     // a fan picks three letters
export const MAX_FRAME_S = 0.25;  // game time one frame may move: a level's seconds stay real seconds down to 4 fps
// a test build's sped-up clock (speed > 1) moves at most this much game time a frame, so a screen that lasts 10 s
// (TODAY'S BOARD, "Still playing?") still lasts several frames for a test to see and answer, even under software WebGL
export const SPED_FRAME_S = 3;

// the game time a frame of ms wall-clock milliseconds moves, at the test build's clock speed (1 in the booth, where
// SPED_FRAME_S never binds); the engine then takes as many fixed steps as fit
export function frameSeconds(ms: number, speed = 1): number {
  return Math.min(SPED_FRAME_S, Math.min(MAX_FRAME_S, Math.max(0, ms) / 1000) * speed);
}

// one session: each level's intro (after a result: the wait for the fan's press, then the countdown), play (seconds
// until it ended, the wait before the first move included) and result screen, then the final screen (until the fan's
// press: finalS, FINAL_WAIT_S for one who never presses) and the initials
export function sessionSeconds(playSeconds: number[], finalS = FINAL_PRESS_S): number {
  const levels = playSeconds.reduce((sum, t, i) => sum + introSeconds(i) + t + RESULT_PRESS_S, 0);
  return levels + finalS + INITIALS_S;
}
export function introSeconds(level: number): number { return level === 0 ? INTRO_S : INTRO_PRESS_S + INTRO_S; }

const COUNT = ['Zero', 'One', 'Two', 'Three', 'Four', 'Five'];

// the attract screen's line from the measured median session, e.g. "Three levels · about 2½ minutes"
export function runLine(levels: number, medianSeconds: number): string {
  const halves = Math.round(medianSeconds / 30);   // to the nearest half minute
  const min = Math.floor(halves / 2), half = halves % 2 === 1;
  const about = halves <= 2 ? 'about a minute' : `about ${min}${half ? '½' : ''} minutes`;
  return `${COUNT[levels] ?? String(levels)} levels · ${about}`;
}
