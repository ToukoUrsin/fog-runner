// The booth loop in a real browser: attract -> 3 levels -> score -> initials -> board -> attract, again and again.
// Runs against the test build (npm run build:test), whose clock can run faster; the public build has no hooks.
import { test, expect, Page } from '@playwright/test';
import { existsSync, readFileSync } from 'node:fs';
import { runnerBlob } from './runner-blob';
import { lineCover, Box, Seg } from '../../web/src/labels';

// 20 sessions in the flat view (about 7 s each at 30x); the slab project keeps 3, as one session there takes about
// 28 s under software WebGL and 20 would pass the soak's 6 minutes
const SOAK_MS = 6 * 60000;
const sessionsFor = (project: string) => +(process.env.SOAK_SESSIONS || (project === 'slab' ? 3 : 20));
const SPEED = +(process.env.SOAK_SPEED || 30);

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
// staff combo: hold Shift, press R twice, optionally keep the second R held
async function operatorCombo(page: Page, holdMs = 0) {
  await page.keyboard.down('Shift');
  await page.keyboard.press('KeyR');
  await page.keyboard.down('KeyR');
  if (holdMs) await page.waitForTimeout(holdMs);
  await page.keyboard.up('KeyR');
  await page.keyboard.up('Shift');
}

// attract -> three levels, played with the keys, up to the final screen. Driven by the screen the game shows, not by
// a count of levels: at 30x one frame is up to 7.5 s of game time, so an arrow can land on the frame after a screen
// moved on by itself (result -> intro -> play) and start the next level early, as a real press at that moment would.
// The final screen waits 6 s of game time for a press, only two slow frames at 30x (software WebGL in the slab view),
// so a poll may never see it: the session's levels are over once the final or the initials screen shows.
// The intro (3 s) can also end inside one such frame, and the level after it before an arrow lands: that level had no
// input during play, so the game asks "Still playing?", and the fan answers it as a real one would.
const ARROWS = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];
const LEVELS_OVER = ['final', 'initials'];
const SESSION_ON = ['intro', 'play', 'result'];
async function playLevels(page: Page, i: number) {
  await waitState(page, 'attract');
  await tap(page);
  await page.waitForFunction(on => on.includes((window as any).__fog?.state().state), SESSION_ON, { timeout: 120000 });
  for (let s = await st(page); !LEVELS_OVER.includes(s.state); s = await st(page)) {
    expect(SESSION_ON, 'the session is still on').toContain(s.state);
    if (s.state === 'intro' && s.stateT > 0.7) { await tap(page); await settle(page); }
    else if (s.state === 'play') await restless(page, ARROWS[(i * 7 + s.level * 3 + Math.floor(Math.random() * 4)) % 4]);
    else if (s.state === 'result' && s.asking) { await tap(page); await settle(page); }   // yes, still playing
    else if (s.state === 'result' && s.stateT > 2.3) { await tap(page); await settle(page); }
    else await page.waitForTimeout(10);
  }
}
// a restless fan: one random arrow held for 40 ms
async function restless(page: Page, key: string) {
  await page.keyboard.down(key);
  await page.waitForTimeout(40);
  await page.keyboard.up(key);
}

async function playSession(page: Page, i: number) {
  await playLevels(page, i);
  await waitState(page, 'initials');           // the final screen moves on by itself
  await sign(page);
}
// the initials screen ignores presses for its first 0.5 s (session.ts INITIALS_DEAF_S)
async function initialsHear(page: Page) {
  await page.waitForFunction(() => { const s = (window as any).__fog.state(); return s.state !== 'initials' || s.stateT > 0.55; });
}
// one letter up, then next, until the run is signed (three rounds from the first letter; six at most). Signed is the
// game's own count (__fog.state().signed), not TODAY'S BOARD on screen: the board moves on to attract by itself after
// IDLE_S of game time, four frames at 30x on a loaded machine, often gone before the loop's last wait ends (Task 40.3)
async function sign(page: Page) {
  const before: number = (await st(page)).signed;
  await initialsHear(page);
  for (let k = 0; k < 6 && (await st(page)).state === 'initials'; k++) {
    await tap(page, 'ArrowUp'); await page.waitForTimeout(APART_MS);
    await tap(page, 'ArrowRight'); await settle(page); await page.waitForTimeout(APART_MS);
  }
  await page.waitForFunction(n => {
    const s = (window as any).__fog.state();
    return s.signed > n || s.state === 'unsigned' || s.state === 'attract';
  }, before, { timeout: 120000, polling: 100 });
  expect((await st(page)).signed, 'the run was signed').toBe(before + 1);
}

test('booth loop: clean reset across sessions, no leaks', async ({ page }, info) => {
  const SESSIONS = sessionsFor(info.project.name);
  test.setTimeout(SOAK_MS);
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto('/');
  await waitState(page, 'attract', 30000);
  // in the slab project: the lite tier, where the speed guard puts a device as slow as software WebGL (the full tier's
  // shadow and focus passes there make one frame take seconds, too slow for key presses to land); no-op when flat
  await page.evaluate(() => (window as any).__fog.lite());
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
  const report = { sessions: s.sessions, signed: s.signed, seconds: Math.round((Date.now() - t0) / 1000), heap_after_2: h1, heap_end: h2, heap_samples: samples, errors };
  console.log('SOAK ' + JSON.stringify(report));
  expect(errors).toEqual([]);
  expect(s.sessions).toBe(SESSIONS);
  expect(s.signed).toBe(SESSIONS);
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

// Task 56.3: the server's board as the game sees it, set by the test (the test server's own board fills up as tests
// sign): `rows` runs of 100000 points, signed an hour ago; a run signed is answered as stored, and the board is unchanged
async function boardOf(page: Page, rows: number) {
  const scores = Array.from({ length: rows }, () => ({ initials: 'TOP', score: 100000, at: Date.now() - 3600000 }));
  await page.route(url => url.pathname.endsWith('/api/scores'), r => r.fulfill({
    status: 200, contentType: 'application/json',
    body: JSON.stringify(r.request().method() === 'POST' ? { ok: true, rank: rows + 1 } : { scores, have: [] }),
  }));
}

test.describe('signing', () => {
  test.skip(!existsSync('web/dist-test/data/index.json'), 'no level data in the test build');
  const todaysBoard = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('fog-board-' + new Date().toISOString().slice(0, 10)) || '[]'));

  test('a fan who walks off after picking a letter keeps the run: it signs itself', async ({ page }) => {
    await page.goto('/');
    await waitState(page, 'attract', 30000);
    await page.evaluate(() => (window as any).__fog.setSpeed(20));
    await playLevels(page, 0);
    await page.evaluate(() => (window as any).__fog.setSpeed(5));
    await waitState(page, 'initials', 5000);    // the final screen moves on by itself
    await initialsHear(page);
    await tap(page, 'ArrowUp');                  // B, then walks off
    await waitState(page, 'board', 10000);      // 30 s at 5x
    expect((await todaysBoard(page)).map((b: any) => b.initials)).toContain('BAA');
    await waitState(page, 'attract', 5000);
    expect((await st(page)).score).toBe(0);     // the next fan starts clean
  });

  test('a fan who walks off without picking a letter, off today\'s top 10: not signed, back to attract', async ({ page }) => {
    await boardOf(page, 10);
    await page.goto('/');
    await waitState(page, 'attract', 30000);
    await page.evaluate(() => (window as any).__fog.setSpeed(20));
    await playLevels(page, 1);
    await page.evaluate(() => (window as any).__fog.setSpeed(5));
    await waitState(page, 'initials', 5000);
    await waitState(page, 'unsigned', 10000);
    await waitState(page, 'attract', 5000);
    expect(await todaysBoard(page)).toEqual([]);
    expect((await st(page)).score).toBe(0);
  });

  // Task 56.3: "A run that scored 396 (above today's best) was thrown away: I moved the cursor but changed no letter,
  // and after 30 s it said 'Gives up'." Nine runs on today's board: any run makes the top 10
  test('a run that makes today\'s top 10 is kept with no letter picked: the cursor moved, it signs the letters shown', async ({ page }) => {
    await boardOf(page, 9);
    await page.goto('/');
    await waitState(page, 'attract', 30000);
    await page.evaluate(() => (window as any).__fog.setSpeed(20));
    await playLevels(page, 2);
    await page.evaluate(() => (window as any).__fog.setSpeed(5));
    await waitState(page, 'initials', 5000);
    await initialsHear(page);
    await tap(page, 'ArrowRight');               // the cursor moves, no letter changes, then the fan walks off
    await page.waitForFunction(() => (window as any).__fog.state().cursor === 1, null, { timeout: 2000 });
    const at = await st(page);
    await waitState(page, 'board', 10000);      // 30 s at 5x
    const signed = await todaysBoard(page);
    expect([at.initials, at.hint], 'no letter picked, and no "Pick a letter" for a run that is kept').toEqual(['AAA', '']);
    expect(signed.map((b: any) => [b.initials, b.score])).toEqual([['AAA', at.score]]);
    expect((await st(page)).signed).toBe(at.signed + 1);
  });
});

