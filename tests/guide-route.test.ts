// Task 41.1: the gold arrow follows the route that exists (route.ts guideTarget, routeAhead), and a fan who only
// follows it (scripts/bots.ts arrowRate) gets out of level 1 from at least ARROW_RATE_MIN of ARROW_STARTS jittered starts.
// Task 42.1: the guide keeps the route's time (route.ts guide, routeNext) and shows WAIT where the route waits.
// Task 50.1: level 1's gold ghost walks the route GHOST_LEAD_S ahead of its time and waits where it waits; a fan who
// only follows it (scripts/bots.ts ghostRate) gets out of level 1 from at least GHOST_RATE_MIN of the starts.
// Task 51: the lead and an early WAIT come from ghostTune.ts. Task 52: the ghost waits for a light that fell behind
// (route.ts ghostKeeper); the follower holds keys like a person (bots.ts ghostSteer).
// Task 54: level 1 is chosen by the ghost (daily.ts ghostPool): any level but the featured one whose ghost_rate in the
// index reaches GHOST_RATE_MIN from a quiet start, at least GHOST_POOL_MIN of them; the arrow rate no longer limits it.
// Task 55.1: with level 1's rewind the follower needs GHOST_RATE_MIN and no less than without it (the 95% guessed in
// Task 50.2 failed where time runs out, which the rewind cannot help).
// Task 65.1: and only the ghost pool's short levels that end clear (daily.ts shortPool). Task 67: two of them are
// enough (GHOST_POOL_MIN), and level 1 alternates between them.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { Walk, LevelData, Run, SPEED, FPS } from '../web/src/engine';
import { Route, replayRoute, routeAhead, guideTarget, guide, routeAt, routeNext, ghostAt, ghostWaits, ghostNearGoal, GUIDE_AHEAD_S, GUIDE_GOAL, GUIDE_FAR, WAIT_NEAR, TRAIL_S, GHOST_LEAD_S, GHOST_WAIT_EARLY_S, GHOST_TUNE, GHOST_GOAL } from '../web/src/route';
import { ghostKeeper, fanBehind, fanLag, ghostWaitPoint, GHOST_BEHIND_S, GHOST_BACK_S, GHOST_WAIT_MIN } from '../web/src/route';
import { firstPool, shortPool, DailyEntry, GHOST_POOL_MIN } from '../web/src/daily';
import { ghostRate, ghostSteer, holdToward, GHOST_RATE_MIN, GHOST_REACT_S, GHOST_RELEASE } from '../scripts/bots';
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
  const LEAD = Math.round(GHOST_LEAD_S * FPS), EARLY = Math.round(GHOST_WAIT_EARLY_S * FPS);
  // the route on TIMED stops at frame 2 * FPS: the ghost does once the clock is that far less its lead
  const STOP = 2 * FPS;
  it('takes its lead and early WAIT from ghostTune.ts, one of the settings scripts/ghosttune.mjs tries', () => {
    expect(GHOST_TUNE).toEqual({ lead: GHOST_LEAD_S, early: GHOST_WAIT_EARLY_S });
    expect([0.6, 0.9, 1.2]).toContain(GHOST_LEAD_S);
    expect([0, 0.4]).toContain(GHOST_WAIT_EARLY_S);
  });
  it('walks the route GHOST_LEAD_S ahead of the level clock, wherever the light is', () => {
    expect(ghostAt(TIMED, 0)).toEqual(routeAt(TIMED, LEAD));
    expect(ghostAt(TIMED, FPS)).toEqual(routeAt(TIMED, FPS + LEAD));
  });
  it('walks any lead it is given ahead', () => {
    expect(ghostAt(TIMED, 0, { lead: 1.2, early: 0 })).toEqual(routeAt(TIMED, 1.2 * FPS));
  });
  it('stands where the route waits and shows WAIT there, until the route moves on', () => {
    const f = 2.5 * FPS - LEAD;
    expect(ghostAt(TIMED, f)).toEqual(WAIT_AT);
    expect(ghostWaits(TIMED, f)).toBe(true);
    expect(ghostWaits(TIMED, 4 * FPS + 1 - LEAD)).toBe(false);
  });
  it('shows WAIT from GHOST_WAIT_EARLY_S before it stops, and not sooner', () => {
    expect(ghostWaits(TIMED, STOP - LEAD - EARLY)).toBe(true);
    expect(ghostWaits(TIMED, STOP - LEAD - EARLY - 1)).toBe(false);
  });
  it('with a WAIT 0.4 s early, shows it 0.4 s before it stops while still walking', () => {
    const tune = { lead: 0.6, early: 0.4 }, f = STOP - 0.6 * FPS - 0.4 * FPS;
    expect(ghostWaits(TIMED, f, tune)).toBe(true);
    expect(ghostAt(TIMED, f, tune)).not.toEqual(WAIT_AT);
    expect(ghostWaits(TIMED, f - 1, tune)).toBe(false);
    expect(ghostWaits(TIMED, f, { lead: 0.6, early: 0 })).toBe(false);
  });
  it('does not show WAIT while it walks, nor once it has arrived', () => {
    expect(ghostWaits(TIMED, 0)).toBe(false);
    expect(ghostAt(TIMED, 1e6)).toEqual(TIMED.pts.at(-1));
    expect(ghostWaits(TIMED, 1e6)).toBe(false);
    expect(ghostWaits(TIMED, 1e6, { lead: 0.6, early: 0.4 })).toBe(false);
  });
  it('lets the goal marker show only while the ghost is within GHOST_GOAL of the goal', () => {
    expect(GHOST_GOAL).toBe(600);
    const [x, y] = ghostAt(TIMED, 0);
    expect(ghostNearGoal([x, y + GHOST_GOAL - 1], [x, y])).toBe(true);
    expect(ghostNearGoal([x, y + GHOST_GOAL + 1], [x, y])).toBe(false);
  });
});

