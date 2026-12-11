// The booth loop in a real browser: attract -> 3 levels -> score -> initials -> board -> attract, again and again.
// Runs against the test build (npm run build:test), whose clock can run faster; the public build has no hooks.
import { test, expect, Page } from '@playwright/test';

const SESSIONS = +(process.env.SOAK_SESSIONS || 3);
const SPEED = +(process.env.SOAK_SPEED || 30);

async function st(page: Page) { return page.evaluate(() => (window as any).__fog.state()); }
async function waitState(page: Page, s: string, ms = 120000) {
  await page.waitForFunction(x => (window as any).__fog?.state().state === x, s, { timeout: ms });
}
async function tap(page: Page, key = 'ArrowRight') { await page.keyboard.down(key); await page.keyboard.up(key); }

async function playSession(page: Page, i: number) {
  await waitState(page, 'attract');
  await tap(page);
  await waitState(page, 'intro');
  for (let lvl = 0; lvl < 3; lvl++) {
    await page.waitForFunction(() => (window as any).__fog.state().stateT > 0.7);
    await tap(page);
    await waitState(page, 'play');
    // a restless fan: random arrows until the level ends
    const keys = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];
    let held: string | null = null;
    while ((await st(page)).state === 'play') {
      if (held) await page.keyboard.up(held);
      held = keys[(i * 7 + lvl * 3 + Math.floor(Math.random() * 4)) % 4];
      await page.keyboard.down(held);
      await page.waitForTimeout(40);
    }
    if (held) await page.keyboard.up(held);
    await waitState(page, 'result');
    await page.waitForFunction(() => (window as any).__fog.state().stateT > 2.3);
    await tap(page);
    if (lvl < 2) await waitState(page, 'intro');
  }
  await waitState(page, 'final');
  await page.waitForFunction(() => (window as any).__fog.state().stateT > 1.3);
  await tap(page);
  await waitState(page, 'initials');
  for (let k = 0; k < 3; k++) { await tap(page, 'ArrowUp'); await tap(page, 'ArrowRight'); }
  await waitState(page, 'board');
}

test('booth loop: clean reset across sessions, no leaks', async ({ page }) => {
  test.setTimeout(SESSIONS * 60000 + 60000);
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto('/');
  await waitState(page, 'attract', 30000);
  await page.evaluate(s => (window as any).__fog.setSpeed(s), SPEED);
  const cdp = await page.context().newCDPSession(page);
  const heap = async () => { await cdp.send('HeapProfiler.collectGarbage'); return (await cdp.send('Runtime.getHeapUsage')).usedSize; };
  const t0 = Date.now();
  let h1 = 0; const samples: number[] = [];
  for (let i = 0; i < SESSIONS; i++) {
    await playSession(page, i);
    if (i === 1) h1 = await heap();
    if (i % 10 === 9) samples.push(await heap());
  }
  await waitState(page, 'attract');
  const h2 = await heap();
  const s = await st(page);
  const report = { sessions: s.sessions, seconds: Math.round((Date.now() - t0) / 1000), heap_after_2: h1, heap_end: h2, heap_samples: samples, errors };
  console.log('SOAK ' + JSON.stringify(report));
  expect(errors).toEqual([]);
  expect(s.sessions).toBe(SESSIONS);
  if (SESSIONS >= 10) expect(h2).toBeLessThan(h1 * 1.5 + 2e6);
});

test('a fan who walks away: the booth returns to attract by itself', async ({ page }) => {
  await page.goto('/');
  await waitState(page, 'attract', 30000);
  await page.evaluate(() => (window as any).__fog.setSpeed(20));
  await tap(page);
  await waitState(page, 'intro');
  await waitState(page, 'play', 30000);       // the intro starts the level by itself
  await waitState(page, 'result', 60000);     // the level ends on time or on sight
  await waitState(page, 'attract', 60000);    // nobody presses anything
});
