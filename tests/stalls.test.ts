// Walls never hold a fan still (scripts/stalls.ts): on every shipped level, from 20 points along its route, each of the
// 8 held arrows moves the light at least 100 units in its first 2 s unless it is pressed into a corner of two walls
// facing it. Small blocks (under 250 units across) are checked on made-up rooms, so they run without level data.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { Walk, NWC, HOLD_DIRS, goalField } from '../web/src/engine';
import type { Vec } from '../web/src/engine';
import { readData, shippedIds } from '../scripts/checks.ts';
// with the extension: '../scripts/stalls' alone resolves to scripts/stalls.mjs (Vite tries .mjs before .ts), the script
import { routeHolds, stalled, heldMove, cornered, STALL_POINTS, STALL_MIN } from '../scripts/stalls.ts';

const DATA = path.join(__dirname, '..', 'web', 'public', 'data');
const hasData = fs.existsSync(path.join(DATA, 'index.json')) && fs.existsSync(path.join(DATA, 'walk.bin'));

describe('walls never hold a fan still on the shipped levels', () => {
  if (!hasData) it.skip('needs the GRID-derived level data in web/public/data (pipeline/run_data.sh)', () => {});
  const data = hasData ? readData(DATA) : null;
  for (const id of data ? shippedIds(data.index) : []) {
    it(`${id}: every held arrow from ${STALL_POINTS} points along the route moves ${STALL_MIN} units in 2 s`, () => {
      const holds = routeHolds(data!.levels.get(id)!, data!.walk);
      expect(holds).toHaveLength(STALL_POINTS * HOLD_DIRS.length);
      const stalls = holds.filter(stalled).map(h => `at (${Math.round(h.x)}, ${Math.round(h.y)}) arrow ${h.h} moved ${Math.round(h.moved)}`);
      expect(stalls).toEqual([]);
    }, 120_000);
  }
});

// Task 43.1, the judges' case: "Holding ArrowDown into a flat-topped block on level 2 left the runner frozen for about
// 7 s". Level 2 of 2026-12-14's daily set; holding each arrow for 2 s at every floor point within 300 units of a wall
// on its map found one flat top where Down froze the light: the block whose top runs along y = 800 south of the goal,
// x 9300..9600 standing on the lowest walking distance to the goal along it (Down from (9425, 825) moved 23 units).
const JUDGED = '2796222-g1-3406-vulcan-pit';
describe('the judges\' flat-topped block on level 2 of 2026-12-14', () => {
  const file = path.join(DATA, 'levels', JUDGED + '.json');
  if (!hasData || !fs.existsSync(file)) it.skip(`needs walk.bin and ${JUDGED}.json in web/public/data (pipeline/run_data.sh)`, () => {});
  else it(`Down held anywhere on its top moves ${STALL_MIN} units in 2 s, unless pressed into a corner`, () => {
    const data = readData(DATA), field = goalField(data.walk, data.levels.get(JUDGED)!.goal), down: Vec = [0, -1];
    expect(heldMove(data.walk, field, 9425, 825, down)).toBeGreaterThanOrEqual(STALL_MIN);
    for (let x = 9025; x < 10000; x += 50) for (let y = 825; y <= 1075; y += 50) {
      if (!data.walk.ok(x, y) || cornered(data.walk, x, y, down)) continue;
      expect(heldMove(data.walk, field, x, y, down), `from (${x}, ${y})`).toBeGreaterThanOrEqual(STALL_MIN);
    }
  }, 120_000);
});

// a room of walk cells x, y 2000..8000 (cell i, j = 20..79), cut by `open`
function room(open: (i: number, j: number) => boolean = () => true): Walk {
  const m = new Uint8Array(NWC * NWC);
  for (let i = 20; i < 80; i++) for (let j = 20; j < 80; j++) if (open(i, j)) m[i * NWC + j] = 1;
  return new Walk(m);
}

describe('small blocks never hold a fan still', () => {
  const blocks: [string, (i: number, j: number) => boolean][] = [
    ['one cell', (i, j) => !(i === 50 && j === 50)],
    ['two by two cells', (i, j) => !(i >= 50 && i <= 51 && j >= 50 && j <= 51)],
    ['a cross three cells wide', (i, j) => !((i === 50 && j >= 49 && j <= 51) || (j === 50 && i >= 49 && i <= 51))],
  ];
  const goals: Vec[] = [[2500, 2500], [7500, 7500], [2500, 7500]];
  for (const [name, open] of blocks) {
    it(`${name}: every arrow from every point around it moves ${STALL_MIN} units in 2 s, whatever the goal`, () => {
      const w = room(open);
      for (const goal of goals) {
        const field = goalField(w, goal);
        for (let x = 4800; x <= 5300; x += 25) for (let y = 4800; y <= 5300; y += 25) {
          if (!w.ok(x, y)) continue;
          for (const h of HOLD_DIRS) expect(heldMove(w, field, x, y, h), `from (${x}, ${y}) arrow ${h}`).toBeGreaterThanOrEqual(STALL_MIN);
        }
      }
    });
  }
});

describe('pressed into a corner', () => {
  it('a diagonal into a corner of the room, an arrow into the end of a notch one cell wide', () => {
    expect(cornered(room(), 2030, 2030, [-1, -1])).toBe(true);
    const notch = room((i, j) => j < 50 || (i === 50 && j <= 52));   // a dead end x 5000..5100, y 5000..5300
    expect(cornered(notch, 5050, 5250, [0, 1])).toBe(true);
  });

  it('not an arrow along a wall, nor one on open floor', () => {
    expect(cornered(room(), 2030, 2030, [-1, 0])).toBe(false);
    expect(cornered(room(), 5000, 5000, [1, 1])).toBe(false);
  });
});