describe('the gold ghost waits for a light that fell behind (Task 52.1)', () => {
  // the light where the route is at s seconds
  const at = (s: number) => routeAt(TIMED, Math.round(s * FPS));
  const onClock = (f: number) => ({ at: ghostAt(TIMED, f), wait: ghostWaits(TIMED, f), thisWay: false });
  it('is where the route is at the clock plus its lead while the light keeps up', () => {
    expect(ghostKeeper(TIMED)(FPS, ...at(1))).toEqual(onClock(FPS));
  });
  it('shows WAIT where the route waits, keyed to the clock', () => {
    const f = Math.round(2.5 * FPS) - Math.round(GHOST_LEAD_S * FPS);
    expect(ghostKeeper(TIMED)(f, ...at(f / FPS))).toEqual({ at: WAIT_AT, wait: true, thisWay: false });
  });
  it('measures how far behind the route the light is, in seconds', () => {
    expect(fanLag(TIMED, 0, 0, 2 * FPS)).toBe(2);
    expect(fanLag(TIMED, ...at(1), FPS)).toBe(0);
  });
  it(`waits once the light is more than ${GHOST_BEHIND_S} s behind, until it is back within ${GHOST_BACK_S} s`, () => {
    expect([GHOST_BEHIND_S, GHOST_BACK_S]).toEqual([1.5, 0.5]);
    expect(fanBehind(GHOST_BEHIND_S + 0.1, false)).toBe(true);
    expect(fanBehind(GHOST_BEHIND_S - 0.1, false)).toBe(false);
    expect(fanBehind(GHOST_BACK_S + 0.1, true)).toBe(true);
    expect(fanBehind(GHOST_BACK_S - 0.1, true)).toBe(false);
  });
  it('waits on the route just ahead of the light, pulsing THIS WAY, and stays there while the light does', () => {
    const keep = ghostKeeper(TIMED), [x] = ghostWaitPoint(TIMED, 0, 0);
    expect(keep(2 * FPS, 0, 0)).toEqual({ at: [x, 0], wait: false, thisWay: true });
    expect(x).toBeGreaterThan(GHOST_LEAD_S * SPEED - 1);
    expect(x).toBeLessThan(GHOST_LEAD_S * SPEED + PER + 1);
    expect(keep(2 * FPS + 10, 0, 0).at).toEqual([x, 0]);
  });
  it('keeps waiting for a light 1 s behind, and is back on the clock once it is 0.4 s behind', () => {
    const keep = ghostKeeper(TIMED);
    keep(2 * FPS, 0, 0);
    expect(keep(2 * FPS, ...at(1)).thisWay, 'asked again at the same frame: the same answer').toBe(true);
    expect(keep(2 * FPS + 1, ...at(1 + 1 / FPS)).thisWay).toBe(true);
    const f = 2 * FPS + 2;
    expect(keep(f, ...at(f / FPS - 0.4))).toEqual(onClock(f));
  });
  it('does not wait for a light 1.4 s behind that never was further', () => {
    expect(ghostKeeper(TIMED)(Math.round(1.4 * FPS), 0, 0)).toEqual(onClock(Math.round(1.4 * FPS)));
  });
  it(`waits at least ${GHOST_WAIT_MIN} units on along the route from the light, however short the lead (Task 53.1)`, () => {
    expect(GHOST_WAIT_MIN).toBe(120);
    const [x, y] = ghostWaitPoint(TIMED, 0, 0, { lead: 0.1, early: 0 });
    expect(y).toBe(0);
    expect(x).toBeGreaterThanOrEqual(GHOST_WAIT_MIN);
    expect(x).toBeLessThan(GHOST_WAIT_MIN + PER);
  });
  it(`waits at least ${GHOST_WAIT_MIN} units straight from a light beside the route`, () => {
    const [x, y] = ghostWaitPoint(TIMED, 300, 100, { lead: 0.1, early: 0 });
    expect(y).toBe(0);
    expect(x).toBeGreaterThan(300);
    expect(Math.hypot(x - 300, y - 100)).toBeGreaterThanOrEqual(GHOST_WAIT_MIN);
  });
});

