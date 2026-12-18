// The slab view on the screen: the 3D board renders at the full tier within its draw budget, the runner is a light, a
// sight dome's ground circle sits at the engine's radius (checked by projecting the engine's own position), a slow
// device steps full -> lite -> flat for that load only, and ?view=flat keeps the 2D drawing.
// Runs in the "slab" Playwright project against the test build (npm run build:test); skips without level data.
import { test, expect, Page } from '@playwright/test';
import { existsSync } from 'node:fs';
import { runnerBlob } from './runner-blob';

test.skip(!existsSync('web/dist-test/data/index.json'), 'no level data in the test build');

// attract -> intro -> play on the film-capture clock, a second into the level
async function playOnFilmClock(page: Page, url = '/') {
  await page.goto(url);
  await page.waitForFunction(() => (window as any).__fog?.state().state === 'attract' && (window as any).__fog.state().ready, null, { timeout: 30000 });
  await page.evaluate(() => {
    const f = (window as any).__fog;
    f.manual(true);
    f.press('ArrowRight'); f.release('ArrowRight');
  });
  await page.waitForFunction(() => (window as any).__fog.state().state === 'intro');
  await page.evaluate(() => {
    const f = (window as any).__fog;
    f.tick(60);
    f.press('ArrowUp'); f.release('ArrowUp');
    f.tick(60);
  });
  expect(await page.evaluate(() => (window as any).__fog.state().state)).toBe('play');
}

test('the slab view renders: a lit board, and the runner brighter than the stone around it', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(String(e)));
  await playOnFilmClock(page);
  expect(await page.evaluate(() => (window as any).__fog.slab())).toBe(true);
  const look = await page.evaluate(() => {
    const f = (window as any).__fog, r = f.run();
    f.tick(1);
    const c = document.getElementById('slab') as HTMLCanvasElement;
    const copy = document.createElement('canvas'); copy.width = c.width; copy.height = c.height;
    const g = copy.getContext('2d')!; g.drawImage(c, 0, 0);
    const k = c.width / 1920;
    const lum = (x: number, y: number) => {
      const p = g.getImageData(Math.round(x * k), Math.round(y * k), 1, 1).data;
      return 0.2126 * p[0] + 0.7152 * p[1] + 0.0722 * p[2];
    };
    const all: number[] = [];
    for (let x = 40; x < 1920; x += 80) for (let y = 40; y < 1080; y += 80) all.push(lum(x, y));
    const [sx, sy] = f.project(r.x, r.y, 60);
    const ring: number[] = [];
    for (let a = 0; a < 16; a++) ring.push(lum(sx + 260 * Math.cos(a * Math.PI / 8), sy + 260 * Math.sin(a * Math.PI / 8)));
    return { mean: all.reduce((a, b) => a + b, 0) / all.length, runner: lum(sx, sy), ring: ring.sort((a, b) => a - b)[8] };
  });
  await page.screenshot({ path: test.info().outputPath('slab-play.png') });
  expect(look.mean, 'not a black frame').toBeGreaterThan(8);
  expect(look.runner, 'the runner is a light').toBeGreaterThan(look.ring + 40);
  expect(errors).toEqual([]);
});

test('the slab view draws the runner at least 28 px across at 1080p, with YOU next to it', async ({ page }) => {
  await playOnFilmClock(page);
  const across = await page.evaluate(runnerBlob);
  const you = await page.evaluate(() => {
    const f = (window as any).__fog, r = f.run();
    const w = f.labels().words.find((w: any) => w.s === 'YOU');
    return w ? { box: w.box as number[], light: f.project(r.x, r.y, 60) as number[] } : null;
  });
  await page.screenshot({ path: test.info().outputPath('slab-runner.png') });
  expect(across, "the runner's bright blob, px across at 1080p").toBeGreaterThanOrEqual(28);
  expect(you, 'YOU drawn').not.toBeNull();
  // above the light when that spot is free, else below or beside it (labels.ts placeYou): never on it, always near it
  const [x0, y0, x1, y1] = you!.box, [lx, ly] = you!.light;
  expect(lx >= x0 && lx <= x1 && ly >= y0 && ly <= y1, 'YOU not on the light').toBe(false);
  expect(Math.hypot(Math.max(x0 - lx, 0, lx - x1), Math.max(y0 - ly, 0, ly - y1)), 'YOU within 150 px of the light').toBeLessThanOrEqual(150);
});

