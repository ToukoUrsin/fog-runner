// Task 34: "I was SEEN BY QUAD on level 2 by a sight I never had on screen." The scripted casual bot (scripts/bots.ts)
// plays the sessions of today and the next 7 days through the booth, at the booth screen and a phone held sideways.
// Every catch is preceded by at least 1 s in which the catcher's dome was on the screen or marked on its edge.
// Task 49: the session runs headless in the page (__fog.step: the engine steps and the camera is aimed, nothing drawn),
// and what would be on the screen comes from the camera's view as drawPlay works it out, so a day takes under 60 s.
// Runs against the test build (npm run build:test); skips without level data.
import { test, expect, Page } from '@playwright/test';
import { existsSync } from 'node:fs';

const DAYS = 8;
const WARN_S = 1;
const STEP = 3;   // engine frames (at 30 fps) between the checks, none drawn
const SLACK = STEP / 30 + 1e-6;
// the result takes a press only after 0.8 s with none (session.ts RESULT_DEAF_S, Task 46.3): an A every step would
// keep it open for ever, so the result gets its A once it has been quiet this long, as a fan reading it would
const RESULT_QUIET_S = 1;

type Sample = { t: number; shown: string[] };
type Played = { id: string; samples: Sample[]; outcome: { kind: string; t: number; by?: string } | null };

async function waitState(page: Page, s: string, ms = 60000) {
  await page.waitForFunction(x => (window as any).__fog?.state().state === x, s, { timeout: ms, polling: 100 });
}
const dayAfter = (k: number) => new Date(Date.now() + k * 86400000).toISOString().slice(0, 10);

// one session of the day's levels, the bot steering; the A press moves past every intro and result (once quiet). After
// each step of play: the run's time and the sights that would be on the screen or marked on its edge
async function playSession(page: Page, day: string): Promise<Played[]> {
  await page.evaluate(d => (window as any).__fog.playDay(d), day);
  await waitState(page, 'intro');
  return page.evaluate(({ step, quiet }) => {
    const f = (window as any).__fog;
    f.manual(true);
    const played: Played[] = [];
    let cur: Played | null = null;
    for (let n = 0; n < 100000; n++) {
      const s = f.state().state;
      if (s !== 'intro' && s !== 'play' && s !== 'result') break;
      if (s === 'result') { if (f.state().stateT > quiet) f.padA(); f.step(step, 30); continue; }
      if (s !== 'play') { f.padA(); f.step(step, 30); continue; }
      if (!cur) cur = { id: f.run().L.id, samples: [], outcome: null };
      f.step(step, 30);
      if (f.state().state === 'play') {
        const shown = f.sights().filter((x: { inView: boolean; mark: unknown }) => x.inView || x.mark).map((x: { name: string }) => x.name);
        cur.samples.push({ t: f.run().t, shown });
      } else {
        cur.outcome = f.run().outcome;
        played.push(cur);
        cur = null;
      }
    }
    return played;
  }, { step: STEP, quiet: RESULT_QUIET_S });
}

for (const [width, height] of [[1920, 1080], [844, 390]]) {
  test.describe(`no catch from off the screen at ${width}x${height}`, () => {
    test.skip(!existsSync('web/dist-test/data/index.json'), 'no level data in the test build');
    test.use({ viewport: { width, height } });

    for (let k = 0; k < DAYS; k++) {
      test(`the casual bot's catches on ${k ? `day +${k}` : 'today'} were on screen or marked for ${WARN_S} s`, async ({ page }) => {
        test.setTimeout(60000);
        await page.goto('/');
        await waitState(page, 'attract', 30000);
        await page.evaluate(() => (window as any).__fog.bot('casual', 1));
        const day = dayAfter(k);
        const played = await playSession(page, day);
        expect(played.length, `${day}: levels played`).toBe(3);
        for (const p of played) {
          const o = p.outcome!;
          if (o.kind !== 'caught') continue;
          const at = `${day} ${p.id}: caught by ${o.by} at ${o.t.toFixed(2)} s`;
          const before = p.samples.filter(s => s.t >= o.t - WARN_S - 1e-6 && s.t < o.t);
          expect(before.length, `${at}: frames drawn in the second before`).toBeGreaterThan(0);
          expect(before[0].t, `${at}: the second before is in play`).toBeLessThanOrEqual(o.t - WARN_S + SLACK);
          for (const s of before) expect(s.shown, `${at}: shown at ${s.t.toFixed(2)} s`).toContain(o.by);
        }
      });
    }
  });
}
