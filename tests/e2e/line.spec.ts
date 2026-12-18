// Task 36: the line calls the level on their phones. /board shows a QR code and the short address of /call beside the
// live chase, with the split and after the level how many called it; the fan's result screen says "The line called
// it: 7 of 10" only when a phone called. The workers' games share the one test server, which follows one game's calls
// at a time, so these tests answer api/where and api/calls themselves (page.route): the board takes a fixed booth
// address, the game a fixed split for its own level. The last test plays the whole thing for real in three browser
// contexts (the game, /board, a phone at 390x844 on /call) against a server of its own, which follows only that game.
// Task 39.2: the QR code opens /call?b=CODE; a phone with no code or a stale one is asked for it; on the hosted server
// (PAIRING=game) two games get two codes and a phone's call counts for its own game only.
// Runs against the test build (npm run build:test); the board exposes __board there, the game __fog, the phone __call.
import { test, expect, Page, Browser, BrowserContext } from '@playwright/test';
import { existsSync } from 'node:fs';
import { spawn, ChildProcess } from 'node:child_process';

const BOOTH = { host: '192.168.1.20', port: 8090, code: 'WXYZ' };
const CALL_URL = 'http://192.168.1.20:8090/call?b=WXYZ';
const CODED_CALL = /^http:\/\/192\.168\.1\.20:8090\/call\?b=([A-HJ-NP-Z]{4})$/;

async function waitState(page: Page, s: string, ms = 120000) {
  await page.waitForFunction(x => (window as any).__fog?.state().state === x, s, { timeout: ms, polling: 100 });
}
async function tap(page: Page, key = 'ArrowRight') { await page.keyboard.down(key); await page.keyboard.up(key); }
const overlap = (a: number[], b: number[]) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
const onCanvas = (b: number[]) => b[0] >= 0 && b[1] >= 0 && b[2] <= 1920 && b[3] <= 1080;
const line = (board: Page) => board.evaluate(() => (window as any).__board.line());
const result = (game: Page) => game.evaluate(() => (window as any).__fog.result());

