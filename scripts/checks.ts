// The public check of the numbers: what scripts/verify.mjs runs on the level files a site serves, and tests/verify.test.ts
// on the local ones. Every level is played again through web/src/engine.ts, with no pipeline and no GRID data: the
// shipped route (web/src/route.ts) must reach the goal unseen, no single held arrow may clear the level, and the
// two-arrow plans of the ship gate (holdRate) and the casual bot (scripts/bots.ts) must come out as index.json, the
// level file's stats.hold and numbers.json (featured) say, within TOL (the casual win rate: within casualTol). The bot
// runs CASUAL_RUNS times from starts jittered as pipeline/lib.py starts() does, with this file's own seeded random
// numbers, so its numbers come out the same on every machine but are not the pipeline's runs: hence the tolerance. Its
// wins' median close distance agrees within TOL.close or inside its own bootstrap interval (closeBand, BOOT), or else
// within TOL.close of the range of its medians over CASUAL_SEED and MORE_SEEDS more seeds (inSeedRange).
// Node type stripping imports this file: types only, no TypeScript-only syntax.
import fs from 'node:fs';
import path from 'node:path';
import { Run, Walk, HOLD_DIRS, RC, FPS, holdRate } from '../web/src/engine.ts';
import type { LevelData } from '../web/src/engine.ts';
import { replayRoute } from '../web/src/route.ts';
import { playLevel, random } from './bots.ts';

export const CASUAL_RUNS = 400;   // the bot's runs here
export const SITE_CASUAL_RUNS = 400;  // the pipeline's casual runs behind the site's rate (pipeline/levels.py bot_stats())
export const CASUAL_SEED = 21;
const JITTER = 150;               // the bot starts within this of the level start (pipeline/lib.py starts())
export const TOL = {
  arrival: 1 / FPS + 0.05,        // s: one engine frame, plus index.json's rounding to the tenth of a second
  casualFloor: 0.03,              // the casual bot's win rate: never tighter than 3 points (see casualTol)
  close: 50,                      // map units: the median closest call of its winning runs
  plans: 0.01,                    // the share of two-arrow plans that may end the other way (a frame on a sight edge)
};
export const BOOT = { resamples: 2000, level: 0.99 };  // the bootstrap interval of the close median (closeBand)
export const MORE_SEEDS = 4;      // the casual bot's seeds after CASUAL_SEED, played only for a close median that fails

// how far the bot's casual win rate may be from the site's rate p: three standard deviations of the difference of two
// independent samples (CASUAL_RUNS here, SITE_CASUAL_RUNS in the pipeline), at least TOL.casualFloor; 0.106 at p = 0.45
export function casualTol(p: number): number {
  return Math.max(TOL.casualFloor, 3 * Math.sqrt(p * (1 - p) * (1 / CASUAL_RUNS + 1 / SITE_CASUAL_RUNS)));
}

export interface IndexEntry { id: string; arrival?: number; casual?: number; close_median?: number | null }
export interface Index { levels: IndexEntry[]; featured?: string | null }
export interface Data { index: Index; walk: Walk; levels: Map<string, LevelData> }
export interface Plans { n: number; wins: number }
export interface Check { id: string; arrival: number | null; singles: number; plans: Plans; casual: number | null; close: number | null; closeBand: [number, number] | null }
export interface Claim { arrival?: number; casual?: number; close?: number | null; plans?: Plans }

// the levels a browser can be given: the daily pool, then the featured level
export function shippedIds(index: Index): string[] {
  return [...index.levels.map(l => l.id), ...(index.featured ? [index.featured] : [])];
}

// a folder laid out as the site's /data/: index.json, walk.bin and levels/<id>.json
export function readData(dir: string): Data {
  const index: Index = JSON.parse(fs.readFileSync(path.join(dir, 'index.json'), 'utf8'));
  const walk = new Walk(new Uint8Array(fs.readFileSync(path.join(dir, 'walk.bin'))));
  const levels = new Map<string, LevelData>();
  for (const id of shippedIds(index)) levels.set(id, JSON.parse(fs.readFileSync(path.join(dir, 'levels', `${id}.json`), 'utf8')));
  return { index, walk, levels };
}

