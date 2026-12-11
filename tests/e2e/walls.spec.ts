// One wall look, checked on the screen: a small wall blob, a big wall and the floor around them, as the play screen
// draws them. Walls (small blobs included) must be clearly darker than any floor, worn paths included.
// Runs against the test build (npm run build:test); skips without level data.
import { test, expect } from '@playwright/test';
import { existsSync } from 'node:fs';

const SPAN = 2000;   // map units across the screen height: a walk cell is 54 px

type Looks = { blob: number[]; wall: number[]; floor: number[]; at: [number, number] } | null;

const median = (v: number[]) => { const s = [...v].sort((a, b) => a - b); return s[Math.floor(s.length / 2)]; };

test.skip(!existsSync('web/dist-test/data/index.json'), 'no level data in the test build');

test('a small wall blob is drawn as dark as the big walls, and both clearly darker than the floor', async ({ page }) => {
  await page.goto('/');
  await page.waitForFunction(() => (window as any).__fog?.state().state === 'attract', null, { timeout: 30000 });
  await page.keyboard.press('ArrowRight');
  await page.waitForFunction(() => (window as any).__fog.state().state === 'intro');
  await page.waitForFunction(() => (window as any).__fog.state().stateT > 0.7);
  await page.keyboard.press('ArrowRight');
  await page.waitForFunction(() => (window as any).__fog.state().state === 'play');

  const looks: Looks = await page.evaluate((span) => {
    const f = (window as any).__fog;
    f.manual(true);
    const m: Uint8Array = f.run().walk.m, N = 150, WC = 100, W = 1920, H = 1080;
    const open = (i: number, j: number) => i >= 0 && i < N && j >= 0 && j < N && m[i * N + j] === 1;
    const around = (i: number, j: number, r: number, want: boolean) => {
      for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) if (open(i + a, j + b) !== want) return false;
      return true;
    };
    // small blobs: blocked boxes of up to 2 x 2 cells, all blocked, with open floor all round
    let best: [number, number, number, number] | null = null, bestD = Infinity;
    for (let i0 = 1; i0 < N - 2; i0++) for (let j0 = 1; j0 < N - 2; j0++) for (const [w, h] of [[1, 1], [2, 1], [1, 2], [2, 2]]) {
      let ok = true;
      for (let a = -1; a <= w && ok; a++) for (let b = -1; b <= h && ok; b++) {
        const inside = a >= 0 && a < w && b >= 0 && b < h;
        if (open(i0 + a, j0 + b) === inside) ok = false;
      }
      const d = Math.hypot((i0 + w / 2) * WC - 7500, (j0 + h / 2) * WC - 7500);
      if (ok && d < bestD) { best = [i0, j0, w, h]; bestD = d; }
    }
    if (!best) return null;
    const [i0, j0, w, h] = best;
    const cx = (i0 + w / 2) * WC, cy = (j0 + h / 2) * WC;
    f.view(cx, cy, span);
    const cv = document.getElementById('c') as HTMLCanvasElement;
    const g = cv.getContext('2d')!, k = cv.width / W, s = H / span;
    const lum = (i: number, j: number) => {
      const x = W / 2 + ((i + 0.5) * WC - cx) * s, y = H / 2 - ((j + 0.5) * WC - cy) * s;
      if (x < 320 || x > W - 340 || y < 200 || y > H - 100) return null;   // off the HUD panels and the minimap
      const p = g.getImageData(Math.round(x * k), Math.round(y * k), 1, 1).data;
      return 0.2126 * p[0] + 0.7152 * p[1] + 0.0722 * p[2];
    };
    const blob: number[] = [], wall: number[] = [], floor: number[] = [];
    for (let a = 0; a < w; a++) for (let b = 0; b < h; b++) { const v = lum(i0 + a, j0 + b); if (v !== null) blob.push(v); }
    const ri = Math.ceil(W / 2 / s / WC) + 1, rj = Math.ceil(H / 2 / s / WC) + 1;
    for (let i = i0 - ri; i <= i0 + ri; i++) for (let j = j0 - rj; j <= j0 + rj; j++) {
      const v = lum(i, j);
      if (v === null) continue;
      if (around(i, j, 2, false)) wall.push(v);
      else if (around(i, j, 1, true)) floor.push(v);
    }
    return { blob, wall, floor, at: [cx, cy] as [number, number] };
  }, SPAN);

  test.skip(!looks, 'no small wall blob on this map');
  await page.screenshot({ path: test.info().outputPath('small-blob.png') });
  const { blob, wall, floor } = looks!;
  expect(blob.length).toBeGreaterThan(0);
  expect(floor.length).toBeGreaterThan(20);
  const floorLow = [...floor].sort((a, b) => a - b)[Math.floor(floor.length * 0.1)];
  expect(median(blob), `blob at ${looks!.at}`).toBeLessThan(floorLow - 10);
  if (wall.length) {
    expect(Math.abs(median(blob) - median(wall))).toBeLessThan(10);   // one wall look
    expect(median(wall)).toBeLessThan(floorLow - 10);
  }
});