describe('the ghost follower holds keys like a person (Task 52.2)', () => {
  const ghost = (at: [number, number], wait = false, thisWay = false) => ({ at, wait, thisWay });
  it('holds the nearest of the 8 arrows toward the ghost', () => {
    expect(holdToward(ghost([500, 0]), 0, 0)).toEqual([1, 0]);
    expect(holdToward(ghost([500, 450]), 0, 0)).toEqual([1, 1]);
    expect(holdToward(ghost([-20, -500]), 0, 0)).toEqual([0, -1]);
  });
  it('follows THIS WAY as it follows the ghost', () => {
    expect(holdToward(ghost([0, 500], false, true), 0, 0)).toEqual([0, 1]);
  });
  it(`releases within ${GHOST_RELEASE} units of the ghost, and holds nothing while it shows WAIT`, () => {
    expect(GHOST_RELEASE).toBe(12);
    expect(holdToward(ghost([GHOST_RELEASE, 0]), 0, 0)).toEqual([0, 0]);
    expect(holdToward(ghost([GHOST_RELEASE + 1, 0]), 0, 0)).toEqual([1, 0]);
    expect(holdToward(ghost([500, 0], true), 0, 0)).toEqual([0, 0]);
  });
  it(`acts every frame on the ghost as the booth showed it ${GHOST_REACT_S} s ago, and on nothing before`, () => {
    const react = Math.round(GHOST_REACT_S * FPS), seen: unknown[] = [];
    const steer = ghostSteer(TIMED, GHOST_TUNE, g => seen.push(g));
    // the light stands still at the start: the ghost walks on east on the clock, far from it
    const held = Array.from({ length: react + 2 }, (_, frame) => steer({ frame, x: 0, y: 0 } as Run));
    expect(held.slice(0, react)).toEqual(Array(react).fill([0, 0]));
    expect(held.slice(react)).toEqual([[1, 0], [1, 0]]);
    expect(seen.slice(0, react)).toEqual(Array(react).fill(null));
    expect(seen.slice(react)).toEqual([0, 1].map(f => ({ at: ghostAt(TIMED, f), wait: ghostWaits(TIMED, f), thisWay: false })));
  });
});

describe('the ghost follower walks to the ghost and on along the route (Task 53.1)', () => {
  // a route with no wait, as replayRoute gives it: 2 s east at SPEED, then 2 s north-east
  const D = PER * Math.SQRT1_2;
  const BENT: Route = {
    pts: [
      ...Array.from({ length: 2 * FPS + 1 }, (_, i) => [i * PER, 0] as [number, number]),
      ...Array.from({ length: 2 * FPS }, (_, i) => [2 * SPEED + (i + 1) * D, (i + 1) * D] as [number, number]),
    ],
    arrival: 4,
  };
  const REACT = Math.round(GHOST_REACT_S * FPS), LEAD = Math.round(GHOST_LEAD_S * FPS);
  // the ghost follower on open ground from `at` at the clock's frame `from`, for `frames` frames: on each, where it was
  // and what it held
  function follow(route: Route, from: number, frames: number, at: [number, number]) {
    const steer = ghostSteer(route), out: { frame: number; x: number; y: number; held: number[] }[] = [];
    let [x, y] = at;
    for (let frame = from; frame < from + frames; frame++) {
      const held = steer({ frame, x, y } as Run), n = Math.hypot(held[0], held[1]) || 1;
      out.push({ frame, x, y, held });
      x += held[0] / n * PER;
      y += held[1] / n * PER;
    }
    return out;
  }
  // on the straight it stays its reaction behind, the ghost seen GHOST_LEAD_S of route ahead of it; cutting the
  // corner, the route point nearest it stays on the east leg a little longer than its own walk (about 0.09 s more),
  // so it stays within GHOST_BACK_S and the ghost never has to wait for it (GHOST_BEHIND_S)
  it(`${GHOST_REACT_S} s late, keeps the route's time where nothing stops it, and never stands while the ghost walks`, () => {
    const run = follow(BENT, 0, BENT.pts.length, [0, 0]);
    const walking = run.slice(REACT, BENT.pts.length - LEAD - REACT);
    expect(walking.filter(s => s.held[0] === 0 && s.held[1] === 0).map(s => s.frame)).toEqual([]);
    for (const s of run.slice(REACT)) expect(fanLag(BENT, s.x, s.y, s.frame), `frame ${s.frame}`).toBeLessThanOrEqual(GHOST_BACK_S);
    expect(fanLag(BENT, run[2 * FPS - REACT].x, run[2 * FPS - REACT].y, 2 * FPS - REACT)).toBeCloseTo(GHOST_REACT_S, 6);
  });
  it('left 2 s behind, walks on along the route to the ghost that says THIS WAY, without stopping', () => {
    expect(ghostKeeper(BENT)(2 * FPS, 0, 0).thisWay).toBe(true);
    const run = follow(BENT, 2 * FPS, FPS, [0, 0]);
    expect(run.slice(REACT).map(s => s.held)).toEqual(Array(FPS - REACT).fill([1, 0]));
    expect(run.at(-1)!.x).toBeGreaterThan((FPS - REACT - 1) * PER - 1e-6);
  });
});

