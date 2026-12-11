// The recorded input the server replays (web/src/record.ts): encoding, validation and replay, no level data needed.
import { describe, it, expect } from 'vitest';
import { Run, Walk, LevelData, NWC } from '../web/src/engine';
import { Recorder, dirChar, isInput, moves, replay, MAX_INPUT_CHARS } from '../web/src/record';
import { pickLevels } from '../web/src/daily';

const walk = new Walk(new Uint8Array(NWC * NWC).fill(1));
const level = { id: 'open', start: [1000, 1000], goal: [3000, 1000], dur: 20, players: [], towers: [] } as unknown as LevelData;
const ALL: [number, number][] = [[-1, -1], [0, -1], [1, -1], [-1, 0], [0, 0], [1, 0], [-1, 1], [0, 1], [1, 1]];

describe('Recorder', () => {
  it('gives each of the 9 directions its own letter', () => {
    expect(new Set(ALL.map(([dx, dy]) => dirChar(dx, dy))).size).toBe(9);
    expect(dirChar(0, 0)).toBe('e');
    expect(dirChar(1, 0)).toBe('f');
    expect(dirChar(1, 1)).toBe('i');
  });

  it('run-length encodes the frames and decodes them back', () => {
    const frames: [number, number][] = [...Array(45).fill([0, 0]), ...Array(120).fill([1, 0]), ...Array(3).fill([1, 1]), ...ALL];
    const rec = new Recorder();
    for (const [dx, dy] of frames) rec.push(dx, dy);
    expect(rec.text().startsWith('45e120f3i1a1b')).toBe(true);
    expect([...moves(rec.text())]).toEqual(frames);
    expect(isInput(rec.text())).toBe(true);
  });

  it('splits a run longer than 9999 frames', () => {
    const rec = new Recorder();
    for (let i = 0; i < 10001; i++) rec.push(0, 0);
    expect(rec.text()).toBe('9999e2e');
    expect(isInput(rec.text())).toBe(true);
  });
});

describe('isInput', () => {
  it('accepts the empty input and well-formed runs', () => {
    for (const s of ['', '1e', '9999a', '3f12i1b']) expect(isInput(s)).toBe(true);
  });
  it('refuses anything else', () => {
    for (const s of ['f', '0f', '05f', '10000f', '10x', '10F', '-1f', '1.5f', ' 1f', '1f ', '12']) expect(isInput(s), s).toBe(false);
    for (const v of [null, undefined, 12, ['1f'], { s: '1f' }]) expect(isInput(v)).toBe(false);
    expect(isInput('1e1f'.repeat(MAX_INPUT_CHARS / 4))).toBe(true);
    expect(isInput('1e1f'.repeat(MAX_INPUT_CHARS / 4) + '1e')).toBe(false);
  });
});

describe('replay', () => {
  it('plays the level as the game did, frame by frame', () => {
    const live = new Run(level, walk), rec = new Recorder();
    const plan: [number, number][] = [[1, 0], [1, -1], [1, 1], [0, 0]];
    for (let i = 0; !live.outcome; i++) {
      const [dx, dy] = plan[Math.floor(i / 20) % plan.length];
      live.step(dx, dy); rec.push(dx, dy);
    }
    const again = replay(level, walk, rec.text());
    expect(again.outcome).toEqual(live.outcome);
    expect(again.score()).toBe(live.score());
    expect([again.x, again.y]).toEqual([live.x, live.y]);
  });

  it('ignores input after the end and stands still once the input runs out', () => {
    expect(replay(level, walk, '148f9999d').score()).toBe(replay(level, walk, '148f').score());
    const short = replay(level, walk, '10f');
    expect(short.outcome?.kind).toBe('time');
    expect(short.x).toBeCloseTo(1000 + 10 * 345 / 30);
  });
});

describe('pickLevels', () => {
  const levels = [{ id: 'r1', tier: 1 }, { id: 'r2', tier: 1 }, { id: 'p1', tier: 2 }, { id: 'p2', tier: 2 }, { id: 'x', tier: 3 }];
  it('draws one level per tier from the day, the same on every machine', () => {
    const a = pickLevels(levels, null, '2026-03-14');
    expect(a).toEqual(pickLevels(levels, null, '2026-03-14'));
    expect(a.map(id => levels.find(l => l.id === id)!.tier)).toEqual([1, 2, 3]);
  });
  it('ends on the featured moment when there is one', () => {
    expect(pickLevels(levels, 'feat', '2026-03-14')[2]).toBe('feat');
  });
});