test("the slab view draws a dome's ground circle within one cell of the engine radius", async ({ page }) => {
  await playOnFilmClock(page);
  const found = await page.evaluate(() => {
    const f = (window as any).__fog, r = f.run();
    const RC = 1150, WC = 100;
    const e = r.enemies.map((x: any) => x.tr).find((tr: any) => tr.isAlive(r.t) && !Number.isNaN(tr.at(r.t)[0]));
    if (!e) return null;
    const [ex, ey] = e.at(r.t);
    f.view(ex, ey, 7600);   // camera on the enemy at the play tilt, the old wider play span (Task 46.1 plays closer)
    // one frame with nothing on the slab canvas but this enemy's ground circle (no board, pieces, shell or other
    // domes; the 2D overlay is a separate canvas), so the only red edge is the one the player reads as "seen"
    f.ring(ex, ey);
    const c = document.getElementById('slab') as HTMLCanvasElement;
    const copy = document.createElement('canvas'); copy.width = c.width; copy.height = c.height;
    const g = copy.getContext('2d')!; g.drawImage(c, 0, 0);
    const k = c.width / 1920;
    // how much redder than green a map point (z = 0) is drawn; null off screen
    const red = (x: number, y: number) => {
      const [sx, sy] = f.project(x, y, 0);
      if (sx < 0 || sx >= 1920 || sy < 0 || sy >= 1080) return null;
      const p = g.getImageData(Math.round(sx * k), Math.round(sy * k), 1, 1).data;
      return p[0] - p[1];
    };
    // along each way out from the enemy: the farthest distance still drawn red (the outer edge of the ground band)
    const edges: number[] = [];
    for (let a = 0; a < 16; a++) {
      const ux = Math.cos(a * Math.PI / 8), uy = Math.sin(a * Math.PI / 8);
      let at = -1, seen = false;
      for (let d = RC - 300; d <= RC + 300; d += 5) {
        const v = red(ex + ux * d, ey + uy * d);
        if (v === null) continue;
        seen = true;
        if (v > 60) at = d;
      }
      if (seen) edges.push(at);
    }
    return { edges, RC, WC };
  });
  test.skip(!found, 'no enemy alive at the start of this level');
  await page.screenshot({ path: test.info().outputPath('slab-dome.png') });
  const { edges, RC, WC } = found!;
  expect(edges.length, 'the ground circle is on screen around the enemy').toBeGreaterThan(8);
  for (const d of edges) expect(Math.abs(d - RC)).toBeLessThanOrEqual(WC);
});

