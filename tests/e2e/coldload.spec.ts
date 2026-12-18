// The cold load (Task 27.4): a first visit on a booth's shared line reaches the attract screen within 3 s of navigation.
// Each test has a fresh browser context, so the HTTP cache is empty; CDP throttles the page to 10 Mbit/s down and up
// with 40 ms latency. Runs against the test build (npm run build:test), as the other booth tests do.
import { test, expect, Page } from '@playwright/test';
import { existsSync } from 'node:fs';

const ATTRACT_BUDGET_MS = 3000;
const MBIT = 1e6 / 8;   // bytes per second

async function throttle(page: Page) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Network.enable');
  await cdp.send('Network.clearBrowserCache');
  await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
  await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 40, downloadThroughput: 10 * MBIT, uploadThroughput: 10 * MBIT });
}
// milliseconds from navigation to the first frame of attract, measured by the page's own clock (zero at navigation)
async function msToAttract(page: Page) {
  const h = await page.waitForFunction(() => (window as any).__fog?.state().state === 'attract' && performance.now(), null, { timeout: 30000, polling: 'raf' });
  return (await h.jsonValue()) as number;
}
// the boot's timing marks (main.ts, Task 64): name and ms since navigation
async function marks(page: Page) {
  return page.evaluate(() => performance.getEntriesByType('mark').filter(m => m.name.startsWith('fog:'))
    .map(m => `${m.name} ${Math.round(m.startTime)}`).join(', '));
}
// path and bytes on the wire of every file the page fetched so far
async function fetched(page: Page) {
  return page.evaluate(() => (performance.getEntriesByType('resource') as PerformanceResourceTiming[])
    .map(e => ({ path: new URL(e.name).pathname, bytes: e.transferSize })));
}

test.describe('cold load', () => {
  test.skip(({ browserName }) => browserName !== 'chromium', 'network throttling goes through the Chrome DevTools Protocol');
  test.skip(!existsSync('web/dist-test/data/index.json'), 'no level data in the test build');

  test('attract shows within 3 s on an empty cache at 10 Mbit/s and 40 ms', async ({ page }) => {
    await throttle(page);
    await page.goto('/', { waitUntil: 'commit' });
    const ms = await msToAttract(page);
    const files = await fetched(page);
    const bytes = files.reduce((n, f) => n + f.bytes, 0);
    const timing = await marks(page);
    test.info().annotations.push({ type: 'cold load', description: `attract at ${Math.round(ms)} ms, ${files.length + 1} requests, ${Math.round(bytes / 1024)} KB besides the page; ${timing}` });
    expect(ms, `${timing}\n${files.map(f => `${f.path} ${f.bytes}`).join('\n')}`).toBeLessThan(ATTRACT_BUDGET_MS);
  });

  // Task 64: no server call but the level index holds attract back; a booth server that never answers /api/ still
  // gets attract in the budget, and the map layer and the slab are built after its first frame
  test('attract shows within 3 s while every /api/ call hangs, and the map is dressed after it', async ({ page }) => {
    await page.route('**/api/**', () => {});
    await throttle(page);
    await page.goto('/', { waitUntil: 'commit' });
    const ms = await msToAttract(page);
    expect(ms, await marks(page)).toBeLessThan(ATTRACT_BUDGET_MS);
    await page.waitForFunction(() => (window as any).__fog.state().ready, null, { timeout: 30000 });
    const at = await page.evaluate(() => Object.fromEntries(performance.getEntriesByType('mark').map(m => [m.name, m.startTime])));
    expect(at['fog:attract'], await marks(page)).toBeLessThanOrEqual(at['fog:dressed']);
  });

  test('before attract: the WebP map, the three font faces used and no level file', async ({ page }) => {
    await page.goto('/', { waitUntil: 'commit' });
    await msToAttract(page);
    const paths = (await fetched(page)).map(f => f.path);
    const list = paths.join('\n');
    expect(paths.some(p => p.endsWith('/data/map.webp')), list).toBe(true);
    expect(paths.some(p => p.endsWith('/map.png')), list).toBe(false);
    expect(paths.filter(p => p.includes('/levels/')), list).toEqual([]);
    expect(paths.filter(p => p.includes('/fonts/')).map(p => p.split('/').pop()).sort(), list)
      .toEqual(['FogMono-Medium.woff2', 'Inter-Bold.woff2', 'Inter-SemiBold.woff2']);
  });

  test('with no WebP to be had, the map falls back to the PNG and attract still shows', async ({ page }) => {
    await page.route('**/map.webp', r => r.fulfill({ status: 404, body: 'not found' }));
    await page.goto('/', { waitUntil: 'commit' });
    await msToAttract(page);
    expect((await fetched(page)).some(f => f.path.endsWith('/data/map.png'))).toBe(true);
  });

  test('the replay level arrives after attract, and attract then replays it', async ({ page }) => {
    await page.goto('/');
    await msToAttract(page);
    await expect.poll(async () => (await fetched(page)).some(f => f.path.includes('/levels/')), { timeout: 10000 }).toBe(true);
    await expect.poll(() => page.evaluate(() => (window as any).__fog.state()), { timeout: 10000 }).toMatchObject({ state: 'attract', replay: true });
  });
});
