// Task 28.5: the live chase on the second monitor. The game on one page, /board on another page of the same browser
// context (the booth laptop's two screens): while a level is on (intro, play, result) /board shows it beside today's
// board, from the game's own state sent over a BroadcastChannel ten times a second; otherwise the board alone.
// Task 35.4: the game also posts each message to the server, which sends it on to every /board over its event stream,
// so /board in another browser (its own context) shows the chase too. The workers' games share the one test server:
// each test's board follows its own game only (__board.follow).
// Runs against the test build (npm run build:test); the board exposes __board there, the game __fog.
import { test, expect, Page } from '@playwright/test';
import { existsSync } from 'node:fs';

async function waitState(page: Page, s: string, ms = 120000) {
  await page.waitForFunction(x => (window as any).__fog?.state().state === x, s, { timeout: ms, polling: 100 });
}
async function waitStateT(page: Page, t: number) {
  await page.waitForFunction(x => (window as any).__fog.state().stateT > x, t, { polling: 50 });
}
async function tap(page: Page, key = 'ArrowRight') { await page.keyboard.down(key); await page.keyboard.up(key); }
// presses within 150 ms of another are one chord (presses.ts CHORD_MS): a new press waits this long
const APART_MS = 200;

// the board's live chase and its message count (polled on an interval: the board is the page in the background)
const chase = (board: Page) => board.evaluate(() => (window as any).__board.chase());
const heard = (board: Page): Promise<number> => board.evaluate(() => (window as any).__board.heard());
async function waitChase(board: Page, phase: string | null, level?: number) {
  await board.waitForFunction(
    ([p, l]) => {
      const c = (window as any).__board.chase();
      return p === null ? c === null : c?.phase === p && (l === undefined || c.level === l);
    },
    [phase, level] as const,
    { timeout: 2000, polling: 50 },
  );
}
async function follow(board: Page, game: Page) {
  const src = await game.evaluate(() => (window as any).__fog.liveSrc());
  await board.evaluate(s => (window as any).__board.follow(s), src);
}
const overlap = (a: number[], b: number[]) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
const onCanvas = (b: number[]) => b[0] >= 0 && b[1] >= 0 && b[2] <= 1920 && b[3] <= 1080;

// from the intro's own press to the result, holding Right; the clock at 30x once the rate is measured
async function startLevel(game: Page) {
  await waitState(game, 'intro');
  await waitStateT(game, 0.7);
  await game.waitForTimeout(APART_MS);          // not part of the press that left the result
  await tap(game);
  await waitState(game, 'play');
}
async function leaveResult(game: Page) {
  await waitStateT(game, 2.3);
  await tap(game);
}

