// Task 51.1: why the ghost follower is caught. On every shipped level (* level 1's pool) the ghost follower
// (scripts/bots.ts playByGhost: 0.3 s reaction, without the rewind) plays from the ARROW_STARTS jittered starts; for
// each catch: when and where, by whom, how far behind the route it was then (seconds behind the route's time at the
// route point nearest it, and units from where the route is at that moment), and what the ghost showed the fan then
// (WAIT, or how far ahead of the light it walked). Per level: the rate, the rate with level 1's rewinds (two since
// Task 61.3; engine.ts rewind: back in time to where the light was, clear of every sight, Task 69.1), the catches by
// whom, and the first one in full.
// usage: node scripts/ghostcatch.mjs [web/public/data] [lead s] [early WAIT s]   (ghostTune.ts's by default)
import path from 'node:path';
import fs from 'node:fs';
import { readData, shippedIds } from './checks.ts';
import { playByGhost, ghostRate, startsNear, random, ARROW_STARTS, ARROW_SEED } from './bots.ts';
import { rewindsFor } from '../web/src/record.ts';
import { replayRoute, routeAt, GHOST_TUNE } from '../web/src/route.ts';
import { FPS } from '../web/src/engine.ts';
import { firstPool } from '../web/src/daily.ts';

const dir = process.argv[2] ?? path.join('web', 'public', 'data');
const tune = { lead: Number(process.argv[3] ?? GHOST_TUNE.lead), early: Number(process.argv[4] ?? GHOST_TUNE.early) };
if (!fs.existsSync(path.join(dir, 'index.json'))) {
  console.log(`no level data in ${dir}: nothing to measure`);
  process.exit(0);
}

const { index, walk, levels } = readData(dir);
const pool = new Set(firstPool(index.levels, index.featured).map(l => l.id));
console.log(`the ghost follower (lead ${tune.lead} s, WAIT ${tune.early} s early), ${ARROW_STARTS} jittered starts, no rewind`);
console.log('behind: seconds behind the route\'s time at its point nearest the light; off: units from where the route is then');
for (const id of shippedIds(index)) {
  const L = levels.get(id), route = replayRoute(L, walk);
  const mark = pool.has(id) ? '*' : ' ';
  if (!route) { console.log(`${mark} ${id}: no route`); continue; }
  const starts = startsNear(L, walk, random(ARROW_SEED), ARROW_STARTS);
  const runs = starts.map(s => playSeeing(L, route, s));
  const catches = runs.filter(r => r.outcome.kind === 'caught').map(r => caughtAt(r, route));
  const rate = starts.length ? runs.filter(r => r.outcome.kind === 'reached').length / starts.length : 0;
  const rewound = ghostRate(L, walk, route, rewindsFor(0), ARROW_SEED, tune) ?? 0;
  console.log(`${mark} ${id}: ${Math.round(rate * 100)}% out (${Math.round(rewound * 100)}% with the rewinds), ${catches.length} caught of ${starts.length}`);
  for (const [by, cs] of groupBy(catches)) console.log(`    by ${by}: ${summary(cs)}`);
  if (catches.length) console.log(`    first: ${detail(catches[0])}`);
}

// the ghost follower's run, with the ghost it acted on last (Task 52.2: the booth's ghost, 0.3 s old) as run.saw
function playSeeing(L, route, start) {
  let saw = null;
  const run = playByGhost(L, walk, route, start, 0, tune, g => { saw = g; });
  return Object.assign(run, { saw });
}
// the catch of a caught run, measured against the route
function caughtAt(run, route) {
  const o = run.outcome, f = run.frame, g = run.saw;
  const near = nearestFrame(route, o.x, o.y, f + Math.round(tune.lead * FPS));
  const [rx, ry] = routeAt(route, f), [gx, gy] = g ? g.at : [o.x, o.y];
  return {
    t: o.t, by: o.by, x: o.x, y: o.y, behind: (f - near) / FPS, off: Math.hypot(rx - o.x, ry - o.y),
    wait: g?.wait ?? false, ghost: Math.hypot(gx - o.x, gy - o.y),
  };
}
// the route frame up to `last` nearest (x, y)
function nearestFrame(route, x, y, last) {
  let best = 0, bestD = Infinity;
  for (let i = 0; i <= Math.min(last, route.pts.length - 1); i++) {
    const d = Math.hypot(route.pts[i][0] - x, route.pts[i][1] - y);
    if (d < bestD) { bestD = d; best = i; }
  }
  return best;
}
function groupBy(catches) {
  const out = new Map();
  for (const c of catches) out.set(c.by, [...(out.get(c.by) ?? []), c]);
  return [...out].sort((a, b) => b[1].length - a[1].length);
}
function summary(cs) {
  const waits = cs.filter(c => c.wait).length;
  return `${cs.length}x at ${median(cs, 't').toFixed(1)} s, behind ${median(cs, 'behind').toFixed(2)} s, `
    + `off ${Math.round(median(cs, 'off'))}, ghost ${Math.round(median(cs, 'ghost'))} ahead, WAIT shown ${waits}/${cs.length}`;
}
function detail(c) {
  const showed = c.wait ? 'WAIT' : `the ghost ${Math.round(c.ghost)} units ahead`;
  return `${c.t.toFixed(1)} s at (${Math.round(c.x)}, ${Math.round(c.y)}) by ${c.by}, ${c.behind.toFixed(2)} s behind, `
    + `${Math.round(c.off)} off the route; the fan saw ${showed}`;
}
function median(cs, key) {
  const v = cs.map(c => c[key]).sort((a, b) => a - b);
  return v[Math.floor(v.length / 2)];
}