export function checkLevel(L: LevelData, walk: Walk): Check {
  const { n, wins } = holdRate(L, walk);
  return { id: L.id, arrival: replayRoute(L, walk)?.arrival ?? null, singles: singleHoldsCleared(L, walk), plans: { n, wins }, ...casualBot(L, walk) };
}

// how many of the 8 arrows, held from the start with no switch, reach the goal unseen
export function singleHoldsCleared(L: LevelData, walk: Walk): number {
  return HOLD_DIRS.filter(([dx, dy]) => {
    const r = new Run(L, walk);
    while (!r.outcome) r.step(dx, dy);
    return r.outcome.kind === 'reached';
  }).length;
}

// the casual bot CASUAL_RUNS times: its win rate (to the 0.001 as the level files store it) and the median, over its
// wins, of the closest it came to an enemy player's sight edge, in whole units (pipeline/lib.py sim() close_median),
// with that median's bootstrap interval
export function casualBot(L: LevelData, walk: Walk, seed = CASUAL_SEED): { casual: number | null } & CloseStats {
  const rand = random(seed);
  const starts = startsNear(L, walk, rand);
  const closes: number[] = [];
  for (const start of starts) {
    let close = Infinity;
    const run = playLevel({ ...L, start }, walk, 'casual', rand, r => { close = Math.min(close, sightGap(r)); });
    if (run.outcome?.kind === 'reached') closes.push(close);
  }
  if (!starts.length) return { casual: null, close: null, closeBand: null };
  return { casual: Math.round(closes.length / starts.length * 1000) / 1000, ...closeStats(closes) };
}

export interface CloseStats { close: number | null; closeBand: [number, number] | null }

// the casual bot's close medians with seeds CASUAL_SEED + 1 .. + MORE_SEEDS, starts drawn the same way
export function moreCloseMedians(L: LevelData, walk: Walk): (number | null)[] {
  return Array.from({ length: MORE_SEEDS }, (_, i) => casualBot(L, walk, CASUAL_SEED + 1 + i).close);
}

// whether the claimed close median lies within TOL.close of the range of the bot's medians over its seeds
export function inSeedRange(claimed: number, medians: (number | null)[]): boolean {
  const xs = medians.filter((m): m is number => typeof m === 'number');
  return xs.length > 0 && claimed >= Math.min(...xs) - TOL.close && claimed <= Math.max(...xs) + TOL.close;
}

// the median of the finite closest distances, in whole units, and its bootstrap interval; nulls with none
export function closeStats(closes: number[]): CloseStats {
  const finite = closes.filter(Number.isFinite);
  return finite.length ? { close: Math.round(median(finite)), closeBand: closeBand(finite) } : { close: null, closeBand: null };
}

// the BOOT.level bootstrap interval of the median of xs (not empty), widened to whole units: BOOT.resamples resamples
// drawn with a fresh random(CASUAL_SEED), so the same xs give the same interval on every machine
export function closeBand(xs: number[]): [number, number] {
  const rand = random(CASUAL_SEED);
  const medians: number[] = [];
  for (let i = 0; i < BOOT.resamples; i++) medians.push(median(xs.map(() => xs[Math.floor(rand() * xs.length)])));
  medians.sort((a, b) => a - b);
  const tail = Math.round(BOOT.resamples * (1 - BOOT.level) / 2);
  return [Math.floor(medians[tail]), Math.ceil(medians[BOOT.resamples - 1 - tail])];
}

// up to CASUAL_RUNS floor points within JITTER of the level start that no one sees at the first moment
function startsNear(L: LevelData, walk: Walk, rand: () => number): [number, number][] {
  const look = new Run(L, walk);
  const out: [number, number][] = [];
  for (let tries = 0; out.length < CASUAL_RUNS && tries < CASUAL_RUNS * 200; tries++) {
    const r = JITTER * Math.sqrt(rand()), a = rand() * 2 * Math.PI;
    const x = L.start[0] + r * Math.cos(a), y = L.start[1] + r * Math.sin(a);
    if (walk.ok(x, y) && !look.seenBy(x, y, 0)) out.push([x, y]);
  }
  return out;
}

// the distance from the light to the nearest living enemy player's sight edge now; Infinity with none
function sightGap(run: Run): number {
  let gap = Infinity;
  for (const e of run.enemies) {
    if (!e.tr.isAlive(run.t)) continue;
    const [ex, ey] = e.tr.at(run.t);
    if (!Number.isNaN(ex)) gap = Math.min(gap, Math.hypot(run.x - ex, run.y - ey) - RC);
  }
  return gap;
}

