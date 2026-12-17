// Task 41.1: does the gold arrow lead out? On every shipped level, the arrow follower (scripts/bots.ts arrowRate) plays
// from ARROW_STARTS jittered starts; prints, per level, how many reached the goal unseen, a * on level 1's pool, then
// that pool's lowest rate.
// Task 42.2: writes the rates to pipeline/out/arrow_rates.json ({ id: rate, null without a route or a start }), which
// pipeline/publish.py writes into the index as arrow_rate; level 1's pool shown is the one those rates give
// (daily.ts firstPool), so it is what the booth draws from after `python3 publish.py --index`.
// Task 50: on level 1's pool, also the ghost follower (scripts/bots.ts ghostRate), a fan who follows the gold ghost with
// a 0.3 s reaction, from the same starts, without the rewind; every pool level needs GHOST_RATE_MIN. Task 50.2: and
// with level 1's rewinds (two since Task 61.3), which every pool level needs GHOST_RATE_MIN of and no less than
// without them (Task 55.1).
// Task 51.3: the ghost follower without the rewind plays every shipped level (the ghost as web/src/ghostTune.ts sets
// it); its rates go to pipeline/out/ghost_rates.json, which publish.py writes into the index as ghost_rate, and level
// 1's pool shown is the one both rates give. Task 54: level 1 is chosen by the ghost (daily.ts ghostPool), so the
// arrow rate no longer limits it; the pool's lowest arrow rate is printed for reference only.
// usage: node scripts/arrow.mjs [web/public/data]   (Node 22.18+, which strips the engine files' types)
import fs from 'node:fs';
import path from 'node:path';
import { readData, shippedIds } from './checks.ts';
import { arrowRate, ghostRate, ARROW_STARTS, GHOST_RATE_MIN } from './bots.ts';
import { rewindsFor } from '../web/src/record.ts';
import { replayRoute } from '../web/src/route.ts';
import { firstPool } from '../web/src/daily.ts';

const RATES_FILE = path.join(import.meta.dirname, '..', 'pipeline', 'out', 'arrow_rates.json');
const GHOST_FILE = path.join(import.meta.dirname, '..', 'pipeline', 'out', 'ghost_rates.json');
const dir = process.argv[2] ?? path.join('web', 'public', 'data');
if (!fs.existsSync(path.join(dir, 'index.json'))) {
  console.log(`no level data in ${dir}: nothing to measure`);
  process.exit(0);
}

const { index, walk, levels } = readData(dir);
const rates = {}, ghosts = {};
for (const id of shippedIds(index)) {
  const L = levels.get(id), route = replayRoute(L, walk);
  rates[id] = route ? arrowRate(L, walk, route) : null;
  ghosts[id] = route ? ghostRate(L, walk, route) : null;
}
fs.mkdirSync(path.dirname(RATES_FILE), { recursive: true });
fs.writeFileSync(RATES_FILE, JSON.stringify(rates, null, 1) + '\n');
fs.writeFileSync(GHOST_FILE, JSON.stringify(ghosts, null, 1) + '\n');

const measured = index.levels.map(l => ({ ...l, arrow_rate: rates[l.id], ghost_rate: ghosts[l.id] }));
const pool = new Set(firstPool(measured, index.featured).map(l => l.id));
let lowest = 1, lowestGhost = 1, lowestRewound = 1, rewindLowers = 0;
console.log(`the arrow follower from ${ARROW_STARTS} jittered starts; * level 1's pool`);
console.log(`  then on the pool the ghost follower without the rewind, which needs ${GHOST_RATE_MIN * 100}%,`);
console.log(`  and with level 1's ${rewindsFor(0)} rewinds, which needs ${GHOST_RATE_MIN * 100}% and no less than without them`);
for (const [id, rate] of Object.entries(rates)) {
  let ghost = '';
  if (pool.has(id)) {
    const L = levels.get(id), route = replayRoute(L, walk);
    const g = ghosts[id] ?? 0, gr = ghostRate(L, walk, route, rewindsFor(0)) ?? 0;
    lowest = Math.min(lowest, rate ?? 0);
    lowestGhost = Math.min(lowestGhost, g);
    lowestRewound = Math.min(lowestRewound, gr);
    if (gr < g) rewindLowers++;
    ghost = `  ghost ${percent(g)}  with the rewinds ${percent(gr)}`;
  }
  const shown = rate === null ? 'no route' : percent(rate);
  console.log(`${pool.has(id) ? '*' : ' '} ${id.padEnd(40)} ${shown}${ghost}`);
}
console.log(`level 1's pool: ${pool.size} levels, lowest arrow rate ${Math.round(lowest * 100)}% (not a limit since Task 54)`);
const ghostOk = lowestGhost >= GHOST_RATE_MIN ? 'ok' : `UNDER ${GHOST_RATE_MIN * 100}%`;
console.log(`the ghost follower on level 1's pool, without the rewind: lowest ${Math.round(lowestGhost * 100)}% (${ghostOk})`);
const rewoundOk = lowestRewound >= GHOST_RATE_MIN ? 'ok' : `UNDER ${GHOST_RATE_MIN * 100}%`;
console.log(`the ghost follower on level 1's pool, with the rewinds: lowest ${Math.round(lowestRewound * 100)}% (${rewoundOk})`);
const lowersOk = rewindLowers === 0 ? 'ok' : 'LOWER THAN WITHOUT IT';
console.log(`levels where the rewinds lower the ghost follower's rate: ${rewindLowers} (${lowersOk})`);
console.log(`wrote ${RATES_FILE} and ${GHOST_FILE}`);

function percent(rate) {
  return `${Math.round(rate * 100)}%`.padStart(4);
}
