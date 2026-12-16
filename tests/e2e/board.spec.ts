// The second monitor: the game on one page, /board on another, the same server between them.
// A run signed in the game shows on the board within 2 s, pushed by the server (Server-Sent Events).
// A run the server lost (a restart) is posted again when /board or the game loads, and stored once.
// Runs against the test build (npm run build:test); the board exposes __board there.
import { test, expect, Page, APIRequestContext, Request } from '@playwright/test';
import { existsSync } from 'node:fs';

// not what booth.spec.ts signs, so these runs are told apart on a shared server; [ups per letter] signs them
const INITIALS = 'DCB';
const DCB = [3, 2, 1];
const LOST = 'EDC';
const EDC = [4, 3, 2];
const LATE = 'HGF';
const HGF = [7, 6, 5];
const RESUMED = 'FED';
const FED = [5, 4, 3];
// a row as __board.rows() gives it: at is the server's time of the sign
type Row = { initials: string; score: number; at?: number };
type Shown = { state: string; stateT: number; level: number; counting: boolean; asking: boolean; score: number };

async function st(page: Page) { return page.evaluate(() => (window as any).__fog.state()); }
async function waitState(page: Page, s: string, ms = 120000) {
  // polled every 100 ms, not on animation frames: a long run at 30x on a loaded machine can starve the page's frames
  await page.waitForFunction(x => (window as any).__fog?.state().state === x, s, { timeout: ms, polling: 100 });
}
async function tap(page: Page, key = 'ArrowRight') { await page.keyboard.down(key); await page.keyboard.up(key); }
// presses within 150 ms of another are one chord (presses.ts CHORD_MS): a new press waits this long
const APART_MS = 200;

// the game answers presses on its next frame: wait two frames so every key already sent has been acted on
async function settle(page: Page) {
  await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
}

