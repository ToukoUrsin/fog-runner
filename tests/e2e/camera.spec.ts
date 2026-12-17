// Task 61.1: "Enemies are mostly off-screen and shown only as edge arrows and a small minimap, so the line watches a
// glowing dot in fog." The scripted casual bot (scripts/bots.ts) plays the sessions of today and the next 7 days at
// 1920x1080 and 1280x720, headless as offscreen.spec.ts (__fog.step aims the camera, nothing drawn). On every checked
// frame of play with a sight that comes within NEAR units of the runner in the next AHEAD s (its edge, against where
// the runner is now), the frame shows it when that sight's dot is on the screen; at least SHOWN of those frames show
// every such sight. Frames with no sight that near are left out: they show every one trivially. The flat view, whose
// camera __fog.project reads at once (the slab's projection follows only a drawn frame); both views use one camera.
// Runs against the test build (npm run build:test); skips without level data.
import { test, expect, Page } from '@playwright/test';
import { existsSync } from 'node:fs';

const DAYS = 8;
const NEAR = 1200, AHEAD = 2, SHOWN = 0.8;
const STEP = 3;   // engine frames (at 30 fps) between the checks
const RESULT_QUIET_S = 1;   // as offscreen.spec.ts: the result takes its A once quiet this long

type Tally = { frames: number; shown: number; missed: string[] };

async function waitState(page: Page, s: string, ms = 60000) {
  await page.waitForFunction(x => (window as any).__fog?.state().state === x, s, { timeout: ms, polling: 100 });
}
const dayAfter = (k: number) => new Date(Date.now() + k * 86400000).toISOString().slice(0, 10);

// one session of the day's levels, the bot steering; after each step of play, whether every near sight's dot is shown
async function tallySession(page: Page, day: string): Promise<Tally> {
  await page.evaluate(d => (window as any).__fog.playDay(d), day);
  await waitState(page, 'intro');
  return page.evaluate(({ step, quiet, near, ahead }) => {
    const f = (window as any).__fog;
    const RC = 1150, RT = 1100, W = 1920, H = 1080;
    const tally: Tally = { frames: 0, shown: 0, missed: [] };
    // the sights (name, dot now) whose edge comes within `near` of (x, y) between t and t + ahead
    const nearSights = (r: any, x: number, y: number, t: number) => {
      const out: { name: string; at: [number, number] }[] = [];
      const within = (px: number, py: number, rad: number) => Math.hypot(px - x, py - y) - rad <= near;
      for (const w of r.enemyTowersAt(t)) if (within(w.x, w.y, RT)) out.push({ name: `tower ${w.x},${w.y}`, at: [w.x, w.y] });
      for (const e of r.enemies) {
        if (!e.tr.isAlive(t)) continue;
        const now = e.tr.at(t);
        if (Number.isNaN(now[0])) continue;
        for (let dt = 0; dt <= ahead + 1e-6; dt += 0.25) {
          if (!e.tr.isAlive(t + dt)) continue;
          const [px, py] = e.tr.at(t + dt);
          if (!Number.isNaN(px) && within(px, py, RC)) { out.push({ name: e.name, at: [now[0], now[1]] }); break; }
        }
      }
      return out;
    };
    const onScreen = ([x, y]: [number, number]) => { const [sx, sy] = f.project(x, y, 0); return sx >= 0 && sx <= W && sy >= 0 && sy <= H; };
    f.manual(true);
    for (let n = 0; n < 100000; n++) {
      const s = f.state().state;
      if (s !== 'intro' && s !== 'play' && s !== 'result') break;
      if (s === 'result') { if (f.state().stateT > quiet) f.padA(); f.step(step, 30); continue; }
      if (s !== 'play') { f.padA(); f.step(step, 30); continue; }
      f.step(step, 30);
      if (f.state().state !== 'play') continue;
      const r = f.run(), sights = nearSights(r, r.x, r.y, r.t);
      if (!sights.length) continue;
      tally.frames++;
      const off = sights.filter(q => !onScreen(q.at)).map(q => q.name);
      if (off.length) tally.missed.push(`${r.L.id} ${r.t.toFixed(1)} s: ${off.join(', ')}`);
      else tally.shown++;
    }
    return tally;
  }, { step: STEP, quiet: RESULT_QUIET_S, near: NEAR, ahead: AHEAD });
}

for (const [width, height] of [[1920, 1080], [1280, 720]]) {
  test.describe(`the booth camera shows the near sights at ${width}x${height}`, () => {
    test.skip(!existsSync('web/dist-test/data/index.json'), 'no level data in the test build');
    test.use({ viewport: { width, height } });

    for (let k = 0; k < DAYS; k++) {
      test(`${k ? `day +${k}` : 'today'}: at least ${SHOWN * 100}% of frames show every sight coming within ${NEAR} units in ${AHEAD} s`, async ({ page }) => {
        test.setTimeout(90000);
        await page.goto('/?view=flat');
        await waitState(page, 'attract', 30000);
        expect(await page.evaluate(() => (window as any).__fog.slab())).toBe(false);
        await page.evaluate(() => (window as any).__fog.bot('casual', 1));
        const day = dayAfter(k);
        const t = await tallySession(page, day);
        test.skip(t.frames === 0, `${day}: no sight came near the casual bot`);
        expect(t.shown / t.frames, `${day}: ${t.shown} of ${t.frames} frames; missed e.g. ${t.missed.slice(0, 5).join('; ')}`).toBeGreaterThanOrEqual(SHOWN);
      });
    }
  });
}
