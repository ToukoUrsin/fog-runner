// The live chase on the second monitor (Task 28.5). The game window sends what it plays, ten times a second, over a
// BroadcastChannel to /board in another window of the same browser (the booth laptop with two screens, online or not):
// the level, the clock, the runner and its trail, every enemy and its sight, the towers that still see, and the goal.
// /board draws it beside today's board (livemap.ts). When no run is playing the game says so once; a board that hears
// nothing for LIVE_STALE_MS (the game window closed or hung) also goes back to the board alone. Pure (no DOM).
// Task 35.4: the same message also goes to the server (POST api/live, ServerRelay), which re-sends it at once to every
// /board over its event stream and keeps nothing, so a board in another browser or on another machine shows the chase;
// the BroadcastChannel stays for a booth with no server. Each message names its game window (src) and counts (seq):
// a board hearing both ways takes each message once, and follows one game at a time.
import { Run, Track, RC, RT, GOALR, headingTail } from './engine';
import { MARK_S } from './pings';
import type { Pair } from './pairing';

export const LIVE_CHANNEL = 'fog-live';
export const LIVE_EVERY_MS = 100;     // ten times a second
export const LIVE_STALE_MS = 1500;
export const LIVE_TRAIL = 150;        // the runner's last points (Run.path keeps one every 0.1 s): 15 s of trail
export const LIVE_URL = 'api/live';
export const RELAY_REST_MS = 5000;    // after a failed POST (no server, offline) the relay rests this long

export type Phase = 'intro' | 'play' | 'result';
export interface LiveDot { name: string; x: number; y: number }
export interface LiveRun {
  id: string; level: number; levels: number; phase: Phase; data: string;
  goalName: string; clock: string; t: number; dur: number;
  runner: [number, number]; trail: [number, number][]; goal: [number, number];
  enemies: LiveDot[]; allies: LiveDot[]; towers: [number, number][];
  sightR: number; towerR: number; goalR: number;
  outcome: 'reached' | 'caught' | 'time' | null; by: string | null;
  tails: [number, number][][];   // Task 46.3: the real path ahead of each enemy the line pinged (pings.ts MARK_S)
  // Task 61.2: the line's assists in the run so far, and the level's last one (t: the level time it was counted), which
  // the board shows for ASSIST_SHOW_S after t (left out by an older game)
  assists?: number; assist?: LiveAssist | null;
}
export interface LiveAssist { name: string; phones: number; t: number }
// pair: the game window's code and secret key (pairing.ts, Task 50.4), on the server's copy only
export interface LiveMessage { src: string; seq: number; run: LiveRun | null; pair?: Pair }

// where the run stands: level (0-based) of levels; data: the level data folder the board loads the map from; clock:
// the real game's clock at the run's time; assists: the line's assists in the run so far (Task 61.2)
export interface LivePlace { level: number; levels: number; phase: Phase; data: string; goalName: string; clock: string; assists?: number }
// marked: the enemies the line pinged (engine.ts Run.ping), whose path ahead the board draws
export function liveRun(r: Run, place: LivePlace, marked: string[] = []): LiveRun {
  const t = r.outcome?.t ?? r.t;
  return {
    ...place, id: r.L.id, t, dur: r.L.dur,
    runner: point(r.x, r.y), trail: r.path.slice(-LIVE_TRAIL).map(([, x, y]) => point(x, y)), goal: point(r.L.goal[0], r.L.goal[1]),
    enemies: dotsAt(r.enemies, t), allies: dotsAt(r.allies, t),
    towers: r.enemyTowersAt(t).map(w => point(w.x, w.y)),
    sightR: RC, towerR: RT, goalR: GOALR,
    outcome: r.outcome?.kind ?? null, by: r.outcome?.kind === 'caught' ? r.outcome.by : null,
    tails: r.enemies.filter(e => marked.includes(e.name)).map(e => tailAhead(e.tr, t)).filter(p => p.length > 1),
    assists: place.assists ?? 0, assist: lastAssist(r),
  };
}
function lastAssist(r: Run): LiveAssist | null {
  const a = r.assists[r.assists.length - 1];
  return a ? { name: a.name, phones: a.phones, t: Math.round(a.t * 10) / 10 } : null;
}
// one point every 0.1 s (every third engine frame), as the trail keeps
const tailAhead = (tr: Track, t: number) =>
  headingTail(tr, t, MARK_S).filter((_, i) => i % 3 === 0).map(([x, y]) => point(x, y));