// Three levels as a fan plays them, then the final screen, which moves on to the initials by itself; the clock runs
// fast. Driven by the screen the game shows (at 30x a screen can pass inside one frame): each intro waits for its own
// press (level 1's starts the level, a later one's starts the countdown), play holds Right, and the result waits for
// a press, ignoring those in its first 0.8 s (session.ts RESULT_DEAF_S); a level with no input asks "Still playing?",
// which the fan answers as a real one would (unanswered, it frees the booth after 10 s, a third of a second at 30x).
const SESSION_ON = ['intro', 'play', 'result'];
const LEVELS_OVER = ['final', 'initials'];
async function playToInitials(page: Page) {
  await waitState(page, 'attract', 30000);
  await page.evaluate(() => (window as any).__fog.setSpeed(30));
  await tap(page);
  await page.waitForFunction(on => on.includes((window as any).__fog?.state().state), SESSION_ON, { timeout: 30000, polling: 100 });
  await playUntil(page, s => LEVELS_OVER.includes(s.state));
  await waitState(page, 'initials');
  await page.evaluate(() => (window as any).__fog.setSpeed(1));   // the 30 s signing window in real time
}
// plays on from the screen shown, as a fan does, until stop holds for the screen shown
async function playUntil(page: Page, stop: (s: Shown) => boolean) {
  let holding = false;
  for (let s: Shown = await st(page); !stop(s); s = await st(page)) {
    expect(SESSION_ON, 'the session is still on').toContain(s.state);
    if (s.state === 'play' && !holding) { await page.keyboard.down('ArrowRight'); holding = true; }
    else if (s.state !== 'play' && holding) { await page.keyboard.up('ArrowRight'); holding = false; }
    else if (wantsPress(s)) { await tap(page); await settle(page); await page.waitForTimeout(APART_MS); }
    else await page.waitForTimeout(10);
  }
  if (holding) await page.keyboard.up('ArrowRight');
}
// an intro not yet counting down (level 1's counts from the start, and a press starts it at once), past the moment a
// press meant for the screen before still lands; a result asking "Still playing?", or past its first 0.8 s
function wantsPress(s: { state: string; stateT: number; level: number; counting: boolean; asking: boolean }) {
  if (s.state === 'intro') return s.stateT > 0.7 && (s.level === 0 || !s.counting);
  return s.state === 'result' && (s.asking || s.stateT > 1);
}
// A + 3 = D, A + 2 = C, A + 1 = B; the third right signs (after the screen's first 0.5 s, which ignores presses)
async function sign(page: Page, ups: number[]) {
  await page.waitForFunction(() => (window as any).__fog.state().stateT > 0.55);
  for (let k = 0; k < 3; k++) {
    for (let u = 0; u < ups[k]; u++) await tap(page, 'ArrowUp');   // the same key again: quick taps all count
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
    await sign(game, DCB);
    const signedAt = Date.now();
    await waitState(game, 'board', 1000);       // the game answers the last press on its next frame

    await board.waitForFunction(
      ([ini, sc]) => (window as any).__board.rows().some((e: any) => e.initials === ini && e.score === sc),
      [INITIALS, score] as const,
      { timeout: 2000, polling: 50 },           // interval polling: animation frames are throttled in a background page
    );
    expect(Date.now() - signedAt).toBeLessThan(2000);
    expect(await board.evaluate(() => (window as any).__board.fresh())).toContain(`${INITIALS} ${score}`);
    // Task 35.2: still highlighted when someone looks at the board a while later, as on the game's TODAY'S BOARD
    await board.waitForTimeout(9000);
    expect(await board.evaluate(() => (window as any).__board.fresh())).toContain(`${INITIALS} ${score}`);
    expect(errors).toEqual([]);
  });

  // Task 35.2: "/board does not highlight the newest row after a sign". A board opened after the sign, in a browser of
  // its own, highlights the run just signed: the row the game shows in gold on TODAY'S BOARD.
  test('a /board opened after the sign highlights the row just signed', async ({ context, browser }) => {
    const errors: string[] = [];
    const game = await context.newPage();
    game.on('pageerror', e => errors.push(String(e)));
    await game.goto('/');
    await playToInitials(game);
    const score: number = (await st(game)).score;
    await sign(game, HGF);
    await waitState(game, 'board', 5000);
    const gold: string[] = await game.evaluate(() => (window as any).__fog.boardList());
    expect(gold.some(r => r === `${LATE} ${score}`), 'on the game\'s board').toBe(true);

    const other = await browser.newContext();
    try {
      const board = await other.newPage();
      board.on('pageerror', e => errors.push(String(e)));
      await board.goto('/board');
      await board.waitForFunction(() => (window as any).__board?.live() === true, null, { timeout: 10000 });
      // Task 37: this browser signed nothing, so the row just signed is the newest the board shows; on the suite's
      // shared server another worker's run may be signed after this one, and is then the right row to highlight
      await board.waitForFunction(() => (window as any).__board.fresh() !== null, null, { timeout: 5000, polling: 50 });
      const { rows, fresh } = await board.evaluate(() => ({ rows: (window as any).__board.rows(), fresh: (window as any).__board.fresh() }));
      const newest = (rows as Row[]).reduce((a, b) => ((b.at ?? 0) > (a.at ?? 0) ? b : a));
      expect(fresh).toBe(`${newest.initials} ${newest.score} ${newest.at}`);
      const mine = (rows as Row[]).filter(r => r.initials === LATE && r.score === score);
      expect(mine.length).toBe(1);
      expect(newest.at!).toBeGreaterThanOrEqual(mine[0].at!);
    } finally {
      await other.close();
    }
    expect(errors).toEqual([]);
  });
});

// Task 24: "the hosted board lost my signed run within minutes (the server restarted)". The game's POST is answered
// 200 by the test and never reaches the server, which is what a server that stored the run and then restarted without
// its volume looks like to the device.
const isScores = (url: URL) => url.pathname === '/api/scores';
const isPost = (r: Request) => r.method() === 'POST' && isScores(new URL(r.url()));
// which of these run ids the server stores today (the board itself shows only the top 10 of a shared server)
async function serverHolds(request: APIRequestContext, ids: string[]): Promise<string[]> {
  return (await (await request.get(`/api/scores?have=${ids.join(',')}`)).json()).have;
}
// the runs this device signed today, as the game keeps them (scores.ts)
async function signedHere(page: Page): Promise<{ id: string; initials: string }[]> {
  return page.evaluate(() => JSON.parse(localStorage.getItem('fog-signed-' + new Date().toISOString().slice(0, 10)) || '[]'));
}
// loads the page and waits for its ask about this device's signed runs (GET /api/scores?have=) and what follows it
async function loadAndAsk(page: Page, url: string) {
  const asked = page.waitForResponse(r => isScores(new URL(r.url())) && new URL(r.url()).searchParams.has('have'), { timeout: 30000 });
  await page.goto(url);
  await asked;
  await page.waitForTimeout(1000);
}

