// Task 41.1: the gold arrow follows the route that exists (route.ts guideTarget, routeAhead), and a fan who only
// follows it (scripts/bots.ts arrowRate) gets out of level 1 from at least ARROW_RATE_MIN of ARROW_STARTS jittered starts.
// Task 42.1: the guide keeps the route's time (route.ts guide, routeNext) and shows WAIT where the route waits.
// Task 50.1: level 1's gold ghost walks the route GHOST_LEAD_S ahead of its time and waits where it waits; a fan who
// only follows it (scripts/bots.ts ghostRate) gets out of level 1 from at least GHOST_RATE_MIN of the starts.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { Walk, LevelData, SPEED, FPS } from '../web/src/engine';
import { Route, replayRoute, routeAhead, guideTarget, guide, routeAt, routeNext, ghostAt, ghostWaits, ghostNearGoal, GUIDE_AHEAD_S, GUIDE_GOAL, GUIDE_FAR, WAIT_NEAR, TRAIL_S, GHOST_LEAD_S, GHOST_GOAL } from '../web/src/route';
import { firstPool, DailyEntry } from '../web/src/daily';
import { arrowRate, ghostRate, ARROW_RATE_MIN, GHOST_RATE_MIN, GHOST_REWIND_MIN } from '../scripts/bots';
import { rewindsFor } from '../web/src/record';

// a hand-made route: east along y = 0 in steps of 10, then north along x = 1000, then a wait at its end
const STEP = 10;
const east = Array.from({ length: 101 }, (_, i) => [i * STEP, 0] as [number, number]);
const north = Array.from({ length: 100 }, (_, i) => [1000, (i + 1) * STEP] as [number, number]);
const ROUTE: Route = { pts: [...east, ...north, [1000, 1000], [1000, 1000]], arrival: 20 };
const FAR_GOAL: [number, number] = [1000, 5000];

describe('routeAhead', () => {
  it('starts at the route point nearest the light', () => {
    expect(routeAhead(ROUTE, 203, 40, 0)[0]).toEqual([200, 0]);
  });
  it('covers the walking distance asked for, and no more than one step beyond it', () => {
    const pts = routeAhead(ROUTE, 0, 0, 1);
    const end = pts[pts.length - 1];
    expect(end[0]).toBeGreaterThanOrEqual(SPEED);
    expect(end[0]).toBeLessThan(SPEED + STEP);
  });
  it('stops at the end of the route', () => {
    expect(routeAhead(ROUTE, 1000, 990, 100).at(-1)).toEqual([1000, 1000]);
  });
  it('follows the route round its corner', () => {
    expect(routeAhead(ROUTE, 990, 0, 100)).toContainEqual([1000, 50]);
  });
});

describe('guideTarget', () => {
  it('points GUIDE_AHEAD_S along the route, not straight at the goal', () => {
    const [x, y] = guideTarget(ROUTE, FAR_GOAL, 0, 0);
    expect(y).toBe(0);
    expect(x).toBeGreaterThanOrEqual(Math.min(1000, GUIDE_AHEAD_S * SPEED));
  });
  it('turns the corner when the route does', () => {
    const [x, y] = guideTarget(ROUTE, FAR_GOAL, 1000, 0);
    expect(x).toBe(1000);
    expect(y).toBeGreaterThan(0);
  });
  it('points at the goal within GUIDE_GOAL of it', () => {
    const goal: [number, number] = [0, GUIDE_GOAL - 1];
    expect(guideTarget(ROUTE, goal, 0, 0)).toEqual(goal);
  });
  it('points along the route just outside GUIDE_GOAL of the goal', () => {
    const goal: [number, number] = [0, -(GUIDE_GOAL + 1)];
    expect(guideTarget(ROUTE, goal, 0, 0)).not.toEqual(goal);
  });
});

// a route by frame, as replayRoute gives it: 2 s east at SPEED to (690, 0), a 2 s wait there, then 2 s north
const PER = SPEED / FPS;
const TIMED: Route = {
  pts: [
    ...Array.from({ length: 2 * FPS + 1 }, (_, i) => [i * PER, 0] as [number, number]),
    ...Array.from({ length: 2 * FPS }, () => [2 * SPEED, 0] as [number, number]),
    ...Array.from({ length: 2 * FPS }, (_, i) => [2 * SPEED, (i + 1) * PER] as [number, number]),
  ],
  arrival: 6,
};
const WAIT_AT: [number, number] = [2 * SPEED, 0];
const TIMED_GOAL: [number, number] = [2 * SPEED, 5000];

describe('routeAt', () => {
  it('gives the route by frame, held at its start before it and at its end after it', () => {
    expect(routeAt(TIMED, FPS)).toEqual([SPEED, 0]);
    expect(routeAt(TIMED, -5)).toEqual([0, 0]);
    expect(routeAt(TIMED, 1e6)).toEqual(TIMED.pts.at(-1));
  });
});

