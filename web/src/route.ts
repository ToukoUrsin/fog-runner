// The route that existed: every level ships because the level search (pipeline/lib.py oracle) found an unseen way
// to the goal, stored as oracle_path, one arrow held for ORACLE_STEP frames per move. Replayed through the engine
// it gives the positions the light passes and its arrival time. tests/parity.test.ts checks that arrival against the pipeline.
// scripts/checks.ts imports this file as it is (Node type stripping): types only, no TypeScript-only syntax.
import { Run } from './engine.ts';
import type { LevelData, Walk } from './engine.ts';

export const ORACLE_STEP = 7;   // engine frames per oracle_path move (step_frames in pipeline/lib.py)

export interface Route { pts: [number, number][]; arrival: number }

// the light's position on every frame (the start first) up to the goal; null when the level has no route
// or the replay does not reach the goal unseen
export function replayRoute(L: LevelData, walk: Walk): Route | null {
  if (!L.oracle_path?.length) return null;
  const r = new Run(L, walk);
  const pts: [number, number][] = [[r.x, r.y]];
  for (const [dx, dy] of L.oracle_path) {
    for (let k = 0; k < ORACLE_STEP && !r.outcome; k++) { r.step(dx, dy); pts.push([r.x, r.y]); }
    if (r.outcome) break;
  }
  return r.outcome?.kind === 'reached' ? { pts, arrival: r.outcome.t } : null;
}