test.describe('operator keys', () => {
  test.skip(!existsSync('web/dist-test/data/index.json'), 'no level data in the test build');

  test('Shift+R twice returns to attract from any screen', async ({ page }) => {
    await page.goto('/');
    await waitState(page, 'attract', 30000);
    await tap(page);
    await waitState(page, 'intro');
    // Task 47.2: level 1's intro starts the level by itself after INTRO_S (3 s); the wait below plus a slow load could
    // outlast it, so the game clock stands still while the single press is checked (the operator keys run on wall time)
    await page.evaluate(() => (window as any).__fog.setSpeed(0));
    await page.keyboard.down('Shift');
    await page.keyboard.press('KeyR');          // a single press does nothing
    await page.keyboard.up('Shift');
    await page.waitForTimeout(1100);            // longer than the double-press window
    expect((await st(page)).state).toBe('intro');
    await page.evaluate(() => (window as any).__fog.setSpeed(1));
    await page.waitForFunction(() => (window as any).__fog.state().stateT > 0.7);
    await page.waitForTimeout(APART_MS);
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

// a fan who gets caught is shown the unseen route the level was shipped with
test.describe('the route that existed', () => {
  test.skip(!existsSync('web/dist-test/data/index.json'), 'no level data in the test build');

  // hold the arrows that point at the nearest live enemy, so its sight catches the light
  async function steerToEnemy(page: Page) {
    await page.evaluate(() => {
      const f = (window as any).__fog, r = f.run();
      if (!r || r.outcome) return;
      const seen = r.enemies.filter((e: any) => e.tr.isAlive(r.t)).map((e: any) => e.tr.at(r.t)).filter((p: number[]) => !Number.isNaN(p[0]));
      if (!seen.length) return;
      const [ex, ey] = seen.reduce((a: number[], b: number[]) => Math.hypot(b[0] - r.x, b[1] - r.y) < Math.hypot(a[0] - r.x, a[1] - r.y) ? b : a);
      const want: Record<string, boolean> = { ArrowRight: ex > r.x + 40, ArrowLeft: ex < r.x - 40, ArrowUp: ey > r.y + 40, ArrowDown: ey < r.y - 40 };
      for (const [code, on] of Object.entries(want)) if (on) f.press(code); else f.release(code);
    });
  }

  test('a caught level shows the route label in the verdict panel', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', e => errors.push(String(e)));
    await page.goto('/');
    await waitState(page, 'attract', 30000);
    await page.evaluate(() => (window as any).__fog.setSpeed(4));
    await tap(page);
    await waitState(page, 'intro');
    await page.waitForFunction(() => (window as any).__fog.state().stateT > 0.7);
    await page.waitForTimeout(APART_MS);
    await tap(page);
    await waitState(page, 'play');
    expect((await st(page)).route).toBe('');
    while ((await st(page)).state === 'play') {
      await steerToEnemy(page);
      await page.waitForTimeout(50);
    }
    await page.evaluate(() => ['ArrowRight', 'ArrowLeft', 'ArrowUp', 'ArrowDown'].forEach(k => (window as any).__fog.release(k)));
    const s = await st(page);
    expect(s.state).toBe('result');
    expect(s.outcome.kind).toBe('caught');
    expect(s.route).toMatch(/^A route existed: \d+\.\d s, unseen\.$/);
    expect(errors).toEqual([]);
  });
});

// Task 50.2: level 1's first catch is taken back under "SEEN — TRY AGAIN FROM HERE", held 1.2 s. Task 61.3: so is the
// second; the third ends it. Task 51.1: back to a frame before the catch, the light clear of every sight there by
// REWIND_GAP. Task 69.1: back in time, the light where it was itself then (its path's last point)
test.describe('the rewind on level 1', () => {
  test.skip(!existsSync('web/dist-test/data/index.json'), 'no level data in the test build');

  test('the first two catches rewind to a clear spot under the note, the third ends the level', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', e => errors.push(String(e)));
    await page.goto('/');
    await waitState(page, 'attract', 30000);
    const first: string = await page.evaluate(() => (window as any).__fog.levels()[0]);
    await page.evaluate(x => (window as any).__fog.playFirst(x), first);
    await waitState(page, 'intro');
    // on the film clock at 30 fps (one engine frame a tick), the arrows toward the nearest live enemy held each frame
    const r = await page.evaluate(() => {
      const f = (window as any).__fog;
      const toEnemy = () => {
        const run = f.run();
        const seen = run.enemies.filter((e: any) => e.tr.isAlive(run.t)).map((e: any) => e.tr.at(run.t)).filter((p: number[]) => !Number.isNaN(p[0]));
        if (!seen.length) return;
        const [ex, ey] = seen.reduce((a: number[], b: number[]) => Math.hypot(b[0] - run.x, b[1] - run.y) < Math.hypot(a[0] - run.x, a[1] - run.y) ? b : a);
        const want: Record<string, boolean> = { ArrowRight: ex > run.x + 40, ArrowLeft: ex < run.x - 40, ArrowUp: ey > run.y + 40, ArrowDown: ey < run.y - 40 };
        for (const [code, on] of Object.entries(want)) if (on) f.press(code); else f.release(code);
      };
      const all = () => ['ArrowRight', 'ArrowLeft', 'ArrowUp', 'ArrowDown'].forEach(k => f.release(k));
      f.manual(true);
      f.tick(60);
      f.padA();
      while (f.state().state === 'play' && !f.rewind().rewound) { toEnemy(); f.tick(1, 30); }
      all();
      const run = f.run(), clear = run.clearFrom(run.x, run.y, run.frame), own = run.path[run.path.length - 1];
      const rewound = f.rewind().rewound, at = { note: f.rewind().note, t: run.t, state: f.state().state, clear, own, here: [run.t, run.x, run.y] };
      f.tick(30, 30);
      const held = { note: f.rewind().note, t: f.run().t };
      f.tick(10, 30);
      const after = { note: f.rewind().note, t: f.run().t, state: f.state().state, left: f.rewind().left };
      while (f.state().state === 'play' && f.rewind().left > 0) { toEnemy(); f.tick(1, 30); }
      const second = { note: f.rewind().note, state: f.state().state, left: f.rewind().left };
      while (f.state().state === 'play') { toEnemy(); f.tick(1, 30); }
      all();
      return { rewound, at, held, after, second, end: f.state() };
    });
    expect(r.rewound, 'level 1 was seen once and rewound').not.toBeNull();
    expect(r.at).toMatchObject({ note: 'SEEN \u2014 TRY AGAIN FROM HERE', state: 'play' });
    expect(r.at.t).toBeLessThan(r.rewound.t);
    expect(r.at.t === 0 || r.at.clear, 'back at the start or where no sight comes within REWIND_GAP for 3 s').toBe(true);
    expect(r.at.here, 'where the light itself was then').toEqual(r.at.own);
    expect(r.held, 'the game holds while the note shows').toEqual({ note: 'SEEN \u2014 TRY AGAIN FROM HERE', t: r.at.t });
    expect(r.after.note, 'the note is gone after 1.2 s').toBe('');
    expect(r.after.state).toBe('play');
    expect(r.after.t, 'play goes on from where the rewind put it').toBeGreaterThan(r.at.t);
    expect(r.after.left, 'one rewind is left after the first').toBe(1);
    expect(r.second, 'the second catch is taken back too').toEqual({ note: 'SEEN \u2014 TRY AGAIN FROM HERE', state: 'play', left: 0 });
    expect(r.end.state).toBe('result');
    expect(r.end.outcome.kind, 'a third catch ends the level').toBe('caught');
    expect(errors).toEqual([]);
  });
});

// the result screen on the booth's smaller screens: the panel's words wrap (no ellipsis), the panel stays off the
// gold path, the canvas fits the window, and the prompt for the next level works within 1 s
async function playToResult(page: Page) {
  await waitState(page, 'attract', 30000);
  await page.evaluate(() => (window as any).__fog.setSpeed(10));
  await tap(page);
  await waitState(page, 'intro');
  await page.waitForFunction(() => (window as any).__fog.state().stateT > 0.7);
  await page.waitForTimeout(APART_MS);   // at 10x 0.7 s is 70 ms: inside the chord of the press that opened the intro
  await tap(page);
  await waitState(page, 'play');
  const keys = ['ArrowUp', 'ArrowRight', 'ArrowDown', 'ArrowLeft'];
  for (let i = 0; (await st(page)).state === 'play'; i++) {
    await page.keyboard.down(keys[i % 4]);
    await page.waitForTimeout(150);
    await page.keyboard.up(keys[i % 4]);
  }
  await page.evaluate(() => (window as any).__fog.setSpeed(1));
  expect((await st(page)).state).toBe('result');
}
for (const [width, height] of [[1366, 768], [1280, 720]]) {
  test.describe(`result screen at ${width}x${height}`, () => {
    test.skip(!existsSync('web/dist-test/data/index.json'), 'no level data in the test build');
    test.use({ viewport: { width, height } });

    test('wraps every line, keeps the panel off the gold path, and fits the window', async ({ page }) => {
      const errors: string[] = [];
      page.on('pageerror', e => errors.push(String(e)));
      await page.goto('/');
      await playToResult(page);
      const r = await page.evaluate(() => (window as any).__fog.result());
      expect(r.lines.length).toBeGreaterThan(3);
      for (const l of r.lines) expect(l, 'no ellipsis').not.toContain('\u2026');
      // Task 27.1: the verdict leads; what really happened is one line; the points line says the close calls
      expect(r.lines[0], 'the verdict leads').toMatch(/^(YOU MADE IT|You got .+ out\.|SEEN BY .+|TIME'S UP)$/);
      expect(r.lines.filter((l: string) => l.startsWith('Really: ')), 'one line of what really happened').toHaveLength(1);
      const near = await page.evaluate(() => { const run = (window as any).__fog.run(); return { moved: run.moved, n: run.nearMisses.length }; });
      const points = r.lines.find((l: string) => /^\+\d+ POINTS/.test(l));
      expect(points, 'the points line').toBeDefined();
      if (near.moved && near.n) expect(points, 'close calls listed').toContain(`${near.n} close call`);
      // Task 46.4, 59.7: the points line counts close calls and says no distance; a closest call is named only beside a
      // counted one, and then reads within 60 units (lines wrap, so joined)
      expect(points, 'no distance on the points line').not.toMatch(/units/);
      const closest = r.lines.join(' ').match(/Closest call: (under 10|[\d,]+) units/);
      if (closest) {
        expect(closest[1] === 'under 10' || Number(closest[1].replace(',', '')) <= 60, 'the closest call was a close call').toBe(true);
        if (near.moved) expect(points, 'the points line counts it').toMatch(/\d+ close calls?/);
      }
      const [x0, y0, x1, y1] = r.box;
      expect(y1, 'the panel fits the screen').toBeLessThanOrEqual(1080);
      const under = r.gold.filter(([x, y]: number[]) => x >= x0 && x <= x1 && y >= y0 && y <= y1);
      expect(under, 'gold path points under the panel').toEqual([]);
      const c = await page.locator('#c').boundingBox();
      expect(c!.x).toBeGreaterThanOrEqual(0); expect(c!.y).toBeGreaterThanOrEqual(0);
      expect(c!.x + c!.width).toBeLessThanOrEqual(width + 0.5); expect(c!.y + c!.height).toBeLessThanOrEqual(height + 0.5);
      expect(errors).toEqual([]);
    });
  });
}

// Task 22: "the green route was often only a short dashed stub", "the camera crops the pit ring at the edge"
const SCREEN_MARGIN = 24;   // canvas units (1920x1080) from the screen's edges and the panel
for (const [width, height] of [[1920, 1080], [1280, 720]]) {
  test.describe(`the result screen frames the route at ${width}x${height}`, () => {
    test.skip(!existsSync('web/dist-test/data/index.json'), 'no level data in the test build');
    test.use({ viewport: { width, height } });

    test('the goal ring, the start and the green route are whole on screen, the legend names them', async ({ page }) => {
      await page.goto('/');
      await waitState(page, 'attract', 30000);
      await tap(page);
      await waitState(page, 'intro');
      // on the film-capture clock: hold the right arrow until the level ends, then draw two frames of the result
      const r = await page.evaluate(() => {
        const f = (window as any).__fog;
        f.manual(true);
        f.tick(60);
        f.press('ArrowRight');
        while (f.state().state === 'play') f.tick(5);
        f.release('ArrowRight');
        f.tick(2);
        return { state: f.state().state, view: f.result() };
      });
      expect(r.state).toBe('result');
      const v = r.view;
      expect(v.green.length, 'the level ships with a route, shown after any run').toBeGreaterThan(1);
      const [, , panelRight] = v.box;
      const points: [string, number[]][] = [
        ['start', v.start], ['route start', v.green[0]], ['route end', v.green[v.green.length - 1]],
        ...v.ring.map((p: number[], i: number) => [`goal ring ${['left', 'right', 'bottom', 'top'][i]}`, p] as [string, number[]]),
      ];
      for (const [name, [x, y]] of points) {
        expect(x, `${name} clear of the panel`).toBeGreaterThanOrEqual(panelRight + SCREEN_MARGIN);
        expect(x, `${name} inside the right edge`).toBeLessThanOrEqual(1920 - SCREEN_MARGIN);
        expect(y, `${name} inside the top edge`).toBeGreaterThanOrEqual(SCREEN_MARGIN);
        expect(y, `${name} inside the bottom edge`).toBeLessThanOrEqual(1080 - SCREEN_MARGIN);
      }
      expect(v.tags.map((t: { s: string }) => t.s), 'the green line names itself on the map').toContain('unseen route');
      expect(v.lines.some((l: string) => /fastest/i.test(l)), 'no claim the line does not make').toBe(false);
    });
  });
}

// Task 27.1: "One big-type takeaway per result". Every shipped level (the daily pool and the featured level), made
// it on its shipped route and caught holding one arrow, at 844x390: at most 25 words in the panel, no panel text
// under 18 CSS px, and the tags that name the lines on the map clear of the panel and of each other.
const SHIPPED = existsSync('web/dist-test/data/index.json')
  ? (() => { const ix = JSON.parse(readFileSync('web/dist-test/data/index.json', 'utf8')); return [...ix.levels.map((l: { id: string }) => l.id), ...(ix.featured ? [ix.featured] : [])]; })()
  : [];
const HOLDS = ['ArrowRight', 'ArrowUp', 'ArrowLeft', 'ArrowDown'];
// on the film clock at 30 fps (one engine frame a tick): start with the pad's A (no nudge), then either replay the
// level's shipped route (held arrows, 7 frames a move) or hold one arrow, up to the result, drawn twice
async function playResult(page: Page, id: string, hold: string | null) {
  await page.evaluate(x => (window as any).__fog.playFirst(x), id);
  await waitState(page, 'intro');
  return page.evaluate(h => {
    const f = (window as any).__fog;
    f.manual(true);
    f.tick(60);
    f.padA();
    const keysOf = (dx: number, dy: number) => [dx > 0 ? 'ArrowRight' : dx < 0 ? 'ArrowLeft' : '', dy > 0 ? 'ArrowUp' : dy < 0 ? 'ArrowDown' : ''].filter(Boolean);
    if (h) f.press(h);
    else for (const [dx, dy] of f.run().L.oracle_path) {
      if (f.state().state !== 'play') break;
      const k = keysOf(dx, dy);
      k.forEach((c: string) => f.press(c)); f.tick(7, 30); k.forEach((c: string) => f.release(c));
    }
    while (f.state().state === 'play') f.tick(5, 30);
    if (h) f.release(h);
    f.tick(2, 30);
    return { kind: f.state().outcome?.kind as string, view: f.result() };
  }, hold);
}
test.describe('one look at the result on every shipped level at 844x390', () => {
  test.skip(!SHIPPED.length, 'no level data in the test build');
  test.use({ viewport: { width: 844, height: 390 } });

  test('at most 25 words, no text under 18 px, line tags clear of the panel', async ({ page }) => {
    test.setTimeout(15 * 60000);
    await page.goto('/');
    await waitState(page, 'attract', 30000);
    const css = await page.evaluate(() => document.getElementById('c')!.getBoundingClientRect().height / 1080);
    const overlap = (a: number[], b: number[]) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];
    const check = (at: string, v: { words: number; sizes: number[]; box: number[]; tags: { s: string; box: number[] }[] }) => {
      expect(v.words, `${at}: words in the panel`).toBeLessThanOrEqual(25);
      expect(Math.min(...v.sizes) * css, `${at}: smallest panel text, CSS px`).toBeGreaterThanOrEqual(18 - 1e-6);
      expect(v.tags.map(t => t.s), `${at}: the gold line names itself`).toContain('you');
      v.tags.forEach((t, i) => {
        expect(overlap(t.box, v.box), `${at}: "${t.s}" off the panel`).toBe(false);
        v.tags.slice(i + 1).forEach(o => expect(overlap(t.box, o.box), `${at}: "${t.s}" off "${o.s}"`).toBe(false));
      });
    };
    let caught = 0;
    for (const id of SHIPPED) {
      const made = await playResult(page, id, null);
      expect(made.kind, `${id}: the shipped route makes it`).toBe('reached');
      check(`${id} made it`, made.view);
      // the first held arrow that gets the light seen; a level no single hold is seen on still has its results checked
      for (const hold of HOLDS) {
        const r = await playResult(page, id, hold);
        check(`${id} holding ${hold} (${r.kind})`, r.view);
        if (r.kind === 'caught') { caught++; break; }
      }
    }
    expect(caught, 'caught results checked').toBeGreaterThan(0);
  });
});

// Task 28.6: the featured level is told as a rescue, on its intro card and on its made-it result; no screen says
// "Loki didn't"
const FEATURED: string = existsSync('web/dist-test/data/index.json')
  ? JSON.parse(readFileSync('web/dist-test/data/index.json', 'utf8')).featured ?? '' : '';
test.describe('the featured level is a rescue', () => {
  test.skip(!FEATURED, 'no featured level in the test build');
  test.use({ viewport: { width: 1920, height: 1080 } });

  test('the intro asks to get him out, the made-it result says he is out', async ({ page }) => {
    await page.goto('/');
    await waitState(page, 'attract', 30000);
    await page.evaluate(x => (window as any).__fog.playFirst(x), FEATURED);
    await waitState(page, 'intro');
    const card: string = await page.evaluate(() => (window as any).__fog.intro().lines.map((l: { s: string }) => l.s).join(' '));
    expect(card).toContain('Loki was caught at 29:29. Get him out: reach the south pit unseen.');
    expect(card).not.toContain("didn't");
    const made = await playResult(page, FEATURED, null);
    expect(made.kind, 'the shipped route makes it').toBe('reached');
    expect(made.view.lines[0]).toBe('You got Loki out.');
    for (const l of made.view.lines) expect(l).not.toContain("didn't");
  });
});

// Task 46.2: a fast first win. "Level 1 took about 45 s": its intro is one line (the booth code under it when a line
// can call), on today's level 1 and the next 7 days'
test.describe("level 1's intro is one line", () => {
  test.skip(!existsSync('web/dist-test/data/index.json'), 'no level data in the test build');
  test.use({ viewport: { width: 1920, height: 1080 } });

  // Task 53.2: not "Follow the gold ghost": until the remote re-measure shows a follower gets out, it promises no more
  test('the card says only "The gold ghost shows a way out. Get out unseen."', async ({ page }) => {
    await page.goto('/');
    await waitState(page, 'attract', 30000);
    const days = Array.from({ length: 8 }, (_, k) => new Date(Date.now() + k * 86400000).toISOString().slice(0, 10));
    const firsts: string[] = await page.evaluate(days => [...new Set(days.map((d: string) => (window as any).__fog.levels(d)[0] as string))], days);
    for (const id of firsts) {
      await page.evaluate(x => (window as any).__fog.playFirst(x), id);
      await page.waitForFunction(x => { const f = (window as any).__fog; return f.state().state === 'intro' && f.run()?.L.id === x; }, id, { timeout: 30000, polling: 100 });
      const lines: string[] = await page.evaluate(() => (window as any).__fog.intro().lines.map((l: { s: string }) => l.s));
      expect(lines.filter(s => !s.startsWith('BOOTH CODE')), id).toEqual(['The gold ghost shows a way out. Get out unseen.']);
    }
  });

  // Task 50.1: in play the gold ghost is drawn every frame, and no goal marker shows while it is far from the goal
  test("today's level 1 draws the gold ghost and no goal marker until the ghost nears the goal", async ({ page }) => {
    test.setTimeout(120000);
    await page.goto('/');
    await waitState(page, 'attract', 30000);
    const id: string = await page.evaluate(() => (window as any).__fog.levels()[0]);
    await page.evaluate(async id => { const f = (window as any).__fog; f.manual(true); await f.playFirst(id); }, id);
    await waitState(page, 'intro');
    const seen = await page.evaluate(() => {
      const f = (window as any).__fog;
      f.press('ArrowUp'); f.release('ArrowUp');
      const out = { frames: 0, noGhost: 0, markerFar: 0 };
      for (let state = f.tick(1, 30); state === 'intro' || state === 'play'; state = f.tick(1, 30)) {
        if (state !== 'play') continue;
        const ghost = f.ghost();
        out.frames++;
        if (!ghost) out.noGhost++;
        else if (!ghost.nearGoal && f.labels().arrow) out.markerFar++;
      }
      return out;
    });
    expect(seen.frames, `${id}: frames in play`).toBeGreaterThan(0);
    expect(seen.noGhost, `${id}: frames without the ghost`).toBe(0);
    expect(seen.markerFar, `${id}: frames with a goal marker while the ghost is far`).toBe(0);
  });
});

// Task 35.1: "Loki (real)" was drawn twice on a result screen, as the white line's tag and as the pro's name tag.
// Today's levels, made it on the shipped route and held one arrow at a time up to the first catch: no word over the
// map (YOU, the goal's name, the pros' tags, the line tags) is drawn twice.
test.describe('each label once on the result screens of today\'s levels', () => {
  test.skip(!SHIPPED.length, 'no level data in the test build');
  test.use({ viewport: { width: 1920, height: 1080 } });

  test('no label text appears twice', async ({ page }) => {
    test.setTimeout(15 * 60000);
    await page.goto('/');
    await waitState(page, 'attract', 30000);
    const ids: string[] = await page.evaluate(() => (window as any).__fog.levels());
    const drawn = () => page.evaluate(() => {
      const f = (window as any).__fog;
      return [...f.labels().words, ...f.result().tags].map((w: { s: string }) => w.s);
    });
    const once = (at: string, words: string[]) => {
      const twice = words.filter((s, i) => words.indexOf(s) !== i);
      expect(twice, `${at}: labels drawn twice`).toEqual([]);
    };
    let real = 0;
    for (const id of ids) {
      const made = await playResult(page, id, null);
      const words = await drawn();
      real += words.filter(s => s.endsWith(' (real)')).length;
      once(`${id} (${made.kind})`, words);
      for (const hold of HOLDS) {
        const r = await playResult(page, id, hold);
        once(`${id} holding ${hold} (${r.kind})`, await drawn());
        if (r.kind === 'caught') break;
      }
    }
    expect(real, 'the real pro is still named on the results').toBeGreaterThan(0);
  });
});

// Task 28.4: "On the level 2 result screen the red catch X sits on top of the 'Isles' label". Every shipped level,
// held one arrow at a time up to its first catch, at 1920x1080: no word drawn over the map (the goal's name, the pros'
// name tags, the line tags) touches an X mark's box as drawn.
test.describe('the X marks on the result keep every label off them at 1920x1080', () => {
  test.skip(!SHIPPED.length, 'no level data in the test build');
  test.use({ viewport: { width: 1920, height: 1080 } });

  test('no label box overlaps a catch or death X', async ({ page }) => {
    test.setTimeout(15 * 60000);
    await page.goto('/');
    await waitState(page, 'attract', 30000);
    const overlap = (a: number[], b: number[]) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];
    let caught = 0, marks = 0;
    for (const id of SHIPPED) {
      for (const hold of HOLDS) {
        const r = await playResult(page, id, hold);
        const words: { s: string; box: number[] }[] = await page.evaluate(() => (window as any).__fog.labels().words);
        const crosses: number[][] = r.view.crosses;
        if (r.kind === 'caught') expect(crosses.length, `${id} holding ${hold}: the catch has its X`).toBeGreaterThan(0);
        marks += crosses.length;
        for (const w of [...words, ...r.view.tags as { s: string; box: number[] }[]]) {
          crosses.forEach((x, i) => expect(overlap(w.box, x), `${id} holding ${hold}: "${w.s}" off X ${i}`).toBe(false));
        }
        if (r.kind === 'caught') { caught++; break; }
      }
    }
    expect(caught, 'caught results checked').toBeGreaterThan(0);
    expect(marks, 'X marks checked').toBeGreaterThan(0);
  });
});

// Task 23: "Result screen: enemy name labels sit on the route lines". On each daily level of today and the next 7 days
// (Task 45: today's levels alone made it pass one day and fail the next), held right to its result at 1920x1080: the
// pros' name tags as drawn, measured against the gold, white and green lines as drawn. A tag may only sit on a line
// when every free spot around its dot, out to its reach, does, so nearly all are clear.
test.describe('result screen name tags off the route lines at 1920x1080', () => {
  test.skip(!existsSync('web/dist-test/data/index.json'), 'no level data in the test build');
  test.use({ viewport: { width: 1920, height: 1080 } });

  test('the tags of the daily levels of today and the next 7 days keep off the gold, white and green lines', async ({ page }) => {
    test.setTimeout(15 * 60000);
    await page.goto('/');
    await waitState(page, 'attract', 30000);
    const days = Array.from({ length: 8 }, (_, k) => new Date(Date.now() + k * 86400000).toISOString().slice(0, 10));
    const ids: string[] = await page.evaluate(days => {
      const f = (window as any).__fog;
      return [...new Set(days.flatMap((d: string) => f.levels(d) as string[]))];
    }, days);
    expect(ids.length).toBeGreaterThanOrEqual(3);
    const covers: { level: string; tag: string; px: number }[] = [];
    for (const id of ids) {
      await page.evaluate(x => (window as any).__fog.playFirst(x), id);
      await page.waitForFunction(x => { const f = (window as any).__fog; return f.state().state === 'intro' && f.run()?.L.id === x; }, id, { timeout: 30000, polling: 100 });
      const r = await page.evaluate(() => {
        const f = (window as any).__fog;
        f.manual(true);
        f.tick(60);
        f.press('ArrowRight');
        while (f.state().state === 'play') f.tick(5);
        f.release('ArrowRight');
        f.tick(2);
        const run = f.run();
        const pros = new Set<string>([...run.allies, ...run.enemies].flatMap((p: { name: string }) => [p.name, `${p.name} (real)`]));
        const tags = f.labels().words.filter((w: { s: string }) => pros.has(w.s));
        const out = { state: f.state().state, tags, segs: f.result()?.segs ?? [] };
        f.manual(false);
        return out;
      });
      expect(r.state).toBe('result');
      expect(r.segs.length, 'the result screen draws its lines').toBeGreaterThan(0);
      for (const t of r.tags as { s: string; box: Box }[]) covers.push({ level: id, tag: t.s, px: Math.round(lineCover(t.box, r.segs as Seg[])) });
      // a fresh page for the next level, not this run resumed (Task 46.5: a reload during a run resumes it)
      await page.evaluate(() => sessionStorage.clear());
      await page.goto('/');
      await waitState(page, 'attract', 30000);
    }
    console.log('RESULT TAGS ON LINES ' + JSON.stringify(covers.filter(c => c.px > 0)));
    expect(covers.length, 'tags were drawn').toBeGreaterThan(0);
    const clear = covers.filter(c => c.px === 0).length / covers.length;
    expect(clear, 'share of name tags clear of every route line').toBeGreaterThanOrEqual(0.8);
  });
});

test.describe('result prompt', () => {
  test.skip(!existsSync('web/dist-test/data/index.json'), 'no level data in the test build');
  test('the next level is one arrow away within 1 s of the result', async ({ page }) => {
    await page.goto('/');
    await waitState(page, 'attract', 30000);
    await tap(page);
    await waitState(page, 'intro');
    // on the film-capture clock: hold the right arrow until the level ends, then wait 0.9 s of game time
    const s = await page.evaluate(() => {
      const f = (window as any).__fog;
      f.manual(true);
      f.tick(60);
      f.press('ArrowRight');
      while (f.state().state === 'play') f.tick(5);
      f.release('ArrowRight');
      const atResult = f.state();
      f.tick(Math.ceil((0.9 - atResult.stateT) * 60));
      f.press('ArrowLeft'); f.release('ArrowLeft');
      f.tick(1);
      return { atResult, after: f.state() };
    });
    expect(s.atResult.state).toBe('result');
    expect(s.atResult.asking).toBe(false);
    expect(s.after.state).toBe('intro');
    expect(s.after.level).toBe(1);
  });
});

// Task 23: "Level 1 opens with the runner already inside an amber danger ring ... and a red screen-edge vignette"
test.describe('a calm start', () => {
  test.skip(!existsSync('web/dist-test/data/index.json'), 'no level data in the test build');
  test('when the countdown ends no warning ring and no red edge show, until the runner moves or 2 s pass', async ({ page }) => {
    await page.goto('/');
    await waitState(page, 'attract', 30000);
    await tap(page);
    await waitState(page, 'intro');
    const s = await page.evaluate(() => {
      const f = (window as any).__fog;
      f.manual(true);
      while (f.state().state === 'intro') f.tick(1);
      const first = { ...f.state(), t: f.run().t };
      f.tick(Math.round(1.8 * 60));
      const r = f.run();
      const still = { ...f.state(), moved: r.x !== r.L.start[0] || r.y !== r.L.start[1] };
      f.tick(Math.round(0.4 * 60));
      return { first, still, later: f.state() };
    });
    expect(s.first.state).toBe('play');
    expect(s.first.t).toBeLessThan(0.1);
    expect([s.first.alert, s.first.edge], 'the first frame of play is calm').toEqual([0, 0]);
    if (s.still.state === 'play' && !s.still.moved) expect([s.still.alert, s.still.edge], 'still calm at 1.8 s').toEqual([0, 0]);
    if (s.later.state === 'play') expect(s.later.alert, 'after 2 s the warning shows as danger() gives it').toBe(s.later.rawAlert);
  });
});

// Task 21: no input bleeds from one screen into the next. On the film-capture clock (60 ticks a second of game time).
test.describe('no input bleed', () => {
  test.skip(!existsSync('web/dist-test/data/index.json'), 'no level data in the test build');
  // level 1 played to its result holding the right arrow, let go as it ends; then `leave` pressed 1.2 s in (Task 46.3:
  // the result takes a press 0.8 s after the last arrow it saw held, which the frames ticked past the end may have):
  // the intro of level 2, with `leave` still held when `keep`
  async function toSecondIntro(page: Page, leave: string, keep = false) {
    await page.goto('/');
    await waitState(page, 'attract', 30000);
    await tap(page);
    await waitState(page, 'intro');
    return page.evaluate(([leave, keep]) => {
      const f = (window as any).__fog;
      f.manual(true);
      f.tick(60);
      f.press('ArrowRight');
      while (f.state().state === 'play') f.tick(5);
      f.release('ArrowRight');
      f.tick(Math.ceil((1.2 - f.state().stateT) * 60));
      f.press(leave);
      if (!keep) f.release(leave);
      f.tick(36);   // 0.6 s: past the intro's deaf half second, so the next press is the intro's own
      return f.state();
    }, [leave, keep] as const);
  }
  // level 1 played holding the right arrow (after the first second, so the fan touched it): its result, not asking
  async function toFirstResult(page: Page) {
    await page.goto('/');
    await waitState(page, 'attract', 30000);
    await tap(page);
    await waitState(page, 'intro');
    const s = await page.evaluate(() => {
      const f = (window as any).__fog;
      f.manual(true);
      f.tick(60);
      f.press('ArrowRight');
      while (f.state().state === 'play') f.tick(5);
      f.release('ArrowRight');
      return f.state();
    });
    expect([s.state, s.level, s.asking]).toEqual(['result', 0, false]);
  }

  // Task 28: "The result screen moves on by itself about 3 s after a loss with no input"
  test('the result waits for the fan: presses in its first 0.8 s do nothing, and it moves on only after 20 s with no input', async ({ page }) => {
    await toFirstResult(page);
    const s = await page.evaluate(() => {
      const f = (window as any).__fog;
      f.tick(Math.max(0, Math.round((0.5 - f.state().stateT) * 60)));
      f.press('ArrowLeft'); f.release('ArrowLeft'); f.tick(1);
      const early = f.state();
      f.tick(Math.round(19.5 * 60));
      const waiting = f.state();
      f.tick(60);
      return { early, waiting, after: f.state() };
    });
    expect([s.early.state, s.early.level], 'a press inside the first 0.8 s is ignored').toEqual(['result', 0]);
    expect([s.waiting.state, s.waiting.level], 'still on the result 19.5 s after the last press').toEqual(['result', 0]);
    expect([s.after.state, s.after.level, s.after.counting], 'then the next intro, waiting for its own press').toEqual(['intro', 1, false]);
  });

  test('a press on the result after 0.8 s leaves it at once', async ({ page }) => {
    await toFirstResult(page);
    const s = await page.evaluate(() => {
      const f = (window as any).__fog;
      f.tick(Math.max(0, Math.round((10 - f.state().stateT) * 60)));
      const read = f.state();
      f.press('ArrowUp'); f.release('ArrowUp'); f.tick(1);
      return { read, after: f.state() };
    });
    expect(s.read.state, 'a fan may read the result for 10 s').toBe('result');
    expect([s.after.state, s.after.level, s.after.counting]).toEqual(['intro', 1, false]);
  });

  // Task 28: "One tap on a result screen sometimes went straight into the next level's 'GO IN 2' countdown"
  test('a double tap on a result leaves it and nothing more: the next intro waits for its own press', async ({ page }) => {
    await toFirstResult(page);
    const s = await page.evaluate(() => {
      const f = (window as any).__fog;
      f.tick(60);
      const tapOnce = () => { f.press('ArrowRight'); f.release('ArrowRight'); };
      tapOnce(); f.tick(1);
      const left = f.state();
      f.tick(17); tapOnce(); f.tick(1);                // the second tap 0.3 s after the first: past one chord
      const doubled = f.state();
      f.tick(60);
      const waiting = f.state();
      tapOnce(); f.tick(1);
      return { left, doubled, waiting, own: f.state() };
    });
    expect([s.left.state, s.left.level, s.left.counting]).toEqual(['intro', 1, false]);
    expect([s.doubled.state, s.doubled.counting], 'the second tap did not start the countdown').toEqual(['intro', false]);
    expect([s.waiting.state, s.waiting.counting], 'the intro still waits').toEqual(['intro', false]);
    expect([s.own.state, s.own.counting], 'its own press starts the countdown').toEqual(['intro', true]);
  });

  test('after a result the next intro waits for a press, and no press cuts its countdown short', async ({ page }) => {
    const intro = await toSecondIntro(page, 'ArrowLeft');
    expect([intro.state, intro.level, intro.counting]).toEqual(['intro', 1, false]);
    const s = await page.evaluate(() => {
      const f = (window as any).__fog;
      f.tick(5 * 60);
      const waiting = { ...f.state(), t: f.run().t };
      f.press('ArrowUp'); f.release('ArrowUp'); f.tick(1);
      const counting = f.state();
      f.tick(60); f.press('ArrowUp'); f.release('ArrowUp'); f.tick(60);   // a press 1 s into the countdown
      const pressedInCount = { ...f.state(), t: f.run().t };
      f.tick(62);
      return { waiting, counting, pressedInCount, after: { ...f.state(), t: f.run().t } };
    });
    expect([s.waiting.state, s.waiting.counting, s.waiting.t]).toEqual(['intro', false, 0]);
    expect([s.counting.state, s.counting.counting]).toEqual(['intro', true]);
    expect([s.pressedInCount.state, s.pressedInCount.t], 'the clock waits for the countdown').toEqual(['intro', 0]);
    expect(s.after.state).toBe('play');
    expect(s.after.t).toBeLessThan(0.2);
  });

  // Task 23: a level never starts without the player. Task 39.3: "I idled about 45 s on the level 3 intro card and the
  // run was dropped unsigned": after 45 s with no input the card asks "Still playing?"; only no answer frees the booth
  test('a waiting intro never starts by itself; after 45 s it asks "Still playing?", then goes back to attract', async ({ page }) => {
    await toSecondIntro(page, 'ArrowLeft');
    const s = await page.evaluate(() => {
      const f = (window as any).__fog;
      f.tick(44 * 60);
      const waiting = { ...f.state(), t: f.run().t };
      f.tick(2 * 60);
      const asked = f.state();
      f.tick(8 * 60);
      const stillAsking = f.state();
      f.tick(3 * 60);
      return { waiting, asked, stillAsking, after: f.state() };
    });
    expect([s.waiting.state, s.waiting.level, s.waiting.counting, s.waiting.t, s.waiting.asking]).toEqual(['intro', 1, false, 0, false]);
    expect([s.asked.state, s.asked.level, s.asked.asking], 'the run is kept while it asks').toEqual(['intro', 1, true]);
    expect(s.asked.prompt).toMatch(/^Still playing\?/);
    expect([s.stillAsking.state, s.stillAsking.asking]).toEqual(['intro', true]);
    expect(s.after.state).toBe('attract');
    expect(s.after.score).toBe(0);
  });

  test('a press answers "Still playing?" on an intro: the run goes on, and the next press starts the countdown', async ({ page }) => {
    await toSecondIntro(page, 'ArrowLeft');
    const s = await page.evaluate(() => {
      const f = (window as any).__fog;
      const before = f.state();
      f.tick(46 * 60);
      const asked = f.state();
      f.press('ArrowUp'); f.release('ArrowUp'); f.tick(1);
      const answered = f.state();
      f.tick(30 * 60);
      const waitsAgain = f.state();
      f.press('ArrowUp'); f.release('ArrowUp'); f.tick(1);
      return { before, asked, answered, waitsAgain, counting: f.state() };
    });
    expect(s.asked.asking).toBe(true);
    expect([s.answered.state, s.answered.level, s.answered.asking, s.answered.counting]).toEqual(['intro', 1, false, false]);
    expect(s.answered.score, 'level 1 is kept').toBe(s.before.score);
    expect(s.answered.prompt).toMatch(/TO START$/);
    expect([s.waitsAgain.state, s.waitsAgain.asking], 'the card waits for its press again').toEqual(['intro', false]);
    expect([s.counting.state, s.counting.counting]).toEqual(['intro', true]);
  });

  // Task 61.4: "A held arrow counts as activity, so a stuck key keeps a level intro card on screen indefinitely (64 s
  // to 230 s)". The arrow that left the result stays down, the keyboard repeating it every half second
  test('a stuck arrow does not hold an intro: after 45 s it asks "Still playing?", then goes back to attract', async ({ page }) => {
    const intro = await toSecondIntro(page, 'ArrowRight', true);
    expect([intro.state, intro.level, intro.counting]).toEqual(['intro', 1, false]);
    const s = await page.evaluate(() => {
      const f = (window as any).__fog;
      const repeat = () => window.dispatchEvent(new KeyboardEvent('keydown', { code: 'ArrowRight', key: 'ArrowRight', repeat: true }));
      const holdFor = (seconds: number) => { for (let k = 0; k < seconds * 2; k++) { repeat(); f.tick(30); } };
      holdFor(44);
      const waiting = f.state();
      holdFor(2);
      const asked = f.state();
      holdFor(11);
      const after = f.state();
      f.release('ArrowRight');
      return { waiting, asked, after };
    });
    expect([s.waiting.state, s.waiting.counting, s.waiting.asking], 'a held arrow is not a press').toEqual(['intro', false, false]);
    expect([s.asked.state, s.asked.level, s.asked.asking], 'held 45 s, the card asks').toEqual(['intro', 1, true]);
    expect(s.asked.prompt).toMatch(/^Still playing\?/);
    expect(s.after.state, 'unanswered, the booth is free again').toBe('attract');
  });

  // Task 24: "the level 1 countdown says 'GO IN 2 · or press an arrow key'"
  test('every countdown says only GO IN 3, 2, 1', async ({ page }) => {
    await page.goto('/');
    await waitState(page, 'attract', 30000);
    await tap(page);
    await waitState(page, 'intro');
    const first = await page.evaluate(() => { const f = (window as any).__fog; f.manual(true); f.tick(70); return f.state().prompt; });
    expect(first, 'level 1: the number only (the intro ran on wall time until manual)').toMatch(/^GO IN [12]$/);
    const later = await toSecondIntro(page, 'ArrowLeft');
    expect(later.prompt, 'a later level waits for its press first').toMatch(/TO START$/);
    const counting = await page.evaluate(() => {
      const f = (window as any).__fog;
      f.press('ArrowUp'); f.release('ArrowUp'); f.tick(1);
      return f.state().prompt;
    });
    expect(counting, 'a later level').toBe('GO IN 3');
  });

  // Task 24: "A non-fan won't know who Loki is or why 29:29 matters."
  test("the featured level's intro says who its player is, in one line of at most 12 words", async ({ page }) => {
    await page.goto('/');
    await waitState(page, 'attract', 30000);
    const s = await page.evaluate(async () => {
      const f = (window as any).__fog;
      const { featured } = await (await fetch(`${f.state().data}index.json`)).json();
      const other = (f.levels() as string[]).find(id => id !== featured)!;
      f.manual(true);
      await f.playFirst(other); f.tick(1);
      const plain = f.state().who;
      await f.playFirst(featured); f.tick(1);
      return { plain, who: f.state().who, fan: f.run().L.fan };
    });
    expect(s.plain, 'other levels say nothing more').toBe('');
    expect(s.who.startsWith(s.fan + ' ')).toBe(true);
    expect(s.who.split(/\s+/).length).toBeLessThanOrEqual(12);
  });

  // Task 24: one press, one screen
  test('a diagonal pressed on a result leaves it, and the next intro still waits for its own press', async ({ page }) => {
    await toSecondIntro(page, 'ArrowLeft');
    const s = await page.evaluate(() => {
      const f = (window as any).__fog;
      f.press('ArrowRight');                       // level 2 starts, played holding it
      while (f.state().state !== 'result') f.tick(5);
      f.release('ArrowRight');
      f.tick(60);                                  // past the result's first 0.8 s
      // a diagonal: the second arrow 1 frame after the first, once the intro the first opened is on display
      f.press('ArrowDown'); f.tick(1); f.press('ArrowLeft');
      const intro = f.state();
      f.release('ArrowDown'); f.release('ArrowLeft');
      f.tick(2 * 60);
      const later = f.state();
      f.press('ArrowUp'); f.release('ArrowUp'); f.tick(1);
      return { intro, later, pressed: f.state() };
    });
    expect([s.intro.state, s.intro.level, s.intro.counting], 'the diagonal left the result, nothing more').toEqual(['intro', 2, false]);
    expect([s.later.state, s.later.counting], 'the intro still waits').toEqual(['intro', false]);
    expect([s.pressed.state, s.pressed.counting], 'its own press starts the countdown').toEqual(['intro', true]);
  });

  test('an arrow held from the level before does not steer until it is released', async ({ page }) => {
    const intro = await toSecondIntro(page, 'ArrowRight', true);   // the arrow that left the result, still held
    expect(intro.stale).toEqual(['r']);
    const s = await page.evaluate(() => {
      const f = (window as any).__fog;
      f.press('ArrowUp'); f.release('ArrowUp');
      while (f.state().state === 'intro') f.tick(10);
      const r = f.run(), from = [r.x, r.y];
      f.tick(60);
      const held = [f.run().x, f.run().y];
      f.release('ArrowRight'); f.tick(1);
      const stale = f.state().stale;
      // a fresh arrow, toward the goal so a wall at the start is unlikely to block it, steers at once
      const [gx, gy] = [r.L.goal[0] - r.x, r.L.goal[1] - r.y];
      const key = Math.abs(gx) > Math.abs(gy) ? (gx > 0 ? 'ArrowRight' : 'ArrowLeft') : (gy > 0 ? 'ArrowUp' : 'ArrowDown');
      f.press(key); f.tick(30); f.release(key);
      return { from, held, pressed: [f.run().x, f.run().y], stale, state: f.state().state };
    });
    expect(s.held, 'the stale arrow did not move the light').toEqual(s.from);
    expect(s.stale, 'released, it is no longer stale').toEqual([]);
    if (s.state === 'play') expect(s.pressed, 'a fresh press steers').not.toEqual(s.from);
  });

  test('the initials screen ignores presses for its first 0.5 s', async ({ page }) => {
    await page.goto('/');
    await waitState(page, 'attract', 30000);
    await tap(page);
    await waitState(page, 'intro');
    const s = await page.evaluate(() => {
      const f = (window as any).__fog;
      const up = () => { f.press('ArrowUp'); f.release('ArrowUp'); };
      f.manual(true);
      for (let guard = 0; guard < 20000 && f.state().state !== 'initials'; guard++) {
        const st = f.state();
        if (st.state === 'intro' && !st.counting) up();
        else if (st.state === 'result' && (st.asking || st.stateT > 0.9)) up();
        f.tick(st.state === 'final' ? 1 : 10);
      }
      const opened = f.state();
      up(); f.tick(1);
      const early = f.state().initials;
      f.tick(30); up(); f.tick(1);
      return { opened, early, later: f.state().initials };
    });
    expect(s.opened.state).toBe('initials');
    expect(s.opened.stateT).toBeLessThan(0.1);
    expect(s.early, 'a press right as the screen opens is not a letter').toBe('AAA');
    expect(s.later).toBe('BAA');
  });

  // Task 46.3: a judge tapping arrows every 250 ms as level 1 ran out went straight on into level 2; the result never
  // showed. The result takes a press only 0.8 s after the last arrow it ignored or saw held, and the next intro waits.
  async function toPlay(page: Page) {
    await page.goto('/');
    await waitState(page, 'attract', 30000);
    await tap(page);
    await waitState(page, 'intro');
    await page.evaluate(() => {
      const f = (window as any).__fog;
      f.manual(true);
      f.tick(12);
      f.press('ArrowRight'); f.release('ArrowRight');   // level 1's intro: the press starts play
    });
    expect((await st(page)).state).toBe('play');
  }

  test('arrows tapped every 250 ms across the end of a level never skip the result', async ({ page }) => {
    await toPlay(page);
    const s = await page.evaluate(() => {
      const f = (window as any).__fog;
      const keys = ['ArrowRight', 'ArrowUp', 'ArrowLeft', 'ArrowDown'];
      let i = 0;
      const tapEvery250 = () => { const k = keys[i++ % 4]; f.press(k); f.tick(1); f.release(k); f.tick(14); };
      for (let guard = 0; guard < 2000 && f.state().state === 'play'; guard++) tapEvery250();
      const ended = f.state();
      for (let n = 0; n < 12; n++) tapEvery250();   // 3 s more of taps on the result
      const tapped = f.state();
      f.tick(Math.round(0.9 * 60));                  // the fan stops and reads
      const read = f.state();
      f.press('ArrowRight'); f.release('ArrowRight');
      const next = f.state();
      f.tick(10 * 60);
      return { ended, tapped, read, next, waited: f.state() };
    });
    expect(s.ended.state).toBe('result');
    expect(s.ended.asking, 'the taps moved the light: no "Still playing?"').toBe(false);
    expect(s.tapped.state, 'taps every 250 ms never leave the result').toBe('result');
    expect(s.tapped.level).toBe(0);
    expect(s.read.state).toBe('result');
    expect(s.next.state, 'a press after 0.9 s with no arrow leaves it').toBe('intro');
    expect(s.next.level).toBe(1);
    expect(s.next.counting).toBe(false);
    expect(s.waited.state, "level 2's countdown never starts by itself").toBe('intro');
    expect(s.waited.counting).toBe(false);
  });

  test('an arrow held across the end of a level never skips the result', async ({ page }) => {
    await toPlay(page);
    const s = await page.evaluate(() => {
      const f = (window as any).__fog;
      const r = f.run();
      const [gx, gy] = [r.L.goal[0] - r.x, r.L.goal[1] - r.y];
      const key = Math.abs(gx) > Math.abs(gy) ? (gx > 0 ? 'ArrowRight' : 'ArrowLeft') : (gy > 0 ? 'ArrowUp' : 'ArrowDown');
      f.press(key);
      for (let guard = 0; guard < 2000 && f.state().state === 'play'; guard++) f.tick(15);
      f.tick(2 * 60);                                // still held 2 s into the result
      const held = f.state();
      f.release(key); f.tick(Math.round(0.5 * 60));
      f.press(key); f.release(key);                 // 0.5 s after letting go: ignored, and the wait starts again
      const soon = f.state();
      f.tick(Math.round(0.6 * 60));
      f.press(key); f.release(key);                 // 0.6 s after that press: still inside its 0.8 s
      const again = f.state();
      f.tick(Math.round(0.9 * 60));
      f.press(key); f.release(key);
      return { held, soon, again, next: f.state() };
    });
    if (s.held.asking) test.skip(true, 'the held arrow was walled in from the start: no move, "Still playing?"');
    expect(s.held.state, 'a held arrow never leaves the result').toBe('result');
    expect(s.held.stateT).toBeGreaterThan(1.9);
    expect(s.soon.state).toBe('result');
    expect(s.again.state).toBe('result');
    expect(s.next.state, 'a press 0.9 s after the last arrow leaves it').toBe('intro');
    expect(s.next.counting).toBe(false);
  });

  // Task 56.1: "SEEN BY PALAFOX moved on to the level 2 intro in about 2 s with Up still held", and "the first quick
  // press 2 s after release was ignored". The real keyboard on the real clock: level 1 played holding a real arrow
  // toward the goal until it ends; null when that arrow was walled in from the start (no move: "Still playing?")
  async function holdToResult(page: Page) {
    await toPlay(page);
    await page.evaluate(() => (window as any).__fog.lite());   // the slab project: frames short enough for the real clock
    const key: string = await page.evaluate(() => {
      const r = (window as any).__fog.run();
      const [gx, gy] = [r.L.goal[0] - r.x, r.L.goal[1] - r.y];
      return Math.abs(gx) > Math.abs(gy) ? (gx > 0 ? 'ArrowRight' : 'ArrowLeft') : (gy > 0 ? 'ArrowUp' : 'ArrowDown');
    });
    await page.keyboard.down(key);
    const s = await page.evaluate(() => {
      const f = (window as any).__fog;
      for (let guard = 0; guard < 2000 && f.state().state === 'play'; guard++) f.tick(15);
      f.manual(false);
      return f.state();
    });
    expect(s.state).toBe('result');
    return s.asking ? null : key;
  }
  const quickPress = async (page: Page, key: string) => { await page.keyboard.down(key); await page.waitForTimeout(40); await page.keyboard.up(key); };

  test('real keys: an arrow held across the end, repeating, never leaves the result; a new press does, and the next intro takes the first quick press', async ({ page }) => {
    const key = await holdToResult(page);
    test.skip(!key, 'the held arrow was walled in from the start: no move, "Still playing?"');
    // the keyboard repeats the held arrow through 2.5 s of the result: repeats flagged as such, and repeats some
    // keyboards and remote desktops send without the flag
    for (let n = 0; (await st(page)).stateT < 2.5 && n < 600; n++) {
      if (n % 2) await page.keyboard.down(key!);
      else await page.evaluate(k => window.dispatchEvent(new KeyboardEvent('keydown', { code: k, key: k })), key!);
      await page.waitForTimeout(33);
    }
    const held = await st(page);
    await page.keyboard.up(key!);
    const letGo = (await st(page)).stateT;
    await page.waitForFunction(t => (window as any).__fog.state().stateT > t + 0.9, letGo);
    const read = await st(page);
    await quickPress(page, 'ArrowUp');
    await waitState(page, 'intro', 5000);
    const intro = await st(page);
    await page.waitForFunction(() => (window as any).__fog.state().stateT > 2);   // 2 s after the arrow was let go
    const waiting = await st(page);
    await quickPress(page, 'ArrowUp');
    await page.waitForFunction(() => (window as any).__fog.state().counting, null, { timeout: 5000 });
    expect([held.state, held.level], 'a held, repeating arrow never leaves the result').toEqual(['result', 0]);
    expect(held.stateT).toBeGreaterThanOrEqual(2.5);
    expect(read.state, 'letting go is not a press').toBe('result');
    expect([intro.level, intro.counting], 'a new press leaves it; the intro waits for its own').toEqual([1, false]);
    expect([waiting.state, waiting.counting], 'the intro never starts by itself').toEqual(['intro', false]);
    expect((await st(page)).state, 'its first quick press starts the countdown').toBe('intro');
  });

  test('real keys: a new arrow pressed while another is still held leaves the result once its 0.8 s are over', async ({ page }) => {
    const key = await holdToResult(page);
    test.skip(!key, 'the held arrow was walled in from the start: no move, "Still playing?"');
    await page.waitForFunction(() => (window as any).__fog.state().stateT > 1.5);
    const other = key === 'ArrowUp' ? 'ArrowDown' : 'ArrowUp';
    await quickPress(page, other);
    await waitState(page, 'intro', 5000);
    const s = await st(page);
    await page.keyboard.up(key!);
    expect([s.level, s.counting], 'the next intro, waiting for its own press').toEqual([1, false]);
    expect(s.stale.length, 'the arrow still held does not steer there').toBe(1);
  });

  // Task 57.2: letting go of a press made on the result is not letting go of a held arrow: a tap whose key comes up
  // before the next frame acts on it still leaves
  test('real keys: a tap whose key comes up before the next frame leaves the result once its 0.8 s are over', async ({ page }) => {
    const key = await holdToResult(page);
    test.skip(!key, 'the held arrow was walled in from the start: no move, "Still playing?"');
    await page.keyboard.up(key!);
    const letGo = (await st(page)).stateT;
    await page.waitForFunction(t => (window as any).__fog.state().stateT > t + 0.9, letGo);
    await page.evaluate(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { code: 'ArrowUp', key: 'ArrowUp' }));
      window.dispatchEvent(new KeyboardEvent('keyup', { code: 'ArrowUp', key: 'ArrowUp' }));
    });
    await waitState(page, 'intro', 5000);
    expect((await st(page)).level).toBe(1);
  });
});

