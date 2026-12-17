// Task 46.5: a reload during a run resumes it at the level it was on, with the score so far. The run is kept in
// sessionStorage (this tab only: a new tab or a restarted browser starts at attract) as today's level ids and one
// record.ts input per level finished, nothing else: the scores and outcomes are the replay of those inputs, the same
// replay the server scores the signed run with, so the resumed score is the one the server will accept. Pure (no
// DOM): the storage is passed in.
// Task 59.6: only a reload within RESUME_S of the page leaving comes back (comesBack); a new navigation, or a run left
// longer ago (the next visitor), starts at attract. When the page leaves it notes the screen it was on (at), the
// input of the level in play so far (level) and the time (left), so the run comes back at that moment, not the intro.
import { LevelData, Walk } from './engine';
import { isInput, isPingsText, replay, rewindsFor } from './record';

export const RESUME_KEY = 'fog-run';
export const RESUME_S = 20;
export const MOMENTS = ['intro', 'play', 'result', 'final', 'initials'] as const;
export type Moment = typeof MOMENTS[number];
// Task 61.2: pings, one record.ts pingsText per level finished, and levelPings, the level in play's so far: the line's
// pings are replayed with the inputs, as the server replays them (left out: none)
export interface KeptRun {
  day: string; ids: string[]; inputs: string[]; pings?: string[]; at?: Moment; level?: string; levelPings?: string; left?: number;
}
type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

export function keepRun(store: Store, run: KeptRun) {
  try { store.setItem(RESUME_KEY, JSON.stringify(run)); } catch { /* storage full or blocked: a reload starts over */ }
}
export function dropRun(store: Store) {
  try { store.removeItem(RESUME_KEY); } catch { /* blocked: nothing was kept */ }
}
// the run this tab kept, when it was started today on levels the game knows; null otherwise
export function keptRun(store: Store, day: string, known: (id: string) => boolean): KeptRun | null {
  let v: unknown;
  try { v = JSON.parse(store.getItem(RESUME_KEY) ?? 'null'); } catch { return null; }
  return isKeptRun(v, day, known) ? v : null;
}
function isKeptRun(v: unknown, day: string, known: (id: string) => boolean): v is KeptRun {
  if (!v || typeof v !== 'object') return false;
  const { day: d, ids, inputs, pings } = v as Record<string, unknown>;
  if (d !== day || !Array.isArray(ids) || !Array.isArray(inputs) || ids.length === 0) return false;
  if (pings !== undefined && !(Array.isArray(pings) && pings.length === inputs.length && pings.every(isPingsText))) return false;
  return ids.every(id => typeof id === 'string' && known(id)) && inputs.length <= ids.length && inputs.every(isInput) && isLeaving(v);
}
// the moment the page left, when noted: a known screen, a valid input, a time
function isLeaving(v: object): boolean {
  const { at, level, levelPings, left } = v as Record<string, unknown>;
  return (at === undefined || MOMENTS.includes(at as Moment)) && (level === undefined || isInput(level))
    && (levelPings === undefined || isPingsText(levelPings)) && (left === undefined || Number.isFinite(left));
}
// whether the kept run comes back on this load: a reload of this tab within RESUME_S of the page leaving
export function comesBack(run: KeptRun, reloaded: boolean, now: number): boolean {
  return reloaded && run.left !== undefined && now >= run.left && now - run.left <= RESUME_S * 1000;
}

// each finished level's score, outcome and line assists, as the server's replay gives them (with each level's pings)
export function replayed(levels: LevelData[], walk: Walk, inputs: string[], pings: string[] = []) {
  const runs = inputs.map((input, i) => replay(levels[i], walk, input, rewindsFor(i), pings[i] ?? ''));
  // replay plays to the end
  return { scores: runs.map(r => r.score()), outcomes: runs.map(r => r.outcome!.kind), assists: runs.map(r => r.assists.length) };
}
