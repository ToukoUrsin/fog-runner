// Python/TypeScript parity: the arrival time the pipeline (pipeline/lib.py) wrote for each shipped level's oracle
// path is the time web/src/engine.ts takes to reach the goal on the same moves, within one engine frame.
// The replay is web/src/route.ts, the same one the result screen draws as the route that existed.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { Walk, FPS, LevelData } from '../web/src/engine';
import { replayRoute } from '../web/src/route';

const DATA = path.join(__dirname, '..', 'web', 'public', 'data');
const hasData = fs.existsSync(path.join(DATA, 'index.json')) && fs.existsSync(path.join(DATA, 'walk.bin'));

function shippedIds(): string[] {
  const index = JSON.parse(fs.readFileSync(path.join(DATA, 'index.json'), 'utf8'));
  return [...index.levels.map((l: { id: string }) => l.id), ...(index.featured ? [index.featured] : [])];
}

function load(id: string): LevelData {
  return JSON.parse(fs.readFileSync(path.join(DATA, 'levels', id + '.json'), 'utf8'));
}

describe('pipeline and engine agree on oracle arrival', () => {
  if (!hasData) it.skip('needs the GRID-derived level data in web/public/data (pipeline/run_data.sh)', () => {});
  const ids = hasData ? shippedIds() : [];
  const walk = hasData ? new Walk(new Uint8Array(fs.readFileSync(path.join(DATA, 'walk.bin')))) : null;
  for (const id of ids) {
    it(`${id}: engine arrival matches stats.oracle.arrival_s`, () => {
      const L = load(id);
      const expected = L.stats?.oracle?.arrival_s;
      expect(expected, 'stats.oracle.arrival_s').toEqual(expect.any(Number));
      const t = replayRoute(L, walk!)?.arrival ?? null;
      expect(t, 'engine reaches the goal on the oracle path').not.toBeNull();
      expect(Math.abs(t! - expected)).toBeLessThanOrEqual(1 / FPS + 1e-6);
    });
  }
});
