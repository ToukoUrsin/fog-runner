// Task 22: "once the runner looked visually inside the drawn pit ring but the level did not finish". In both views a
// light drawn inside the goal ring is a light the engine has inside the goal (goalDist < GOALR), and the other way round.
import { describe, it, expect } from 'vitest';
import { GOALR, MAPN } from '../web/src/engine';
import { goalRingRadius, miniGoalRadius, GOAL_LINE, MINI_GOAL_LINE, RUNNER_Z, toScreen, H } from '../web/src/render';
import { liveGoalRadius, LIVE_GOAL_LINE, LIVE_MAP } from '../web/src/livemap';
import { MINI_SIZE } from '../web/src/hud';
import {
  cameraPose, screenPoint, slabGoalRing, SLAB_FOV, FILM_TILT, FAIR_TILT_MIN, GOAL_LIGHT_Z, GOAL_LIGHT_RANGE,
} from '../web/src/slabgeo';

type P = [number, number];
const GOAL: P = [7000, 7000];
const ANGLES = Array.from({ length: 24 }, (_, i) => i * Math.PI / 12);
const NEAR = 15;   // map units either side of the goal radius

function inside(poly: P[], [x, y]: P) {
  let n = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) n = !n;
  }
  return n;
}
const around = (d: number, a: number): P => [GOAL[0] + d * Math.cos(a), GOAL[1] + d * Math.sin(a)];

describe('the flat goal ring', () => {
  it("has its outer edge at the engine's goal radius at every zoom", () => {
    for (const span of [3000, 6000, 15600]) {
      const s = H / span;
      expect(goalRingRadius(s) + GOAL_LINE / 2).toBeCloseTo(GOALR * s, 9);
    }
  });

  it('holds a light inside the goal radius and not one outside it', () => {
    const c = { cx: GOAL[0], cy: GOAL[1], span: 6000 }, s = H / c.span;
    const [gx, gy] = toScreen(c, GOAL[0], GOAL[1]);
    for (const a of ANGLES) for (const d of [GOALR - NEAR, GOALR + NEAR]) {
      const [x, y] = toScreen(c, ...around(d, a));
      expect(Math.hypot(x - gx, y - gy) < goalRingRadius(s) + GOAL_LINE / 2, `${d} at ${a.toFixed(2)}`).toBe(d < GOALR);
    }
  });
});

describe('the slab goal ring', () => {
  // the ring's outer edge (GOALR) at height z, and the runner at RUNNER_Z, on the screen of a tilted, turned camera
  function check(tilt: number, ringZ: number) {
    const pose = cameraPose(GOAL[0], GOAL[1] - 900, 6000, tilt, 0.4, SLAB_FOV);
    const at = (p: P, z: number) => screenPoint(pose, SLAB_FOV, p[0], p[1], z) as P;
    const ring = Array.from({ length: 256 }, (_, i) => at(around(GOALR, i * Math.PI / 128), ringZ));
    const wrong: string[] = [];
    for (const a of ANGLES) for (const d of [GOALR - NEAR, GOALR + NEAR]) {
      if (inside(ring, at(around(d, a), RUNNER_Z)) !== d < GOALR) wrong.push(`${d} at ${a.toFixed(2)}`);
    }
    return wrong;
  }

  it("at the runner's height, the drawn ring holds the runner exactly when the engine does, at every tilt", () => {
    for (const tilt of [0, FAIR_TILT_MIN, FILM_TILT]) expect(check(tilt, RUNNER_Z), `tilt ${tilt.toFixed(2)}`).toEqual([]);
  });

  it('on the floor, the tilted camera would show the raised runner inside the ring too early (the reported case)', () => {
    expect(check(FILM_TILT, 0).length).toBeGreaterThan(0);
  });
});

// Task 50.3: "the drawn goal ring looks larger than the actual arrival radius". Every view's ring has its outer edge
// at GOALR, and nothing mint reaches past it.
describe('the goal ring in every view', () => {
  it("the minimap's ring has its outer edge at the goal radius, at every size it is drawn", () => {
    for (const size of [MINI_SIZE * 0.6, MINI_SIZE, MINI_SIZE * 1.5]) {
      expect(miniGoalRadius(size) + MINI_GOAL_LINE / 2).toBeCloseTo(GOALR / MAPN * size, 9);
    }
  });

  it("the live chase's ring has its outer edge at the goal radius", () => {
    expect(liveGoalRadius(GOALR) + LIVE_GOAL_LINE / 2).toBeCloseTo(GOALR / MAPN * LIVE_MAP.size, 9);
  });

  it("the slab's ring ends at the goal radius, and its light lights no table outside it", () => {
    const [inner, outer] = slabGoalRing();
    expect(outer).toBe(GOALR);
    expect(inner).toBeGreaterThan(0);
    expect(inner).toBeLessThan(outer);
    expect(Math.sqrt(Math.max(0, GOAL_LIGHT_RANGE ** 2 - GOAL_LIGHT_Z ** 2))).toBeLessThanOrEqual(GOALR);
  });
});
