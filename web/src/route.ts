// The route that existed (engine.ts replayRoute: the score measures progress along it, Task 41.2) and the guide that
// follows it.
// scripts/checks.ts imports this file as it is (Node type stripping): types only, no TypeScript-only syntax.
import { SPEED, FPS } from './engine.ts';
import type { Route } from './engine.ts';
import { GHOST_LEAD_S, GHOST_WAIT_EARLY_S } from './ghostTune.ts';
export { ORACLE_STEP, replayRoute } from './engine.ts';
export { GHOST_LEAD_S, GHOST_WAIT_EARLY_S };
export type { Route } from './engine.ts';

// Task 41.1: the gold arrow points GUIDE_AHEAD_S of walking along the route past its point nearest the light (the
// route's waits do not count, so it never points at the light's own spot), or at the goal within GUIDE_GOAL of it;
// level 1's gold trail shows TRAIL_S along it. Task 42.1 keeps both to the route's time while the light is near it (guide)
export const GUIDE_AHEAD_S = 2;
export const GUIDE_GOAL = 600;
export const TRAIL_S = 3;

type Pt = [number, number];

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

// Task 41's rule, now the fallback (see guide): the goal within GUIDE_GOAL of the light at (x, y), else GUIDE_AHEAD_S
// on along the route
export function guideTarget(route: Route, goal: Pt, x: number, y: number): Pt {
  if (Math.hypot(goal[0] - x, goal[1] - y) <= GUIDE_GOAL) return goal;
  const ahead = routeAhead(route, x, y, GUIDE_AHEAD_S);
  return ahead[ahead.length - 1];
}

// Task 42.1: the guide keeps the route's time. A proven route often waits for a sight to pass, so the arrow points
// where the route is GUIDE_LEAD_S after the level clock's frame now, not a distance ahead. It shows WAIT instead when
// the light is within WAIT_NEAR of that point (the route waits there, or the light is ahead of it), or while the route
// stands still now within WAIT_NEAR of the light, until it moves on. Farther than GUIDE_FAR from where the route is now,
// the light has left it: Task 41's nearest-point rule (guideTarget). Within GUIDE_GOAL of the goal: the goal.
export const GUIDE_LEAD_S = 1;
export const GUIDE_FAR = 600;
export const WAIT_NEAR = SPEED * 0.25;
export type Guide = { wait: true } | { wait: false; to: Pt };

// where the route is at engine frame f (its start before it, its end after it)
export function routeAt(route: Route, f: number): Pt {
  return route.pts[frameIndex(route, f)];
}
const frameIndex = (route: Route, f: number) => Math.max(0, Math.min(route.pts.length - 1, Math.round(f)));
// the light at (x, y) is within GUIDE_FAR of where the route is at frame f
export function keepsTime(route: Route, x: number, y: number, f: number): boolean {
  const [rx, ry] = routeAt(route, f);
  return Math.hypot(rx - x, ry - y) <= GUIDE_FAR;
}
export function guide(route: Route, goal: Pt, x: number, y: number, f: number): Guide {
  if (Math.hypot(goal[0] - x, goal[1] - y) <= GUIDE_GOAL || !keepsTime(route, x, y, f)) return { wait: false, to: guideTarget(route, goal, x, y) };
  const to = routeAt(route, f + GUIDE_LEAD_S * FPS);
  const near = (p: Pt) => Math.hypot(p[0] - x, p[1] - y) <= WAIT_NEAR;
  return near(to) || (standsAt(route, f) && near(routeAt(route, f))) ? { wait: true } : { wait: false, to };
}
// the route does not move from frame f to the next (a waiting move, or its end)
function standsAt(route: Route, f: number): boolean {
  const [ax, ay] = routeAt(route, f), [bx, by] = routeAt(route, f + 1);
  return ax === bx && ay === by;
}
// the route stands still on some frame and moves on after it (it waits for a sight to pass); standing once it has
// arrived, however long, is not a wait
export function routeWaits(route: Route): boolean {
  const stands = route.pts.map((_, f) => standsAt(route, f));
  return stands.slice(0, stands.lastIndexOf(false)).includes(true);
}
// Task 50.1: level 1's gold ghost walks the route in its own time, a lead ahead of where the route is at the level
// clock's frame f (Task 52.1: unless the light fell behind, ghostKeeper); it stands where the route stands and shows
// WAIT while the route waits there and moves on later (not once it has arrived). Task 51.2: the lead and how early
// WAIT shows before the ghost stops are ghostTune.ts's (GHOST_TUNE; scripts/ghosttune.mjs passes others to measure
// them). The goal's off-screen marker shows only while the ghost is within GHOST_GOAL of the goal.
export type GhostTune = { lead: number; early: number };
export const GHOST_TUNE: GhostTune = { lead: GHOST_LEAD_S, early: GHOST_WAIT_EARLY_S };
export const GHOST_GOAL = 600;
const ghostFrame = (f: number, tune: GhostTune) => f + Math.round(tune.lead * FPS);
export function ghostAt(route: Route, f: number, tune = GHOST_TUNE): Pt {
  return routeAt(route, ghostFrame(f, tune));
}
export function ghostWaits(route: Route, f: number, tune = GHOST_TUNE): boolean {
  const at = frameIndex(route, ghostFrame(f, tune));
  for (let i = at; i <= at + Math.round(tune.early * FPS); i++) if (standsAt(route, i) && movesAfter(route, i)) return true;
  return false;
}
function movesAfter(route: Route, f: number): boolean {
  for (let i = f + 1; i < route.pts.length - 1; i++) if (!standsAt(route, i)) return true;
  return false;
}
// the ghost at (x, y) is within GHOST_GOAL of the goal
export function ghostNearGoal(goal: Pt, [x, y]: Pt): boolean {
  return Math.hypot(goal[0] - x, goal[1] - y) <= GHOST_GOAL;
}