function dotsAt(actors: Run['enemies'], t: number): LiveDot[] {
  const out: LiveDot[] = [];
  for (const a of actors) {
    if (!a.tr.isAlive(t)) continue;
    const [x, y] = a.tr.at(t);
    if (!Number.isNaN(x)) out.push({ name: a.name, x: Math.round(x), y: Math.round(y) });
  }
  return out;
}
// whole map units (the map is 15000 across): the message stays small enough to relay ten times a second
const point = (x: number, y: number): [number, number] => [Math.round(x), Math.round(y)];

// the game's side: at most one message every LIVE_EVERY_MS; current() is only asked when one is due. The schedule
// keeps its own beat, so frames that land a little early (99.9 ms on a 60 Hz screen) still give ten a second. No run
// playing is said once, then nothing until the next run.
export interface Post { postMessage(m: LiveMessage): void }
const newSrc = () => Math.random().toString(36).slice(2, 10);
export class LiveSender {
  private lastAt = -Infinity;
  private wasLive = false;
  private seq = 0;
  constructor(private out: Post | null, readonly src = newSrc()) {}
  tick(now: number, current: () => LiveRun | null) {
    const since = now - this.lastAt;
    if (!this.out || since < LIVE_EVERY_MS) return;
    this.lastAt = since < 2 * LIVE_EVERY_MS ? this.lastAt + LIVE_EVERY_MS : now;
    const run = current();
    if (!run && !this.wasLive) return;
    this.wasLive = !!run;
    this.out.postMessage({ src: this.src, seq: ++this.seq, run });
  }
}

// the game's messages to the server: at most RELAY_IN_FLIGHT POSTs on their way; a message due while they are waits,
// and a newer one takes its place, so the board always gets the latest state and the server never more than
// LiveSender sends. Task 47.3: with one POST at a time a round trip over 100 ms (a busy test server, a venue's Wi-Fi)
// cut the ten a second to 7 in 2 s; the board drops a message that arrives after a newer one (LiveView, by seq).
// After a failure it rests RELAY_REST_MS and drops what came meanwhile.
export const RELAY_IN_FLIGHT = 3;
export type Send = (body: string) => Promise<boolean>;
export class ServerRelay implements Post {
  private inFlight = 0;
  private waiting: LiveMessage | null = null;
  private restUntil = -Infinity;
  constructor(private send: Send, private now: () => number) {}
  postMessage(m: LiveMessage) {
    if (this.now() < this.restUntil) return;
    if (this.inFlight >= RELAY_IN_FLIGHT) { this.waiting = m; return; }
    this.inFlight++;
    this.send(JSON.stringify(m)).catch(() => false).then(ok => this.done(ok));
  }
  private done(ok: boolean) {
    this.inFlight--;
    const next = this.waiting;
    this.waiting = null;
    if (!ok) this.restUntil = this.now() + RELAY_REST_MS;
    else if (next) this.postMessage(next);
  }
}
// every way out at once (the BroadcastChannel and the server)
export const allOf = (outs: Post[]): Post => ({ postMessage: m => { for (const o of outs) o.postMessage(m); } });

// the board's side: the last run heard, while it is fresh. A message heard already (the other way) is dropped, and so
// is another game's while the one followed plays.
export class LiveView {
  private run: LiveRun | null = null;
  private at = -Infinity;
  private src = '';
  private seq = 0;
  heard = 0;   // messages taken (the test build counts the rate)
  take(m: unknown, now: number) {
    if (!isLiveMessage(m)) return;
    if (m.src === this.src ? m.seq <= this.seq : this.current(now) !== null) return;
    this.src = m.src; this.seq = m.seq;
    this.run = m.run; this.at = now; this.heard++;
  }
  current(now: number): LiveRun | null { return now - this.at < LIVE_STALE_MS ? this.run : null; }
  // the game window followed ('' before any message)
  source(): string { return this.src; }
}
function isLiveMessage(m: unknown): m is LiveMessage {
  if (!m || typeof m !== 'object' || !('run' in m)) return false;
  const { src, seq, run: r } = m as LiveMessage;
  if (typeof src !== 'string' || !Number.isInteger(seq)) return false;
  return r === null || isLiveRun(r);
}
// a run as the game sends it (/call takes it from api/pings, Task 39.1)
export function isLiveRun(r: unknown): r is LiveRun {
  const o = r as LiveRun;
  return !!o && typeof o === 'object' && typeof o.id === 'string' && Array.isArray(o.runner) && Array.isArray(o.enemies);
}