// the intro card is skippable: the first press starts the level, and an arrow tap moves the light even once released
test.describe('intro press', () => {
  test.skip(!existsSync('web/dist-test/data/index.json'), 'no level data in the test build');
  test('an arrow on the intro card starts play at once and moves the light that way', async ({ page }) => {
    await page.goto('/');
    await waitState(page, 'attract', 30000);
    await tap(page);
    await waitState(page, 'intro');
    const s = await page.evaluate(() => {
      const f = (window as any).__fog;
      f.manual(true);
      f.tick(12);   // 0.2 s: the arrow below is not part of the chord of the press that opened the intro
      const intro = f.state();
      const r = f.run();
      const from = [r.x, r.y];
      // the arrow toward the goal, so a wall at the start is unlikely to block the step
      const [gx, gy] = [r.L.goal[0] - r.x, r.L.goal[1] - r.y];
      const key = Math.abs(gx) > Math.abs(gy) ? (gx > 0 ? 'ArrowRight' : 'ArrowLeft') : (gy > 0 ? 'ArrowUp' : 'ArrowDown');
      f.press(key); f.release(key);   // a tap: released before the level's first engine frame
      const started = f.state();
      f.tick(4);                      // two engine frames at 30 fps
      const to = [f.run().x, f.run().y];
      f.tick(30);
      const later = [f.run().x, f.run().y];
      return { intro, started, from, to, later, goal: r.L.goal };
    });
    const dist = (p: number[]) => Math.hypot(s.goal[0] - p[0], s.goal[1] - p[1]);
    expect(s.intro.state).toBe('intro');
    // the intro's clock runs on wall time until manual(true), a few frames more on a busy runner; level 1's intro
    // starts play by itself only after INTRO_S (3 s), so a press within the first second is long before that
    expect(s.intro.stateT, 'pressed long before the intro would end').toBeLessThan(1);
    expect(s.started.state).toBe('play');
    expect(dist(s.to), 'the tap moved the light toward the goal').toBeLessThan(dist(s.from));
    expect(s.later, 'one step for one tap, then it stays').toEqual(s.to);
  });
});