function median(xs: number[]): number {
  const s = [...xs].sort((a, b) => a - b), m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

// what the site says of a level: its index.json entry (the daily pool) or numbers.json (the featured level), and the
// two-arrow plans its level file's stats.hold gives (the featured level: numbers.json's hold)
export function claimOf(L: LevelData, index: Index, numbers: any): Claim {
  const hold = L.stats?.hold;
  const plans = hold ? { n: hold.n, wins: hold.wins } : undefined;
  const e = index.levels.find(l => l.id === L.id);
  if (e) return { arrival: e.arrival, casual: e.casual, close: e.close_median, plans };
  const f = numbers?.featured;
  if (f?.id !== L.id) return { plans };
  return { arrival: f.oracle_arrival_s, casual: f.casual?.rate, close: f.casual?.close_median, plans: f.hold ? { n: f.hold.n, wins: f.hold.wins } : plans };
}

// everything wrong with a level, in words; none when its route holds, no single arrow clears it and its numbers agree.
// moreMedians (moreCloseMedians) is called only for a close median outside both TOL.close and its bootstrap interval
export function problems(c: Check, claim: Claim, moreMedians: () => (number | null)[] = () => []): string[] {
  const out: string[] = [];
  if (c.arrival === null) out.push('the shipped route does not reach the goal unseen');
  else out.push(...differs('route arrival (s)', c.arrival, claim.arrival, TOL.arrival));
  if (c.singles > 0) out.push(`${c.singles} of 8 single held arrows clear the level`);
  out.push(...plansDiffer(c.plans, claim.plans));
  out.push(...differs('casual win rate', c.casual, claim.casual, casualTol(claim.casual ?? 0)));
  out.push(...closeDiffers(c, claim.close, moreMedians));
  return out;
}

// the close median agrees within TOL.close, when the claim is inside the bot's closeBand, or else when it is in the seed
// range (inSeedRange) of the first seed's median and moreMedians: the wins' closest distances can be bimodal (the two
// ways round), so the median of a few dozen wins jumps between the clusters from seed to seed, which one seed's
// bootstrap cannot see
function closeDiffers(c: Check, claimed: number | null | undefined, moreMedians: () => (number | null)[]): string[] {
  const out = differs('casual median close distance (units)', c.close, claimed, TOL.close);
  const band = c.closeBand;
  if (!out.length || !band || typeof claimed !== 'number') return out;
  if (claimed >= band[0] && claimed <= band[1]) return [];
  const outside = `${out[0]}, outside the bot's ${Math.round(BOOT.level * 100)}% bootstrap interval ${band[0]} to ${band[1]}`;
  const more = moreMedians();
  if (!more.length) return [outside];
  const medians = [c.close, ...more];
  if (inSeedRange(claimed, medians)) return [];
  const seeds = `seeds ${CASUAL_SEED} to ${CASUAL_SEED + more.length}`;
  return [`${outside} and beyond ${TOL.close} of its medians over ${seeds}: ${medians.map(m => m ?? '-').join(', ')}`];
}

function differs(what: string, got: number | null, claimed: number | null | undefined, tol: number): string[] {
  if (claimed === undefined) return [`no ${what} given by index.json or numbers.json`];
  if (got === null || claimed === null) return got === claimed ? [] : [`${what} ${got}, the site says ${claimed}`];
  return Math.abs(got - claimed) <= tol ? [] : [`${what} ${round3(got)}, the site says ${claimed} (tolerance ${round3(tol)})`];
}

function plansDiffer(got: Plans, claimed: Plans | undefined): string[] {
  if (!claimed) return ['no two-arrow plans given (stats.hold)'];
  if (got.n !== claimed.n) return [`${got.n} two-arrow plans, the site says ${claimed.n}`];
  const tol = Math.ceil(claimed.n * TOL.plans);
  return Math.abs(got.wins - claimed.wins) <= tol ? [] : [`${got.wins} two-arrow plans clear, the site says ${claimed.wins} (tolerance ${tol})`];
}

const round3 = (x: number) => Math.round(x * 1000) / 1000;