test.describe('the live chase on the second monitor', () => {
  test.skip(!existsSync('web/dist-test/data/index.json'), 'no level data in the test build');

  test('/board shows the run the game plays, ten times a second, and the board alone otherwise', async ({ context }) => {
    const errors: string[] = [];
    const board = await context.newPage();
    const game = await context.newPage();
    for (const p of [game, board]) p.on('pageerror', e => errors.push(String(e)));

    await board.goto('/board');
    await board.waitForFunction(() => !!(window as any).__board);
    await game.goto('/');
    await game.bringToFront();                  // the board takes the messages in the background, like a second screen
    await waitState(game, 'attract', 30000);
    await follow(board, game);

    // attract: no run, nothing sent, the board alone in the middle
    await game.waitForTimeout(1000);
    expect(await chase(board)).toBeNull();
    expect(await heard(board)).toBe(0);
    const alone = await board.evaluate(() => (window as any).__board.boxes().board);
    expect((alone[0] + alone[2]) / 2).toBeCloseTo(960, 0);

    // level 1's intro shows on the board within 2 s
    await tap(game);
    await waitState(game, 'intro');
    await waitChase(board, 'intro', 0);

    // play: the board follows the game's runner, ten messages a second
    await startLevel(game);
    await game.keyboard.down('ArrowRight');
    const h0 = await heard(board);
    await game.waitForTimeout(2000);
    const h1 = await heard(board);
    expect(h1 - h0).toBeGreaterThanOrEqual(15);
    expect(h1 - h0).toBeLessThanOrEqual(22);

    const ours = await game.evaluate(() => { const r = (window as any).__fog.run(); return { id: r.L.id, x: r.x, y: r.y, ended: !!r.outcome }; });
    const shown = await chase(board);
    expect(shown.id).toBe(ours.id);
    expect(shown.level).toBe(0);
    expect(shown.clock).toMatch(/^\d+:\d\d$/);
    expect(shown.enemies).toBeGreaterThan(0);
    if (!ours.ended) expect(Math.hypot(shown.runner[0] - ours.x, shown.runner[1] - ours.y)).toBeLessThan(250);
    await board.waitForFunction(() => (window as any).__board.chase()?.map === true, null, { timeout: 10000, polling: 100 });

    // the board moves aside: the chase and the board never overlap and both stay on the canvas
    const boxes = await board.evaluate(() => (window as any).__board.boxes());
    expect(overlap(boxes.board, boxes.chase)).toBe(false);
    expect(onCanvas(boxes.board) && onCanvas(boxes.chase)).toBe(true);

    // the result: the board shows the verdict, not the goal line
    await game.evaluate(() => (window as any).__fog.setSpeed(30));
    await waitState(game, 'result');
    await game.keyboard.up('ArrowRight');
    await waitChase(board, 'result', 0);
    expect((await chase(board)).verdict).not.toMatch(/^Reach /);

    // levels 2 and 3 follow on the board
    for (const lvl of [1, 2]) {
      await leaveResult(game);
      await waitState(game, 'intro');
      await waitChase(board, 'intro', lvl);
      await startLevel(game);
      await game.keyboard.down('ArrowRight');
      await waitState(game, 'result');
      await game.keyboard.up('ArrowRight');
      await waitChase(board, 'result', lvl);
    }

    // no run playing (the final screens): the board alone again, back in the middle
    await leaveResult(game);
    await game.waitForFunction(() => !['intro', 'play', 'result'].includes((window as any).__fog.state().state), null, { polling: 100 });
    await waitChase(board, null);
    const after = await board.evaluate(() => (window as any).__board.boxes().board);
    expect(after).toEqual(alone);
    expect(errors).toEqual([]);
  });

  test('/board goes back to the board alone when the game window closes mid-run', async ({ context }) => {
    const board = await context.newPage();
    const game = await context.newPage();
    await board.goto('/board');
    await board.waitForFunction(() => !!(window as any).__board);
    await game.goto('/');
    await game.bringToFront();
    await waitState(game, 'attract', 30000);
    await follow(board, game);
    await tap(game);
    await startLevel(game);
    await waitChase(board, 'play', 0);
    await game.close();
    await waitChase(board, null);
  });

  test('/board in another browser shows the chase through the server', async ({ browser, context }) => {
    const elsewhere = await browser.newContext({ viewport: { width: 1920, height: 1080 } });   // no BroadcastChannel reaches it
    try {
      const errors: string[] = [];
      const board = await elsewhere.newPage();
      const game = await context.newPage();
      for (const p of [game, board]) p.on('pageerror', e => errors.push(String(e)));
      await board.goto('/board');
      await board.waitForFunction(() => (window as any).__board?.live() === true, null, { timeout: 10000 });
      await game.goto('/');
      await waitState(game, 'attract', 30000);
      await follow(board, game);

      await tap(game);
      await waitState(game, 'intro');
      await waitChase(board, 'intro', 0);

      await startLevel(game);
      await game.keyboard.down('ArrowRight');
      await waitChase(board, 'play', 0);
      const h0 = await heard(board);
      await game.waitForTimeout(2000);
      const h1 = await heard(board);
      expect(h1 - h0).toBeGreaterThanOrEqual(14);
      expect(h1 - h0).toBeLessThanOrEqual(22);
      const ours = await game.evaluate(() => { const r = (window as any).__fog.run(); return { id: r.L.id, x: r.x, y: r.y, ended: !!r.outcome }; });
      const shown = await chase(board);
      expect(shown.id).toBe(ours.id);
      expect(shown.enemies).toBeGreaterThan(0);
      if (!ours.ended) expect(Math.hypot(shown.runner[0] - ours.x, shown.runner[1] - ours.y)).toBeLessThan(300);
      await board.waitForFunction(() => (window as any).__board.chase()?.map === true, null, { timeout: 10000, polling: 100 });

      await game.evaluate(() => (window as any).__fog.setSpeed(30));
      await waitState(game, 'result');
      await game.keyboard.up('ArrowRight');
      await waitChase(board, 'result', 0);

      // the game window closes: the board alone again
      await game.close();
      await waitChase(board, null);
      expect(errors).toEqual([]);
    } finally {
      await elsewhere.close();
    }
  });
});
