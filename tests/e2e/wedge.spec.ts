// Never wedge: judges held one arrow on LYON vs Cloud9 Kia G3 from Blaber's 36:54 start (goal: home tower) and stayed
// wedged until TIME'S UP, against a small plus-shaped obstacle on the straight line below the home tower. From the
// level start and from three points on the straight line to the goal, hold each arrow for HOLD_S seconds: the runner
// must never be still for more than half a second while open floor lies ahead of the arrow (a walk cell at least one
// cell further along it, reachable over open floor within REACH cells, as scripts/stuck.mjs counts). A long wall
// slides a head-on push along it toward the goal (Task 18, tests/e2e/ground.spec.ts) and stops it only where neither
// side leads nearer the goal: nothing is reachable ahead there, so that is not a wedge.
// Runs against the test build (npm run build:test); skips without level data.
import { test, expect } from '@playwright/test';
import { existsSync, readdirSync, readFileSync } from 'node:fs';

const LEVELS = 'web/dist-test/data/levels';
const SERIES = '3000378', GAME = 3, START = '36:54';
const HOLD_S = 5, STILL_MAX_S = 0.5, FPS = 30, REACH = 3;
const ARROWS = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];

function findLevel(): { id: string; start: [number, number]; goal: [number, number] } | null {
  if (!existsSync(LEVELS)) return null;
  for (const f of readdirSync(LEVELS).filter(f => f.startsWith(`${SERIES}-`) && f.endsWith('.json'))) {
    const L = JSON.parse(readFileSync(`${LEVELS}/${f}`, 'utf8'));
    if (String(L.series) === SERIES && L.game === GAME && L.clock_start === START) return { id: f.replace(/\.json$/, ''), start: L.start, goal: L.goal };
  }
  return null;
}
const LEVEL = findLevel();
// the start, then a quarter, half and three quarters of the way along the straight line to the goal
const POINTS: [string, number][] = [['start', 0], ['1/4 to goal', 0.25], ['1/2 to goal', 0.5], ['3/4 to goal', 0.75]];

test.skip(!LEVEL, `no level for series ${SERIES} G${GAME} ${START} in the test build`);

for (const [where, k] of POINTS) {
  for (const arrow of ARROWS) {
    test(`holding ${arrow} from ${where}, the runner is never still for more than half a second with floor ahead`, async ({ page }) => {
      const L = LEVEL!;
      const want: [number, number] = [L.start[0] + (L.goal[0] - L.start[0]) * k, L.start[1] + (L.goal[1] - L.start[1]) * k];
      await page.goto('/');
      await page.waitForFunction(() => (window as any).__fog?.state().state === 'attract', null, { timeout: 30000 });
      await page.evaluate(id => (window as any).__fog.playFirst(id), L.id);
      await page.waitForFunction(() => (window as any).__fog.state().state === 'intro');
      await page.evaluate(() => (window as any).__fog.manual(true));

      const held = await page.evaluate(([want, arrow, holdS, fps, reach, stillMax]) => {
        const f = (window as any).__fog;
        const r = f.run(), walk = r.walk, WC = 100;
        // the walkable point nearest the wanted one (rings of 25 units outwards)
        const near = (p: number[]): [number, number] => {
          for (let d = 0; d <= 2000; d += 25) for (let a = 0; a < 64; a++) {
            const x = p[0] + d * Math.cos(a * Math.PI / 32), y = p[1] + d * Math.sin(a * Math.PI / 32);
            if (walk.ok(x, y)) return [x, y];
          }
          return [p[0], p[1]];
        };
        const heads: Record<string, number[]> = { ArrowUp: [0, 1], ArrowDown: [0, -1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
        const h = heads[arrow as string];
        // open floor ahead within reach cells, as scripts/stuck.mjs checks it
        const floorAhead = (x: number, y: number) => {
          const i0 = Math.floor(x / WC), j0 = Math.floor(y / WC);
          const seen = new Set([`${i0},${j0}`]), queue = [[i0, j0]];
          while (queue.length) {
            const [i, j] = queue.shift()!;
            if (((i + 0.5) * WC - x) * h[0] + ((j + 0.5) * WC - y) * h[1] >= WC) return true;
            for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
              const ni = i + a, nj = j + b;
              if (Math.abs(ni - i0) > reach || Math.abs(nj - j0) > reach || seen.has(`${ni},${nj}`)) continue;
              if (!walk.ok((ni + 0.5) * WC, (nj + 0.5) * WC)) continue;
              seen.add(`${ni},${nj}`); queue.push([ni, nj]);
            }
          }
          return false;
        };
        [r.x, r.y] = near(want as number[]);
        const from = [r.x, r.y];
        f.press(arrow);                                   // starts the level and stays held
        let lastX = r.x, lastY = r.y, movedAt = 0, still = 0, stillAt = [r.x, r.y];
        while (f.run().t < holdS && !f.run().outcome) {
          f.tick(1, fps);
          const q = f.run();
          if (q.x !== lastX || q.y !== lastY) { movedAt = q.t; lastX = q.x; lastY = q.y; }
          else if (q.t - movedAt > stillMax && q.t - movedAt > still && floorAhead(q.x, q.y)) { still = q.t - movedAt; stillAt = [q.x, q.y]; }
        }
        f.release(arrow);
        const q = f.run();
        return { from, still, stillAt, t: q.t, outcome: q.outcome?.kind ?? 'playing' };
      }, [want, arrow, HOLD_S, FPS, REACH, STILL_MAX_S] as const);

      expect(held.still, `from ${held.from.map(Math.round)}: still with floor ahead at ${held.stillAt.map(Math.round)} (${held.outcome} at ${held.t.toFixed(1)} s)`)
        .toBeLessThanOrEqual(STILL_MAX_S);
    });
  }
}