const DATA = path.join(__dirname, '..', 'web', 'public', 'data');
const hasData = fs.existsSync(path.join(DATA, 'index.json')) && fs.existsSync(path.join(DATA, 'walk.bin'));

describe("the ghost follower gets out of level 1's pool", () => {
  if (!hasData) it.skip('needs the GRID-derived level data in web/public/data (pipeline/run_data.sh)', () => {});
  const index = hasData ? JSON.parse(fs.readFileSync(path.join(DATA, 'index.json'), 'utf8')) : null;
  const levels: DailyEntry[] = index ? index.levels : [];
  const featured: string | null = index ? index.featured : null;
  const pool = firstPool(levels, featured), ids = pool.map(l => l.id);
  const walk = hasData ? new Walk(new Uint8Array(fs.readFileSync(path.join(DATA, 'walk.bin')))) : null;
  const readLevel = (id: string): LevelData => JSON.parse(fs.readFileSync(path.join(DATA, 'levels', id + '.json'), 'utf8'));
  // the follower's rate without the rewind, measured once per level for both tests below
  const plain = new Map<string, number>();
  const plainRate = (id: string) => {
    if (!plain.has(id)) { const L = readLevel(id); plain.set(id, ghostRate(L, walk!, replayRoute(L, walk!)!) ?? 0); }
    return plain.get(id)!;
  };
  if (hasData) {
    it('the index carries ghost_rate for every level (node scripts/arrow.mjs, then python3 publish.py --index)', () => {
      expect(levels.filter(l => l.ghost_rate === undefined).map(l => l.id)).toEqual([]);
    });
    it(`level 1 is drawn by the ghost from at least ${GHOST_POOL_MIN} levels, each at ${GHOST_RATE_MIN * 100}%, never the featured one`, () => {
      expect(GHOST_POOL_MIN).toBe(2);
      expect(pool.length, ids.join(', ')).toBeGreaterThanOrEqual(GHOST_POOL_MIN);
      expect(pool).toEqual(shortPool(levels, featured));
      for (const l of pool) expect(l.ghost_rate ?? 0, l.id).toBeGreaterThanOrEqual(GHOST_RATE_MIN);
      expect(ids).not.toContain(featured);
    });
  }
  for (const id of ids) {
    it(`${id}: the ghost follower gets out from at least ${GHOST_RATE_MIN * 100}% of jittered starts, without the rewind`, () => {
      expect(replayRoute(readLevel(id), walk!), 'the level ships with a route that reaches the goal').not.toBeNull();
      expect(plainRate(id)).toBeGreaterThanOrEqual(GHOST_RATE_MIN);
    }, 300_000);
    it(`${id}: with level 1's ${rewindsFor(0)} rewinds the ghost follower gets out at least as often as without, and from at least ${GHOST_RATE_MIN * 100}%`, () => {
      const L = readLevel(id);
      const rewound = ghostRate(L, walk!, replayRoute(L, walk!)!, rewindsFor(0)) ?? 0;
      expect(rewound).toBeGreaterThanOrEqual(plainRate(id));
      expect(rewound).toBeGreaterThanOrEqual(GHOST_RATE_MIN);
    }, 600_000);
  }
});
