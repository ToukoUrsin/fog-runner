// Check the numbers yourself: npm run verify -- [site URL]   (default https://hk-cloud9.fly.dev; Node 22.18+, which
// strips the types of the engine files it imports). Downloads the level files the site already serves to every browser
// (/data/index.json, /data/walk.bin and /data/levels/<id>.json for the daily pool and the featured level) into a temp
// folder, plays every level again through web/src/engine.ts (scripts/checks.ts), prints one table and deletes the
// folder. Exit 1 when a shipped route fails, a single held arrow clears a level, or a number differs from index.json,
// the level file's stats.hold or numbers.json (featured) beyond the tolerances in scripts/checks.ts.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { readData, shippedIds, checkLevel, claimOf, problems, moreCloseMedians, TOL, BOOT, MORE_SEEDS, casualTol, CASUAL_RUNS, SITE_CASUAL_RUNS, CASUAL_SEED } from './checks.ts';

const site = (process.argv[2] ?? 'https://hk-cloud9.fly.dev').replace(/\/+$/, '');
const numbers = JSON.parse(fs.readFileSync(new URL('../numbers.json', import.meta.url), 'utf8'));
const COLUMNS = [['level', 34], ['route s', 8], ['single holds', 13], ['two-arrow plans', 22], ['casual win %', 16], ['close median', 14]];

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fog-verify-'));
try {
  await download(dir);
  process.exitCode = report(readData(dir)) ? 0 : 1;
} catch (e) {
  console.error(`verify: ${e.message}`);
  process.exitCode = 1;
} finally {
  fs.rmSync(dir, { recursive: true, force: true });
}

async function download(into) {
  const index = JSON.parse((await save(into, 'index.json')).toString('utf8'));
  await save(into, 'walk.bin');
  for (const id of shippedIds(index)) {
    if (!/^[\w-]+$/.test(id)) throw new Error(`unexpected level id ${JSON.stringify(id)} in index.json`);
    await save(into, `levels/${id}.json`);
  }
}

// one file of the site's /data/, written under the same name in the temp folder
async function save(into, name) {
  const url = `${site}/data/${name}`;
  const r = await fetch(url).catch(e => { throw new Error(`${url}: ${e.cause?.message ?? e.message}`); });
  if (!r.ok) throw new Error(`${url}: HTTP ${r.status}`);
  const body = Buffer.from(await r.arrayBuffer());
  fs.mkdirSync(path.dirname(path.join(into, name)), { recursive: true });
  fs.writeFileSync(path.join(into, name), body);
  return body;
}

// the table, a row per level as it is checked, then every problem found; true when there is none
function report({ index, walk, levels }) {
  console.log(`${site}: ${levels.size} levels; the casual bot plays ${CASUAL_RUNS} runs a level (seed ${CASUAL_SEED}); the site's own figures in brackets`);
  console.log(line(COLUMNS.map(([name]) => name)));
  const found = [];
  for (const id of shippedIds(index)) {
    const L = levels.get(id);
    const c = checkLevel(L, walk);
    const claim = claimOf(L, index, numbers);
    console.log(line(cells(c, claim)));
    for (const p of problems(c, claim, () => moreCloseMedians(L, walk))) found.push(`${id}: ${p}`);
  }
  console.log(`tolerances: route arrival ${(TOL.arrival * 1000).toFixed(0)} ms, ${casualRule()}, ${closeRule()}, two-arrow plans ${TOL.plans * 100}% of plans`);
  for (const p of found) console.log(`FAIL ${p}`);
  console.log(found.length ? `${found.length} problem(s)` : 'every shipped route holds, no single arrow clears a level, and every number agrees');
  return found.length === 0;
}

function casualRule() {
  const sd = `three standard deviations of the gap between ${CASUAL_RUNS} and ${SITE_CASUAL_RUNS} runs`;
  return `casual win rate ${sd}, at least ${Math.round(TOL.casualFloor * 100)} points (${(casualTol(0.45) * 100).toFixed(1)} at 45%)`;
}

function closeRule() {
  const band = `the bot's ${Math.round(BOOT.level * 100)}% bootstrap interval of its median (${BOOT.resamples} resamples)`;
  const seeds = `else within ${TOL.close} units of the range of its medians over seeds ${CASUAL_SEED} to ${CASUAL_SEED + MORE_SEEDS}`;
  return `close median within ${TOL.close} units or inside ${band}, ${seeds}`;
}

function cells(c, claim) {
  return [
    c.id,
    c.arrival === null ? 'FAILS' : c.arrival.toFixed(2),
    `${c.singles} / 8`,
    `${c.plans.wins} / ${c.plans.n} (${claim.plans?.wins ?? '-'})`,
    `${pct(c.casual)} (${pct(claim.casual)})`,
    `${c.close ?? '-'} (${claim.close ?? '-'})`,
  ];
}

const pct = rate => (typeof rate === 'number' ? (rate * 100).toFixed(1) : '-');
const line = values => values.map((v, i) => String(v).padEnd(COLUMNS[i][1])).join(' ').trimEnd();
