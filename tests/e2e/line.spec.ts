// Task 36: the line calls the level on their phones. /board shows a QR code and the short address of /call beside the
// live chase, with the split and after the level how many called it; the fan's result screen says "The line called
// it: 7 of 10" only when a phone called. The workers' games share the one test server, which follows one game's calls
// at a time, so these tests answer api/where and api/calls themselves (page.route): the board takes a fixed booth
// address, the game a fixed split for its own level.
// Runs against the test build (npm run build:test); the board exposes __board there, the game __fog.
import { test, expect, Page } from '@playwright/test';
import { existsSync } from 'node:fs';

const BOOTH = { host: '192.168.1.20', port: 8090 };
const CALL_URL = 'http://192.168.1.20:8090/call';

async function waitState(page: Page, s: string, ms = 120000) {
  await page.waitForFunction(x => (window as any).__fog?.state().state === x, s, { timeout: ms, polling: 100 });
}
async function tap(page: Page, key = 'ArrowRight') { await page.keyboard.down(key); await page.keyboard.up(key); }
const overlap = (a: number[], b: number[]) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
const onCanvas = (b: number[]) => b[0] >= 0 && b[1] >= 0 && b[2] <= 1920 && b[3] <= 1080;
const line = (board: Page) => board.evaluate(() => (window as any).__board.line());
const result = (game: Page) => game.evaluate(() => (window as any).__fog.result());

// the game's level 1 played to its result, holding Right at 30x
async function playLevel1(game: Page) {
  await tap(game);
  await waitState(game, 'intro');
  await game.waitForFunction(() => (window as any).__fog.state().stateT > 0.7, null, { polling: 50 });
  await game.waitForTimeout(200);
  await tap(game);
  await waitState(game, 'play');
  await game.evaluate(() => (window as any).__fog.setSpeed(30));
  await game.keyboard.down('ArrowRight');
  await waitState(game, 'result');
  await game.keyboard.up('ArrowRight');
}
// api/calls?game= answers with this level's split, settled with right of made + caught calls
async function answerCalls(game: Page, made: number, caught: number, right: number) {
  await game.route('**/api/calls?game=*', async route => {
    const r = await game.evaluate(() => { const f = (window as any).__fog; return { id: f.run()?.L.id ?? '', level: f.state().level }; });
    const split = { run: 1, level: r.level, levels: 3, id: r.id, data: 'data/', goal: '', open: false, made, caught, outcome: 'made', right };
    await route.fulfill({ json: { line: split } });
  });
}

test.describe("the line's calls", () => {
  test.skip(!existsSync('web/dist-test/data/index.json'), 'no level data in the test build');

  test('/board shows the QR code and short address of /call beside the chase, at the booth address', async ({ context }) => {
    const errors: string[] = [];
    const board = await context.newPage();
    const game = await context.newPage();
    for (const p of [game, board]) p.on('pageerror', e => errors.push(String(e)));
    await board.route('**/api/where', route => route.fulfill({ json: BOOTH }));
    await board.goto('/board');
    await board.waitForFunction(() => (window as any).__board?.live() === true, null, { timeout: 10000 });
    // opened at 127.0.0.1: the QR code takes the address phones reach the booth at
    await board.waitForFunction(u => (window as any).__board.line().url === u, CALL_URL, { timeout: 5000 });
    expect((await line(board)).qr).toBeGreaterThanOrEqual(21);

    // no chase: no line panel, the board alone
    expect((await line(board)).shown).toBe(false);
    expect(await board.evaluate(() => (window as any).__board.boxes().line)).toBeNull();

    await game.goto('/');
    await game.bringToFront();
    await waitState(game, 'attract', 30000);
    const src = await game.evaluate(() => (window as any).__fog.liveSrc());
    await board.evaluate(s => (window as any).__board.follow(s), src);
    await tap(game);
    await waitState(game, 'intro');
    await board.waitForFunction(() => (window as any).__board.line().shown === true, null, { timeout: 3000, polling: 50 });

    // the panel, the board and the chase never overlap and all stay on the canvas
    const boxes = await board.evaluate(() => (window as any).__board.boxes());
    for (const [a, b] of [[boxes.line, boxes.board], [boxes.line, boxes.chase], [boxes.board, boxes.chase]]) expect(overlap(a, b)).toBe(false);
    expect([boxes.line, boxes.board, boxes.chase].every(onCanvas)).toBe(true);
    // the invitation, or the split when this game's level is the one the server's calls follow
    expect((await line(board)).words).toMatch(/^(Call MADE IT or CAUGHT before GO|Line says: \d+ MADE IT · \d+ CAUGHT)$/);
    expect(errors).toEqual([]);
  });

  test('the result screen says how many in the line called it, under the panel', async ({ page }) => {
    await answerCalls(page, 7, 3, 7);
    await page.goto('/');
    await waitState(page, 'attract', 30000);
    await playLevel1(page);
    await page.waitForFunction(() => (window as any).__fog.result()?.called != null, null, { timeout: 5000, polling: 100 });
    const r = await result(page);
    expect(r.called).toBe('The line called it: 7 of 10');
    // its own panel under the result panel, on the canvas, clear of the line tags
    expect(r.calledBox[1]).toBeGreaterThan(r.box[3]);
    expect(onCanvas(r.calledBox)).toBe(true);
    for (const t of r.tags) expect(overlap(t.box, r.calledBox)).toBe(false);
  });

  test('the result screen says nothing of the line when no phone called', async ({ page }) => {
    await answerCalls(page, 0, 0, 0);
    await page.goto('/');
    await waitState(page, 'attract', 30000);
    await playLevel1(page);
    await page.waitForTimeout(2500);   // two asks of the server
    const r = await result(page);
    expect(r.called).toBeNull();
    expect(r.calledBox).toBeNull();
  });
});
