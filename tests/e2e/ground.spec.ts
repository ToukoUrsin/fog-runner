// Task 18: on level 1 every stranger first holds Up, where the goal arrow points. Holding Up from the start of today's
// level 1 (nothing else pressed) must end at the goal or in a sight dome, and the runner must never stand still for more
// than half a second on the way: a long wall hit head on now slides along it toward the goal (engine.ts alongWall()).
// Runs against the test build (npm run build:test); skips without level data.
import { test, expect, Page } from '@playwright/test';
import { existsSync } from 'node:fs';

const FPS = 30, STILL_MAX_S = 0.5;

test.skip(!existsSync('web/dist-test/data/index.json'), 'no level data in the test build');

async function startTodaysFirst(page: Page): Promise<string> {
  await page.goto('/');
  await page.waitForFunction(() => (window as any).__fog?.state().state === 'attract', null, { timeout: 30000 });
  const id: string = await page.evaluate(() => (window as any).__fog.levels()[0]);
  await page.evaluate(async id => { const f = (window as any).__fog; f.manual(true); await f.playFirst(id); }, id);
  await page.waitForFunction(() => (window as any).__fog.state().state === 'intro');
  return id;
}

test("holding Up from the start of today's level 1 reaches the goal or a sight dome, never still for over 0.5 s", async ({ page }) => {
  test.setTimeout(120000);
  const id = await startTodaysFirst(page);
  const held = await page.evaluate(([fps]) => {
    const f = (window as any).__fog;
    f.press('ArrowUp');                                 // starts the level and stays held
    let lastX = f.run().x, lastY = f.run().y, movedAt = 0, still = 0, stillAt = [lastX, lastY];
    while (!f.run().outcome) {
      f.tick(1, fps);
      const r = f.run();
      if (r.x !== lastX || r.y !== lastY) { movedAt = r.t; lastX = r.x; lastY = r.y; }
      else if (r.t - movedAt > still) { still = r.t - movedAt; stillAt = [r.x, r.y]; }
    }
    f.release('ArrowUp');
    const r = f.run();
    return { still, stillAt, t: r.t, outcome: r.outcome.kind as string };
  }, [FPS] as const);
  expect(['reached', 'caught'], `${id}: ${held.outcome} at ${held.t.toFixed(1)} s`).toContain(held.outcome);
  expect(held.still, `${id}: still for ${held.still.toFixed(2)} s at ${held.stillAt.map(Math.round)}`).toBeLessThanOrEqual(STILL_MAX_S);
});
