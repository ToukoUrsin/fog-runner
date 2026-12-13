// How long a whole booth session takes. The pipeline's casual, sharp and random bots (ported in scripts/bots.ts, not
// replayed: the pipeline stores no bot input) play the daily three levels of DAYS consecutive days, SESSIONS times a day
// each, through web/src/engine.ts with no browser; the game's own screen times (web/src/session.ts) are added. YOUR RUN
// waits for a press: a fan's about FINAL_PRESS_S in is counted, and the text output also gives the extra wait for a
// fan who never presses (the screen moves on by itself after FINAL_WAIT_S). The intros of levels 2 and 3 wait for the
// fan's press with no time limit (counted at INTRO_PRESS_S); one with no input for WALK_OFF_S asks "Still playing?",
// and a run nobody answers is let go, not timed.
// Prints the median and p90 session length per player; --json prints them for scripts/measure.py (run_length_s).
// usage: node scripts/runlength.mjs [web/public/data] [--json]   (Node 22.18+, which strips the types)
import fs from 'node:fs';
import path from 'node:path';
import { Walk } from '../web/src/engine.ts';
import { pickLevels } from '../web/src/daily.ts';
import { sessionSeconds, FINAL_PRESS_S, FINAL_WAIT_S, INTRO_PRESS_S, WALK_OFF_S } from '../web/src/session.ts';
import { BOTS, playLevel, random } from './bots.ts';

const FIRST_DAY = '2027-01-01';   // a fixed start, so the numbers repeat run after run
const DAYS = 60;
const SESSIONS = 10;              // per player and day
const BUDGET_S = 180;             // the brief: a whole run ideally under three minutes

const args = process.argv.slice(2);
const json = args.includes('--json');
const dir = args.find(a => !a.startsWith('--')) ?? path.join('web', 'public', 'data');
if (!fs.existsSync(path.join(dir, 'index.json'))) {
  console.log(json ? 'null' : `no level data in ${dir}: nothing to measure`);
  process.exit(0);
}
const walk = new Walk(new Uint8Array(fs.readFileSync(path.join(dir, 'walk.bin'))));
const index = JSON.parse(fs.readFileSync(path.join(dir, 'index.json'), 'utf8'));
const levels = new Map();
const level = id => {
  if (!levels.has(id)) levels.set(id, JSON.parse(fs.readFileSync(path.join(dir, 'levels', `${id}.json`), 'utf8')));
  return levels.get(id);
};

function days() {
  const t0 = Date.parse(`${FIRST_DAY}T00:00:00Z`);
  return Array.from({ length: DAYS }, (_, i) => new Date(t0 + i * 86400000).toISOString().slice(0, 10));
}
// seconds of one session: the bot plays the day's levels in order, each until it ends
function session(ids, kind, rand) {
  return sessionSeconds(ids.map(id => playLevel(level(id), walk, kind, rand).outcome.t));
}
function quantile(xs, q) {
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.max(0, Math.ceil(q * s.length) - 1)];
}
function median(xs) {
  const s = [...xs].sort((a, b) => a - b), m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}
const round1 = x => Math.round(x * 10) / 10;

const out = {};
BOTS.forEach((kind, k) => {
  const lengths = [];
  days().forEach((day, d) => {
    const ids = pickLevels(index.levels, index.featured ?? null, day);
    for (let i = 0; i < SESSIONS; i++) lengths.push(session(ids, kind, random(1 + k * 1000003 + d * 1009 + i)));
  });
  out[kind] = { median: round1(median(lengths)), p90: round1(quantile(lengths, 0.9)), sessions: lengths.length };
});
const result = { first_day: FIRST_DAY, days: DAYS, ...out };

if (json) console.log(JSON.stringify(result));
else {
  console.log(`${DAYS} days from ${FIRST_DAY}, ${SESSIONS} sessions a day per player`);
  for (const kind of BOTS) console.log(`${kind.padEnd(8)} median ${String(out[kind].median).padStart(6)} s   p90 ${String(out[kind].p90).padStart(6)} s`);
  const over = out.casual.p90 > BUDGET_S;
  console.log(`YOUR RUN counted to the fan's press at ${FINAL_PRESS_S} s; a fan who never presses waits ${FINAL_WAIT_S - FINAL_PRESS_S} s more`);
  console.log(`intros after a result counted to the fan's press at ${INTRO_PRESS_S} s; with no input for ${WALK_OFF_S} s an intro asks "Still playing?"`);
  console.log(`casual p90 ${over ? 'is over' : 'is within'} ${BUDGET_S} s${over ? ': shorten what is not play (intro, result, final)' : ''}`);
}
