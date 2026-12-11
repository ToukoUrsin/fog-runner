// Every shipped level is winnable in the real game engine: the oracle's winning moves, found offline by
// pipeline/lib.py, are replayed here as arrow-key presses through web/src/engine.ts.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { Run, Walk, Track, RC, LevelData } from '../web/src/engine';

const DATA = path.join(__dirname, '..', 'web', 'public', 'data');
const index = JSON.parse(fs.readFileSync(path.join(DATA, 'index.json'), 'utf8'));
const walk = new Walk(new Uint8Array(fs.readFileSync(path.join(DATA, 'walk.bin'))));
const load = (id: string): LevelData => JSON.parse(fs.readFileSync(path.join(DATA, 'levels', id + '.json'), 'utf8'));

describe('levels', () => {
  it('ships at least one level per tier', () => {
    for (const t of [1, 2, 3]) expect(index.levels.filter((l: any) => l.tier === t).length).toBeGreaterThan(0);
  });
  const all = [...index.levels, ...(index.featured ? [{ id: index.featured, tier: 0 }] : [])];
  for (const l of all) {
    it(`${l.id} (tier ${l.tier}) is beaten by replaying the oracle's moves`, () => {
      const L = load(l.id);
      expect(L.oracle_path, 'oracle path').toBeTruthy();
      const r = new Run(L, walk);
      for (const [dx, dy] of L.oracle_path as unknown as [number, number][]) {
        for (let k = 0; k < 7 && !r.outcome; k++) r.step(dx, dy);
        if (r.outcome) break;
      }
      // after the planned moves the light sits inside the goal ring
      if (!r.outcome) r.step(0, 0);
      expect(r.outcome?.kind).toBe('reached');
      expect(r.score()).toBeGreaterThanOrEqual(1000);
    });
    it(`${l.id}: standing still at the start is not a win`, () => {
      const r = new Run(load(l.id), walk);
      while (!r.outcome) r.step(0, 0);
      expect(r.outcome.kind).not.toBe('reached');
    });
  }
});

describe('engine rules', () => {
  const L = load(index.levels[0].id);
  it('a too-fast jump in the data blinks instead of gliding', () => {
    const tr = new Track({ name: 'x', team: 'enemy', fan: false, samples: [[0, 0, 0], [1, 5000, 0]], alive: [] });
    const [x] = tr.at(0.5);
    expect(x).toBe(0);
    expect(tr.at(1)[0]).toBe(5000);
  });
  it('a normal walk glides', () => {
    const tr = new Track({ name: 'x', team: 'enemy', fan: false, samples: [[0, 0, 0], [2, 600, 0]], alive: [] });
    expect(tr.at(1)[0]).toBeCloseTo(300);
  });
  it('an enemy sees the light inside its sight radius only', () => {
    const r = new Run(L, walk);
    const e = r.enemies.find(e => e.tr.isAlive(0) && !Number.isNaN(e.tr.at(0)[0]))!;
    const [ex, ey] = e.tr.at(0);
    expect(r.seenBy(ex + RC - 5, ey, 0)).not.toBeNull();
    const far = r.seenBy(ex + RC + 5, ey, 0);
    if (far) expect(far).not.toBe(e.name);
  });
  it('the light cannot leave the walkable map', () => {
    const r = new Run(L, walk);
    for (let i = 0; i < 30 * 60 && !r.outcome; i++) r.step(-1, -1);
    expect(walk.ok(r.x, r.y)).toBe(true);
  });
});
