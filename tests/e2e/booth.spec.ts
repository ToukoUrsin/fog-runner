// The booth loop in a real browser: attract -> 3 levels -> score -> initials -> board -> attract, again and again.
// Runs against the test build (npm run build:test), whose clock can run faster; the public build has no hooks.
import { test, expect, Page } from '@playwright/test';
import { existsSync } from 'node:fs';

const SESSIONS = +(process.env.SOAK_SESSIONS || 3);
const SPEED = +(process.env.SOAK_SPEED || 30);

async function st(page: Page) { return page.evaluate(() => (window as any).__fog.state()); }
async function waitState(page: Page, s: string, ms = 120000) {
  await page.waitForFunction(x => (window as any).__fog?.state().state === x, s, { timeout: ms });
}
async function tap(page: Page, key = 'ArrowRight') { await page.keyboard.down(key); await page.keyboard.up(key); }
// staff combo: hold Shift, press R twice, optionally keep the second R held
async function operatorCombo(page: Page, holdMs = 0) {
  await page.keyboard.down('Shift');
  await page.keyboard.press('KeyR');
  await page.keyboard.down('KeyR');
  if (holdMs) await page.waitForTimeout(holdMs);
  await page.keyboard.up('KeyR');
  await page.keyboard.up('Shift');
}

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

test.describe('operator keys', () => {
  test.skip(!existsSync('web/dist-test/data/index.json'), 'no level data in the test build');

  test('Shift+R twice returns to attract from any screen', async ({ page }) => {
    await page.goto('/');
    await waitState(page, 'attract', 30000);
    await tap(page);
    await waitState(page, 'intro');
    await page.keyboard.down('Shift');
    await page.keyboard.press('KeyR');          // a single press does nothing
    await page.keyboard.up('Shift');
    await page.waitForTimeout(1100);            // longer than the double-press window
    expect((await st(page)).state).toBe('intro');
    await page.waitForFunction(() => (window as any).__fog.state().stateT > 0.7);
    await tap(page);
    await waitState(page, 'play');
    await operatorCombo(page);
    await waitState(page, 'attract', 2000);
    expect((await st(page)).notice).toBe('Back to attract');
  });

  test("held for three seconds on attract clears today's board on this device only", async ({ page }) => {
    const writes: string[] = [];
    page.on('request', r => { if (r.url().includes('/api/scores') && r.method() !== 'GET') writes.push(r.method()); });
    await page.goto('/');
    await waitState(page, 'attract', 30000);
    const todayKey = await page.evaluate(() => {
      const k = 'fog-board-' + new Date().toISOString().slice(0, 10);
      localStorage.setItem(k, JSON.stringify([{ initials: 'ZZZ', score: 1234 }]));
      localStorage.setItem('fog-board-2000-01-01', JSON.stringify([{ initials: 'OLD', score: 1 }]));
      return k;
    });
    const stored = (k: string) => page.evaluate(x => localStorage.getItem(x), k);

    await operatorCombo(page, 1000);            // let go too early: nothing is cleared
    await page.waitForTimeout(2500);
    expect(await stored(todayKey)).not.toBeNull();

    await operatorCombo(page, 3400);
    expect(await stored(todayKey)).toBeNull();
    expect(await stored('fog-board-2000-01-01')).not.toBeNull();
    const s = await st(page);
    expect(s.state).toBe('attract');
    expect(s.notice).toContain('cleared');
    expect(writes).toEqual([]);                 // the server board is never cleared from the browser
  });
});
