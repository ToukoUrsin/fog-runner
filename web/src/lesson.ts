// One line on the result screen that teaches the skill the game is about, map awareness: what caught you and where
// the route went instead, or how close the closest call came. Computed from the level data with real names and
// game clocks. Pure (no DOM).
import { LevelData, Run, Outcome, FPS, RC, RT, MAPN, NEAR, danger } from './engine';
import { Route, routeWaits } from './route';

type Caught = Extract<Outcome, { kind: 'caught' }>;
interface Call { margin: number; who: string; t: number }

export function clockAt(L: LevelData, t: number) {
  const s = Math.floor(L.t0 + t);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

// the level's player's own catch in the real game, from the level file; undefined when he was never caught in it
function fanDeath(L: LevelData) {
  return L.events.find(e => e.kind === 'death' && e.text.startsWith(`${L.fan} caught by `));
}

// A catch level is told as a rescue (Task 28.6): the intro's task, "Loki was caught at 29:29. Get him out: reach the
// south pit unseen.", and the made-it verdict, "You got Loki out."; a level whose player was never caught keeps the
// plain task and verdict. goal: the goal's name as the map shows it.
export function taskLine(L: LevelData, goal: string): string {
  const death = fanDeath(L), reach = `reach the ${goal.toLowerCase()} unseen.`;
  if (!death) return `Start where ${L.fan} stood at ${L.clock_start}. ${reach[0].toUpperCase()}${reach.slice(1)}`;
  return `${L.fan} was caught at ${death.clock}. Get him out: ${reach}`;
}
export function madeItLine(L: LevelData): string {
  return fanDeath(L) ? `You got ${L.fan} out.` : 'YOU MADE IT';
}
// Task 43.5: why a level that opens with an enemy's sight over the goal is still winnable, for the intro card: "Quid
// sees the goal now. He moves off in a few seconds. Wait for the gold arrow." (the ghost on level 1, Task 50.1: trail
// true); only when the route (route.ts) waits for a sight to pass, '' otherwise. A tower never moves off, so only
// players count.
export function waitLine(L: LevelData, route: Route | null, trail: boolean): string {
  if (!route || !routeWaits(route)) return '';
  const on = danger(L, 0, L.goal[0], L.goal[1]).find(th => th.kind === 'enemy' && th.gap < 0);
  return on ? `${on.name} sees the goal now. He moves off in a few seconds. Wait for the ${trail ? 'ghost' : 'gold arrow'}.` : '';
}

// Who the featured level's player is, for a fan who does not know him, from the level file: at most WHO_WORDS words,
// "Loki played for Cloud9 Kia; four enemies caught him." When he was caught the task line beside it already says when
// (taskLine), so this line does not repeat the clock. The level file has no role (GRID's series state names players
// but gives no role), so none is said.
export const WHO_WORDS = 12;
const COUNT = ['', 'one', 'two', 'three', 'four', 'five'];
export function whoLine(L: LevelData): string {
  const death = fanDeath(L);
  if (!death) return fewWords([`${L.fan} played for ${L.fan_team}.`]);
  const by = caughtBy(death.text.slice(`${L.fan} caught by `.length).split(', '));
  return fewWords([`${L.fan} played for ${L.fan_team}; ${by} caught him.`, `${by[0].toUpperCase()}${by.slice(1)} caught ${L.fan}.`]);
}
function caughtBy(names: string[]) { return names.length === 1 ? names[0] : `${COUNT[names.length] ?? names.length} enemies`; }
// the first line of at most WHO_WORDS words, else nothing
function fewWords(lines: string[]) { return lines.find(s => s.split(/\s+/).length <= WHO_WORDS) ?? ''; }

// route: the route that existed (route.ts), or null when the level has none
export function lesson(r: Run, route: Route | null): string {
  return lessons(r, route)[0] ?? '';
}
// The result panel's lesson in at most maxWords words (countWords): the longest of the same lesson's shorter forms
// that fits, '' when none does (Task 27.1). Each shorter form keeps the full one's place word.
export function lessonIn(r: Run, route: Route | null, maxWords: number): string {
  return lessons(r, route).find(s => countWords(s) <= maxWords) ?? '';
}
// words as a reader counts them: a run of letters or digits ("28:53" and "+420" are one word, "·" is none)
export function countWords(s: string) { return s.split(/\s+/).filter(w => /[\p{L}\p{N}]/u.test(w)).length; }
// the lesson, longest first
function lessons(r: Run, route: Route | null): string[] {
  const o = r.outcome;
  if (!o) return [];
  if (o.kind === 'caught') return caughtLines(r, o, route);
  const kept = o.kind === 'time' && route ? routeCall(r, route) : null;
  if (kept) {
    const u = units(kept.margin), from = `from ${sight(kept.who)}`;
    return [`The route kept ${u} ${from} at ${clockAt(r.L, kept.t)}.`, `The route kept ${u} ${from}.`, `The route kept ${u} clear.`];
  }
  const c = shownCall(r, route);
  if (!c) return [];
  const u = units(c.margin), from = `from ${sight(c.who)}`;
  return [`Closest call: ${u} ${from} at ${clockAt(r.L, c.t)}.`, `Closest call: ${u} ${from}.`, `Closest call: ${u}.`];
}

function routeCall(r: Run, route: Route) { return closestCall(r, route.pts.map(([x, y], f) => [f / FPS, x, y])); }
// The closest call the lesson names, null when it names none: after a win, or the clock running out with no route
// that met a sight, the nearest the light came to a sight along its path or at a counted near miss (the path keeps
// every third frame, a near miss is noted on any frame). Task 59.7: only when it was a close call, its units reading
// within NEAR (a tower's too), so "Closest call: 160 units" never stands beside a points line with none.
export function shownCall(r: Run, route: Route | null): Call | null {
  const o = r.outcome;
  if (!o || o.kind === 'caught' || (o.kind === 'time' && route && routeCall(r, route))) return null;
  let best = closestCall(r, r.path);
  for (const n of r.nearMisses) if (!best || n.gap < best.margin) best = { margin: n.gap, who: n.name, t: n.t };
  return best && tens(best.margin) <= NEAR ? best : null;
}
// Task 46.4, 59.7: the close calls on the points line by count only, never a distance: the counted near misses (each
// in the score); none counted, "1 close call" when the lesson names a closest call (shownCall), else "no close calls"
export function callsPhrase(r: Run, route: Route | null): string {
  const n = r.nearMisses.length;
  if (n) return `${n} close call${n === 1 ? '' : 's'}`;
  return shownCall(r, route) ? '1 close call' : 'no close calls';
}

// "Really: Loki caught at 29:29": what the real player met, from the level file; the game's end when he was never
// caught in it
export function reallyLine(L: LevelData): string {
  const death = fanDeath(L);
  return death ? `Really: ${L.fan} caught at ${death.clock}` : `Really: ${L.winner} won at ${L.game_end}`;
}

// "Quid's sight covered the river at 28:53; the route went south of it." Every place word comes from the green route
// and the catch point (the gold X) the result screen draws: "south of it" is where the route was, at the moment of the
// catch, from the X. A route that passed the X says when instead (Task 26.3).
function caughtLines(r: Run, o: Caught, route: Route | null): string[] {
  const who = o.by === 'tower' ? 'A tower' : `${o.by}'s sight`;
  const where = place(o.x, o.y, r.L.fan_side);
  const head = `${who} covered ${where} at ${clockAt(r.L, o.t)}`;
  if (!route) return [head + '.', `${who} covered ${where}.`, `Seen in ${where}.`];
  const passed = passedSpot(r, o, route);
  if (passed) return passed;
  const f = Math.round(o.t * FPS);
  if (f >= route.pts.length) {
    const first = arrivedFirst(r, o, route);
    return [`${head}; ${first}.`, `${first[0].toUpperCase()}${first.slice(1)}.`, 'The route got there first.'];
  }
  const side = routeSide(o, route), it = o.by === 'tower' ? 'the tower' : `${o.by}'s sight`;
  return [`${head}; the route went ${side} of it.`, `The route went ${side} of ${it}.`, `The route went ${side}.`];
}

// the compass word from the catch point to where the route was at the catch's frame
export function routeSide(o: Caught, route: Route) {
  const [x, y] = route.pts[Math.round(o.t * FPS)];
  return compass(x - o.x, y - o.y);
}

// "The route passed this spot at 33:52, 8 s before Bwipo's sight reached it.": when the route came within PASS_NEAR
// units of the catch point, at its nearest; null when it never came that close
export const PASS_NEAR = 300;
function passedSpot(r: Run, o: Caught, route: Route): string[] | null {
  const near = nearestFrame(route.pts, o.x, o.y);
  if (near.d > PASS_NEAR) return null;
  const dt = Math.round(o.t - near.f / FPS);
  const who = o.by === 'tower' ? 'a tower' : `${o.by}'s sight`;
  const when = dt === 0 ? `just before ${who} reached it` : dt > 0 ? `${dt} s before ${who} reached it` : `${-dt} s after ${who} left it`;
  const short = dt === 0 ? 'just before' : dt > 0 ? `${dt} s earlier` : `${-dt} s later`;
  return [`The route passed this spot at ${clockAt(r.L, near.f / FPS)}, ${when}.`, `The route passed here ${short}.`,
    `The route passed here ${dt >= 0 ? 'first' : 'later'}.`];
}
// the route's frame nearest to (x, y), and how far it is
export function nearestFrame(pts: [number, number][], x: number, y: number) {
  let best = { f: 0, d: Infinity };
  pts.forEach(([px, py], f) => {
    const d = Math.hypot(px - x, py - y);
    if (d < best.d) best = { f, d };
  });
  return best;
}

// the route arrived before the catch: when, unless that is the catch's own second ("28:51 ... by 28:51" says
// nothing); then what the route did instead: its longest wait, else how far it kept from the sight that caught you
const WAIT_MIN_S = 0.5;
function arrivedFirst(r: Run, o: Caught, route: Route) {
  const by = clockAt(r.L, route.arrival);
  if (by !== clockAt(r.L, o.t)) return `the route got there by ${by}`;
  const w = longestWait(route.pts);
  if (w.frames / FPS >= WAIT_MIN_S) return `the route waited ${(w.frames / FPS).toFixed(1)} s at ${clockAt(r.L, w.from / FPS)} first`;
  const c = closestCall(r, route.pts.map(([x, y], f) => [f / FPS, x, y]), o.by);
  return c ? `the route kept ${units(c.margin)} from it` : `the route got there by ${by}`;
}
// the longest run of frames the route stood still: its first frame and its length in frames
function longestWait(pts: [number, number][]) {
  let best = { from: 0, frames: 0 }, from = 0;
  for (let f = 1; f < pts.length; f++) {
    const still = pts[f][0] === pts[f - 1][0] && pts[f][1] === pts[f - 1][1];
    if (!still) { from = f; continue; }
    if (f - from > best.frames) best = { from, frames: f - from };
  }
  return best;
}

// the nearest any enemy sight (or only who's: an enemy's name or 'tower') came to the points [t, x, y]: units outside
// its edge, whose, and when
export function closestCall(r: Run, pts: [number, number, number][], who?: string): Call | null {
  let best: Call | null = null;
  for (const [t, x, y] of pts) {
    for (const c of callsAt(r, t, x, y)) if ((!who || c.who === who) && (!best || c.margin < best.margin)) best = c;
  }
  return best;
}
function callsAt(r: Run, t: number, x: number, y: number): Call[] {
  const calls: Call[] = [];
  for (const e of r.enemies) {
    if (!e.tr.isAlive(t)) continue;
    const [ex, ey] = e.tr.at(t);
    if (!Number.isNaN(ex)) calls.push({ margin: Math.hypot(x - ex, y - ey) - RC, who: e.name, t });
  }
  for (const w of r.enemyTowersAt(t)) calls.push({ margin: Math.hypot(x - w.x, y - w.y) - RT, who: 'tower', t });
  return calls;
}

function sight(who: string) { return who === 'tower' ? 'tower sight' : `${who}'s sight`; }
function tens(m: number) { return Math.round(m / 10) * 10; }
function units(m: number) {
  const r = tens(m);
  return r < 10 ? 'under 10 units' : `${r.toLocaleString('en-US')} units`;
}

const COMPASS = ['east', 'north-east', 'north', 'north-west', 'west', 'south-west', 'south', 'south-east'];
// map y is up (north)
export function compass(dx: number, dy: number) {
  return COMPASS[(Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) + 8) % 8];
}

// Plain words for an area of the map, to follow "covered": an article and two words at most. The blue base is the
// south-west corner, the red base the north-east one; the river runs between the two pits (x + y = MAPN), the middle
// lane from base to base (x = y).
const BASE_R = 4800, RIVER_HALF = 1500, MID_HALF = 900, EDGE = 2000;
export function place(x: number, y: number, fanSide?: string) {
  const river = x + y - MAPN, mid = y - x;
  if (Math.hypot(x, y) < BASE_R) return baseName('blue', fanSide);
  if (Math.hypot(MAPN - x, MAPN - y) < BASE_R) return baseName('red', fanSide);
  if (Math.abs(river) < RIVER_HALF) return 'the river';
  if (Math.abs(mid) < MID_HALF) return 'the mid lane';
  if (x < EDGE || y > MAPN - EDGE) return 'the top lane';
  if (y < EDGE || x > MAPN - EDGE) return 'the bot lane';
  return `the ${river < 0 ? (mid > 0 ? 'west' : 'south') : (mid > 0 ? 'north' : 'east')} jungle`;
}
function baseName(side: string, fanSide?: string) {
  if (fanSide !== 'blue' && fanSide !== 'red') return 'a base';
  return side === fanSide ? 'your base' : 'their base';
}
