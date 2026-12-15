// Task 56.2: "Off-screen danger markers collide: 'BVOY', 'CONTRACTZ' and 'FUDGE' stacked into an unreadable blob on
// top of the 'Loki' name tag (1280x720)." The scripted casual bot (scripts/bots.ts) plays the sessions of today and the
// next 7 days at three screen sizes; on every drawn frame with an edge chevron no two chevrons overlap (overlapping
// ones merge into "N CLOSING") and no word but YOU sits on one. Headless steps as offscreen.spec.ts, with a frame
// drawn every DRAW_EVERY steps while a chevron shows. Runs against the test build (npm run build:test); skips without
// level data.
import { test, expect, Page } from '@playwright/test';
import { existsSync } from 'node:fs';

const DAYS = 8;
const STEP = 3;          // engine frames (at 30 fps) between the checks
const DRAW_EVERY = 4;    // steps between two drawn frames while a chevron shows
const RESULT_QUIET_S = 1;   // the result gets its A once quiet this long (offscreen.spec.ts)

type Box = [number, number, number, number];
type Seen = { t: number; marks: { name: string; names: string[]; box: Box }[]; words: { s: string; box: Box }[] };

async function waitState(page: Page, s: string, ms = 60000) {
  await page.waitForFunction(x => (window as any).__fog?.state().state === x, s, { timeout: ms, polling: 100 });
}
const dayAfter = (k: number) => new Date(Date.now() + k * 86400000).toISOString().slice(0, 10);
const overlaps = (a: Box, b: Box) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];

// one session of the day's levels, the bot steering; every drawn frame with a chevron: its chevrons and words
async function playSession(page: Page, day: string): Promise<{ levels: number; seen: Seen[] }> {
  await page.evaluate(d => (window as any).__fog.playDay(d), day);
  await waitState(page, 'intro');
  return page.evaluate(({ step, every, quiet }) => {
    const f = (window as any).__fog;
    f.manual(true);
    f.lite();
    const seen: Seen[] = [];
    let levels = 0, since = every;
    for (let n = 0; n < 100000; n++) {
      const s = f.state().state;
      if (s !== 'intro' && s !== 'play' && s !== 'result') break;
      if (s === 'result') { if (f.state().stateT > quiet) f.padA(); f.step(step, 30); continue; }
      if (s !== 'play') { f.padA(); f.step(step, 30); continue; }
      f.step(step, 30);
      if (f.state().state !== 'play') { levels++; continue; }
      if (!f.sights().some((x: { mark: unknown }) => x.mark) || ++since < every) continue;
      since = 0;
      f.tick(0);
      seen.push({ t: f.run().t, marks: f.marks(), words: f.labels().words });
    }
    return { levels, seen };
  }, { step: STEP, every: DRAW_EVERY, quiet: RESULT_QUIET_S });
}

for (const [width, height] of [[1280, 720], [1920, 1080], [844, 390]]) {
  test.describe(`edge chevrons apart at ${width}x${height}`, () => {
    test.skip(!existsSync('web/dist-test/data/index.json'), 'no level data in the test build');
    test.use({ viewport: { width, height } });

    for (let k = 0; k < DAYS; k++) {
      test(`on ${k ? `day +${k}` : 'today'} no chevron overlaps another or a word`, async ({ page }) => {
        test.setTimeout(120000);
        await page.goto('/');
        await waitState(page, 'attract', 30000);
        await page.evaluate(() => (window as any).__fog.bot('casual', 1));
        const day = dayAfter(k);
        const { levels, seen } = await playSession(page, day);
        expect(levels, `${day}: levels played`).toBe(3);
        for (const s of seen) {
          const at = `${day} at ${s.t.toFixed(2)} s`;
          s.marks.forEach((a, i) => s.marks.slice(i + 1).forEach(b =>
            expect(overlaps(a.box, b.box), `${at}: ${a.name} on ${b.name}`).toBe(false)));
          for (const m of s.marks) {
            expect(m.name, `${at}: a merged chevron counts its players`).toBe(m.names.length > 1 ? `${m.names.length} CLOSING` : m.names[0]);
            for (const w of s.words.filter(w => w.s !== 'YOU')) expect(overlaps(m.box, w.box), `${at}: ${m.name} on ${w.s}`).toBe(false);
          }
        }
      });
    }
  });
}