// a level that ends with no input at all asks first; the film-capture clock makes the countdown exact
test.describe('still playing?', () => {
  test.skip(!existsSync('web/dist-test/data/index.json'), 'no level data in the test build');
  async function idleLevel(page: Page) {
    await page.goto('/');
    await waitState(page, 'attract', 30000);
    await tap(page);
    await waitState(page, 'intro');
    await page.evaluate(() => {
      const f = (window as any).__fog;
      f.manual(true);
      while (f.state().state !== 'result') f.tick(30);
    });
    const s = await st(page);
    expect(s.state).toBe('result');
    expect(s.asking).toBe(true);
  }

  test('nobody answers: back to attract after 10 s, not before', async ({ page }) => {
    await idleLevel(page);
    const t = (await st(page)).stateT;
    expect(await page.evaluate(n => (window as any).__fog.tick(n), Math.floor((9.5 - t) * 60))).toBe('result');
    expect(await page.evaluate(() => (window as any).__fog.tick(0.6 * 60))).toBe('attract');
    expect((await st(page)).score).toBe(0);
  });

  // the staff combo's Shift answers "Still playing?" as any key does; that press must not outlive the combo's reset
  // and start a session on the attract loop (or skip the next intro). All in one task, so no frame acts in between.
  test('the staff combo on "Still playing?" leaves no press behind', async ({ page }) => {
    await idleLevel(page);
    const s = await page.evaluate(async () => {
      const f = (window as any).__fog;
      const key = (type: string, code: string, k: string) => window.dispatchEvent(new KeyboardEvent(type, { code, key: k, shiftKey: true }));
      key('keydown', 'ShiftLeft', 'Shift');
      for (let i = 0; i < 2; i++) { key('keydown', 'KeyR', 'R'); key('keyup', 'KeyR', 'R'); }
      key('keyup', 'ShiftLeft', 'Shift');
      f.tick(0);
      await new Promise(r => setTimeout(r, 300));   // a session started by a stray press would be in its intro now
      return f.state();
    });
    expect([s.state, s.sessions]).toEqual(['attract', 1]);
  });

  test('any key continues the run where it was', async ({ page }) => {
    await idleLevel(page);
    await page.evaluate(() => (window as any).__fog.tick(5 * 60));
    await tap(page, 'Space');                     // not an arrow: any key counts here
    await page.waitForFunction(() => !(window as any).__fog.state().asking);   // presses are answered on the next frame
    let s = await st(page);
    expect(s.state).toBe('result');
    expect(s.asking).toBe(false);
    expect(await page.evaluate(() => (window as any).__fog.tick(8 * 60))).toBe('result');   // past the 10 s that would have reset
    await page.evaluate(() => (window as any).__fog.tick(2));
    await tap(page);
    await page.evaluate(() => (window as any).__fog.tick(1));
    s = await st(page);
    expect(s.state).toBe('intro');
    expect(s.level).toBe(1);
  });

  // the arrow that skips the intro moves the light one step, but it is not play: asked, unless the level was over
  // inside its first second (no time to move)
  test('a fan who presses to skip the intro and then nothing is asked', async ({ page }) => {
    await page.goto('/');
    await waitState(page, 'attract', 30000);
    await tap(page);
    await waitState(page, 'intro');
    await page.evaluate(() => { const f = (window as any).__fog; f.manual(true); f.tick(60); });
    await tap(page);                              // GO, then not a single arrow in play
    await waitState(page, 'play', 2000);          // presses are answered on the next frame
    const s = await page.evaluate(() => {
      const f = (window as any).__fog;
      while (f.state().state === 'play') f.tick(30);
      return { ...f.state(), endedAt: f.run().outcome.t };
    });
    expect(s.state).toBe('result');
    expect(s.asking).toBe(s.endedAt >= 1);
    await tap(page);                              // yes, still playing (or the next level, when not asked)
    await page.evaluate(() => (window as any).__fog.tick(60));
    await tap(page);
    await page.evaluate(() => (window as any).__fog.tick(1));
    expect((await st(page)).state).toBe('intro');
  });

  // the reviewer's walk-away: one press on attract, then nothing; level 1 ends in "Still playing?", never level 2
  test('one start press, then nothing: "Still playing?" at the end of level 1', async ({ page }) => {
    await page.goto('/');
    await waitState(page, 'attract', 30000);
    await page.keyboard.down('ArrowUp');
    await page.waitForTimeout(150);              // a real press, not a 0 ms tap
    await page.keyboard.up('ArrowUp');
    await waitState(page, 'intro');
    const s = await page.evaluate(() => {
      const f = (window as any).__fog;
      f.manual(true);
      while (f.state().state === 'intro' || f.state().state === 'play') f.tick(30);
      return { ...f.state(), endedAt: f.run().outcome.t };
    });
    expect(s.state).toBe('result');
    expect(s.level).toBe(0);
    expect(s.asking).toBe(s.endedAt >= 1);
    if (s.asking) expect(await page.evaluate(() => (window as any).__fog.tick(11 * 60))).toBe('attract');
  });
});

