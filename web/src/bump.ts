// One clear cue when a wall stops the light: a short ring where it touched, at most one per BUMP_GAP seconds of game time
// (holding an arrow into a wall must not spam rings or sounds). Pure: main.ts feeds it Run.blocked every frame.
import { SPEED, FPS } from './engine';

export const BUMP_GAP = 0.5;   // seconds between two cues at least
export const BUMP_S = 0.45;    // how long a ring shows
export const CONTACT = SPEED / FPS;   // the blocked step ahead of the light, toward the arrow: where it touched the wall

export interface Bump { t: number; x: number; y: number }

// a new cue for this frame, or null: the light was blocked and the last cue is at least BUMP_GAP old
export function nextBump(last: Bump | null, blocked: boolean, t: number, x: number, y: number, dx: number, dy: number): Bump | null {
  const n = Math.hypot(dx, dy);
  if (!blocked || n === 0) return null;
  if (last && t - last.t < BUMP_GAP - 1e-9) return null;
  return { t, x: x + dx / n * CONTACT, y: y + dy / n * CONTACT };
}

// 0..1 through the ring's life at time t, or -1 when it is not showing
export function bumpAge(b: Bump | null, t: number): number {
  if (!b || t < b.t || t > b.t + BUMP_S) return -1;
  return (t - b.t) / BUMP_S;
}