describe('guide (Task 42.1)', () => {
  it('points where the route is one second after the level clock, not a walking distance ahead', () => {
    expect(guide(TIMED, TIMED_GOAL, 0, 0, 0)).toEqual({ wait: false, to: [SPEED, 0] });
  });
  it('shows WAIT on the light where the route waits a second on', () => {
    expect(guide(TIMED, TIMED_GOAL, ...WAIT_AT, 2 * FPS)).toEqual({ wait: true });
  });
  it('keeps WAIT while the route still stands on the light, until it moves on', () => {
    expect(guide(TIMED, TIMED_GOAL, ...WAIT_AT, 3.5 * FPS)).toEqual({ wait: true });
    expect(guide(TIMED, TIMED_GOAL, ...WAIT_AT, 4 * FPS + 1).wait).toBe(false);
  });
  it('points on to the waiting spot for a light behind it', () => {
    expect(guide(TIMED, TIMED_GOAL, 2 * SPEED - WAIT_NEAR - 10, 0, 2.5 * FPS)).toEqual({ wait: false, to: WAIT_AT });
  });
  it("falls back to Task 41's nearest-point rule more than GUIDE_FAR from where the route is now", () => {
    const [x, y] = [2 * SPEED, GUIDE_FAR];
    expect(guide(TIMED, TIMED_GOAL, x, y, 0)).toEqual({ wait: false, to: guideTarget(TIMED, TIMED_GOAL, x, y) });
  });
  it('points at the goal within GUIDE_GOAL of it, even where the route waits', () => {
    const goal: [number, number] = [2 * SPEED, GUIDE_GOAL - 1];
    expect(guide(TIMED, goal, ...WAIT_AT, 2 * FPS)).toEqual({ wait: false, to: goal });
  });
});

describe('routeNext (the level-1 trail, Task 42.1)', () => {
  it('shows the next TRAIL_S of the route by time while the light keeps it', () => {
    const pts = routeNext(TIMED, 0, 0, FPS, TRAIL_S);
    expect(pts[0]).toEqual([SPEED, 0]);
    expect(pts).toHaveLength(TRAIL_S * FPS + 1);
    expect(pts.at(-1)).toEqual(routeAt(TIMED, FPS + TRAIL_S * FPS));
  });
  it("falls back to Task 41's walking distance from the nearest point off the route's time", () => {
    expect(routeNext(TIMED, 2 * SPEED, GUIDE_FAR, 0, TRAIL_S)).toEqual(routeAhead(TIMED, 2 * SPEED, GUIDE_FAR, TRAIL_S));
  });
});

describe('the gold ghost (Task 50.1)', () => {
  const LEAD = Math.round(GHOST_LEAD_S * FPS);
  it('walks the route GHOST_LEAD_S ahead of the level clock, wherever the light is', () => {
    expect(GHOST_LEAD_S).toBe(0.6);
    expect(ghostAt(TIMED, 0)).toEqual(routeAt(TIMED, LEAD));
    expect(ghostAt(TIMED, FPS)).toEqual(routeAt(TIMED, FPS + LEAD));
  });
  it('stands where the route waits and shows WAIT there, until the route moves on', () => {
    const f = 2.5 * FPS - LEAD;
    expect(ghostAt(TIMED, f)).toEqual(WAIT_AT);
    expect(ghostWaits(TIMED, f)).toBe(true);
    expect(ghostWaits(TIMED, 4 * FPS + 1 - LEAD)).toBe(false);
  });
  it('does not show WAIT while it walks, nor once it has arrived', () => {
    expect(ghostWaits(TIMED, 0)).toBe(false);
    expect(ghostAt(TIMED, 1e6)).toEqual(TIMED.pts.at(-1));
    expect(ghostWaits(TIMED, 1e6)).toBe(false);
  });
  it('lets the goal marker show only while the ghost is within GHOST_GOAL of the goal', () => {
    expect(GHOST_GOAL).toBe(600);
    const [x, y] = ghostAt(TIMED, 0);
    expect(ghostNearGoal(TIMED, [x, y + GHOST_GOAL - 1], 0)).toBe(true);
    expect(ghostNearGoal(TIMED, [x, y + GHOST_GOAL + 1], 0)).toBe(false);
  });
});

const DATA = path.join(__dirname, '..', 'web', 'public', 'data');
const hasData = fs.existsSync(path.join(DATA, 'index.json')) && fs.existsSync(path.join(DATA, 'walk.bin'));

describe("the arrow and ghost followers get out of level 1's pool", () => {
  if (!hasData) it.skip('needs the GRID-derived level data in web/public/data (pipeline/run_data.sh)', () => {});
  const index = hasData ? JSON.parse(fs.readFileSync(path.join(DATA, 'index.json'), 'utf8')) : null;
  const ids: string[] = index ? firstPool(index.levels as DailyEntry[]).map(l => l.id) : [];
  const walk = hasData ? new Walk(new Uint8Array(fs.readFileSync(path.join(DATA, 'walk.bin')))) : null;
  for (const id of ids) {
    it(`${id}: at least ${ARROW_RATE_MIN * 100}% of jittered starts reach the goal unseen`, () => {
      const L: LevelData = JSON.parse(fs.readFileSync(path.join(DATA, 'levels', id + '.json'), 'utf8'));
      const route = replayRoute(L, walk!);
      expect(route, 'the level ships with a route that reaches the goal').not.toBeNull();
      expect(arrowRate(L, walk!, route!)).toBeGreaterThanOrEqual(ARROW_RATE_MIN);
    }, 300_000);
    it(`${id}: the ghost follower gets out from at least ${GHOST_RATE_MIN * 100}% of jittered starts, without the rewind`, () => {
      const L: LevelData = JSON.parse(fs.readFileSync(path.join(DATA, 'levels', id + '.json'), 'utf8'));
      expect(ghostRate(L, walk!, replayRoute(L, walk!)!)).toBeGreaterThanOrEqual(GHOST_RATE_MIN);
    }, 300_000);
    it(`${id}: the ghost follower gets out from at least ${GHOST_REWIND_MIN * 100}% of jittered starts with level 1's rewind`, () => {
      const L: LevelData = JSON.parse(fs.readFileSync(path.join(DATA, 'levels', id + '.json'), 'utf8'));
      expect(ghostRate(L, walk!, replayRoute(L, walk!)!, rewindsFor(0))).toBeGreaterThanOrEqual(GHOST_REWIND_MIN);
    }, 300_000);
  }
});
