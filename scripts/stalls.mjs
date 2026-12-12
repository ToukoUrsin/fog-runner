// Where do walls hold a fan still? Runs the check of scripts/stalls.ts on every shipped level and prints, per level, the
// holds and the stalls among them, then the totals; with --list also every stall (level, point, arrow, distance moved).
// usage: node scripts/stalls.mjs [--list] [web/public/data]   (Node 22.18+, which strips the engine files' types)
import fs from 'node:fs';
import path from 'node:path';
import { readData, shippedIds } from './checks.ts';
import { routeHolds, stalled, STALL_POINTS, STALL_S, STALL_MIN } from './stalls.ts';

const args = process.argv.slice(2);
const list = args.includes('--list');
const dir = args.find(a => !a.startsWith('--')) ?? path.join('web', 'public', 'data');
if (!fs.existsSync(path.join(dir, 'index.json'))) {
  console.log(`no level data in ${dir}: nothing to measure`);
  process.exit(0);
}

const { index, walk, levels } = readData(dir);
let holds = 0, stalls = 0, cornered = 0;
console.log(`${STALL_POINTS} points along each route, 8 arrows held ${STALL_S} s, a stall moves under ${STALL_MIN} units (corners apart)`);
for (const id of shippedIds(index)) {
  const all = routeHolds(levels.get(id), walk);
  const bad = all.filter(stalled);
  holds += all.length; stalls += bad.length; cornered += all.filter(h => h.cornered).length;
  console.log(`${id.padEnd(40)} ${String(all.length).padStart(4)} holds ${String(bad.length).padStart(3)} stalls`);
  if (list) for (const h of bad) console.log(`  at (${Math.round(h.x)}, ${Math.round(h.y)}) arrow ${h.h.join(',')} moved ${Math.round(h.moved)}`);
}
console.log(`total: ${stalls} stalls in ${holds} holds (${cornered} holds pressed into a corner, not counted)`);
