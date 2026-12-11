// Task 21.7: the hand-made sample level a clone without GRID data plays (web/public/sample, scripts/sample.mjs). It is in
// git, so this test always runs.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { Run, Walk, NWC, LevelData } from '../web/src/engine';
import { replayRoute } from '../web/src/route';
import { pickLevels } from '../web/src/daily';

const DIR = path.join(__dirname, '..', 'web', 'public', 'sample');
const index = JSON.parse(fs.readFileSync(path.join(DIR, 'index.json'), 'utf8'));
const walk = new Walk(new Uint8Array(fs.readFileSync(path.join(DIR, 'walk.bin'))));
const level = (id: string): LevelData => JSON.parse(fs.readFileSync(path.join(DIR, 'levels', `${id}.json`), 'utf8'));

describe('the sample level', () => {
  it('is marked as a sample everywhere a fan reads it', () => {
    expect(index.sample).toBe(true);
    const L = level(index.attract);
    expect(index.levels[0].title).toBe('Sample level, not real match data');
    expect(L.event).toBe('Sample level, not real match data');
    expect(L.date).toBe('not real match data');
  });

  it('has a full walk grid and a route that reaches the goal unseen, as the index says', () => {
    expect(walk.m.length).toBe(NWC * NWC);
    const L = level(index.attract);
    expect(walk.ok(L.start[0], L.start[1])).toBe(true);
    const route = replayRoute(L, walk);
    expect(route, 'the stored route reaches the goal unseen').not.toBeNull();
    expect(route!.arrival).toBeCloseTo(index.levels[0].arrival, 2);
  });

  it('is every level of the daily pick', () => {
    for (const id of pickLevels(index.levels, index.featured, '2026-12-11')) expect(id).toBe('sample');
  });

  it('starts quiet: standing still at the start, nobody sees the light', () => {
    const r = new Run(level(index.attract), walk);
    for (let f = 0; f < 90; f++) r.step(0, 0);
    expect(r.outcome).toBeNull();
  });
});
