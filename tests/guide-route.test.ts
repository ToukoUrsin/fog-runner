// Task 41.1: the gold arrow follows the route that exists (route.ts guideTarget, routeAhead), and a fan who only
// follows it (scripts/bots.ts arrowRate) gets out of level 1 from at least ARROW_RATE_MIN of ARROW_STARTS jittered starts.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { Walk, LevelData, SPEED } from '../web/src/engine';
import { Route, replayRoute, routeAhead, guideTarget, GUIDE_AHEAD_S, GUIDE_GOAL } from '../web/src/route';
import { firstPool, DailyEntry } from '../web/src/daily';
import { arrowRate, ARROW_RATE_MIN } from '../scripts/bots';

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

const DATA = path.join(__dirname, '..', 'web', 'public', 'data');
const hasData = fs.existsSync(path.join(DATA, 'index.json')) && fs.existsSync(path.join(DATA, 'walk.bin'));

describe("the arrow follower gets out of level 1's pool", () => {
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
  }
});
