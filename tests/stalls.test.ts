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