// the game's level 1 played to its result, holding Right at 30x; the result then runs in real time (Task 37: at 30x
// its 20 s wait for a press, session.ts RESULT_WAIT_S, is under a second, and the screen is gone before it is read)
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
  await game.evaluate(() => (window as any).__fog.setSpeed(1));
  await game.keyboard.up('ArrowRight');
}
// api/calls?game= answers with this level's split, settled with right of made + caught calls
async function answerCalls(game: Page, made: number, caught: number, right: number) {
  await game.route('**/api/calls?game=*', async route => {
    const r = await game.evaluate(() => { const f = (window as any).__fog; return { id: f.run()?.L.id ?? '', level: f.state().level }; });
    const split = { b: 'WXYZ', run: 1, level: r.level, levels: 3, id: r.id, data: 'data/', goal: '', open: false, made, caught, outcome: 'made', right };
    await route.fulfill({ json: { b: 'WXYZ', line: split } });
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
    // opened at 127.0.0.1: the QR code takes the address phones reach the booth at, with the booth server's code
    await board.waitForFunction(u => (window as any).__board.line().url === u, CALL_URL, { timeout: 5000 });
    expect((await line(board)).code).toBe('WXYZ');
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
    // the code under the QR code is the one the QR code opens (the shared test server's own, once it follows this game)
    const shown = await line(board);
    expect(shown.url).toMatch(CODED_CALL);
    expect(CODED_CALL.exec(shown.url)![1]).toBe(shown.code);

    // the panel, the board and the chase never overlap and all stay on the canvas
    const boxes = await board.evaluate(() => (window as any).__board.boxes());
    for (const [a, b] of [[boxes.line, boxes.board], [boxes.line, boxes.chase], [boxes.board, boxes.chase]]) expect(overlap(a, b)).toBe(false);
    expect([boxes.line, boxes.board, boxes.chase].every(onCanvas)).toBe(true);
    // the invitation, or the split when this game's level is the one the server's calls follow
    expect((await line(board)).words).toMatch(/^(Call MADE IT or CAUGHT before GO|Line says: \d+ MADE IT · \d+ CAUGHT)$/);
    expect(errors).toEqual([]);
  });

  // Task 43.2: a /board on a phone upright (390 px wide) drew the wide canvas at a fifth of its size, the QR code and
  // the chase too small to use; it now draws a tall canvas: the line's panel on top, the board, the chase under it
  test('/board at 390x844 keeps the QR code, smaller, above the board, with the chase under the board', async ({ context }) => {
    const errors: string[] = [];
    const board = await context.newPage();
    const game = await context.newPage();
    for (const p of [game, board]) p.on('pageerror', e => errors.push(String(e)));
    await board.setViewportSize({ width: 390, height: 844 });
    await board.route('**/api/where', route => route.fulfill({ json: BOOTH }));
    await board.goto('/board');
    await board.waitForFunction(() => (window as any).__board?.live() === true, null, { timeout: 10000 });
    await game.goto('/');
    await game.bringToFront();
    await waitState(game, 'attract', 30000);
    const src = await game.evaluate(() => (window as any).__fog.liveSrc());
    await board.evaluate(s => (window as any).__board.follow(s), src);
    await tap(game);
    await waitState(game, 'intro');
    await board.waitForFunction(() => (window as any).__board.line().shown === true, null, { timeout: 3000, polling: 50 });

    const boxes = await board.evaluate(() => (window as any).__board.boxes());
    expect(boxes.frame).toEqual([1080, 1920]);
    const inFrame = (b: number[]) => b[0] >= 0 && b[1] >= 0 && b[2] <= boxes.frame[0] && b[3] <= boxes.frame[1];
    expect([boxes.line, boxes.qr, boxes.board, boxes.chase].every(inFrame)).toBe(true);
    for (const [a, b] of [[boxes.line, boxes.board], [boxes.line, boxes.chase], [boxes.board, boxes.chase]]) expect(overlap(a, b)).toBe(false);
    // top to bottom: the QR code in the line's panel, the board, the chase
    expect(boxes.qr[1]).toBeGreaterThanOrEqual(boxes.line[1]);
    expect(boxes.qr[3]).toBeLessThanOrEqual(boxes.line[3]);
    expect(boxes.line[3]).toBeLessThanOrEqual(boxes.board[1]);
    expect(boxes.board[3]).toBeLessThanOrEqual(boxes.chase[1]);
    // the canvas fills the phone's width; the QR code stays scannable there: at least 70 CSS px, 1.5 px a module
    const canvas = (await board.locator('#c').boundingBox())!;
    expect(Math.abs(canvas.width - 390)).toBeLessThanOrEqual(1);
    const cssPerUnit = canvas.width / boxes.frame[0];
    const side = (boxes.qr[2] - boxes.qr[0]) * cssPerUnit;
    expect(side).toBeGreaterThanOrEqual(70);
    expect(side / ((await line(board)).qr + 8)).toBeGreaterThanOrEqual(1.5);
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

// ---------- three contexts on a server of their own ----------
type Booth = { url: string; port: number; stop: () => void };
// server.mjs on a free port, serving the test build, scores in memory (no DATA_DIR), started as playwright.config's
// webServer starts the suite's: plain node with only the variables it reads. Task 37: it was given the worker's whole
// environment (NODE_OPTIONS with Playwright's own loader hooks among it, which can take over the server's web/src/*.ts
// imports meant for Node's type stripping) and never got to listen; a server still not up says why within 20 s
const BOOTH_START_MS = 20000;
// pairing: PAIRING and BOOTH_CODE (Task 39.2)
function startBooth(pairing: NodeJS.ProcessEnv): Promise<Booth> {
  const env: NodeJS.ProcessEnv = { PATH: process.env.PATH, PORT: '0', WEB_ROOT: 'web/dist-test', ...pairing };
  const child: ChildProcess = spawn(process.execPath, ['server/server.mjs'], { cwd: process.cwd(), env, stdio: ['ignore', 'pipe', 'pipe'] });
  return new Promise((resolve, reject) => {
    let out = '', err = '';
    const late = setTimeout(() => { child.kill(); reject(new Error(`server not up in ${BOOTH_START_MS} ms: ${out}${err}`)); }, BOOTH_START_MS);
    child.stdout!.on('data', (d: Buffer) => {
      out += d.toString();
      const m = /fog-runner on (\d+)/.exec(out);
      if (!m) return;
      clearTimeout(late);
      resolve({ url: `http://127.0.0.1:${m[1]}`, port: Number(m[1]), stop: () => child.kill() });
    });
    child.stderr!.on('data', (d: Buffer) => { err += d.toString(); });
    child.once('exit', code => { clearTimeout(late); reject(new Error(`server exited early (${code}): ${err}`)); });
  });
}
// the flat view with the speed guard off, as the flat project's own pages have it
function boothContext(browser: Browser, url: string, size: { width: number; height: number }, phone = false): Promise<BrowserContext> {
  const localStorage = [{ name: 'fog-view', value: 'flat' }, { name: 'fog-guard', value: 'off' }];
  return browser.newContext({ baseURL: url, viewport: size, isMobile: phone, hasTouch: phone, storageState: { cookies: [], origins: [{ origin: url, localStorage }] } });
}
const phoneText = (phone: Page, id: string) => phone.locator(`#${id}`).innerText();
const callView = (phone: Page) => phone.evaluate(() => (window as any).__call.view());

test.describe('the line calls a real chase', () => {
  test.skip(!existsSync('web/dist-test/data/index.json'), 'no level data in the test build');
  let booth: Booth;
  test.beforeAll(async () => { booth = await startBooth({ PAIRING: 'booth', BOOTH_CODE: 'WXYZ' }); });
  test.afterAll(() => booth?.stop());

  test('a phone at 390x844 calls level 1, /board shows the split, the result says how the line called it', async ({ browser }) => {
    const contexts = await Promise.all([
      boothContext(browser, booth.url, { width: 1920, height: 1080 }),
      boothContext(browser, booth.url, { width: 1920, height: 1080 }),
      boothContext(browser, booth.url, { width: 390, height: 844 }, true),
    ]);
    try {
      const [game, board, phone] = await Promise.all(contexts.map(c => c.newPage()));
      const errors: string[] = [];
      for (const p of [game, board, phone]) p.on('pageerror', e => errors.push(String(e)));

      // /board at 127.0.0.1 puts the address phones reach the booth at in its QR code; this machine may have no network
      // address, so it is told the server's own port on 127.0.0.1, and the phone opens exactly what the QR code holds
      await board.route('**/api/where', async route => {
        const real = await (await route.fetch()).json();
        await route.fulfill({ json: { ...real, host: '127.0.0.1', port: booth.port } });
      });
      await board.goto('/board');
      await board.waitForFunction(() => (window as any).__board?.live() === true, null, { timeout: 10000 });
      await board.waitForFunction(u => (window as any).__board.line().url === u, `${booth.url}/call?b=WXYZ`, { timeout: 5000 });

      // a phone that typed the address is asked for the code; a wrong one is refused, the booth's is taken
      await phone.goto('/call');
      await expect(phone.locator('#head')).toHaveText('BOOTH CODE');
      await expect(phone.locator('#code')).toBeVisible();
      await expect(phone.locator('#ask')).toBeHidden();
      await phone.locator('#code-in').fill('abcd');
      await phone.locator('#join').tap();
      await expect(phone.locator('#note')).toHaveText(/not on the big screen/, { timeout: 5000 });
      await expect(phone.locator('#code')).toBeVisible();
      // Task 43.3: nothing typed (in the box, or in the address) is asked for the four letters, not told it is wrong
      await phone.locator('#code-in').fill('');
      await phone.locator('#join').tap();
      await expect(phone.locator('#note')).toHaveText('');
      await expect(phone.locator('#line')).toHaveText(/four letters under the QR code on the big screen/);
      await phone.goto('/call?b=');
      await expect(phone.locator('#head')).toHaveText('BOOTH CODE');
      await expect(phone.locator('#note')).toHaveText('');
      await phone.locator('#code-in').fill('wxyz');
      await phone.locator('#join').tap();
      await expect(phone.locator('#head')).toHaveText('NEXT CHASE', { timeout: 5000 });
      expect(new URL(phone.url()).search).toBe('?b=WXYZ');

      // the QR code's address opens straight on the booth's calls
      await phone.goto((await line(board)).url);
      await expect(phone.locator('#head')).toHaveText('NEXT CHASE');
      await expect(phone.locator('#code')).toBeHidden();
      await expect(phone.locator('#ask')).toBeHidden();

      // level 1's intro, its clock held so the line has time to call
      await game.goto('/');
      await waitState(game, 'attract', 30000);
      await tap(game);
      await waitState(game, 'intro');
      await game.evaluate(() => (window as any).__fog.manual(true));
      await board.waitForFunction(() => (window as any).__board.line().shown === true, null, { timeout: 5000, polling: 50 });
      expect((await line(board)).words).toBe('Call MADE IT or CAUGHT before GO');

      // the phone: the level now starting, its intro line, and two thumb-sized buttons on the one screen
      await expect(phone.locator('#ask')).toBeVisible({ timeout: 5000 });
      await expect(phone.locator('#head')).toHaveText('LEVEL 1 OF 3');
      await phone.waitForFunction(() => (window as any).__call.intro() !== '', null, { timeout: 5000 });
      expect(await phoneText(phone, 'line')).toBe(await phone.evaluate(() => (window as any).__call.intro()));
      for (const id of ['made', 'caught']) {
        const b = (await phone.locator(`#${id}`).boundingBox())!;
        expect(b.height).toBeGreaterThanOrEqual(100);
        expect(b.x >= 0 && b.y >= 0 && b.x + b.width <= 390 && b.y + b.height <= 844).toBe(true);
      }
      await phone.locator('#made').tap();
      await expect(phone.locator('#note')).toHaveText('Your call: MADE IT');
      await expect(phone.locator('#ask')).toBeHidden();
      await board.waitForFunction(() => (window as any).__board.line().words === 'Line says: 1 MADE IT · 0 CAUGHT', null, { timeout: 5000, polling: 50 });

      // Task 41.4: calls stay open 8 s into play (Task 56.6), then close (another phone is turned away); at 30x those 8 s
      // pass in under a second
      await game.evaluate(() => (window as any).__fog.manual(false));
      await waitState(game, 'play', 10000);
      await game.evaluate(() => (window as any).__fog.setSpeed(30));
      await game.waitForFunction(() => { const r = (window as any).__fog.run(); return !!r && (r.t >= 8.2 || !!r.outcome); }, null, { timeout: 10000, polling: 50 });
      await phone.waitForFunction(() => (window as any).__call.view().line?.open === false, null, { timeout: 5000, polling: 50 });
      const run = (await callView(phone)).line.run;
      const late = await phone.request.post('/api/calls', { data: { b: 'WXYZ', phone: 'latephone0001', run, level: 0, call: 'caught' } });
      expect(late.status()).toBe(409);
      expect((await late.json()).error).toBe('closed');

      // played to its result at 30x, then the result screen held at the wall clock while it is read
      await game.keyboard.down('ArrowRight');
      await waitState(game, 'result');
      await game.evaluate(() => (window as any).__fog.setSpeed(1));
      await game.keyboard.up('ArrowRight');

      await phone.waitForFunction(() => (window as any).__call.view().line?.outcome != null, null, { timeout: 5000 });
      const right = (await callView(phone)).line.outcome === 'made' ? 1 : 0;
      const called = `The line called it: ${right} of 1`;
      await expect(phone.locator('#note')).toHaveText(right ? 'You called it right!' : 'Not this time: you called MADE IT.');
      await expect(phone.locator('#tally')).toHaveText(`Right calls this session: ${right}`);
      await board.waitForFunction(w => (window as any).__board.line().words === w, called, { timeout: 5000, polling: 50 });
      await game.waitForFunction(() => (window as any).__fog.result()?.called != null, null, { timeout: 5000, polling: 100 });
      expect((await result(game)).called).toBe(called);
      expect(errors).toEqual([]);
    } finally {
      await Promise.all(contexts.map(c => c.close()));
    }
  });

  // Task 50.4: calls stay open from the intro card until 8 s after GO (Task 56.6, was 3 s); a phone tapping 5.5 s into
  // level 1's play is counted (level 1 has no sight near its start in its first 6 s, so the runner is still out)
  test('a phone call made 5.5 s after GO is counted', async ({ browser }) => {
    const contexts = await Promise.all([
      boothContext(browser, booth.url, { width: 1920, height: 1080 }),
      boothContext(browser, booth.url, { width: 1920, height: 1080 }),
      boothContext(browser, booth.url, { width: 390, height: 844 }, true),
    ]);
    try {
      const [game, board, phone] = await Promise.all(contexts.map(c => c.newPage()));
      const errors: string[] = [];
      for (const p of [game, board, phone]) p.on('pageerror', e => errors.push(String(e)));
      await board.goto('/board');
      await board.waitForFunction(() => (window as any).__board?.live() === true, null, { timeout: 10000 });
      await phone.goto('/call?b=WXYZ');

      await game.goto('/');
      await waitState(game, 'attract', 30000);
      await tap(game);
      await waitState(game, 'play', 15000);
      // the clock held, then stepped to 5.5 s after GO (60 frames a second); the game still tells the server it plays
      await game.evaluate(() => (window as any).__fog.manual(true));
      const t = await game.evaluate(() => {
        const f = (window as any).__fog;
        f.tick(Math.max(0, Math.ceil((5.5 - f.run().t) * 60)));
        return f.run().t;
      });
      expect(t).toBeGreaterThanOrEqual(5.5);
      expect(t).toBeLessThan(6);
      expect(await game.evaluate(() => (window as any).__fog.run().outcome)).toBeNull();

      await phone.waitForFunction(() => (window as any).__call.view().line?.open === true, null, { timeout: 5000, polling: 50 });
      await expect(phone.locator('#ask')).toBeVisible({ timeout: 5000 });
      await phone.locator('#caught').tap();
      await expect(phone.locator('#note')).toHaveText('Your call: CAUGHT');
      await phone.waitForFunction(() => (window as any).__call.view().line?.caught === 1, null, { timeout: 5000, polling: 50 });
      await board.waitForFunction(() => (window as any).__board.line().words === 'Line says: 0 MADE IT · 1 CAUGHT', null, { timeout: 5000, polling: 50 });
      expect(await game.evaluate(() => (window as any).__fog.run().t)).toBe(t);
      expect(errors).toEqual([]);
    } finally {
      await Promise.all(contexts.map(c => c.close()));
    }
  });

  // Task 56.5: in level 1's call window the phone's live map was drawn over MADE IT and hid CAUGHT; the calls now sit
  // whole above the map, and the middle of each button is the button
  for (const size of [{ width: 390, height: 844 }, { width: 360, height: 640 }]) {
    test(`/call at ${size.width}x${size.height} in play keeps MADE IT and CAUGHT whole above the live map`, async ({ browser }) => {
      const contexts = await Promise.all([
        boothContext(browser, booth.url, { width: 1920, height: 1080 }),
        boothContext(browser, booth.url, size, true),
      ]);
      try {
        const [game, phone] = await Promise.all(contexts.map(c => c.newPage()));
        const errors: string[] = [];
        for (const p of [game, phone]) p.on('pageerror', e => errors.push(String(e)));
        await phone.goto('/call?b=WXYZ');
        await game.goto('/');
        await waitState(game, 'attract', 30000);
        await tap(game);
        await waitState(game, 'play', 15000);
        await game.evaluate(() => (window as any).__fog.manual(true));

        await expect(phone.locator('#ask')).toBeVisible({ timeout: 5000 });
        await expect(phone.locator('#ping')).toBeVisible({ timeout: 5000 });
        await phone.waitForFunction(() => (window as any).__call.intro() !== '', null, { timeout: 5000 });
        const map = (await phone.locator('#map').boundingBox())!;
        expect(map.width).toBeGreaterThanOrEqual(150);
        expect(map.y + map.height).toBeLessThanOrEqual(size.height);
        for (const id of ['made', 'caught']) {
          const b = (await phone.locator(`#${id}`).boundingBox())!;
          expect(b.height).toBeGreaterThanOrEqual(64);
          expect(b.x >= 0 && b.y >= 0 && b.x + b.width <= size.width && b.y + b.height <= size.height).toBe(true);
          expect(b.y + b.height).toBeLessThanOrEqual(map.y);
          const hit = await phone.evaluate(([x, y]) => document.elementFromPoint(x, y)?.id, [b.x + b.width / 2, b.y + b.height / 2]);
          expect(hit).toBe(id);
        }
        await phone.locator('#caught').tap();
        await expect(phone.locator('#note')).toHaveText('Your call: CAUGHT');
        expect(errors).toEqual([]);
      } finally {
        await Promise.all(contexts.map(c => c.close()));
      }
    });
  }

  // Task 39.1: while level 1 plays (its clock held, the game still telling the server it plays), the phone shows the
  // live map; a tap on its middle rings there on the fan's screen and /board, a second tap waits its 4 s, and the
  // result says how many times the line pinged
  test('a phone taps the live map in play: the game and /board ring the spot, the result counts the pings', async ({ browser }) => {
    const contexts = await Promise.all([
      boothContext(browser, booth.url, { width: 1920, height: 1080 }),
      boothContext(browser, booth.url, { width: 1920, height: 1080 }),
      boothContext(browser, booth.url, { width: 390, height: 844 }, true),
    ]);
    try {
      const [game, board, phone] = await Promise.all(contexts.map(c => c.newPage()));
      const errors: string[] = [];
      for (const p of [game, board, phone]) p.on('pageerror', e => errors.push(String(e)));
      await board.goto('/board');
      await board.waitForFunction(() => (window as any).__board?.live() === true, null, { timeout: 10000 });
      await phone.goto('/call?b=WXYZ');
      await expect(phone.locator('#ping')).toBeHidden();

      await game.goto('/');
      await waitState(game, 'attract', 30000);
      await tap(game);
      await waitState(game, 'play', 15000);
      await game.evaluate(() => (window as any).__fog.manual(true));

      await expect(phone.locator('#ping')).toBeVisible({ timeout: 5000 });
      await expect(phone.locator('#ping-note')).toHaveText('Tap the map to ping the danger');
      const box = (await phone.locator('#map').boundingBox())!;
      expect(box.width).toBeGreaterThanOrEqual(300);
      expect(box.x >= 0 && box.x + box.width <= 390).toBe(true);
      await phone.locator('#map').tap({ position: { x: box.width / 2, y: box.height / 2 } });
      await expect(phone.locator('#ping-note')).toHaveText(/^Pinged! Next ping in [1-4] s$/, { timeout: 3000 });

      // the ring shows for 2 s: each screen is looked at within that
      const near = (p: number[]) => Math.abs(p[0] - 7500) < 300 && Math.abs(p[1] - 7500) < 300;
      const seen = (page: Page, hook: string) => page.waitForFunction(h => (window as any)[h].pings().length === 1, hook, { timeout: 1800, polling: 50 });
      await Promise.all([seen(game, '__fog'), seen(board, '__board')]);
      expect(near((await game.evaluate(() => (window as any).__fog.pings()))[0])).toBe(true);
      expect(near((await board.evaluate(() => (window as any).__board.pings()))[0])).toBe(true);
      await phone.waitForFunction(() => (window as any).__call.pings().rings === 1, null, { timeout: 1800, polling: 50 });

      // a second tap within 4 s is held back on the phone; nothing more rings
      await phone.locator('#map').tap({ position: { x: box.width / 4, y: box.height / 4 } });
      await expect(phone.locator('#ping-note')).toHaveText(/^Pinged! Next ping in [1-4] s$/);
      await game.waitForTimeout(2500);
      expect(await game.evaluate(() => (window as any).__fog.pings())).toEqual([]);

      // played to its result at 30x: the map leaves the phone, the result counts the one ping
      await game.evaluate(() => { const f = (window as any).__fog; f.manual(false); f.setSpeed(30); });
      await game.keyboard.down('ArrowRight');
      await waitState(game, 'result');
      await game.evaluate(() => (window as any).__fog.setSpeed(1));
      await game.keyboard.up('ArrowRight');
      await expect(phone.locator('#ping')).toBeHidden({ timeout: 5000 });
      await game.waitForFunction(() => (window as any).__fog.result()?.pinged != null, null, { timeout: 5000, polling: 100 });
      expect((await result(game)).pinged).toBe('The line pinged 1 time');
      expect(errors).toEqual([]);
    } finally {
      await Promise.all(contexts.map(c => c.close()));
    }
  });

  // Task 46.3: the line changes the run. A ping on an enemy shows that enemy's real path for the next 3 s on the fan's
  // screen and /board; a ping on the runner rings around it and never covers the light.
  test("a ping on an enemy shows its path ahead on the game and /board; a ping on the runner never covers it", async ({ browser }) => {
    const contexts = await Promise.all([0, 1].map(() => boothContext(browser, booth.url, { width: 1920, height: 1080 })));
    try {
      const [game, board] = await Promise.all(contexts.map(c => c.newPage()));
      const errors: string[] = [];
      for (const p of [game, board]) p.on('pageerror', e => errors.push(String(e)));
      await board.goto('/board');
      await board.waitForFunction(() => (window as any).__board?.live() === true, null, { timeout: 10000 });
      await game.goto('/');
      await waitState(game, 'attract', 30000);
      await tap(game);
      await waitState(game, 'play', 15000);
      await game.evaluate(() => (window as any).__fog.manual(true));
      await board.waitForFunction(() => (window as any).__board.chase()?.phase === 'play', null, { timeout: 5000, polling: 50 });

      const spots = await game.evaluate(() => {
        const r = (window as any).__fog.run();
        const e = r.enemies.find((a: any) => a.tr.isAlive(r.t) && !Number.isNaN(a.tr.at(r.t)[0]));
        return { enemy: e && { name: e.name, at: e.tr.at(r.t) }, runner: [r.x, r.y] };
      });
      expect(spots.enemy, 'an enemy alive as level 1 plays').toBeTruthy();
      const ping = async (phone: string, [x, y]: number[]) => {
        const { run, level } = await (await game.request.get('/api/pings?b=WXYZ')).json();
        const r = await game.request.post('/api/pings', { data: { b: 'WXYZ', phone, run, level, x, y } });
        expect(r.status()).toBe(200);
      };
      expect(await game.evaluate(() => (window as any).__fog.marked())).toEqual([]);
      await ping('markphone0001', spots.enemy!.at);
      await game.waitForFunction(n => (window as any).__fog.marked().includes(n), spots.enemy!.name, { timeout: 2000, polling: 50 });
      await board.waitForFunction(() => (window as any).__board.chase()?.tails >= 1, null, { timeout: 2000, polling: 50 });

      await ping('markphone0002', spots.runner);
      await game.waitForFunction(() => (window as any).__fog.pings().length === 2, null, { timeout: 1800, polling: 50 });
      expect(await game.evaluate(() => (window as any).__fog.lightCovered()), 'the rings leave the light as it was').toBe(0);

      // marked for 5 s of play from the ping (Task 61.2), then the tail is the short one again; the clock is the test's
      // (manual), so play is stepped: still marked 4 s on, gone once the 5 s are over
      expect(await game.evaluate(() => (window as any).__fog.step(4 * 60)), 'still playing 4 s after the ping').toBe('play');
      expect(await game.evaluate(() => (window as any).__fog.marked()), 'marked 4 s after the ping').toContain(spots.enemy!.name);
      await game.evaluate(() => (window as any).__fog.step(75));
      expect(await game.evaluate(() => (window as any).__fog.marked()), 'unmarked 5 s after the ping').toEqual([]);
      await board.waitForFunction(() => (window as any).__board.chase()?.tails === 0, null, { timeout: 2000, polling: 50 });
      expect(errors).toEqual([]);
    } finally {
      await Promise.all(contexts.map(c => c.close()));
    }
  });
});

test.describe('the hosted server pairs each game with its own code', () => {
  test.skip(!existsSync('web/dist-test/data/index.json'), 'no level data in the test build');
  let hosted: Booth;
  test.beforeAll(async () => { hosted = await startBooth({ PAIRING: 'game' }); });
  test.afterAll(() => hosted?.stop());

  // a visitor's game and its /board, the board following that game, the game held on level 1's intro
  async function visitor(browser: Browser, errors: string[]) {
    const contexts = await Promise.all([0, 1].map(() => boothContext(browser, hosted.url, { width: 1920, height: 1080 })));
    const [game, board] = await Promise.all(contexts.map(c => c.newPage()));
    for (const p of [game, board]) p.on('pageerror', e => errors.push(String(e)));
    await board.route('**/api/where', route => route.fulfill({ json: { host: '127.0.0.1', port: hosted.port, code: null } }));
    await board.goto('/board');
    await board.waitForFunction(() => (window as any).__board?.live() === true, null, { timeout: 10000 });
    await game.goto('/');
    await waitState(game, 'attract', 30000);
    await board.evaluate(s => (window as any).__board.follow(s), await game.evaluate(() => (window as any).__fog.liveSrc()));
    await tap(game);
    await waitState(game, 'intro');
    await game.evaluate(() => (window as any).__fog.manual(true));
    await board.waitForFunction(() => { const l = (window as any).__board.line(); return l.shown && l.code; }, null, { timeout: 5000, polling: 50 });
    return { contexts, board };
  }

  test('two visitors get two codes, and a phone calls only the game whose QR code it scanned', async ({ browser }) => {
    const errors: string[] = [];
    const a = await visitor(browser, errors), b = await visitor(browser, errors);
    const phoneContext = await boothContext(browser, hosted.url, { width: 390, height: 844 }, true);
    try {
      const [la, lb] = [await line(a.board), await line(b.board)];
      expect(la.code).toMatch(/^[A-HJ-NP-Z]{4}$/);
      expect(lb.code).toMatch(/^[A-HJ-NP-Z]{4}$/);
      expect(la.code).not.toBe(lb.code);
      expect(la.url).toBe(`${hosted.url}/call?b=${la.code}`);
      expect(lb.url).toBe(`${hosted.url}/call?b=${lb.code}`);

      const phone = await phoneContext.newPage();
      phone.on('pageerror', e => errors.push(String(e)));
      await phone.goto(la.url);
      await expect(phone.locator('#ask')).toBeVisible({ timeout: 5000 });
      await expect(phone.locator('#head')).toHaveText('LEVEL 1 OF 3');
      await phone.locator('#made').tap();
      await expect(phone.locator('#note')).toHaveText('Your call: MADE IT');
      await a.board.waitForFunction(() => (window as any).__board.line().words === 'Line says: 1 MADE IT · 0 CAUGHT', null, { timeout: 5000, polling: 50 });
      // the other visitor's board still invites its own line: the call did not count there
      await b.board.waitForTimeout(1500);
      expect((await line(b.board)).words).toBe('Call MADE IT or CAUGHT before GO');
      expect(errors).toEqual([]);
    } finally {
      await Promise.all([...a.contexts, ...b.contexts, phoneContext].map(c => c.close()));
    }
  });

  // Task 41.4: a /board opened away from the game window shows no stranger's chase: it asks for the code the game's
  // intro card prints (a stale /board?b= is dropped), and once typed shows that game's chase and code
  test('a /board in another browser asks for the code on the intro card, then shows that game only', async ({ browser }) => {
    const errors: string[] = [];
    const a = await visitor(browser, errors);
    const elsewhere = await boothContext(browser, hosted.url, { width: 1920, height: 1080 });
    try {
      const board = await elsewhere.newPage();
      board.on('pageerror', e => errors.push(String(e)));
      await board.route('**/api/where', route => route.fulfill({ json: { host: '127.0.0.1', port: hosted.port, code: null } }));
      await board.goto('/board?b=QQQQ');
      await board.waitForFunction(() => (window as any).__board?.live() === true, null, { timeout: 10000 });
      await board.waitForFunction(() => (window as any).__board.asking() === true, null, { timeout: 5000, polling: 50 });
      await board.waitForTimeout(1000);
      expect(await board.evaluate(() => (window as any).__board.chase())).toBeNull();
      expect((await line(board)).url, 'Task 61.5: while it asks, /call with no code').toBe(`${hosted.url}/call`);

      const game = a.contexts[0].pages()[0];
      await game.waitForFunction(() => (window as any).__fog.code() !== null, null, { timeout: 5000, polling: 100 });
      const code: string = await game.evaluate(() => (window as any).__fog.code());
      expect(code).toBe((await line(a.board)).code);
      await board.keyboard.type(code.toLowerCase());
      await board.waitForFunction(() => (window as any).__board.chase()?.phase === 'intro', null, { timeout: 5000, polling: 50 });
      expect(await board.evaluate(() => (window as any).__board.asking())).toBe(false);
      expect(new URL(board.url()).search).toBe(`?b=${code}`);
      await board.waitForFunction(c => (window as any).__board.line().code === c, code, { timeout: 5000, polling: 50 });
      expect((await line(board)).url).toBe(`${hosted.url}/call?b=${code}`);
      expect(errors).toEqual([]);
    } finally {
      await Promise.all([...a.contexts, elsewhere].map(c => c.close()));
    }
  });

  // Task 61.5: "A fresh /board on the hosted site, with no game in that browser, showed a stranger's live chase." A
  // /board opened cold (no code, another browser) while two games play shows today's board and "SCAN TO WATCH A RUN"
  // (the QR code of /call with no code) beside it, no chase, until a code is typed
  test('a /board opened cold shows no stranger\'s chase, only the board and SCAN TO WATCH A RUN', async ({ browser }) => {
    const errors: string[] = [];
    const a = await visitor(browser, errors), b = await visitor(browser, errors);
    const elsewhere = await boothContext(browser, hosted.url, { width: 1920, height: 1080 });
    try {
      const board = await elsewhere.newPage();
      board.on('pageerror', e => errors.push(String(e)));
      await board.route('**/api/where', async route => {
        const real = await (await route.fetch()).json();
        await route.fulfill({ json: { ...real, host: '127.0.0.1', port: hosted.port } });
      });
      await board.goto('/board');
      await board.waitForFunction(() => (window as any).__board?.live() === true, null, { timeout: 10000 });
      await board.waitForFunction(() => (window as any).__board.scan() !== null, null, { timeout: 5000, polling: 50 });
      await board.waitForTimeout(2000);   // both games keep sending meanwhile
      const cold = await board.evaluate(() => {
        const f = (window as any).__board;
        return { asking: f.asking(), chase: f.chase(), scan: f.scan(), line: f.line(), boxes: f.boxes() };
      });
      expect(cold.asking).toBe(true);
      expect(cold.chase, 'no stranger\'s chase').toBeNull();
      expect(cold.line.shown).toBe(false);
      expect(cold.scan.url, 'the QR code opens /call with no code').toBe(`${hosted.url}/call`);
      const [x0, y0, x1, y1] = cold.scan.box, [bx0, by0, bx1, by1] = cold.boxes.board;
      expect(x1 <= 1920 && y1 <= 1080 && x0 >= 0 && y0 >= 0, 'the scan panel is on the canvas').toBe(true);
      expect(x0 >= bx1 || x1 <= bx0 || y0 >= by1 || y1 <= by0, 'the scan panel does not cover the board').toBe(true);

      // typing a game's code shows that game, and its own QR code instead
      const other = (await line(a.board)).code;
      expect(other).not.toBe((await line(b.board)).code);
      await board.keyboard.type(other.toLowerCase());
      await board.waitForFunction(c => { const l = (window as any).__board.line(); return l.shown && l.code === c; }, other, { timeout: 5000, polling: 50 });
      expect(await board.evaluate(() => (window as any).__board.scan())).toBeNull();
      expect(errors).toEqual([]);
    } finally {
      await Promise.all([...a.contexts, ...b.contexts, elsewhere].map(c => c.close()));
    }
  });
});