// Only raised stone may look like a wall: every sampled floor cell is drawn clearly brighter than every sampled stone
// top. A check of the materials, so it runs at the lite tier, where software WebGL would put the game: the full tier's
// shadows, focus blur and vignette darken floor on purpose. Cells come from walk.bin: floor with open floor two cells
// all round and SOUTH_CLEAR cells to the south (the camera looks north from 35 degrees over the table, so stone up to
// that far south stands in front of the floor), stone tops with stone two cells all round (off the lighter rim).
// Samples near a sight dome, a puck, the runner's light or the goal ring are left out: those add light on purpose.
// So is floor just north of a tower, which the tower stands in front of, and anything seen through a dome's red glass:
// from a low camera a dome 1150 high stands in front of stone well past its ground circle (Task 23's opener
// 3000378-g4-2728-tactical-pit has a stone top 1400 units north of an enemy behind its shell).
const FLOOR_OVER_STONE = 25;   // luminance, 0-255
// walk cells: a 220-unit wall seen at 70 degrees from straight down (the film's 55 plus half the 30 degree field of
// view, the top of the screen) hides 220 * tan 70 = 604 units of floor behind it, about 6 cells; one more for the rim
const SOUTH_CLEAR = 7;
test('the slab view draws every floor cell clearly brighter than every stone top', async ({ page }) => {
  await playOnFilmClock(page);
  expect(await page.evaluate(() => (window as any).__fog.lite())).toBe('lite');
  const looks = await page.evaluate(south => {
    const f = (window as any).__fog, r = f.run();
    const N = 150, WC = 100, WALL_H = 220, RC = 1150, RT = 1100;
    const m: Uint8Array = r.walk.m;
    const same = (i: number, j: number, want: number, back = 2) => {
      for (let a = -2; a <= 2; a++) for (let b = -back; b <= 2; b++) {
        const p = i + a, q = j + b;
        if ((p >= 0 && p < N && q >= 0 && q < N ? m[p * N + q] : 0) !== want) return false;
      }
      return true;
    };
    const lit: [number, number, number][] = [[r.x, r.y, 900], [r.L.goal[0], r.L.goal[1], 500]];
    const domes: [number, number, number][] = [];
    for (const e of r.enemies) if (e.tr.isAlive(r.t)) { const [x, y] = e.tr.at(r.t); if (!Number.isNaN(x)) domes.push([x, y, RC]); }
    for (const a of r.allies) if (a.tr.isAlive(r.t)) { const [x, y] = a.tr.at(r.t); lit.push([x, y, 250]); }
    for (const w of r.enemyTowersAt(r.t)) domes.push([w.x, w.y, RT]);
    for (const [x, y, R] of domes) lit.push([x, y, R + 150]);
    for (const w of r.towers) lit.push([w.x, w.y, 250]);
    // a tower (240 high, radius 80) stands in front of the floor north of it, like stone: 240 * tan 70 = 660 units;
    // toward the screen's sides it leans out in perspective, up to about half its height
    const tall = r.towers.map((w: any) => [w.x, w.y]);
    const hidden = (x: number, y: number) => tall.some(([tx, ty]: number[]) => Math.abs(x - tx) <= 80 + WC + 120 && y - ty >= 0 && y - ty <= 660 + WC);
    const dark = (x: number, y: number) => lit.every(([lx, ly, R]) => Math.hypot(x - lx, y - ly) > R) && !hidden(x, y);
    f.view(7500, 7500, 7600);
    const c = document.getElementById('slab') as HTMLCanvasElement;
    const copy = document.createElement('canvas'); copy.width = c.width; copy.height = c.height;
    const g = copy.getContext('2d')!; g.drawImage(c, 0, 0);
    const k = c.width / 1920, px = g.getImageData(0, 0, c.width, c.height).data;
    // each dome's outline on the screen, one cell wide of its glass: the hull of its shell's points as drawn (a solid
    // hemisphere seen in perspective is convex)
    const hull = (pts: number[][]) => {
      pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
      const turn = (o: number[], a: number[], b: number[]) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
      const half = (list: number[][]) => list.reduce((h: number[][], p) => {
        while (h.length >= 2 && turn(h[h.length - 2], h[h.length - 1], p) <= 0) h.pop();
        h.push(p); return h;
      }, []);
      const lower = half(pts), upper = half([...pts].reverse());
      return [...lower.slice(0, -1), ...upper.slice(0, -1)];
    };
    const glass = domes.map(([x, y, R]) => {
      const pts: number[][] = [];
      for (let a = 0; a < 48; a++) for (let e = 0; e <= 8; e++) {
        const az = a * Math.PI / 24, el = e * Math.PI / 16, s = R + WC;
        pts.push(f.project(x + s * Math.cos(el) * Math.cos(az), y + s * Math.cos(el) * Math.sin(az), s * Math.sin(el)));
      }
      return hull(pts);
    });
    const inside = (q: number[], h: number[][]) => h.every((p, i) => {
      const n = h[(i + 1) % h.length];
      return (n[0] - p[0]) * (q[1] - p[1]) - (n[1] - p[1]) * (q[0] - p[0]) >= 0;
    });
    const behindGlass = (x: number, y: number, z: number) => { const q = f.project(x, y, z); return glass.some(h => inside(q, h)); };
    const lum = (x: number, y: number, z: number) => {
      const [sx, sy] = f.project(x, y, z);
      if (sx < 10 || sx > 1910 || sy < 10 || sy > 1070) return null;
      const o = (Math.round(sy * k) * c.width + Math.round(sx * k)) * 4;
      return 0.2126 * px[o] + 0.7152 * px[o + 1] + 0.0722 * px[o + 2];
    };
    const floor: number[] = [], stone: number[] = [];
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
      const x = (i + 0.5) * WC, y = (j + 0.5) * WC;
      if (!dark(x, y)) continue;
      const open = same(i, j, 1, south), walled = !open && same(i, j, 0);
      if ((open || walled) && behindGlass(x, y, open ? 0 : WALL_H)) continue;
      const v = open ? lum(x, y, 0) : walled ? lum(x, y, WALL_H) : null;
      if (v === null) continue;
      (open ? floor : stone).push(v);
    }
    return { floor, stone };
  }, SOUTH_CLEAR);
  await page.screenshot({ path: test.info().outputPath('slab-floor-stone.png') });
  const { floor, stone } = looks;
  expect(floor.length, 'floor cells sampled').toBeGreaterThan(50);
  expect(stone.length, 'stone tops sampled').toBeGreaterThan(20);
  expect(Math.min(...floor), `darkest floor vs brightest stone top ${Math.max(...stone)}`).toBeGreaterThan(Math.max(...stone) + FLOOR_OVER_STONE);
});