test.describe('a signed run survives a server restart', () => {
  test.skip(!existsSync('web/dist-test/data/index.json'), 'no level data in the test build');

  test('/board posts again a run the server lost, it is stored once, and later loads post nothing', async ({ context, request }) => {
    const errors: string[] = [];
    const game = await context.newPage();
    game.on('pageerror', e => errors.push(String(e)));
    let swallowed = 0;
    await game.route(isScores, route => {
      if (route.request().method() !== 'POST') return route.continue();
      swallowed++;
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, rank: 1, score: 0 }) });
    });
    await game.goto('/');
    await playToInitials(game);
    await sign(game, EDC);
    await waitState(game, 'board', 5000);
    expect(swallowed).toBe(1);
    const signed = await signedHere(game);
    expect(signed.map(r => r.initials)).toEqual([LOST]);
    const ids = signed.map(r => r.id);
    expect(await serverHolds(request, ids)).toEqual([]);
    await game.unroute(isScores);

    const posts: string[] = [];
    context.on('request', r => { if (isPost(r)) posts.push(r.url()); });
    const board = await context.newPage();
    board.on('pageerror', e => errors.push(String(e)));
    await loadAndAsk(board, '/board');
    await expect.poll(() => serverHolds(request, ids), { timeout: 10000 }).toEqual(ids);
    expect(posts.length).toBe(1);

    await loadAndAsk(board, '/board');
    await loadAndAsk(game, '/');
    expect(posts.length).toBe(1);
    expect(await serverHolds(request, ids)).toEqual(ids);
    expect(errors).toEqual([]);
  });
});

