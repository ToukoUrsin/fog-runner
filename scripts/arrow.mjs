// Task 41.1: does the gold arrow lead out? On every shipped level, the arrow follower (scripts/bots.ts arrowRate) plays
// from ARROW_STARTS jittered starts; prints, per level, how many reached the goal unseen, a * on level 1's pool (where
// at least ARROW_RATE_MIN must), then that pool's lowest rate.
// Task 42.2: writes the rates to pipeline/out/arrow_rates.json ({ id: rate, null without a route or a start }), which
// pipeline/publish.py writes into the index as arrow_rate; level 1's pool shown is the one those rates give
// (daily.ts firstPool), so it is what the booth draws from after `python3 publish.py --index`.
// usage: node scripts/arrow.mjs [web/public/data]   (Node 22.18+, which strips the engine files' types)
import fs from 'node:fs';
import path from 'node:path';
import { readData, shippedIds } from './checks.ts';
import { arrowRate, ARROW_STARTS, ARROW_RATE_MIN } from './bots.ts';
import { replayRoute } from '../web/src/route.ts';
import { firstPool } from '../web/src/daily.ts';

const RATES_FILE = path.join(import.meta.dirname, '..', 'pipeline', 'out', 'arrow_rates.json');
const dir = process.argv[2] ?? path.join('web', 'public', 'data');
if (!fs.existsSync(path.join(dir, 'index.json'))) {
  console.log(`no level data in ${dir}: nothing to measure`);
  process.exit(0);
}

const { index, walk, levels } = readData(dir);
const rates = {};
for (const id of shippedIds(index)) {
  const L = levels.get(id), route = replayRoute(L, walk);
  rates[id] = route ? arrowRate(L, walk, route) : null;
}
fs.mkdirSync(path.dirname(RATES_FILE), { recursive: true });
fs.writeFileSync(RATES_FILE, JSON.stringify(rates, null, 1) + '\n');

const pool = new Set(firstPool(index.levels.map(l => ({ ...l, arrow_rate: rates[l.id] }))).map(l => l.id));
let lowest = 1;
console.log(`the arrow follower from ${ARROW_STARTS} jittered starts; * level 1's pool, which needs ${ARROW_RATE_MIN * 100}%`);
for (const [id, rate] of Object.entries(rates)) {
  if (pool.has(id)) lowest = Math.min(lowest, rate ?? 0);
  const shown = rate === null ? 'no route' : `${Math.round(rate * 100)}%`.padStart(4);
  console.log(`${pool.has(id) ? '*' : ' '} ${id.padEnd(40)} ${shown}`);
}
console.log(`level 1's pool: ${pool.size} levels, lowest ${Math.round(lowest * 100)}%`);
console.log(`wrote ${RATES_FILE}`);
