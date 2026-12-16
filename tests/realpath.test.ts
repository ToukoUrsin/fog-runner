// Task 59.3: the result screen's real path (web/src/engine.ts realPieces) breaks at deaths, respawns, blinks and gaps,
// and never joins two samples through a wall. Made-up paths and rooms, then every shipped level when its data is here.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { realPieces, crossesWall, Track, Walk, NWC, SNAP, PATH_GAP_S, LevelData, PlayerData } from '../web/src/engine';

type S = [number, number, number];
const OPEN = new Walk(new Uint8Array(NWC * NWC).fill(1));
// open floor with a wall of walk cells x 5000..5300 across the whole map
const WALLED = (() => {
  const m = new Uint8Array(NWC * NWC).fill(1);
  for (let i = 50; i < 53; i++) for (let j = 0; j < NWC; j++) m[i * NWC + j] = 0;
  return new Walk(m);
})();
const pro = (samples: S[], alive: [number, boolean][] = []): Track =>
  new Track({ name: 'Pro', team: 'ally', fan: true, samples, alive } as PlayerData);
// walking right at 300 units/s from (2000, 7000), a sample every 0.5 s, for secs s
const walking = (secs: number, t0 = 0, x0 = 2000): S[] =>
  Array.from({ length: secs * 2 + 1 }, (_, k) => [t0 + k / 2, x0 + 150 * k, 7000] as S);

describe('realPieces()', () => {
  it('is one piece for a walk, ending where the pro stands at the end', () => {
    const s = walking(10);
    const pieces = realPieces(s, pro(s), OPEN, 4.25);
    expect(pieces.length).toBe(1);
    expect(pieces[0].length).toBe(10);           // the samples at 0 .. 4 s and where he is at 4.25 s
    expect(pieces[0][9]).toEqual([2000 + 300 * 4.25, 7000]);
  });

  it('breaks at a death and the respawn: nothing joins where he fell to the fountain', () => {
    // walks 5 s, dies at 5.2, lies where he fell (dead samples), respawns at 9 at the fountain and walks on
    const s: S[] = [...walking(5), [6, 3500, 7100], [8, 3500, 7100], ...walking(3, 9, 600)];
    const pieces = realPieces(s, pro(s, [[5.2, false], [9, true]]), OPEN, 12);
    expect(pieces.length).toBe(2);
    expect(pieces[0][pieces[0].length - 1]).toEqual([3500, 7000]);
    expect(pieces[1][0]).toEqual([600, 7000]);
    expect(pieces.flat()).not.toContainEqual([3500, 7100]);
  });

  it('breaks at a death even where the samples around it are close in time and place', () => {
    const s: S[] = [[0, 2000, 7000], [0.5, 2150, 7000], [1, 2300, 7000], [1.5, 2450, 7000]];
    const pieces = realPieces(s, pro(s, [[0.6, false], [0.9, true]]), OPEN, 1.5);
    expect(pieces).toEqual([[[2000, 7000], [2150, 7000]], [[2300, 7000], [2450, 7000], [2450, 7000]]]);
  });

  it('breaks where two samples are more than PATH_GAP_S apart', () => {
    const s: S[] = [...walking(2), [2 + PATH_GAP_S + 0.5, 2700, 7000], [3 + PATH_GAP_S + 0.5, 3000, 7000]];
    const pieces = realPieces(s, null, OPEN, 30);
    expect(pieces.map(p => p.length)).toEqual([5, 2]);
  });

  it('breaks at a blink (faster than SNAP: a recall or a flash) and leaves a lone point out', () => {
    const s: S[] = [[0, 2000, 7000], [0.5, 2150, 7000], [1, 2150 + SNAP * 0.6, 7000], [1.5, 9000, 2000], [2, 9150, 2000]];
    const pieces = realPieces(s, null, OPEN, 30);
    expect(pieces).toEqual([[[2000, 7000], [2150, 7000]], [[9000, 2000], [9150, 2000]]]);
  });

  it('breaks where the straight line between two samples crosses a wall', () => {
    const s: S[] = [[0, 4700, 7000], [0.5, 4850, 7000], [1.5, 5450, 7000], [2, 5600, 7000]];
    expect(crossesWall(WALLED, [4850, 7000], [5450, 7000])).toBe(true);
    expect(realPieces(s, null, WALLED, 30)).toEqual([[[4700, 7000], [4850, 7000]], [[5450, 7000], [5600, 7000]]]);
  });

  it('keeps a line that only clips the edge of a wall cell (a corner cut between samples)', () => {
    expect(crossesWall(WALLED, [4900, 7000], [5040, 7300])).toBe(false);
    expect(crossesWall(WALLED, [4800, 7000], [4990, 7000])).toBe(false);
  });

  it('leaves out samples while he is dead, and the end when he is dead then', () => {
    const s = walking(10);
    const pieces = realPieces(s, pro(s, [[3.2, false]]), OPEN, 8);
    expect(pieces.length).toBe(1);
    expect(pieces[0][pieces[0].length - 1]).toEqual([2000 + 300 * 3, 7000]);
  });
});

const DATA = path.join(__dirname, '..', 'web', 'public', 'data');
const hasData = fs.existsSync(path.join(DATA, 'index.json')) && fs.existsSync(path.join(DATA, 'walk.bin'));

describe('the real path of every shipped level', () => {
  if (!hasData) { it.skip('needs the GRID-derived level data in web/public/data (pipeline/run_data.sh)', () => {}); return; }
  const index = JSON.parse(fs.readFileSync(path.join(DATA, 'index.json'), 'utf8'));
  const walk = new Walk(new Uint8Array(fs.readFileSync(path.join(DATA, 'walk.bin'))));
  const all = [...index.levels, ...(index.featured ? [{ id: index.featured }] : [])];
  for (const l of all) {
    it(`${l.id}: no segment crosses a wall, spans a death, or covers more than a walk can`, () => {
      const L: LevelData = JSON.parse(fs.readFileSync(path.join(DATA, 'levels', l.id + '.json'), 'utf8'));
      const p = L.players.find(q => q.fan);
      const tr = p ? new Track(p) : null;
      const pieces = realPieces(L.fan_path, tr, walk, L.dur);
      const segs = pieces.flatMap(piece => piece.slice(1).map((b, i): [number, number][] => [piece[i], b]));
      for (const [a, b] of segs) {
        expect(crossesWall(walk, a, b), `${a} -> ${b}`).toBe(false);
        expect(Math.hypot(b[0] - a[0], b[1] - a[1])).toBeLessThanOrEqual(SNAP * PATH_GAP_S);
      }
      // the last sample alive before each death is never joined to the first one after it
      const shown = L.fan_path.filter(q => q[0] <= L.dur && (!tr || tr.isAlive(q[0])));
      for (const [d] of (tr?.alive ?? []).filter(([, v]) => !v)) {
        const before = shown.filter(q => q[0] < d).pop(), after = shown.find(q => q[0] >= d);
        if (!before || !after) continue;
        const over = segs.some(([a, b]) => a[0] === before[1] && a[1] === before[2] && b[0] === after[1] && b[1] === after[2]);
        expect(over, `joined over the death at ${d}`).toBe(false);
      }
    });
  }
});
