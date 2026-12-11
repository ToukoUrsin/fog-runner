// Screenshots of every booth screen from the test build, for a look check (runs on a remote sandbox).
// usage: node scripts/shots.mjs http://localhost:8090 OUTDIR
import { chromium } from '@playwright/test';
import fs from 'node:fs';
const [url = 'http://localhost:8090', out = 'shots'] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
const errors = [];
p.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
p.on('pageerror', e => errors.push(String(e)));
await p.addInitScript(() => localStorage.setItem('fog-guard', 'off'));   // software WebGL: the speed guard measures, never acts
await p.goto(url);
await p.waitForFunction(() => window.__fog && window.__fog.state().state === 'attract', null, { timeout: 30000 });
await p.evaluate(() => window.__fog.manual(true));
const tick = (n) => p.evaluate((n) => window.__fog.tick(n, 60), n);
const shot = async (name) => { await p.screenshot({ path: `${out}/${name}.png` }); console.log('shot', name, await p.evaluate(() => JSON.stringify(window.__fog.state()))); };
await tick(90); await shot('01-attract');
await p.evaluate(() => window.__fog.press('ArrowUp')); await p.evaluate(() => window.__fog.release('ArrowUp'));
await tick(30); await shot('02-intro-early');
await tick(120); await shot('03-intro-late');
await tick(90);
// play level 1 by replaying the oracle path through key presses
const playLevel = async (tag) => {
  const moves = await p.evaluate(() => window.__fog.run().L.oracle_path || []);
  const key = (dx, dy) => [dx > 0 ? 'ArrowRight' : dx < 0 ? 'ArrowLeft' : null, dy > 0 ? 'ArrowUp' : dy < 0 ? 'ArrowDown' : null].filter(Boolean);
  let i = 0;
  for (const [dx, dy] of moves) {
    const ks = key(dx, dy);
    for (const k of ks) await p.evaluate((k) => window.__fog.press(k), k);
    await tick(14);
    for (const k of ks) await p.evaluate((k) => window.__fog.release(k), k);
    if (i === Math.floor(moves.length / 2)) await shot(tag + '-play-mid');
    i++;
    const st = await p.evaluate(() => window.__fog.state().state);
    if (st !== 'play') break;
  }
  for (let k = 0; k < 600; k++) { const st = await p.evaluate(() => window.__fog.state().state); if (st !== 'play') break; await tick(2); }
  await tick(30); await shot(tag + '-result-early');
  await tick(240); await shot(tag + '-result-late');
  await tick(300); await shot(tag + '-result-end');
};
await playLevel('04-l1');
await p.evaluate(() => { window.__fog.press('ArrowUp'); window.__fog.release('ArrowUp'); });
await tick(260);
await playLevel('05-l2');
await p.evaluate(() => { window.__fog.press('ArrowUp'); window.__fog.release('ArrowUp'); });
await tick(30); await shot('06-l3-intro');
await tick(240);
await playLevel('07-l3');
await p.evaluate(() => { window.__fog.press('ArrowUp'); window.__fog.release('ArrowUp'); });
await tick(90); await shot('08-final');
await p.evaluate(() => { window.__fog.press('ArrowUp'); window.__fog.release('ArrowUp'); });
await tick(30); await shot('09-initials');
for (const k of ['ArrowUp', 'ArrowRight', 'ArrowUp', 'ArrowUp', 'ArrowRight', 'ArrowRight']) { await p.evaluate((k) => { window.__fog.press(k); window.__fog.release(k); }, k); await tick(10); }
await p.waitForFunction(() => window.__fog.state().state === 'board', null, { timeout: 10000 });
await tick(60); await shot('10-board');
console.log('errors', JSON.stringify(errors));
await b.close();
