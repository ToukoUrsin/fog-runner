// Task 59.8: "on slow GPUs the game steps down to the flat view and then halves the canvas resolution; text turns
// visibly blurry". On a 2x screen a slow flat view steps its resolution down (speed.ts); the words then draw on a
// full-resolution canvas over the game's (textlayer.ts), and the game canvas itself draws none.
import { test, expect } from '@playwright/test';

test.use({ viewport: { width: 960, height: 540 }, deviceScaleFactor: 2 });

// the pixels of canvas `id` inside a box given in 1920x1080 canvas units that are opaque (ink) or near white (white)
const pixelsIn = ([id, box]: readonly [string, number[]]) => {
  const c = document.getElementById(id) as HTMLCanvasElement, k = c.width / 1920;
  const [x0, y0, x1, y1] = box.map(v => Math.round(v * k));
  const px = c.getContext('2d')!.getImageData(x0, y0, x1 - x0, y1 - y0).data;
  let ink = 0, white = 0;
  for (let i = 0; i < px.length; i += 4) {
    if (px[i + 3] > 0) ink++;
    if (px[i] > 200 && px[i + 1] > 200 && px[i + 2] > 200) white++;
  }
  return { ink, white };
};

test('a slow flat view draws below full resolution with its words at full resolution', async ({ page }) => {
  test.setTimeout(60000);
  await page.goto('/');
  await page.waitForFunction(() => (window as any).__fog?.state().state === 'attract', null, { timeout: 30000 });
  expect(await page.evaluate(() => (window as any).__fog.textLayer().on), 'off at full resolution').toBe(false);
  await expect(page.locator('#text')).toBeHidden();

  await page.evaluate(() => (window as any).__fog.slow(60));
  await page.waitForFunction(() => (window as any).__fog.textLayer().on, null, { timeout: 20000 });
  const layer = await page.evaluate(() => { const f = (window as any).__fog; f.slow(0); return f.textLayer(); });
  expect(layer.game, 'the game canvas below full resolution').toBeLessThan(1920);
  expect(layer.width, 'the words at the screen\'s full resolution: 960 CSS px at 2x').toBe(1920);
  await expect(page.locator('#text')).toBeVisible();

  // attract's title "FOG RUNNER" (centred at 960, 330, 150 high) is on the words' canvas
  await page.evaluate(() => (window as any).__fog.manual(true));
  await page.evaluate(() => (window as any).__fog.tick(1));
  const title = [560, 200, 1360, 345];
  const words = await page.evaluate(pixelsIn, ['text', title] as const);
  expect(words.ink, 'the title drawn on the words\' canvas').toBeGreaterThan(5000);
  // and only there: the game canvas under it is the dimmed map, with no white glyphs
  const game = await page.evaluate(pixelsIn, ['c', title] as const);
  expect(game.white, 'no white title glyphs on the lower-resolution game canvas').toBe(0);
});
