// Task 21.7: a clone without GRID data boots on the hand-made sample level (web/public/sample). The test build may
// carry a data folder, so every request under /data/ answers 404 here, as on a fresh clone.
import { test, expect, Page } from '@playwright/test';

async function waitState(page: Page, s: string, ms = 30000) {
  await page.waitForFunction(x => (window as any).__fog?.state().state === x, s, { timeout: ms });
}

test('with no data folder the game boots on the sample level and plays it', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(String(e)));
  const asked: string[] = [];
  page.on('request', r => { if (new URL(r.url()).pathname.includes('/sample/')) asked.push(new URL(r.url()).pathname); });
  await page.route('**/data/**', route => route.fulfill({ status: 404, body: 'not found' }));
  await page.goto('/');
  await waitState(page, 'attract');
  expect((await page.evaluate(() => (window as any).__fog.state())).data).toBe('sample/');
  // the sample folder has no map.webp: the map falls back to the PNG (Task 27.4)
  expect(asked.some(p => p.endsWith('/sample/map.png'))).toBe(true);
  // the replay level comes after attract's first frame
  await expect.poll(() => asked.some(p => p.endsWith('/sample/levels/sample.json'))).toBe(true);
  await page.keyboard.down('ArrowRight'); await page.keyboard.up('ArrowRight');
  await waitState(page, 'intro');
  await waitState(page, 'play', 10000);
  expect(errors).toEqual([]);
});
