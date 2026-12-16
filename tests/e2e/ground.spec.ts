// Task 18: a stranger plays by the guide. Every half second they hold the arrow key nearest to the way on along the
// route (main.ts goalWay(), as the trail and the minimap's gold line show it; toward the goal itself where the way is
// empty). Since Task 59.2 the gold arrow points straight at the goal, not along this way; the test keeps its meaning,
// the ground leading on toward the goal. Doing that from the start of today's level 1 must end at the goal or in a
// sight dome within the level's time, and the runner must never stand still for more than half a second on the way:
// a long wall hit head on slides along it toward the goal (engine.ts alongWall()). One key held all level is not
// asked for: on 3000378-g3-3654-blaber-home, Up alone runs past the goal's row and then rightly stops against the
// wall beyond it, with the goal behind.
// Runs against the test build (npm run build:test); skips without level data.
import { test, expect, Page } from '@playwright/test';
import { existsSync } from 'node:fs';

const FPS = 30, STILL_MAX_S = 0.5, PICK_S = 0.5;

test.skip(!existsSync('web/dist-test/data/index.json'), 'no level data in the test build');

async function startTodaysFirst(page: Page): Promise<string> {
  await page.goto('/');
  await page.waitForFunction(() => (window as any).__fog?.state().state === 'attract', null, { timeout: 30000 });
  const id: string = await page.evaluate(() => (window as any).__fog.levels()[0]);
  await page.evaluate(async id => { const f = (window as any).__fog; f.manual(true); await f.playFirst(id); }, id);
  await page.waitForFunction(() => (window as any).__fog.state().state === 'intro');
  return id;
}

test("following the route's way from the start of today's level 1 reaches the goal or a sight dome, never still for over 0.5 s", async ({ page }) => {
  test.setTimeout(120000);
  const id = await startTodaysFirst(page);
  const played = await page.evaluate(([fps, pickFrames]) => {
    const f = (window as any).__fog;
    // the arrow key nearest to the route's screen direction (screen y grows downward)
    const nearestKey = (): string => {
      const r = f.run();
      const way: [number, number] | null = f.goalWay();
      const [dx, dy] = way ?? ((me, g) => [g[0] - me[0], g[1] - me[1]])(f.project(r.x, r.y), f.project(r.L.goal[0], r.L.goal[1]));
      if (Math.abs(dx) >= Math.abs(dy)) return dx > 0 ? 'ArrowRight' : 'ArrowLeft';
      return dy > 0 ? 'ArrowDown' : 'ArrowUp';
    };
    let key = nearestKey();
    f.press(key);                                       // starts the level and stays held
    let lastX = f.run().x, lastY = f.run().y, movedAt = 0, still = 0, stillAt = [lastX, lastY], frame = 0;
    const keys = [key];
    while (!f.run().outcome) {
      f.tick(1, fps);
      frame++;
      const r = f.run();
      if (r.x !== lastX || r.y !== lastY) { movedAt = r.t; lastX = r.x; lastY = r.y; }
      else if (r.t - movedAt > still) { still = r.t - movedAt; stillAt = [r.x, r.y]; }
      if (frame % pickFrames === 0 && !r.outcome) {
        const next = nearestKey();
        if (next !== key) { f.release(key); f.press(next); key = next; keys.push(key); }
      }
    }
    f.release(key);
    const r = f.run();
    return { still, stillAt, t: r.t, outcome: r.outcome.kind as string, at: [r.x, r.y], keys: keys.length };
  }, [FPS, Math.round(PICK_S * FPS)] as const);
  const where = `${played.outcome} at ${played.t.toFixed(1)} s, (${played.at.map(Math.round)}), ${played.keys} keys held in turn`;
  expect(['reached', 'caught'], `${id}: ${where}`).toContain(played.outcome);
  expect(played.still, `${id}: still for ${played.still.toFixed(2)} s at ${played.stillAt.map(Math.round)}`).toBeLessThanOrEqual(STILL_MAX_S);
});