// a fan who taps to start a level and walks off: the tap that cut the intro short is not play, so the booth asks
// instead of starting the next level, and is back on attract 10 s later
test.describe('still playing? after a tap that only started the level', () => {
  test.skip(!existsSync('web/dist-test/data/index.json'), 'no level data in the test build');
  test.use({ hasTouch: true });
  test('asked, then back to attract, never the next level', async ({ page }) => {
    await page.goto('/');
    await waitState(page, 'attract', 30000);
    await page.touchscreen.tap(400, 300);
    await waitState(page, 'intro', 5000);
    await page.evaluate(() => { const f = (window as any).__fog; f.manual(true); f.tick(60); });
    await page.touchscreen.tap(400, 300);         // GO, then nobody in play
    await waitState(page, 'play', 2000);
    const s = await page.evaluate(() => {
      const f = (window as any).__fog;
      while (f.state().state === 'play') f.tick(30);
      const atResult = f.state();
      const seen = new Set<string>();
      for (let i = 0; i < 11 * 2; i++) { f.tick(30); seen.add(f.state().state); }
      return { atResult, seen: [...seen], end: f.state() };
    });
    expect(s.atResult.state).toBe('result');
    expect(s.atResult.asking).toBe(true);
    expect(s.seen).not.toContain('intro');
    expect(s.end.state).toBe('attract');
  });
});

// attract -> three levels -> YOUR RUN on the film-capture clock, nobody steering; the clock stays frozen there
async function toFinal(page: Page) {
  await page.goto('/');
  await waitState(page, 'attract', 30000);
  await tap(page);
  await waitState(page, 'intro');
  const s = await page.evaluate(() => {
    const f = (window as any).__fog;
    f.manual(true);
    for (let i = 0; i < 5000 && f.state().state !== 'final'; i++) {
      const now = f.state();
      // a waiting intro never starts by itself (Task 23)
      if ((now.state === 'result' && now.stateT > 1) || (now.state === 'intro' && !now.counting)) { f.press('ArrowRight'); f.release('ArrowRight'); }
      f.tick(now.state === 'result' ? 1 : 30);
    }
    return f.state();
  });
  expect(s.state).toBe('final');
}

// Task 22: "the first arrow press right after the page loads is ignored"
test.describe('the first press counts', () => {
  test.skip(!existsSync('web/dist-test/data/index.json'), 'no level data in the test build');

  test('a press within 200 ms of load, while the data is still loading, starts one run once the game is ready', async ({ page }) => {
    await page.route('**/data/index.json', async r => { await new Promise(res => setTimeout(res, 1500)); await r.continue(); });
    await page.goto('/');                                 // returns at the page's load event
    const loaded = Date.now();
    await page.keyboard.press('ArrowUp');
    expect(Date.now() - loaded, 'the press came within 200 ms of load').toBeLessThan(200);
    expect((await st(page)).state, 'still loading when the press came').toBe('loading');
    await waitState(page, 'intro', 30000);
    const s = await st(page);
    expect(s.sessions).toBe(1);
    expect(s.level).toBe(0);
  });

  test('a press on the attract screen the moment it shows starts the run', async ({ page }) => {
    await page.goto('/');
    await page.waitForFunction(() => (window as any).__fog?.state().state === 'attract', null, { polling: 'raf', timeout: 30000 });
    await page.keyboard.press('ArrowUp');
    await waitState(page, 'intro');
    expect((await st(page)).sessions).toBe(1);
  });
});

// Task 22: "YOUR RUN" said ARROW KEY TO SIGN THE BOARD but moved on after 2 s, so the fan's arrow moved a letter
test.describe('YOUR RUN keeps its word', () => {
  test.skip(!existsSync('web/dist-test/data/index.json'), 'no level data in the test build');

  test('waits for a press; the press opens the initials and moves no letter', async ({ page }) => {
    await toFinal(page);
    const s = await page.evaluate(() => {
      const f = (window as any).__fog;
      f.tick(150);                                          // 2.5 s: the old screen had moved on by now
      const waiting = f.state();
      f.press('ArrowUp'); f.release('ArrowUp');
      const opened = f.state();
      f.tick(1);
      return { waiting, opened, after: f.state() };
    });
    expect(s.waiting.state, 'still on YOUR RUN after 2.5 s').toBe('final');
    expect(s.opened.state).toBe('initials');
    expect(s.after.initials, 'the press that left YOUR RUN is used up').toBe('AAA');
    await page.evaluate(() => { const f = (window as any).__fog; f.tick(36); f.press('ArrowUp'); f.release('ArrowUp'); f.tick(1); });
    expect((await st(page)).initials, 'the next press picks a letter').toBe('BAA');
  });

  test('moves on to the initials by itself after 6 s for the booth', async ({ page }) => {
    await toFinal(page);
    const s = await page.evaluate(() => {
      const f = (window as any).__fog;
      f.tick(354);                                          // 5.9 s
      const before = f.state().state;
      f.tick(12);                                           // 6.1 s
      return { before, after: f.state() };
    });
    expect(s.before).toBe('final');
    expect(s.after.state).toBe('initials');
    expect(s.after.initials).toBe('AAA');
  });

  // Task 23: "my one arrow press opened the initials screen with the cursor already on letter 2"
  test('one real key press on YOUR RUN opens the initials with the cursor on letter 1', async ({ page }) => {
    await toFinal(page);
    await page.evaluate(() => (window as any).__fog.tick(60));   // 1 s: past YOUR RUN's deaf half second
    await page.keyboard.press('ArrowRight');                       // a real key: queued, answered on the next frame
    await settle(page);
    const opened = await st(page);
    await page.evaluate(() => (window as any).__fog.tick(60));   // 1 s more: the initials hear presses again
    await settle(page);
    const after = await st(page);
    expect(opened.state).toBe('initials');
    expect([after.state, after.cursor, after.initials]).toEqual(['initials', 0, 'AAA']);
  });

  // Task 28: "The press that opened the initials screen also changed the first letter from A to B."
  test('a double tap on YOUR RUN opens the initials and changes no letter', async ({ page }) => {
    await toFinal(page);
    const s = await page.evaluate(() => {
      const f = (window as any).__fog;
      f.tick(60);                                                 // 1 s: past YOUR RUN's deaf half second
      f.press('ArrowUp'); f.release('ArrowUp'); f.tick(1);
      const opened = f.state();
      f.tick(17); f.press('ArrowUp'); f.release('ArrowUp'); f.tick(1);   // 0.3 s later: past one chord
      return { opened, after: f.state() };
    });
    expect(s.opened.state).toBe('initials');
    expect([s.after.state, s.after.cursor, s.after.initials, s.after.hint !== '']).toEqual(['initials', 0, 'AAA', true]);
  });

  test('a key held from YOUR RUN does nothing on the initials', async ({ page }) => {
    await toFinal(page);
    await page.keyboard.down('ArrowRight');                        // inside the deaf half second: ignored there
    await settle(page);
    await page.evaluate(() => (window as any).__fog.tick(Math.round(6.1 * 60)));   // the screen moves on by itself
    await settle(page);
    await page.evaluate(() => (window as any).__fog.tick(60));
    await settle(page);
    const s = await st(page);
    await page.keyboard.up('ArrowRight');
    expect([s.state, s.cursor, s.initials]).toEqual(['initials', 0, 'AAA']);
  });

  test('a double tap meant for the last result does not skip it', async ({ page }) => {
    await toFinal(page);
    const s = await page.evaluate(() => {
      const f = (window as any).__fog;
      f.press('ArrowRight'); f.release('ArrowRight');
      return f.state();
    });
    expect(s.state).toBe('final');
  });
});