// Task 46.5: "Reloading during the level 2 intro drops the run." A reload resumes the run at the level it was on, with
// the score so far, and the server's replay accepts the signed run at the score the game showed.
test.describe('a reload during a run', () => {
  test.skip(!existsSync('web/dist-test/data/index.json'), 'no level data in the test build');

  test('resumes at the level it was on with the score so far, and the server accepts the run', async ({ page, request }) => {
    const errors: string[] = [];
    page.on('pageerror', e => errors.push(String(e)));
    await page.goto('/');
    await waitState(page, 'attract', 30000);
    await page.evaluate(() => (window as any).__fog.setSpeed(30));
    await tap(page);
    await page.waitForFunction(on => on.includes((window as any).__fog?.state().state), SESSION_ON, { timeout: 30000, polling: 100 });
    await playUntil(page, s => s.state === 'intro' && s.level === 1);
    const before: Shown = await st(page);
    const kept = await page.evaluate(() => JSON.parse(sessionStorage.getItem('fog-run') ?? 'null'));
    expect(kept?.inputs?.length, 'level 1 is kept for the reload').toBe(1);

    await page.reload();
    await waitState(page, 'intro', 30000);
    const after: Shown = await st(page);
    expect([after.level, after.score], 'level 2, with level 1 scored').toEqual([1, before.score]);

    await page.evaluate(() => (window as any).__fog.setSpeed(30));
    await playUntil(page, s => LEVELS_OVER.includes(s.state));
    await waitState(page, 'initials');
    await page.evaluate(() => (window as any).__fog.setSpeed(1));
    const score: number = (await st(page)).score;
    const posted = page.waitForRequest(isPost, { timeout: 30000 });
    const answered = page.waitForResponse(r => isPost(r.request()), { timeout: 30000 });
    await sign(page, FED);
    const run = (await posted).postDataJSON();
    expect(run.inputs.length, 'one input per level of the session').toBe(3);
    expect(run.inputs[0], 'the level played before the reload').toBe(kept.inputs[0]);
    expect(run.levels).toEqual(kept.ids);
    expect((await answered).status(), 'the server replays the run').toBe(200);
    // Task 47.1: sw.js controls the page, and Playwright got no body for the page's own POST (res.json() hung), so
    // the server is asked again with the same run: stored once by its id, it answers with the score it replayed
    const again = await request.post('/api/scores', { data: run });
    expect(again.status()).toBe(200);
    expect((await again.json()).score, "the server's replay scores what the game showed").toBe(score);
    // a run the server rejects (the level before the reload left out) is answered, not left hanging
    const cut = await request.post('/api/scores', { data: { ...run, inputs: run.inputs.slice(1) }, timeout: 10000 });
    expect(cut.status(), 'a run without its first level is refused').toBe(400);
    expect((await signedHere(page)).map(r => r.initials)).toContain(RESUMED);

    await waitState(page, 'board', 5000);   // signed: a reload now starts fresh
    await page.reload();
    await waitState(page, 'attract', 30000);
    await page.waitForTimeout(500);
    expect((await st(page)).state, 'a signed run is not resumed').toBe('attract');
    expect(errors).toEqual([]);
  });

  // Task 59.6: "Reload (F5) during a level restarts that level from its intro and keeps the score." and "A fresh page
  // load picks up the previous visitor's unfinished run."
  test('a reload in play comes back at the same moment of the level, not its intro', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', e => errors.push(String(e)));
    await toPlay(page);
    const before = await moment(page);
    expect(before.t, 'the light has played a while').toBeGreaterThan(0.3);

    await page.reload();
    expect(await firstScreen(page), 'the reload comes back in play').toBe('play');
    const after = await moment(page);
    expect([after.id, after.level, after.score]).toEqual([before.id, before.level, before.score]);
    expect(after.t, 'the level clock goes on from where it was').toBeGreaterThanOrEqual(before.t);
    expect(after.t - before.t, 'not from the start of the level').toBeLessThan(1);
    expect([after.x, after.y], 'the light where it was (no arrow held since)').toEqual([before.x, before.y]);
    expect(errors).toEqual([]);
  });

  test('a new page load in the same tab, however soon, starts at attract', async ({ page }) => {
    await toPlay(page);
    await page.goto('about:blank');
    await page.goto('/');
    await expectAttract(page);
  });

  test('a reload more than 20 s after the page left starts at attract', async ({ page }) => {
    await toPlay(page);
    // the page left 21 s ago, as the kept run says when the reload reads it
    await page.addInitScript(() => {
      const v = JSON.parse(sessionStorage.getItem('fog-run') ?? 'null');
      if (v?.left) sessionStorage.setItem('fog-run', JSON.stringify({ ...v, left: v.left - 21000 }));
    });
    await page.reload();
    await expectAttract(page);
  });
});

// level 1 in play, the light moved right for half a second, then the clock frozen (__fog.manual)
async function toPlay(page: Page) {
  await page.goto('/');
  await waitState(page, 'attract', 30000);
  await tap(page);
  await page.waitForFunction(() => (window as any).__fog.state().state === 'intro' && (window as any).__fog.state().stateT > 0.7, null, { timeout: 30000 });
  await tap(page);
  await waitState(page, 'play', 5000);
  await page.keyboard.down('ArrowRight');
  await page.waitForTimeout(500);
  await page.evaluate(() => (window as any).__fog.manual(true));
  await page.keyboard.up('ArrowRight');
}
// the level in play and the light's moment in it
async function moment(page: Page) {
  return page.evaluate(() => {
    const f = (window as any).__fog, r = f.run(), s = f.state();
    return { id: r.L.id as string, level: s.level as number, score: s.score as number, t: r.t as number, x: r.x as number, y: r.y as number };
  });
}
// the first session screen a reloaded page shows, its clock frozen there (__fog.manual)
async function firstScreen(page: Page): Promise<string> {
  const h = await page.waitForFunction(on => {
    const f = (window as any).__fog, s = f?.state().state;
    if (!on.includes(s)) return false;
    f.manual(true);
    return s;
  }, SESSION_ON, { timeout: 30000, polling: 'raf' });
  return (await h.jsonValue()) as string;
}
async function expectAttract(page: Page) {
  await waitState(page, 'attract', 30000);
  await page.waitForTimeout(1500);
  expect((await st(page)).state, 'no run is resumed').toBe('attract');
  expect(await page.evaluate(() => sessionStorage.getItem('fog-run')), 'the old run is dropped').toBeNull();
}