test('the slab view boots at the full tier and draws a play frame in at most 40 draw calls', async ({ page }) => {
  await playOnFilmClock(page);
  const seen = await page.evaluate(() => {
    const f = (window as any).__fog;
    f.tick(1);
    return { tier: f.tier(), calls: f.drawCalls(), session: sessionStorage.getItem('fog-tier') };
  });
  expect(seen.tier).toBe('full');
  expect(seen.session).toBe('full');
  expect(seen.calls, 'draw calls, shadow and focus passes included').toBeGreaterThan(0);
  expect(seen.calls).toBeLessThanOrEqual(40);
});

// a weak booth laptop: every frame takes 60 ms of busy work once play starts; the guard watches attract and play all
// along and steps down one tier at most every 3 s: lite, then the flat view, then a lower flat resolution. Task 69.4:
// the device keeps the tier it stepped to (localStorage), so a reload starts flat: the view never flips on reload.
// The page is a quarter of 1080p: software WebGL takes seconds per full-size slab frame, and the guard judges 3 s of
// frames, so at 1080p each step waits on a handful of frames and the test on the renderer, not on the ladder.
test('the slab view on a slow device: full, then lite, then flat; a reload stays flat', async ({ page }) => {
  test.setTimeout(180000);
  await page.setViewportSize({ width: 960, height: 540 });
  await page.goto('/');
  await page.waitForFunction(() => (window as any).__fog?.state().state === 'attract' && (window as any).__fog.state().ready, null, { timeout: 30000 });
  expect(await page.evaluate(() => (window as any).__fog.tier())).toBe('full');
  await page.keyboard.press('ArrowRight');
  await page.waitForFunction(() => (window as any).__fog.state().state === 'intro');
  await page.waitForTimeout(200);   // a press of its own, not part of the chord that opened the intro (CHORD_MS)
  await page.keyboard.press('ArrowRight');
  await page.waitForFunction(() => (window as any).__fog.state().state === 'play');
  // the game clock crawls, so the runner standing still is not caught before the ladder has stepped (level 1 has a
  // sight passing near the start since Task 21); the guard measures wall-clock frames
  await page.evaluate(() => { (window as any).__fog.setSpeed(0.05); (window as any).__fog.slow(60); });
  await page.waitForFunction(() => (window as any).__fog.tier() === 'lite', null, { timeout: 20000 });
  expect(await page.evaluate(() => (window as any).__fog.slab())).toBe(true);
  // tearing down the software WebGL context blocks the page once for several seconds under SwiftShader (7.5 s
  // measured), so the wait is wall clock with room for that
  await page.waitForFunction(() => !(window as any).__fog.slab(), null, { timeout: 45000 });
  expect(await page.evaluate(() => (window as any).__fog.tier())).toBe('flat');
  await expect(page.locator('#slab')).toBeHidden();
  await page.waitForFunction(() => (window as any).__fog.resStep() > 0, null, { timeout: 8000 });
  expect((await page.evaluate(() => (window as any).__fog.state())).state).toBe('play');
  const kept = () => page.evaluate(() => [sessionStorage.getItem('fog-tier'), localStorage.getItem('fog-view'), localStorage.getItem('fog-device-tier')]);
  expect(await kept()).toEqual(['flat', null, 'flat']);

  // the reload resumes the run in level 1's play, where it was (Tasks 46.5 and 59.6)
  await page.reload();
  await page.waitForFunction(() => (window as any).__fog?.state().state === 'play', null, { timeout: 30000 });
  expect(await page.evaluate(() => [(window as any).__fog.tier(), (window as any).__fog.slab()])).toEqual(['flat', false]);
  await expect(page.locator('#slab')).toBeHidden();
  expect(await kept()).toEqual(['flat', null, 'flat']);
});

test('?film always draws the full tier, however slow the device', async ({ page }) => {
  await page.goto('/?film');
  await page.waitForFunction(() => (window as any).__fog?.state().state === 'attract' && (window as any).__fog.state().ready, null, { timeout: 30000 });
  await page.evaluate(() => (window as any).__fog.slow(60));
  await page.waitForTimeout(5000);
  expect(await page.evaluate(() => [(window as any).__fog.tier(), (window as any).__fog.slab()])).toEqual(['full', true]);
});

test('?view=flat keeps the 2D drawing in the slab view project', async ({ page }) => {
  await playOnFilmClock(page, '/?view=flat');
  expect(await page.evaluate(() => [(window as any).__fog.slab(), (window as any).__fog.tier()])).toEqual([false, 'flat']);
  await expect(page.locator('#slab')).toBeHidden();
});