// attract -> three levels -> initials on the film-capture clock, nobody steering, then 0.6 s more so the screen hears
// presses (it ignores them for its first 0.5 s); the clock stays frozen there, so the 30 s signing countdown waits
// while the test presses (presses are still answered every animation frame)
async function toInitials(page: Page) {
  await page.goto('/');
  await waitState(page, 'attract', 30000);
  await tap(page);
  await waitState(page, 'intro');
  const s = await page.evaluate(() => {
    const f = (window as any).__fog;
    f.manual(true);
    for (let i = 0; i < 5000 && f.state().state !== 'initials'; i++) {
      const now = f.state();
      if ((now.state === 'result' && now.stateT > 1) || (now.state === 'intro' && !now.counting)) { f.press('ArrowRight'); f.release('ArrowRight'); }
      f.tick(30);
    }
    if (f.state().state === 'initials') f.tick(36);
    return f.state();
  });
  expect(s.state).toBe('initials');
  expect(s.stateT).toBeGreaterThan(0.5);
  expect(s.initials).toBe('AAA');
}

// every press counts once, however short: a fan taps fast on the initials screen
test.describe('quick presses', () => {
  test.skip(!existsSync('web/dist-test/data/index.json'), 'no level data in the test build');

  test('3 presses of 20 ms each move the letter 3 times', async ({ page }) => {
    await toInitials(page);
    for (let i = 0; i < 3; i++) {
      await page.keyboard.down('ArrowUp');
      await page.waitForTimeout(20);
      await page.keyboard.up('ArrowUp');
      await page.waitForTimeout(20);
    }
    await page.waitForFunction(() => (window as any).__fog.state().initials === 'DAA', null, { timeout: 2000 });
    await page.waitForTimeout(300);              // and no press is counted twice
    expect((await st(page)).initials).toBe('DAA');
  });

  // Task 27: "Down, Right, Down, Right, Down, Right at about 350 ms spacing once landed only two presses"
  const DOWN_RIGHT = ['ArrowDown', 'ArrowRight', 'ArrowDown', 'ArrowRight', 'ArrowDown', 'ArrowRight'];
  for (const gap of [250, 120]) {
    test(`Down, Right three times ${gap} ms apart sign the letters exactly as pressed`, async ({ page }) => {
      await toInitials(page);
      const start = await st(page);
      for (const key of DOWN_RIGHT) { await tap(page, key); await page.waitForTimeout(gap); }
      await waitState(page, 'board', 5000);
      expect((await st(page)).initials).toBe(lettersAfter(start.initials, start.cursor, DOWN_RIGHT).initials);
    });
  }

  test('two presses that arrive in the same frame both land', async ({ page }) => {
    await toInitials(page);
    const start = await st(page);
    await page.evaluate(() => {
      for (const code of ['ArrowDown', 'ArrowRight']) {
        window.dispatchEvent(new KeyboardEvent('keydown', { code }));
        window.dispatchEvent(new KeyboardEvent('keyup', { code }));
      }
    });
    await settle(page);
    const s = await st(page);
    const want = lettersAfter(start.initials, start.cursor, ['ArrowDown', 'ArrowRight']);
    expect([s.initials, s.cursor]).toEqual([want.initials, want.cursor]);
  });
});

// the initials screen's rule (main.ts act): Up/Down step the letter with wrap-around, Right moves on (and signs on the
// last letter), Left moves back
function lettersAfter(initials: string, cursor: number, keys: string[]) {
  const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const ch = [...initials];
  let at = cursor;
  for (const k of keys) {
    if (k === 'ArrowUp' || k === 'ArrowDown') ch[at] = A[(A.indexOf(ch[at]) + (k === 'ArrowUp' ? 1 : A.length - 1)) % A.length];
    if (k === 'ArrowRight' && at < 2) at++;
    else if (k === 'ArrowRight') break;   // signed
    if (k === 'ArrowLeft' && at > 0) at--;
  }
  return { initials: ch.join(''), cursor: at };
}

// first load (Task 27.4): only the index, the walk grid and the map before the attract screen; the attract level and
// today's three right after it; the other levels only when staff press Shift+L
test.describe('first load', () => {
  test.skip(!existsSync('web/dist-test/data/index.json'), 'no level data in the test build');
  test('3 data requests before the attract screen, at most 4 levels after it', async ({ page }) => {
    const data: string[] = [];
    page.on('request', r => { const p = new URL(r.url()).pathname; if (p.includes('/data/')) data.push(p); });
    await page.goto('/');
    await waitState(page, 'attract', 30000);
    expect(data.filter(p => !p.includes('/levels/')).map(p => p.split('/').pop()).sort(), data.join('\n')).toEqual(['index.json', 'map.webp', 'walk.bin']);
    await page.waitForTimeout(1000);
    const levels = data.filter(p => p.includes('/levels/')).length;
    expect(levels, 'no other level fetched by itself').toBeLessThanOrEqual(4);
    await page.keyboard.down('Shift');
    await page.keyboard.press('KeyL');
    await page.keyboard.up('Shift');
    await expect.poll(() => data.length, { timeout: 10000 }).toBeGreaterThan(3 + levels);
  });
});

// the reviewer's empty board: right after signing, the game's TODAY'S BOARD has the signed row at once, and keeps it
// when a slow server answers with a board that does not list it yet
test.describe('the board after signing', () => {
  test.skip(!existsSync('web/dist-test/data/index.json'), 'no level data in the test build');
  test('the signed row shows at once and is never lost to a slow server', async ({ page }) => {
    await page.route('**/api/scores', async r => {
      if (r.request().method() === 'POST') await new Promise(x => setTimeout(x, 2500));
      await r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ scores: [] }) });
    });
    await toInitials(page);
    await tap(page, 'ArrowUp');                   // B
    await page.waitForTimeout(APART_MS);          // another key within CHORD_MS would be part of the same chord
    for (let i = 0; i < 3; i++) await tap(page, 'ArrowRight');
    await page.waitForFunction(() => (window as any).__fog.state().state === 'board', null, { timeout: 2000 });
    const rows = async () => (await page.evaluate(() => (window as any).__fog.boardList())) as string[];
    expect((await rows()).some(r => r.startsWith('BAA ')), 'the signed row, before the server answers').toBe(true);
    for (let t = 0; t < 8; t++) {               // through the slow POST and the board fetched after it
      await page.waitForTimeout(500);
      expect((await rows()).some(r => r.startsWith('BAA ')), `the signed row at ${(t + 1) * 0.5} s`).toBe(true);
    }
  });
});

// a kiosk: Back stays in the game, and TODAY'S BEST survives the server going away
test.describe('kiosk', () => {
  test('browser Back does not leave the game', async ({ page }) => {
    await page.goto('about:blank');
    await page.goto('/');
    await waitState(page, 'attract', 30000);
    const url = page.url();
    await tap(page);                              // the first press
    await waitState(page, 'intro');
    for (let i = 0; i < 2; i++) {
      await page.evaluate(() => history.back()).catch(() => { /* the page left: checked below */ });
      await page.waitForTimeout(500);
      expect(page.url()).toBe(url);
      expect(await page.evaluate(() => typeof (window as any).__fog)).toBe('object');
    }
    expect((await st(page)).state).not.toBe('loading');
  });

  test("with the server gone, TODAY'S BEST shows the last board it saw, marked offline", async ({ page }) => {
    await page.addInitScript(() => {
      const day = new Date().toISOString().slice(0, 10);
      localStorage.setItem('fog-last-board', JSON.stringify({ day, at: Date.now(), scores: [{ initials: 'OFF', score: 777 }] }));
    });
    await page.route('**/api/scores', r => r.abort());
    await page.goto('/');
    await waitState(page, 'attract', 30000);
    await page.waitForFunction(() => (window as any).__fog.state().offline);
    expect((await st(page)).board).toBe(1);
  });
});

// a pad on the table instead of a keyboard: a fake standard-mapping pad the page polls every frame
const PAD_A = 0, PAD_UP = 12, PAD_RIGHT = 15;
async function setPad(page: Page, s: { axes?: number[]; buttons?: number[] }) {
  await page.evaluate(s => {
    const p = (window as any).__pad;
    p.axes = s.axes ?? [0, 0, 0, 0];
    p.buttons.forEach((b: any, i: number) => { b.pressed = !!s.buttons?.includes(i); b.value = b.pressed ? 1 : 0; });
  }, s);
}
async function padTap(page: Page, button: number) {
  await setPad(page, { buttons: [button] });
  await page.waitForTimeout(150);
  await setPad(page, {});
  await page.waitForTimeout(150);
}
async function runnerAt(page: Page) {
  return page.evaluate(() => { const r = (window as any).__fog.run(); return [r.x, r.y] as [number, number]; });
}

test.describe('gamepad', () => {
  test.skip(!existsSync('web/dist-test/data/index.json'), 'no level data in the test build');
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      const pad = {
        id: 'Booth pad (fake)', index: 0, connected: true, mapping: 'standard', timestamp: 0, axes: [0, 0, 0, 0],
        buttons: Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })),
      };
      (window as any).__pad = pad;
      Object.defineProperty(navigator, 'getGamepads', { value: () => [pad, null, null, null], configurable: true });
    });
  });

  test('a pad alone plays from attract into level 1', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', e => errors.push(String(e)));
    await page.goto('/');
    await waitState(page, 'attract', 30000);

    await padTap(page, PAD_A);                  // A starts a session, like any arrow
    await waitState(page, 'intro', 5000);
    expect((await st(page)).level).toBe(0);

    await page.waitForFunction(() => (window as any).__fog.state().stateT > 0.7);
    await padTap(page, PAD_RIGHT);              // the d-pad is an arrow
    await waitState(page, 'play', 2000);        // well before the intro's own start at 3 s
    expect((await st(page)).level).toBe(0);

    // a stick nudge inside the 0.4 dead zone does not move the light
    const before = await runnerAt(page);
    await setPad(page, { axes: [0.3, -0.3, 0, 0] });
    await page.waitForTimeout(400);
    expect(await runnerAt(page)).toEqual(before);

    // a full push steers it; try each way in case the start is against a wall
    let moved = false;
    for (const axes of [[1, 0], [0, -1], [-1, 0], [0, 1]]) {
      const from = await runnerAt(page);
      await setPad(page, { axes: [...axes, 0, 0] });
      await page.waitForTimeout(300);
      await setPad(page, {});
      const to = await runnerAt(page);
      moved = Math.hypot(to[0] - from[0], to[1] - from[1]) > 20;
      if (moved) break;
    }
    expect(moved).toBe(true);
    expect(errors).toEqual([]);
  });

  test('3 d-pad presses of 20 ms each move the letter 3 times', async ({ page }) => {
    await toInitials(page);
    for (let i = 0; i < 3; i++) {
      await setPad(page, { buttons: [PAD_UP] });
      await page.waitForTimeout(20);
      await setPad(page, {});
      await page.waitForTimeout(20);
    }
    await page.waitForFunction(() => (window as any).__fog.state().initials === 'DAA', null, { timeout: 2000 });
    await page.waitForTimeout(300);
    expect((await st(page)).initials).toBe('DAA');
  });
});

// a phone held sideways: no keyboard, one finger
test.describe('touch', () => {
  test.skip(!existsSync('web/dist-test/data/index.json'), 'no level data in the test build');
  test.use({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true });

  test('a touch-first device says TAP / SWIPE from the first screen, before any touch', async ({ page }) => {
    await page.goto('/');
    await waitState(page, 'attract', 30000);
    expect(await page.evaluate(() => matchMedia('(pointer: coarse)').matches)).toBe(true);
    expect((await st(page)).words).toBe('touch');
  });

  test('taps start the game and a held finger steers the light', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', e => errors.push(String(e)));
    await page.goto('/');
    await waitState(page, 'attract', 30000);
    await expect(page.locator('#turn')).toBeHidden();
    await page.touchscreen.tap(420, 200);
    await waitState(page, 'intro', 5000);
    await page.waitForFunction(() => (window as any).__fog.state().stateT > 0.7);
    await page.touchscreen.tap(420, 200);
    await waitState(page, 'play', 2000);

    const cdp = await page.context().newCDPSession(page);
    const finger = (type: string, x: number, y: number) =>
      cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] } as any);
    let moved = false;
    for (const [dx, dy] of [[100, 0], [0, -100], [-100, 0], [0, 100]]) {   // in case the start is against a wall
      const from = await runnerAt(page);
      await finger('touchStart', 420, 200);
      await finger('touchMove', 420 + dx, 200 + dy);
      await page.waitForTimeout(300);
      await finger('touchEnd', 420 + dx, 200 + dy);
      const to = await runnerAt(page);
      moved = Math.hypot(to[0] - from[0], to[1] - from[1]) > 20;
      if (moved) break;
    }
    expect(moved).toBe(true);
    expect(errors).toEqual([]);
  });

  // the reviewer's hidden YOU: a thumb dragged right onto the runner leaves the knob's edge 80 CSS px off it
  test('the stick knob never covers the runner', async ({ page }) => {
    await page.goto('/');
    await waitState(page, 'attract', 30000);
    await page.touchscreen.tap(420, 200);
    await waitState(page, 'intro', 5000);
    await page.evaluate(() => { const f = (window as any).__fog; f.manual(true); f.tick(60); f.press('ArrowUp'); f.release('ArrowUp'); f.tick(1); });
    expect((await st(page)).state).toBe('play');
    const box = (await page.locator('#c').boundingBox())!;
    const cdp = await page.context().newCDPSession(page);
    const finger = (type: string, x: number, y: number) =>
      cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] } as any);
    const runner = await page.evaluate(() => { const f = (window as any).__fog, r = f.run(); return f.project(r.x, r.y) as [number, number]; });
    const [rx, ry] = [box.x + runner[0] * box.width / 1920, box.y + runner[1] * box.height / 1080];
    // the thumb goes down near the runner, on the side toward the screen's centre (the closer play camera draws the
    // runner low on a phone, so a point below it can be off the screen), and slides onto it
    const [x0, y0] = [rx + (runner[0] < 960 ? 60 : -60), ry + (runner[1] < 540 ? 40 : -40)];
    expect(x0 > box.x && x0 < box.x + box.width && y0 > box.y && y0 < box.y + box.height, 'the thumb goes down on the screen').toBe(true);
    await finger('touchStart', x0, y0);
    await finger('touchMove', rx, ry);
    const [s, state] = await page.evaluate(() => { const f = (window as any).__fog; f.tick(1); return [f.stick(), f.state().state]; });
    await finger('touchEnd', rx, ry);
    expect(state, 'still playing when the stick is read').toBe('play');
    expect(s, 'the stick is drawn').not.toBeNull();
    const knobEdgePx = (Math.hypot(s.knob[0] - s.runner[0], s.knob[1] - s.runner[1]) - 46) * box.width / 1920;
    expect(knobEdgePx).toBeGreaterThanOrEqual(80 - 0.5);
  });
});

