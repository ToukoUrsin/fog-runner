// The live chase on the second monitor (Task 28.5). The game window sends what it plays, ten times a second, over a
// BroadcastChannel to /board in another window of the same browser (the booth laptop with two screens, online or not):
// the level, the clock, the runner and its trail, every enemy and its sight, the towers that still see, and the goal.
// /board draws it beside today's board (livemap.ts). When no run is playing the game says so once; a board that hears
// nothing for LIVE_STALE_MS (the game window closed or hung) also goes back to the board alone. Pure (no DOM).
import { Run, RC, RT, GOALR } from './engine';

export const LIVE_CHANNEL = 'fog-live';
export const LIVE_EVERY_MS = 100;     // ten times a second
export const LIVE_STALE_MS = 1500;
export const LIVE_TRAIL = 150;        // the runner's last points (Run.path keeps one every 0.1 s): 15 s of trail

export type Phase = 'intro' | 'play' | 'result';
export interface LiveDot { name: string; x: number; y: number }
export interface LiveRun {
  id: string; level: number; levels: number; phase: Phase; data: string;
  goalName: string; clock: string; t: number; dur: number;
  runner: [number, number]; trail: [number, number][]; goal: [number, number];
  enemies: LiveDot[]; allies: LiveDot[]; towers: [number, number][];
  sightR: number; towerR: number; goalR: number;
  outcome: 'reached' | 'caught' | 'time' | null; by: string | null;
}
export interface LiveMessage { run: LiveRun | null }

// where the run stands: level (0-based) of levels; data: the level data folder the board loads the map from; clock:
// the real game's clock at the run's time
export interface LivePlace { level: number; levels: number; phase: Phase; data: string; goalName: string; clock: string }
export function liveRun(r: Run, place: LivePlace): LiveRun {
  const t = r.outcome?.t ?? r.t;
  return {
    ...place, id: r.L.id, t, dur: r.L.dur,
    runner: [r.x, r.y], trail: r.path.slice(-LIVE_TRAIL).map(([, x, y]): [number, number] => [x, y]), goal: r.L.goal,
    enemies: dotsAt(r.enemies, t), allies: dotsAt(r.allies, t),
    towers: r.enemyTowersAt(t).map((w): [number, number] => [w.x, w.y]),
    sightR: RC, towerR: RT, goalR: GOALR,
    outcome: r.outcome?.kind ?? null, by: r.outcome?.kind === 'caught' ? r.outcome.by : null,
  };
}
function dotsAt(actors: Run['enemies'], t: number): LiveDot[] {
  const out: LiveDot[] = [];
  for (const a of actors) {
    if (!a.tr.isAlive(t)) continue;
    const [x, y] = a.tr.at(t);
    if (!Number.isNaN(x)) out.push({ name: a.name, x, y });
  }
  return out;
}

// the game's side: at most one message every LIVE_EVERY_MS; current() is only asked when one is due. The schedule
// keeps its own beat, so frames that land a little early (99.9 ms on a 60 Hz screen) still give ten a second. No run
// playing is said once, then nothing until the next run.
export interface Post { postMessage(m: LiveMessage): void }
export class LiveSender {
  private lastAt = -Infinity;
  private wasLive = false;
  constructor(private out: Post | null) {}
  tick(now: number, current: () => LiveRun | null) {
    const since = now - this.lastAt;
    if (!this.out || since < LIVE_EVERY_MS) return;
    this.lastAt = since < 2 * LIVE_EVERY_MS ? this.lastAt + LIVE_EVERY_MS : now;
    const run = current();
    if (!run && !this.wasLive) return;
    this.wasLive = !!run;
    this.out.postMessage({ run });
  }
}

// the board's side: the last run heard, while it is fresh
export class LiveView {
  private run: LiveRun | null = null;
  private at = -Infinity;
  heard = 0;   // messages taken (the test build counts the rate)
  take(m: unknown, now: number) {
    if (!isLiveMessage(m)) return;
    this.run = m.run; this.at = now; this.heard++;
  }
  current(now: number): LiveRun | null { return now - this.at < LIVE_STALE_MS ? this.run : null; }
}
function isLiveMessage(m: unknown): m is LiveMessage {
  if (!m || typeof m !== 'object' || !('run' in m)) return false;
  const r = (m as LiveMessage).run;
  return r === null || (typeof r === 'object' && typeof r.id === 'string' && Array.isArray(r.runner) && Array.isArray(r.enemies));
}
