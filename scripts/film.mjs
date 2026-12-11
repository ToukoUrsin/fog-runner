// Film capture: the booth's own frames, stepped by the host clock (test build), 30 frames a second.
// usage: node scripts/film.mjs http://localhost:8090 OUTDIR   -> OUTDIR/<segment>/f00001.jpg ...
// ?film pins the slab view's full tier (shadows, focus), whatever the machine's speed.
import { chromium } from '@playwright/test';
import fs from 'node:fs';
const [url = 'http://localhost:8090', out = 'film'] = process.argv.slice(2);
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
const errors = [];
p.on('pageerror', e => errors.push(String(e)));
await p.addInitScript(() => localStorage.setItem('fog-guard', 'off'));   // software WebGL: the speed guard measures, never acts
const at = new URL(url); at.searchParams.set('film', '1');
await p.goto(at.href);
await p.waitForFunction(() => window.__fog && window.__fog.state().state === 'attract', null, { timeout: 30000 });
await p.evaluate(() => window.__fog.manual(true));
const st = () => p.evaluate(() => window.__fog.state());
const tap = (k) => p.evaluate((k) => { window.__fog.press(k); window.__fog.release(k); }, k);
let seg = null, n = 0;
const begin = (name) => { seg = name; n = 0; fs.mkdirSync(`${out}/${name}`, { recursive: true }); };
const frame = async () => {               // one film frame = 1/30 s of game time
  await p.evaluate(() => window.__fog.tick(2, 60));
  if (seg) await p.screenshot({ path: `${out}/${seg}/f${String(++n).padStart(5, '0')}.jpg`, type: 'jpeg', quality: 92 });
};
const frames = async (k) => { for (let i = 0; i < k; i++) await frame(); };
const until = async (want, max = 900) => { for (let i = 0; i < max && (await st()).state !== want; i++) await frame(); };
const next = async (want) => { for (let i = 0; i < 40 && (await st()).state !== want; i++) { await tap('ArrowUp'); await frames(10); } };
const key = (dx, dy) => [dx > 0 ? 'ArrowRight' : dx < 0 ? 'ArrowLeft' : null, dy > 0 ? 'ArrowUp' : dy < 0 ? 'ArrowDown' : null].filter(Boolean);
const playOracle = async () => {
  const moves = await p.evaluate(() => window.__fog.run().L.oracle_path || []);
  for (const [dx, dy] of moves) {
    const ks = key(dx, dy);
    for (const k of ks) await p.evaluate((k) => window.__fog.press(k), k);
    await frames(7);                      // 7 engine frames a move
    for (const k of ks) await p.evaluate((k) => window.__fog.release(k), k);
    if ((await st()).state !== 'play') break;
  }
  for (let i = 0; i < 300 && (await st()).state === 'play'; i++) await frame();
};
begin('attract'); await frames(150);
seg = null; await next('intro');
// levels 1 and 2 off camera
for (let l = 0; l < 2; l++) {
  await until('play'); await playOracle(); await until('result'); await frames(80); await next('intro');
}
if ((await st()).level !== 2) throw new Error('not on level 3: ' + JSON.stringify(await st()));
begin('l3-intro'); await until('play');
begin('l3-play'); await playOracle();
begin('l3-result'); await frames(330);
seg = null; await next('final'); begin('final'); await frames(75);
seg = null; await next('initials'); begin('initials'); await frames(20);
for (const k of ['ArrowDown', 'ArrowDown', 'ArrowRight', 'ArrowUp', 'ArrowUp', 'ArrowRight', 'ArrowDown', 'ArrowRight']) { await tap(k); await frames(9); }
await p.waitForFunction(() => window.__fog.state().state === 'board', null, { timeout: 10000 }).catch(() => {});
begin('board'); await frames(75);
console.log('state', JSON.stringify(await st()), 'errors', JSON.stringify(errors));
await b.close();
