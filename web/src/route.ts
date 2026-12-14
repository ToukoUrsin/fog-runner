// The route that existed (engine.ts replayRoute: the score measures progress along it, Task 41.2) and the guide that
// follows it.
// scripts/checks.ts imports this file as it is (Node type stripping): types only, no TypeScript-only syntax.
import { SPEED } from './engine.ts';
import type { Route } from './engine.ts';
export { ORACLE_STEP, replayRoute } from './engine.ts';
export type { Route } from './engine.ts';

// Task 41.1: the gold arrow points GUIDE_AHEAD_S of walking along the route past its point nearest the light (the
// route's waits do not count, so it never points at the light's own spot), or at the goal within GUIDE_GOAL of it;
// level 1's gold trail shows TRAIL_S of walking along it
export const GUIDE_AHEAD_S = 2;
export const GUIDE_GOAL = 600;
export const TRAIL_S = 3;

type Pt = [number, number];
export interface Route { pts: Pt[]; arrival: number }

// the light's position on every frame (the start first) up to the goal; null when the level has no route
// or the replay does not reach the goal unseen
export function replayRoute(L: LevelData, walk: Walk): Route | null {
  if (!L.oracle_path?.length) return null;
  const r = new Run(L, walk);
  const pts: [number, number][] = [[r.x, r.y]];
  for (const [dx, dy] of L.oracle_path) {
    for (let k = 0; k < ORACLE_STEP && !r.outcome; k++) { r.step(dx, dy); pts.push([r.x, r.y]); }
    if (r.outcome) break;
  }
  return r.outcome?.kind === 'reached' ? { pts, arrival: r.outcome.t } : null;
}

// the route on from its point nearest (x, y) (the first of equally near ones) for `s` seconds of walking at SPEED, or
// to its end
export function routeAhead(route: Route, x: number, y: number, s: number): Pt[] {
  const pts = route.pts, from = nearestIndex(pts, x, y), out: Pt[] = [pts[from]];
  let left = s * SPEED;
  for (let i = from + 1; i < pts.length && left > 0; i++) {
    left -= Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    out.push(pts[i]);
  }
  return out;
}
function nearestIndex(pts: Pt[], x: number, y: number): number {
  let best = 0, bestD = Infinity;
  pts.forEach(([px, py], i) => {
    const d = (px - x) ** 2 + (py - y) ** 2;
    if (d < bestD) { bestD = d; best = i; }
  });
  return best;
}

// where the gold arrow points from the light at (x, y): the goal within GUIDE_GOAL of it, else GUIDE_AHEAD_S on along
// the route
export function guideTarget(route: Route, goal: Pt, x: number, y: number): Pt {
  if (Math.hypot(goal[0] - x, goal[1] - y) <= GUIDE_GOAL) return goal;
  const ahead = routeAhead(route, x, y, GUIDE_AHEAD_S);
  return ahead[ahead.length - 1];
}
