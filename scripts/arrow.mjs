// Task 41.1: does the gold arrow lead out? On every shipped level, the arrow follower (scripts/bots.ts arrowRate) plays
// from ARROW_STARTS jittered starts; prints, per level, how many reached the goal unseen, a * on level 1's pool (where
// at least ARROW_RATE_MIN must), then that pool's lowest rate.
// usage: node scripts/arrow.mjs [web/public/data]   (Node 22.18+, which strips the engine files' types)
import fs from 'node:fs';
import path from 'node:path';
import { readData, shippedIds } from './checks.ts';
import { arrowRate, ARROW_STARTS, ARROW_RATE_MIN } from './bots.ts';
import { replayRoute } from '../web/src/route.ts';
import { firstPool } from '../web/src/daily.ts';

const dir = process.argv[2] ?? path.join('web', 'public', 'data');
if (!fs.existsSync(path.join(dir, 'index.json'))) {
  console.log(`no level data in ${dir}: nothing to measure`);
  process.exit(0);
}

const { index, walk, levels } = readData(dir);
const pool = new Set(firstPool(index.levels).map(l => l.id));
let lowest = 1;
console.log(`the arrow follower from ${ARROW_STARTS} jittered starts; * level 1's pool, which needs ${ARROW_RATE_MIN * 100}%`);
for (const id of shippedIds(index)) {
  const L = levels.get(id), route = replayRoute(L, walk);
  const rate = route ? arrowRate(L, walk, route) : null;
  if (pool.has(id)) lowest = Math.min(lowest, rate ?? 0);
  const shown = rate === null ? 'no route' : `${Math.round(rate * 100)}%`.padStart(4);
  console.log(`${pool.has(id) ? '*' : ' '} ${id.padEnd(40)} ${shown}`);
}
console.log(`level 1's pool: ${pool.size} levels, lowest ${Math.round(lowest * 100)}%`);
