// Walls never hold a fan still: from STALL_POINTS points evenly along each shipped level's route (web/src/route.ts),
// each of the 8 arrows held for STALL_S seconds, moving as Run moves the light (slide() with the level's goalField()
// and the step across kept while the arrows stay the same), must take the light at least STALL_MIN units away from
// where it started, unless it is pressed into a corner of two walls facing it (cornered()). tests/stalls.test.ts checks
// the local level files; scripts/stalls.mjs prints the counts. Import it as stalls.ts: without the extension Vite finds
// stalls.mjs first and runs the script. Node type stripping imports this file: types only, no TypeScript-only syntax.
import { slide, goalField, HOLD_DIRS, FPS, SPEED, WC } from '../web/src/engine.ts';
import type { LevelData, Walk, Vec, Field } from '../web/src/engine.ts';
import { replayRoute } from '../web/src/route.ts';

export const STALL_POINTS = 20;
export const STALL_S = 2;
export const STALL_MIN = 100;
const ST = SPEED / FPS;

export interface Hold { x: number; y: number; h: Vec; moved: number; cornered: boolean }

// every hold from the points along the level's route; none when the level has no route that replays
export function routeHolds(L: LevelData, walk: Walk): Hold[] {
  const pts = replayRoute(L, walk)?.pts ?? [];
  if (!pts.length) return [];
  const field = goalField(walk, L.goal);
  const out: Hold[] = [];
  for (let k = 0; k < STALL_POINTS; k++) {
    const [x, y] = pts[Math.round(k * (pts.length - 1) / (STALL_POINTS - 1))];
    for (const h of HOLD_DIRS) out.push({ x, y, h, moved: heldMove(walk, field, x, y, h), cornered: cornered(walk, x, y, h) });
  }
  return out;
}

// a hold the light should have got away from
export const stalled = (hd: Hold) => hd.moved < STALL_MIN && !hd.cornered;

// the farthest the light gets from (x, y) with arrow h held for STALL_S seconds
export function heldMove(walk: Walk, field: Field, x: number, y: number, h: Vec): number {
  let px = x, py = y, was: Vec = [0, 0], far = 0;
  for (let k = 0; k < STALL_S * FPS; k++) {
    [px, py, was] = slide(walk, px, py, h[0], h[1], was, field);
    far = Math.max(far, Math.hypot(px - x, py - y));
  }
  return far;
}

// pressed into a corner of two walls facing the arrow: a diagonal with a wall within a walk cell along both of its axis
// parts; an arrow up, down, left or right with a wall within a walk cell ahead and on both sides (the end of a notch)
export function cornered(walk: Walk, x: number, y: number, h: Vec): boolean {
  if (h[0] && h[1]) return wallWithin(walk, x, y, [h[0], 0]) && wallWithin(walk, x, y, [0, h[1]]);
  return wallWithin(walk, x, y, h) && wallWithin(walk, x, y, [-h[1], h[0]]) && wallWithin(walk, x, y, [h[1], -h[0]]);
}

// a blocked point within one walk cell of (x, y) along the unit axis direction d, in light steps
function wallWithin(walk: Walk, x: number, y: number, d: Vec): boolean {
  for (let k = 1; k * ST < WC + ST; k++) {
    const s = Math.min(k * ST, WC);
    if (!walk.ok(x + d[0] * s, y + d[1] * s)) return true;
  }
  return false;
}
