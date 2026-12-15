// Task 46.5: a reload during a run resumes it at the level it was on, with the score so far. The run is kept in
// sessionStorage (this tab only: a new tab or a restarted browser starts at attract) as today's level ids and one
// record.ts input per level finished, nothing else: the scores and outcomes are the replay of those inputs, the same
// replay the server scores the signed run with, so the resumed score is the one the server will accept. The level a
// reload interrupted starts again from its intro, so every kept input is a whole level. Pure (no DOM): the storage
// is passed in.
import { LevelData, Walk } from './engine';
import { isInput, replay, rewindsFor } from './record';

export const RESUME_KEY = 'fog-run';
export interface KeptRun { day: string; ids: string[]; inputs: string[] }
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
  const { day: d, ids, inputs } = v as Record<string, unknown>;
  if (d !== day || !Array.isArray(ids) || !Array.isArray(inputs) || ids.length === 0) return false;
  return ids.every(id => typeof id === 'string' && known(id)) && inputs.length <= ids.length && inputs.every(isInput);
}

// each finished level's score and outcome, as the server's replay gives them
export function replayed(levels: LevelData[], walk: Walk, inputs: string[]) {
  const runs = inputs.map((input, i) => replay(levels[i], walk, input, rewindsFor(i)));
  return { scores: runs.map(r => r.score()), outcomes: runs.map(r => r.outcome!.kind) };   // replay plays to the end
}