test.describe('keyboard booth', () => {
  test.skip(!existsSync('web/dist-test/data/index.json'), 'no level data in the test build');
  test('a desk with a mouse and keys says ARROW KEY, not TAP', async ({ page }) => {
    await page.goto('/');
    await waitState(page, 'attract', 30000);
    expect((await st(page)).words).toBe('keys');
  });
});

// a phone held sideways at 844x390: every word over the map stays inside the screen with a margin, no two overlap,
// no word sits on the HUD, and the HUD is drawn larger so its text reads
test.describe('phone landscape', () => {
  test.skip(!existsSync('web/dist-test/data/index.json'), 'no level data in the test build');
  test.use({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true });
  const overlap = (a: number[], b: number[]) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];

  async function checkWords(page: Page, screen: string) {
    const cssW = (await page.locator('#c').boundingBox())!.width;
    const margin = 8 * 1920 / cssW - 0.5;   // 8 CSS px, in canvas units
    const { words, hud } = await page.evaluate(() => (window as any).__fog.labels());
    expect(words.length, `${screen}: words drawn`).toBeGreaterThan(0);
    for (const w of words) {
      const [x0, y0, x1, y1] = w.box;
      expect(x0 >= margin && y0 >= margin && x1 <= 1920 - margin && y1 <= 1080 - margin, `${screen}: "${w.s}" inside the screen`).toBe(true);
    }
    words.forEach((a: any, i: number) => words.forEach((b: any, j: number) => {
      if (i < j) expect(overlap(a.box, b.box), `${screen}: "${a.s}" and "${b.s}" overlap`).toBe(false);
    }));
    if (screen === 'play') {
      for (const w of words) for (const b of hud) expect(overlap(w.box, b), `"${w.s}" on the HUD`).toBe(false);
      expect(hud[0][2], 'the level panel is larger than on the booth screen').toBeGreaterThan(418);
    }
  }

  test('labels and HUD fit the screen on the intro card and at the start of play', async ({ page }, info) => {
    const errors: string[] = [];
    page.on('pageerror', e => errors.push(String(e)));
    await page.goto('/');
    await waitState(page, 'attract', 30000);
    await page.touchscreen.tap(420, 200);
    await waitState(page, 'intro', 5000);
    await page.evaluate(() => { const f = (window as any).__fog; f.manual(true); f.tick(60); });
    await checkWords(page, 'intro');
    await page.screenshot({ path: info.outputPath('intro-844x390.png') });
    await page.evaluate(() => { const f = (window as any).__fog; f.press('ArrowUp'); f.release('ArrowUp'); f.tick(30); });
    expect((await st(page)).state).toBe('play');
    await checkWords(page, 'play');
    await page.screenshot({ path: info.outputPath('play-844x390.png') });
    expect(errors).toEqual([]);
  });

  // Task 43.4: grown with the HUD the minimap covered the left quarter of the play field (an enemy's dome sat under
  // it); it is now no larger than 110 CSS px needs, under a fifth of the canvas's width
  test('no HUD text under 12 CSS px; the minimap has no legend, is at least 110 CSS px and under a fifth of the width', async ({ page }) => {
    await page.goto('/');
    await waitState(page, 'attract', 30000);
    expect((await st(page)).words, 'the attract screen says TAP TO PLAY').toBe('touch');
    const sizes = await page.evaluate(() => (window as any).__fog.hudSizes());
    expect(sizes.text).toBeGreaterThanOrEqual(12 - 0.01);
    expect(sizes.legend).toBe(false);
    expect(sizes.minimap === 0 || sizes.minimap >= 110 - 0.5, `minimap ${sizes.minimap} CSS px`).toBe(true);
    const cssW = (await page.locator('#c').boundingBox())!.width;
    expect(sizes.minimap, `minimap ${sizes.minimap} CSS px on a canvas ${cssW} CSS px wide`).toBeLessThan(cssW / 5);
    const { hud } = await page.evaluate(() => (window as any).__fog.labels());
    expect(hud[hud.length - 1][2], 'the minimap box as drawn ends before a fifth of the canvas').toBeLessThan(1920 / 5);
  });

  // Task 61.6: "Phone landscape: the match box, timer and minimap cover about 40% of the screen." In play the HUD's
  // parts as drawn (the level panel, the time panel, the score line, the minimap) cover at most 20% of the canvas
  // (summed: an upper bound on what they cover together), and the goal line is drawn in the level panel, not over the
  // play area
  test('in play the HUD covers at most 20% of the screen and the goal line sits in the level panel', async ({ page }, info) => {
    await page.goto('/');
    await waitState(page, 'attract', 30000);
    await page.touchscreen.tap(420, 200);
    await waitState(page, 'intro', 5000);
    const s = await page.evaluate(() => {
      const f = (window as any).__fog;
      f.manual(true); f.tick(60);
      f.press('ArrowUp'); f.release('ArrowUp'); f.tick(30);
      return { state: f.state().state, ...f.labels(), sizes: f.hudSizes() };
    });
    expect(s.state).toBe('play');
    await page.screenshot({ path: info.outputPath('hud-844x390.png') });
    const area = (b: number[]) => Math.max(0, b[2] - b[0]) * Math.max(0, b[3] - b[1]);
    const share = s.hud.reduce((n: number, b: number[]) => n + area(b), 0) / (1920 * 1080);
    expect(share, `the HUD covers ${(share * 100).toFixed(1)}% of the screen`).toBeLessThanOrEqual(0.2);
    expect(s.hud.length, 'level panel, time panel, score line and minimap: no goal banner of its own').toBeLessThanOrEqual(4);
    const [b0, b1, b2, b3] = s.banner, [p0, p1, p2, p3] = s.hud[0];
    expect(b0 >= p0 && b1 >= p1 && b2 <= p2 && b3 <= p3, `the goal line [${s.banner}] inside the level panel [${s.hud[0]}]`).toBe(true);
    expect(s.sizes.text, 'the HUD text still reads').toBeGreaterThanOrEqual(12 - 0.01);
    if (s.arrow) for (const b of s.hud) expect(s.arrow[0] < b[2] && s.arrow[2] > b[0] && s.arrow[1] < b[3] && s.arrow[3] > b[1], 'the goal arrow on the HUD').toBe(false);
  });
});

// Task 28.4: on the attract screen in the flat view the footer line ("Replaying: ...") never overlaps the board (the
// map as drawn) nor today's best, and the map stays clear of today's best. The slab view's orbit is not checked here.
for (const [width, height] of [[1920, 1080], [1280, 720], [844, 390]]) {
  test.describe(`attract footer at ${width}x${height}`, () => {
    test.skip(!existsSync('web/dist-test/data/index.json'), 'no level data in the test build');
    test.use({ viewport: { width, height } });
    const overlap = (a: number[], b: number[]) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];

    test('the footer sits below the map, clear of today\'s best', async ({ page }) => {
      await page.goto('/');
      await waitState(page, 'attract', 30000);
      await page.waitForFunction(() => (window as any).__fog.attract()?.footer, null, { timeout: 30000 });
      const a = await page.evaluate(() => (window as any).__fog.attract());
      test.skip(a.map === null, 'the slab view draws no flat map on attract');
      const map = [a.map[0][0], a.map[1][1], a.map[1][0], a.map[0][1]];   // corners (0, 0) and (MAPN, MAPN) to a box
      expect(map[3], 'the whole map on the screen').toBeLessThanOrEqual(1080);
      expect(overlap(a.footer, map), 'the footer over the map').toBe(false);
      if (a.best) {
        expect(overlap(a.footer, a.best), "the footer over today's best").toBe(false);
        expect(overlap(map, a.best), "the map under today's best").toBe(false);
      }
    });
  });
}

// Words over the map in the first seconds of every daily level of today and the next 7 days (Task 24): sampled every
// 0.5 s through the intro card and the first 5 s of play (nobody steering), on the booth screen, a 1280x720 laptop
// and a phone held sideways. No two words' boxes intersect, YOU and the name tags sit on no other actor's dot nor on
// the light, and in play no word sits on a HUD panel or the minimap. The name tags are at least 14 CSS px at 1280x720
// (and in step with the screen above it) and at least 12 CSS px on the phone; Task 65.5: at most 28 px at 1920x1080,
// scaled.
// Task 35.6: the gold goal arrow never sits on the "Reach the ... unseen" banner (at 844x390 the grown banner rose
// over the arrow's edge).
// Task 59.1: the HUD panels draw over the map and its dots; a closing enemy under a panel shows as an edge mark.
for (const [width, height] of [[1920, 1080], [1280, 720], [844, 390]]) {
  test.describe(`labels in the first seconds at ${width}x${height}`, () => {
    test.skip(!existsSync('web/dist-test/data/index.json'), 'no level data in the test build');
    test.use({ viewport: { width, height } });
    const overlap = (a: number[], b: number[]) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];

    test('no two labels intersect, none sits on a dot or the HUD, on the daily levels of today and the next 7 days', async ({ page }) => {
      test.setTimeout(900000);
      await page.goto('/');
      await waitState(page, 'attract', 30000);
      const days = Array.from({ length: 8 }, (_, k) => new Date(Date.now() + k * 86400000).toISOString().slice(0, 10));
      const ids: string[] = await page.evaluate(days => {
        const f = (window as any).__fog;
        return [...new Set(days.flatMap((d: string) => f.levels(d) as string[]))];
      }, days);
      expect(ids.length).toBeGreaterThanOrEqual(3);
      let samples = 0, arrows = 0;
      for (const [k, id] of ids.entries()) {
        // Task 50.1: every other level as level 2, which has the gold arrow (level 1 has the gold ghost and no arrow
        // while the ghost is far from the goal)
        await page.evaluate(async ([id, second]) => {
          const f = (window as any).__fog;
          f.manual(true);
          await f.playFirst(id, second);
          f.tick(0);   // draw the intro's first frame: labels() reads the last drawn one, and the frozen clock drew none
        }, [id, k % 2 === 1] as const);
        const frames = await page.evaluate(() => {
          const f = (window as any).__fog, out: any[] = [];
          let playS = 0;
          while (playS <= 5) {
            const state = f.state().state;
            if (state !== 'intro' && state !== 'play') break;
            out.push({ state, t: f.state().stateT, ...f.labels(), sights: f.sights(), marks: f.marks() });
            f.tick(30);
            if (state === 'play') playS += 0.5;
          }
          return out;
        });
        expect(frames.some(s => s.state === 'intro'), `${id}: intro sampled`).toBe(true);
        expect(frames.some(s => s.state === 'play'), `${id}: play sampled`).toBe(true);
        for (const s of frames) {
          const at = `${id} ${s.state} ${s.t.toFixed(1)} s`;
          expect(s.words.some((w: any) => w.s === 'YOU'), `${at}: YOU drawn`).toBe(true);
          s.words.forEach((a: any, i: number) => s.words.forEach((b: any, j: number) => {
            if (i < j) expect(overlap(a.box, b.box), `${at}: "${a.s}" and "${b.s}" overlap`).toBe(false);
          }));
          const dotted = new Set(s.dots.map((d: any) => d.s));
          for (const w of s.words.filter((w: any) => dotted.has(w.s))) for (const d of s.dots) {
            if (d.s !== w.s) expect(overlap(w.box, d.box), `${at}: "${w.s}" on ${d.s}'s dot`).toBe(false);
          }
          if (s.state === 'play') for (const w of s.words) for (const b of s.hud) expect(overlap(w.box, b), `${at}: "${w.s}" on the HUD`).toBe(false);
          // Task 43.4: a goal on the screen in play keeps its name (at 844x390 "NORTH PIT" hid under the match panel)
          const [gx, gy] = s.goal.at;
          if (s.state === 'play' && gx > 40 && gx < 1880 && gy > 40 && gy < 1040) {
            expect(s.words.some((w: any) => w.s === s.goal.s), `${at}: the goal's name "${s.goal.s}" drawn`).toBe(true);
          }
          if (s.arrow) {
            arrows++;
            expect(overlap(s.arrow, s.banner), `${at}: the goal arrow on the goal banner`).toBe(false);
          }
          // Task 59.1: the HUD draws over the map; a closing enemy whose dot a HUD part covers gets an edge mark, and no
          // mark sits on the HUD
          if (s.state === 'play') {
            const closing = new Set(s.sights.map((c: any) => c.name.toUpperCase()));
            for (const d of s.dots.filter((d: any) => d.enemy && closing.has(d.s.toUpperCase()) && s.hud.some((b: number[]) => overlap(d.box, b)))) {
              expect(s.marks.some((m: any) => m.names.includes(d.s.toUpperCase())), `${at}: ${d.s}'s dot under the HUD is marked`).toBe(true);
            }
            for (const m of s.marks) for (const b of s.hud) expect(overlap(m.box, b), `${at}: the ${m.name} mark on the HUD`).toBe(false);
          }
          expect(s.tagPx, `${at}: name tags in CSS px`).toBeGreaterThanOrEqual(width >= 1280 ? 14 * width / 1280 - 0.01 : 12 - 0.05);
          // Task 65.5: at most 28 px at 1920x1080, scaled with the screen (the phone's 12 CSS px floor wins over it)
          if (width >= 1280) expect(s.tagPx, `${at}: name tags at most 28 px at 1920 wide`).toBeLessThanOrEqual(28 * width / 1920 + 0.01);
        }
        samples += frames.length;
        await page.evaluate(() => { const f = (window as any).__fog; f.manual(false); });
        await operatorCombo(page);
        await waitState(page, 'attract', 5000);
      }
      expect(samples).toBeGreaterThanOrEqual(ids.length * 12);
      expect(arrows, 'the goal arrow sampled').toBeGreaterThan(0);
    });
  });
}

