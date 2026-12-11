// Never wedge: a judge held Up on LYON vs Cloud9 Kia G3 from Blaber's 36:54 start (goal: home tower) and the runner
// stood still for 5-8 s between two small pillars, next to a gap that looked open. Holding Up there, the runner must
// never be still for more than half a second. The hold ends before the runner reaches the map's north edge, a long
// wall the engine rightly stops at (about 22 s in).
// Runs against the test build (npm run build:test); skips without level data.
import { test, expect } from '@playwright/test';
import { existsSync, readdirSync, readFileSync } from 'node:fs';

const LEVELS = 'web/dist-test/data/levels';
const SERIES = '3000378', GAME = 3, START = '36:54';
const HOLD_S = 20, STILL_MAX_S = 0.5, FPS = 30;

function findLevel(): string | null {
  if (!existsSync(LEVELS)) return null;
  for (const f of readdirSync(LEVELS).filter(f => f.startsWith(`${SERIES}-`) && f.endsWith('.json'))) {
    const L = JSON.parse(readFileSync(`${LEVELS}/${f}`, 'utf8'));
    if (String(L.series) === SERIES && L.game === GAME && L.clock_start === START) return f.replace(/\.json$/, '');
  }
  return null;
}
const LEVEL = findLevel();

test.skip(!LEVEL, `no level for series ${SERIES} G${GAME} ${START} in the test build`);

test('holding Up from the start of the wedge level, the runner is never still for more than half a second', async ({ page }) => {
  await page.goto('/');
  await page.waitForFunction(() => (window as any).__fog?.state().state === 'attract', null, { timeout: 30000 });
  await page.evaluate(id => (window as any).__fog.playFirst(id), LEVEL);
  await page.waitForFunction(() => (window as any).__fog.state().state === 'intro');
  await page.waitForFunction(() => (window as any).__fog.state().stateT > 0.7);
  await page.evaluate(() => (window as any).__fog.manual(true));
  await page.keyboard.down('ArrowUp');   // starts the level and stays held
  await page.waitForFunction(() => (window as any).__fog.state().state === 'play');

  const held = await page.evaluate(([holdS, fps]) => {
    const f = (window as any).__fog;
    let lastX = f.run().x, lastY = f.run().y, movedAt = 0, still = 0, stillAt: [number, number] = [lastX, lastY];
    while (f.run().t < holdS && !f.run().outcome) {
      f.tick(1, fps);
      const r = f.run();
      if (r.x !== lastX || r.y !== lastY) { movedAt = r.t; lastX = r.x; lastY = r.y; }
      else if (r.t - movedAt > still) { still = r.t - movedAt; stillAt = [r.x, r.y]; }
    }
    const r = f.run();
    return { still, stillAt, t: r.t, outcome: r.outcome, at: [r.x, r.y] };
  }, [HOLD_S, FPS] as const);
  await page.keyboard.up('ArrowUp');

  await page.screenshot({ path: test.info().outputPath('held-up.png') });
  expect(held.outcome?.kind ?? 'playing', `ended at ${held.at}`).not.toBe('caught');
  expect(held.t).toBeGreaterThanOrEqual(HOLD_S - 0.05);
  expect(held.still, `still at ${held.stillAt.map(Math.round)}`).toBeLessThanOrEqual(STILL_MAX_S);
});
