// How long a booth session takes, screen by screen. main.ts runs the screens with these times; scripts/runlength.mjs
// adds them to the play time of headless bot sessions. scripts/runlength.mjs imports this file as it is (Node type
// stripping): types only, no TypeScript-only syntax and no imports.

export const INTRO_S = 3;         // the intro counts down and starts the level by itself; a press starts it at once
                                  // (a bot never presses: it waits the whole intro)
export const RESULT_PRESS_S = 3;  // a fan presses for the next level about 3 s into the result screen
export const FINAL_S = 2;         // the final score, then the initials screen by itself
export const INITIALS_S = 12;     // a fan picks three letters
export const MAX_FRAME_S = 0.25;  // game time one frame may move: a level's seconds stay real seconds down to 4 fps

// the game time a frame of ms wall-clock milliseconds moves; the engine then takes as many fixed steps as fit
export function frameSeconds(ms: number): number {
  return Math.min(MAX_FRAME_S, Math.max(0, ms) / 1000);
}

// one session: each level's intro, play (seconds until it ended, the wait before the first move included) and
// result screen, then the final screen and the initials
export function sessionSeconds(playSeconds: number[]): number {
  const levels = playSeconds.reduce((sum, t) => sum + INTRO_S + t + RESULT_PRESS_S, 0);
  return levels + FINAL_S + INITIALS_S;
}

const COUNT = ['Zero', 'One', 'Two', 'Three', 'Four', 'Five'];

// the attract screen's line from the measured median session, e.g. "Three levels · about 2½ minutes"
export function runLine(levels: number, medianSeconds: number): string {
  const halves = Math.round(medianSeconds / 30);   // to the nearest half minute
  const min = Math.floor(halves / 2), half = halves % 2 === 1;
  const about = halves <= 2 ? 'about a minute' : `about ${min}${half ? '½' : ''} minutes`;
  return `${COUNT[levels] ?? String(levels)} levels · ${about}`;
}