// Task 59.2: "the NORTH PIT arrow sat bottom-left pointing down while the pit was up-left on the minimap". On every
// daily level of today and the next 7 days, played as level 2 (the gold arrow), with the camera 5000 map units from
// the goal in 8 directions: the arrow, when drawn, sits on the goal's side of the camera centre and points at the goal.
// Task 65.3: "Level 2: at the start the off-screen goal marker 'SOUTH PIT' sits at the top edge pointing up; the pit is
// south." Run by both projects: the arrow also points the goal's way on the map from the screen's centre (north up, so
// east and west, north and south keep their signs), in the slab view too, where a goal behind the camera came out
// mirrored.
test.describe('the goal arrow points at the goal', () => {
  test.skip(!existsSync('web/dist-test/data/index.json'), 'no level data in the test build');

  test('from every camera position, on the daily levels of today and the next 7 days, in the flat and the slab view', async ({ page }) => {
    test.setTimeout(600000);
    await page.goto('/');
    await waitState(page, 'attract', 30000);
    await page.waitForFunction(() => (window as any).__fog.state().ready);   // the slab is set up (Task 64)
    await page.evaluate(() => (window as any).__fog.lite());
    const days = Array.from({ length: 8 }, (_, k) => new Date(Date.now() + k * 86400000).toISOString().slice(0, 10));
    const ids: string[] = await page.evaluate(days => {
      const f = (window as any).__fog;
      return [...new Set(days.flatMap((d: string) => f.levels(d) as string[]))];
    }, days);
    let drawn = 0;
    for (const id of ids) {
      const shots = await page.evaluate(async id => {
        const f = (window as any).__fog, out: any[] = [];
        f.manual(true);
        await f.playFirst(id, true);
        for (let k = 0; k < 40 && f.state().state !== 'play'; k++) f.tick(30);
        out.push({ d: 'at level start', arrow: f.goalArrow() });   // Task 65.3: as the play camera draws it
        const [gx, gy] = f.run().L.goal;
        for (let d = 0; d < 8; d++) {
          const t = d * Math.PI / 4;
          f.view(gx + 5000 * Math.cos(t), gy + 5000 * Math.sin(t), 3000);
          out.push({ d, arrow: f.goalArrow() });
        }
        return out;
      }, id);
      for (const { d, arrow } of shots) {
        if (!arrow) continue;
        drawn++;
        const [gx, gy] = arrow.goal, at = `${id} camera ${d}`;
        expect((arrow.x - 960) * (gx - 960) + (arrow.y - 540) * (gy - 540), `${at}: on the goal's side`).toBeGreaterThan(0);
        const toGoal = Math.atan2(gy - arrow.y, gx - arrow.x);
        expect(Math.cos(arrow.angle - toGoal), `${at}: points at the goal`).toBeCloseTo(1, 6);
        const east = arrow.mapGoal[0] - arrow.at[0], north = arrow.mapGoal[1] - arrow.at[1], far = Math.hypot(east, north);
        // only clear parts: an arrow slid off a sight (clearOfSight) turns a little
        if (Math.abs(east) > 0.3 * far) expect(Math.sign(Math.cos(arrow.angle)), `${at}: east or west, as on the map`).toBe(Math.sign(east));
        if (Math.abs(north) > 0.3 * far) expect(Math.sign(Math.sin(arrow.angle)), `${at}: north or south, as on the map`).toBe(-Math.sign(north));
      }
      await page.evaluate(() => (window as any).__fog.manual(false));
      await operatorCombo(page);
      await waitState(page, 'attract', 5000);
    }
    expect(drawn, 'the goal arrow drawn (none while the guide shows WAIT)').toBeGreaterThan(0);
  });
});

// Task 26.1: every intro card shows the runner and the goal together. On each daily level of today and the next 7
// days (the featured level among them), on its first frame and 1.5 s in: the runner and the goal ring's points are on
// the screen and off the card's text band and prompt, and the goal's name is drawn inside the screen, clear of both.
// Task 28.4: every line of the card, the league line last, sits in the band's solid part 12 units under the line
// before it, and no line touches the goal's ring or name. No third of the screen is left empty: in the flat view (past
// the map's edge it is the dark off-map fill) each third is at most a quarter outside both the map as drawn and the
// card's band.
// Run by both projects ("slab view" in the title): the flat view, and the slab view at the lite tier.
for (const [width, height] of [[1920, 1080], [1280, 720], [844, 390]]) {
  test.describe(`intro cards at ${width}x${height}`, () => {
    test.skip(!existsSync('web/dist-test/data/index.json'), 'no level data in the test build');
    test.use({ viewport: { width, height } });
    const inBox = ([x, y]: number[], b: number[]) => x >= b[0] && x <= b[2] && y >= b[1] && y <= b[3];
    const overlap = (a: number[], b: number[]) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];
    // each 640-unit third of the screen's width: how much of it is outside both the map's corners' span across and the
    // side card's band (canvas units)
    const emptyThirds = (map: number[][], band: number[] | null) => [0, 1, 2].map(k => {
      const a = k * 640, b = a + 640;
      const mx0 = Math.min(...map.map(p => p[0])), mx1 = Math.max(...map.map(p => p[0]));
      const spans = [[mx0, mx1], ...(band ? [[band[0], band[2]]] : [])].map(([x0, x1]) => [Math.max(a, x0), Math.min(b, x1)]).filter(([x0, x1]) => x1 > x0).sort((p, q) => p[0] - q[0]);
      let covered = 0, end = a;
      for (const [x0, x1] of spans) { covered += Math.max(0, x1 - Math.max(x0, end)); end = Math.max(end, x1); }
      return 640 - covered;
    });

    test('frame the runner and the goal with its name, clear of the card text, in the flat and the slab view', async ({ page }) => {
      test.setTimeout(600000);
      await page.goto('/');
      await waitState(page, 'attract', 30000);
      await page.waitForFunction(() => (window as any).__fog.state().ready);   // the slab is set up (Task 64)
      await page.evaluate(() => (window as any).__fog.lite());
      const slabView: boolean = await page.evaluate(() => (window as any).__fog.slab());
      const days = Array.from({ length: 8 }, (_, k) => new Date(Date.now() + k * 86400000).toISOString().slice(0, 10));
      const ids: string[] = await page.evaluate(days => {
        const f = (window as any).__fog;
        return [...new Set(days.flatMap((d: string) => f.levels(d) as string[]))];
      }, days);
      expect(ids.length).toBeGreaterThanOrEqual(3);
      for (const id of ids) {
        const shots = await page.evaluate(async id => {
          const f = (window as any).__fog, out: any[] = [];
          f.manual(true);
          await f.playFirst(id);
          for (const n of [0, 90]) {   // the first frame, then 1.5 s in (before the ease to the follow camera)
            f.tick(n);
            out.push({ t: f.state().stateT, intro: f.intro(), words: f.labels().words });
          }
          return out;
        }, id);
        for (const s of shots) {
          const at = `${id} at ${s.t.toFixed(1)} s`;
          expect(s.intro, `${at}: on the intro card`).not.toBeNull();
          const { runner, ring, goal, band, prompt, lines, text, side, map } = s.intro;
          for (const [what, p] of [['the runner', runner], ...ring.map((q: number[], i: number) => [`ring point ${i}`, q])]) {
            expect(inBox(p, [0, 0, 1920, 1080]), `${at}: ${what} on the screen`).toBe(true);
            expect(inBox(p, band) || inBox(p, prompt), `${at}: ${what} under the card's text`).toBe(false);
          }
          const name = s.words.find((w: any) => w.s === goal);
          expect(name, `${at}: "${goal}" drawn`).toBeTruthy();
          expect(inBox([name.box[0], name.box[1]], [0, 0, 1920, 1080]) && inBox([name.box[2], name.box[3]], [0, 0, 1920, 1080]), `${at}: "${goal}" on the screen`).toBe(true);
          expect(overlap(name.box, band) || overlap(name.box, prompt), `${at}: "${goal}" under the card's text`).toBe(false);
          (lines as { s: string; box: number[] }[]).forEach((l, i) => {
            expect(l.box[0] >= text[0] - 0.01 && l.box[2] <= text[2] + 0.01 && l.box[1] >= text[1] - 0.01 && l.box[3] <= text[3] + 0.01, `${at}: "${l.s}" on the card's solid band`).toBe(true);
            if (i) expect(l.box[1] - lines[i - 1].box[3], `${at}: "${l.s}" with the line above`).toBeCloseTo(12, 1);
            expect(overlap(l.box, name.box), `${at}: "${l.s}" over "${goal}"`).toBe(false);
            for (const p of ring) expect(inBox(p, l.box), `${at}: "${l.s}" over the goal ring`).toBe(false);
          });
          if (!slabView) for (const [k, dark] of emptyThirds(map, side === 'top' ? null : band).entries()) {
            expect(dark, `${at}: screen third ${k + 1} outside the map and the card (${side} card)`).toBeLessThanOrEqual(160);
          }
        }
        await page.evaluate(() => { const f = (window as any).__fog; f.manual(false); });
        await operatorCombo(page);
        await waitState(page, 'attract', 5000);
      }
    });

    // Task 35.3: "the level 1 intro card's edge gradient covers the runner's start light" (slab view). Today's levels,
    // each opened as level 1 (it counts down by itself), every 0.1 s of the whole intro: while the card is drawn, the
    // runner's light as drawn (its halo's box) and the goal ring's points keep off the card's band, its lines and its
    // prompt; the card is gone before the camera eases into the follow camera, so it never covers them on the way.
    test('the card keeps off the runner\'s light and the goal through the whole intro, in the flat and the slab view', async ({ page }) => {
      test.setTimeout(300000);
      await page.goto('/');
      await waitState(page, 'attract', 30000);
      await page.evaluate(() => (window as any).__fog.lite());
      const ids: string[] = await page.evaluate(() => (window as any).__fog.levels());
      for (const id of ids) {
        const shots = await page.evaluate(async id => {
          const f = (window as any).__fog, out: any[] = [];
          f.manual(true);
          await f.playFirst(id);
          for (let n = 0; n < 60 && f.state().state === 'intro'; n++) {
            f.tick(n ? 6 : 0);
            const intro = f.intro();
            if (intro) out.push({ t: f.state().stateT, intro });
          }
          return out;
        }, id);
        expect(shots.length, `${id}: intro frames`).toBeGreaterThan(20);
        expect(shots.some(s => s.intro.card === 0), `${id}: the card is gone before play`).toBe(true);
        for (const s of shots) {
          const at = `${id} at ${s.t.toFixed(1)} s`;
          const { light, ring, band, prompt, lines, card } = s.intro;
          if (!card) continue;
          expect(overlap(light, band) || overlap(light, prompt), `${at}: the card over the runner's light`).toBe(false);
          for (const l of lines) expect(overlap(light, l.box), `${at}: "${l.s}" over the runner's light`).toBe(false);
          ring.forEach((p: number[], i: number) => {
            expect(inBox(p, band) || inBox(p, prompt), `${at}: the card over ring point ${i}`).toBe(false);
          });
        }
        await page.evaluate(() => { const f = (window as any).__fog; f.manual(false); });
        await operatorCombo(page);
        await waitState(page, 'attract', 5000);
      }
    });
  });
}

// Task 26.4: no black strip. On today's level 1 at 1280x720 and on a phone held sideways, through the first 5 s of
// play (nobody steering), every column of the canvas has a pixel brighter than the dark off-map fill (COL.bg #03050a
// under the vignette); at 1280x720 the level panel takes at most 22% of the screen's width.
for (const [width, height] of [[1280, 720], [844, 390]]) {
  test.describe(`the map fills the screen at ${width}x${height}`, () => {
    test.skip(!existsSync('web/dist-test/data/index.json'), 'no level data in the test build');
    test.use({ viewport: { width, height } });

    test('no screen column is all black on level 1', async ({ page }, info) => {
      await page.goto('/');
      await waitState(page, 'attract', 30000);
      await page.evaluate(async () => {
        const f = (window as any).__fog;
        f.manual(true);
        await f.playFirst(f.levels()[0]);
        f.tick(200);   // level 1's intro counts down by itself and eases into the play camera: 3.3 s
      });
      expect((await st(page)).state).toBe('play');
      for (let s = 0; s <= 5; s++) {
        const dark = await page.evaluate(s => {
          // one second on (a draw only at 0 s), read in the same task as the draw: the slab canvas under the 2D canvas,
          // as the screen shows them
          const state = (window as any).__fog.tick(s ? 60 : 0);
          const c = document.getElementById('c') as HTMLCanvasElement, slab = document.getElementById('slab') as HTMLCanvasElement | null;
          const copy = document.createElement('canvas'); copy.width = c.width; copy.height = c.height;
          const g = copy.getContext('2d')!;
          if ((window as any).__fog.slab() && slab) g.drawImage(slab, 0, 0, c.width, c.height);
          g.drawImage(c, 0, 0);
          const { data, width: w, height: h } = g.getImageData(0, 0, c.width, c.height);
          const lit = new Uint8Array(w);
          for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
            const i = (y * w + x) * 4;
            if (Math.max(data[i], data[i + 1], data[i + 2]) > 16) lit[x] = 1;
          }
          return { black: lit.reduce((n, v) => n + (v ? 0 : 1), 0), w, state };
        }, s);
        if (dark.state !== 'play') break;
        if (dark.black) await page.screenshot({ path: info.outputPath(`black-${s}s.png`) });
        expect(dark.black, `${s} s into play: all-black columns of ${dark.w}`).toBe(0);
      }
      if (width === 1280) {
        const hud = await page.evaluate(() => (window as any).__fog.labels().hud);
        expect(hud[0][2] / 1920, 'the level panel, share of the screen width').toBeLessThanOrEqual(0.22);
      }
    });
  });
}

// the runner reads from two metres: its bright blob (the slab under the 2D canvas, both composited as on the screen)
// is at least 28 px across at 1080p. The slab view's check is in slab.spec.ts.
test.describe('the runner on the screen', () => {
  test.skip(!existsSync('web/dist-test/data/index.json'), 'no level data in the test build');
  test('the flat view draws the runner at least 28 px across', async ({ page }, info) => {
    await page.goto('/');
    await waitState(page, 'attract', 30000);
    await page.evaluate(() => { const f = (window as any).__fog; f.manual(true); f.press('ArrowRight'); f.release('ArrowRight'); });
    await waitState(page, 'intro');
    await page.evaluate(() => { const f = (window as any).__fog; f.tick(60); f.press('ArrowUp'); f.release('ArrowUp'); f.tick(30); });
    expect((await st(page)).state).toBe('play');
    const across = await page.evaluate(runnerBlob);
    await page.screenshot({ path: info.outputPath('runner-flat.png') });
    expect(across, 'the runner\'s bright blob, px across at 1080p').toBeGreaterThanOrEqual(28);
  });
});

// the initials screen with no letter picked says what giving up means
test.describe('initials hint', () => {
  test.skip(!existsSync('web/dist-test/data/index.json'), 'no level data in the test build');
  test('"Pick a letter to keep your score" until a letter is picked, for a run off today\'s top 10', async ({ page }) => {
    await boardOf(page, 10);
    await toInitials(page);
    expect((await st(page)).hint).toBe('Pick a letter to keep your score');
    await tap(page, 'ArrowUp');
    await page.waitForFunction(() => (window as any).__fog.state().initials === 'BAA', null, { timeout: 2000 });
    expect((await st(page)).hint).toBe('');
  });
});

test.describe('portrait phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  test('asks to turn the phone sideways', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('#turn')).toBeVisible();
    await expect(page.locator('#turn')).toHaveText('Turn your phone sideways');
    await expect(page.locator('#widen')).toBeHidden();
  });
});

// Task 26.5: a desktop window taller than it is wide gets the same card, worded for a window
test.describe('narrow desktop window', () => {
  test.use({ viewport: { width: 390, height: 844 } });
  test('asks to make the window wider, and not in a landscape window', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('#widen')).toBeVisible();
    await expect(page.locator('#widen')).toHaveText('Make this window wider than it is tall');
    await expect(page.locator('#turn')).toBeHidden();
    await page.setViewportSize({ width: 1280, height: 720 });
    await expect(page.locator('#widen')).toBeHidden();
  });
});
