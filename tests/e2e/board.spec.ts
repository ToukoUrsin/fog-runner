// The second monitor: the game on one page, /board on another, the same server between them.
// A run signed in the game shows on the board within 2 s, pushed by the server (Server-Sent Events).
// Runs against the test build (npm run build:test); the board exposes __board there.
import { test, expect, Page } from '@playwright/test';
import { existsSync } from 'node:fs';

const INITIALS = 'DCB';   // not what booth.spec.ts signs, so this run is told apart on a shared server

async function st(page: Page) { return page.evaluate(() => (window as any).__fog.state()); }
async function waitState(page: Page, s: string, ms = 120000) {
  await page.waitForFunction(x => (window as any).__fog?.state().state === x, s, { timeout: ms });
}
async function tap(page: Page, key = 'ArrowRight') { await page.keyboard.down(key); await page.keyboard.up(key); }
// presses within 150 ms of another are one chord (presses.ts CHORD_MS): a new press waits this long
const APART_MS = 200;

// three levels holding one arrow, then the final screen, which moves on to initials by itself; the clock runs fast
async function playToInitials(page: Page) {
  await waitState(page, 'attract', 30000);
  await page.evaluate(() => (window as any).__fog.setSpeed(30));
  await tap(page);
  for (let lvl = 0; lvl < 3; lvl++) {
    await waitState(page, 'intro');
    await page.waitForFunction(() => (window as any).__fog.state().stateT > 0.7);
    await page.waitForTimeout(APART_MS);       // not part of the press that left the result
    await tap(page);
    await waitState(page, 'play');
    await page.keyboard.down('ArrowRight');
    await waitState(page, 'result');
    await page.keyboard.up('ArrowRight');
    await page.waitForFunction(() => (window as any).__fog.state().stateT > 2.3);
    await tap(page);
  }
  await waitState(page, 'initials');
  await page.evaluate(() => (window as any).__fog.setSpeed(1));   // the 30 s signing window in real time
}
// A + 3 = D, A + 2 = C, A + 1 = B; the third right signs (after the screen's first 0.5 s, which ignores presses)
async function sign(page: Page) {
  await page.waitForFunction(() => (window as any).__fog.state().stateT > 0.55);
  for (let k = 0; k < 3; k++) {
    for (let u = 0; u < 3 - k; u++) await tap(page, 'ArrowUp');   // the same key again: quick taps all count
    await page.waitForTimeout(APART_MS);
    await tap(page, 'ArrowRight');
    await page.waitForTimeout(APART_MS);
  }
}

test.describe('second-monitor board', () => {
  test.skip(!existsSync('web/dist-test/data/index.json'), 'no level data in the test build');

  test('a run signed in the game appears on /board within 2 s', async ({ context }) => {
    const errors: string[] = [];
    const game = await context.newPage();
    const board = await context.newPage();
    for (const p of [game, board]) p.on('pageerror', e => errors.push(String(e)));

    await board.goto('/board');
    await board.waitForFunction(() => (window as any).__board?.live() === true, null, { timeout: 10000 });

    await game.goto('/');
    await game.bringToFront();                  // the board takes its pushes in the background, like a second screen
    await playToInitials(game);
    const score: number = (await st(game)).score;
    await sign(game);
    const signedAt = Date.now();
    await waitState(game, 'board', 1000);       // the game answers the last press on its next frame

    await board.waitForFunction(
      ([ini, sc]) => (window as any).__board.rows().some((e: any) => e.initials === ini && e.score === sc),
      [INITIALS, score] as const,
      { timeout: 2000, polling: 50 },           // interval polling: animation frames are throttled in a background page
    );
    expect(Date.now() - signedAt).toBeLessThan(2000);
    expect(await board.evaluate(() => (window as any).__board.fresh())).toContain(`${INITIALS} ${score}`);
    expect(errors).toEqual([]);
  });
});