// Task 52.1: the ghost stays keyed to the level clock (ghostAt, ghostWaits) while the light keeps up. A light more than
// GHOST_BEHIND_S behind the route's time (fanLag) has the ghost wait for it, pulsing THIS WAY, until it is back within
// GHOST_BACK_S; then the ghost is where the route is at the clock plus the lead again. While it waits it stands the
// lead's walk on from the route point nearest the light (ghostWaitPoint), so it moves only as the light does. Task 53.1:
// and at least GHOST_WAIT_MIN from the light, so a fan who walks to it always walks on along the route.
export const GHOST_BEHIND_S = 1.5, GHOST_BACK_S = 0.5, GHOST_WAIT_MIN = 120;
export type Ghost = { at: Pt; wait: boolean; thisWay: boolean };
// what the ghost shows at the clock's frame f for the light at (x, y), with whether it waited for the light last frame;
// asked again at the same frame, the same answer
export type GhostKeeper = (f: number, x: number, y: number) => Ghost;
export function ghostKeeper(route: Route, tune = GHOST_TUNE): GhostKeeper {
  let behind = false, last = NaN, shown: Ghost | null = null;
  return (f, x, y) => {
    if (shown && f === last) return shown;
    behind = fanBehind(fanLag(route, x, y, f, tune), behind);
    last = f;
    shown = ghostShown(route, f, x, y, behind, tune);
    return shown;
  };
}
// the light, `lag` seconds behind the route's time, is behind: beyond GHOST_BEHIND_S, or beyond GHOST_BACK_S once it was
export const fanBehind = (lag: number, was: boolean) => lag > (was ? GHOST_BACK_S : GHOST_BEHIND_S);
export function ghostShown(route: Route, f: number, x: number, y: number, behind: boolean, tune = GHOST_TUNE): Ghost {
  if (behind) return { at: ghostWaitPoint(route, x, y, tune), wait: false, thisWay: true };
  return { at: ghostAt(route, f, tune), wait: ghostWaits(route, f, tune), thisWay: false };
}
// seconds the light at (x, y) is behind the route's time at frame f: f less the route's frame nearest the light, up to
// where the ghost is (the last of equally near ones, so a light where the route stood is as late as the route left it)
export function fanLag(route: Route, x: number, y: number, f: number, tune = GHOST_TUNE): number {
  return (f - lastNearest(route.pts, x, y, frameIndex(route, ghostFrame(f, tune)))) / FPS;
}
function lastNearest(pts: Pt[], x: number, y: number, upTo: number): number {
  let best = 0, bestD = Infinity;
  for (let i = 0; i <= upTo; i++) {
    const d = (pts[i][0] - x) ** 2 + (pts[i][1] - y) ** 2;
    if (d <= bestD) { bestD = d; best = i; }
  }
  return best;
}
// where the ghost waits for a light at (x, y): the first route point on from the one nearest it that is both the lead's
// walk at SPEED along the route (the route's own waits do not count) and GHOST_WAIT_MIN straight from the light, or the
// route's end. Nearer, it would stand where a fan following it stops (Task 53: the follower stood next to it until a
// sight came).
export function ghostWaitPoint(route: Route, x: number, y: number, tune = GHOST_TUNE): Pt {
  const pts = route.pts, near = (p: Pt) => Math.hypot(p[0] - x, p[1] - y) < GHOST_WAIT_MIN;
  let i = nearestIndex(pts, x, y), walked = 0;
  while (i < pts.length - 1 && (walked < tune.lead * SPEED || near(pts[i]))) {
    walked += Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
    i++;
  }
  return pts[i];
}
// the route for the next `s` seconds from frame f, from the light while it keeps the route's time, else Task 41's
// walking distance on from the route point nearest the light
export function routeNext(route: Route, x: number, y: number, f: number, s: number): Pt[] {
  if (!keepsTime(route, x, y, f)) return routeAhead(route, x, y, s);
  const from = frameIndex(route, f);
  return route.pts.slice(from, from + Math.round(s * FPS) + 1);
}
