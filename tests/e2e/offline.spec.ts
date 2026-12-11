// The service worker answers navigations with any query string: the network when online, the cached game page when
// not. Runs against the test build (npm run build:test); skips without level data (the worker is set up after load).
import { test, expect, Page } from '@playwright/test';
import { existsSync } from 'node:fs';

test.skip(!existsSync('web/dist-test/data/index.json'), 'no level data in the test build');

// the test build leaves the worker off (so the other tests run without it) until a test asks for it
async function workerActive(page: Page) {
  await page.goto('/');
  await page.waitForFunction(() => (window as any).__fog?.state().state === 'attract', null, { timeout: 30000 });
  await page.evaluate(() => (window as any).__fog.offline());
  await page.waitForFunction(() => !!navigator.serviceWorker?.controller, null, { timeout: 30000 });
  // the page and its scripts are kept (the page tells the worker what it loaded before the worker ran)
  await page.waitForFunction(async () => {
    const scripts = [...document.querySelectorAll<HTMLScriptElement>('script[src]')].map(s => s.src);
    const preloads = [...document.querySelectorAll<HTMLLinkElement>('link[rel=modulepreload]')].map(l => l.href);
    const kept = await Promise.all([location.origin + '/', ...scripts, ...preloads].map(u => caches.match(u)));
    return kept.every(Boolean);
  }, null, { timeout: 30000 });
}
async function loads(page: Page, url: string) {
  const res = await page.goto(url);
  expect(res?.ok(), `${url} answered`).toBe(true);
  expect(page.url()).toContain(url.slice(1));
  await page.waitForFunction(() => typeof (window as any).__fog === 'object', null, { timeout: 30000 });
}

test('with the worker active, /?view=flat and /?x=1 load online', async ({ page }) => {
  await workerActive(page);
  for (const url of ['/?view=flat', '/?x=1']) await loads(page, url);
});

test('with the worker active and the network gone, /?view=flat and /?x=1 load from the cached game page', async ({ page, context }) => {
  await workerActive(page);
  await context.setOffline(true);
  for (const url of ['/?view=flat', '/?x=1']) await loads(page, url);
  await context.setOffline(false);
});
