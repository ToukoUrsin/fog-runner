// Task 51.2: which gold ghost can a person follow? For each setting (ghost lead 0.6, 0.9, 1.2 s; WAIT shown 0 or 0.4 s
// before the ghost stops) the ghost follower (scripts/bots.ts ghostRate: 0.3 s reaction, ARROW_STARTS jittered starts,
// without the rewind) plays every shipped level. Prints a table of the rates (* a level that could be level 1: Task 54,
// any tier but the featured level, with a quiet start, daily.ts hasQuietStart), per setting the lowest rate over those
// levels, how many reach GHOST_RATE_MIN (level 1's pool, daily.ts ghostPool) and the GHOST_POOL_MIN-th best rate, then
// the best setting: the most levels reaching GHOST_RATE_MIN, then the best lowest rate, then the best GHOST_POOL_MIN-th
// rate, then the first. When fewer than GHOST_POOL_MIN reach it, daily.ts firstPool falls back to Task 48's rookie rule.
// The game takes the setting from web/src/ghostTune.ts; this script only measures.
// usage: node scripts/ghosttune.mjs [web/public/data]   (Node 22.18+, which strips the engine files' types)
import fs from 'node:fs';
import path from 'node:path';
import { readData, shippedIds } from './checks.ts';
import { ghostRate, ARROW_SEED, ARROW_STARTS } from './bots.ts';
import { replayRoute, GHOST_TUNE } from '../web/src/route.ts';
import { hasQuietStart, GHOST_RATE_MIN, GHOST_POOL_MIN } from '../web/src/daily.ts';

const LEADS = [0.6, 0.9, 1.2], EARLY = [0, 0.4];
const SETTINGS = LEADS.flatMap(lead => EARLY.map(early => ({ lead, early })));
const COL = 11;   // characters a column of the table takes

const dir = process.argv[2] ?? path.join('web', 'public', 'data');
if (!fs.existsSync(path.join(dir, 'index.json'))) {
  console.log(`no level data in ${dir}: nothing to measure`);
  process.exit(0);
}

const { index, walk, levels } = readData(dir);
const ids = shippedIds(index);
const could = new Set(index.levels.filter(l => l.id !== index.featured && hasQuietStart(l)).map(l => l.id));
const tierOf = new Map(index.levels.map(l => [l.id, l.tier]));
const rates = new Map(ids.map(id => [id, measure(id)]));

console.log(`the ghost follower from ${ARROW_STARTS} jittered starts, no rewind; * could be level 1 (${could.size} levels)`);
console.log(`${'level'.padEnd(42)}tier${SETTINGS.map(s => name(s).padStart(COL)).join('')}`);
for (const id of ids) {
  const cells = rates.get(id).map(r => percent(r).padStart(COL));
  console.log(`${could.has(id) ? '*' : ' '} ${id.padEnd(40)}${String(tierOf.get(id)).padStart(4)}${cells.join('')}`);
}
const scored = SETTINGS.map((s, k) => ({ s, ...over(k) }));
console.log(`${'lowest over *'.padEnd(46)}${scored.map(c => percent(c.lowest).padStart(COL)).join('')}`);
console.log(`${`* at ${GHOST_RATE_MIN * 100}% or more`.padEnd(46)}${scored.map(c => String(c.reach).padStart(COL)).join('')}`);
console.log(`${`${GHOST_POOL_MIN}rd best over *`.padEnd(46)}${scored.map(c => percent(c.third).padStart(COL)).join('')}`);
const best = [...scored].sort((a, b) => b.reach - a.reach || b.lowest - a.lowest || b.third - a.third)[0];
console.log(`best: lead ${best.s.lead} s, WAIT ${best.s.early} s early: lowest ${percent(best.lowest)}, ${best.reach} levels at ${GHOST_RATE_MIN * 100}%`);
if (best.reach < GHOST_POOL_MIN) console.log(`fewer than ${GHOST_POOL_MIN} levels reach ${GHOST_RATE_MIN * 100}%: level 1 falls back to Task 48's rookie rule (daily.ts firstPool)`);
const same = best.s.lead === GHOST_TUNE.lead && best.s.early === GHOST_TUNE.early;
console.log(same ? 'web/src/ghostTune.ts has it' : `set web/src/ghostTune.ts to GHOST_LEAD_S = ${best.s.lead}, GHOST_WAIT_EARLY_S = ${best.s.early}`);

// the level's rate for each setting (null: no route or no start)
function measure(id) {
  const L = levels.get(id), route = replayRoute(L, walk);
  return SETTINGS.map(tune => (route ? ghostRate(L, walk, route, 0, ARROW_SEED, tune) : null));
}
// over the levels that could be level 1, for setting k: the lowest rate, how many reach GHOST_RATE_MIN, the
// GHOST_POOL_MIN-th best rate
function over(k) {
  const r = [...could].map(id => rates.get(id)?.[k] ?? 0).sort((a, b) => b - a);
  return { lowest: r.length ? r[r.length - 1] : 0, reach: r.filter(x => x >= GHOST_RATE_MIN).length, third: r[GHOST_POOL_MIN - 1] ?? 0 };
}
function name(s) {
  return `${s.lead}s/${s.early ? 'W-' + s.early : 'W'}`;
}
function percent(rate) {
  return rate === null ? '-' : `${Math.round(rate * 100)}%`;
}
