// The slab view on the screen: the 3D board renders, the runner is a light, a sight dome's ground circle sits at the
// engine's radius (checked by projecting the engine's own position), and ?view=flat keeps the 2D drawing.
// Runs in the "slab" Playwright project against the test build (npm run build:test); skips without level data.
import { test, expect, Page } from '@playwright/test';
import { existsSync } from 'node:fs';

test.skip(!existsSync('web/dist-test/data/index.json'), 'no level data in the test build');

// attract -> intro -> play on the film-capture clock, a second into the level
async function playOnFilmClock(page: Page, url = '/') {
  await page.goto(url);
  await page.waitForFunction(() => (window as any).__fog?.state().state === 'attract', null, { timeout: 30000 });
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

test("the slab view draws a dome's ground circle within one cell of the engine radius", async ({ page }) => {
  await playOnFilmClock(page);
  const found = await page.evaluate(() => {
    const f = (window as any).__fog, r = f.run();
    const RC = 1150, WC = 100;
    const e = r.enemies.map((x: any) => x.tr).find((tr: any) => tr.isAlive(r.t) && !Number.isNaN(tr.at(r.t)[0]));
    if (!e) return null;
    const [ex, ey] = e.at(r.t);
    f.view(ex, ey, 7600);   // camera on the enemy, the play view's span and tilt
    const c = document.getElementById('slab') as HTMLCanvasElement;
    const copy = document.createElement('canvas'); copy.width = c.width; copy.height = c.height;
    const g = copy.getContext('2d')!; g.drawImage(c, 0, 0);
    const k = c.width / 1920;
    // how much redder than green a map point (z = 0) is drawn; null where it is off screen, or not open floor with
    // open floor on its camera side too (a stone 220 tall, seen 30° from the south, hides up to ~130 units of floor)
    const red = (x: number, y: number) => {
      if (!r.walk.ok(x, y) || !r.walk.ok(x, y - 200)) return null;
      const [sx, sy] = f.project(x, y, 0);
      if (sx < 0 || sx >= 1920 || sy < 0 || sy >= 1080) return null;
      const p = g.getImageData(Math.round(sx * k), Math.round(sy * k), 1, 1).data;
      return p[0] - p[1];
    };
    // along each way out from the enemy: the distance where the red band ends (the sharpest drop in redness).
    // Only ways out that face the camera (south, east, west; the camera tilts from the south): there the line of
    // sight to a floor point just outside the circle never passes through the dome's shell. On the north side it
    // does, and the drop found there is the shell's silhouette, not the ground circle.
    const edges: number[] = [];
    for (const [ux, uy] of [[1, 0], [-1, 0], [0, -1], [0.7071, -0.7071], [-0.7071, -0.7071]]) {
      let best = 0, at = -1, prev: number | null = null;
      for (let d = RC - 300; d <= RC + 300; d += 10) {
        const v = red(ex + ux * d, ey + uy * d);
        if (v === null) { prev = null; continue; }
        if (prev !== null && prev - v > best) { best = prev - v; at = d - 5; }
        prev = v;
      }
      if (best > 25) edges.push(at);
    }
    return { edges, RC, WC };
  });
  test.skip(!found, 'no enemy alive at the start of this level');
  await page.screenshot({ path: test.info().outputPath('slab-dome.png') });
  const { edges, RC, WC } = found!;
  expect(edges.length, 'the ground circle shows on open floor somewhere around the enemy').toBeGreaterThan(0);
  for (const d of edges) expect(Math.abs(d - RC)).toBeLessThanOrEqual(WC);
});

test('?view=flat keeps the 2D drawing in the slab view project', async ({ page }) => {
  await playOnFilmClock(page, '/?view=flat');
  expect(await page.evaluate(() => (window as any).__fog.slab())).toBe(false);
  await expect(page.locator('#slab')).toBeHidden();
});
