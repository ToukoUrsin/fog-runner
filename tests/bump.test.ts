// The wall cue (web/src/bump.ts): one ring and one sound when a wall stops the light, at most one per BUMP_GAP seconds.
import { describe, it, expect } from 'vitest';
import { Run, Walk, LevelData, NWC, FPS, SPEED } from '../web/src/engine';
import { Bump, nextBump, bumpAge, BUMP_GAP, BUMP_S } from '../web/src/bump';

// open floor with a wall column at walk cells i = 50 (x 5000..5100), y 2000..8000
function wallRoom() {
  const m = new Uint8Array(NWC * NWC);
  for (let i = 20; i < 80; i++) for (let j = 20; j < 80; j++) m[i * NWC + j] = i === 50 ? 0 : 1;
  return new Walk(m);
}
const level = (start: [number, number]) => ({
  id: 't', start, goal: [7500, 7500], dur: 60, t0: 0, players: [], towers: [], events: [], fan_path: [],
} as unknown as LevelData);

describe('Run.blocked', () => {
  it('is set only on frames an arrow is held and the light cannot move', () => {
    const r = new Run(level([4995, 5000]), wallRoom());
    r.step(1, 0);
    expect(r.blocked).toBe(true);
    r.step(0, 0);
    expect(r.blocked).toBe(false);
    r.step(-1, 0);
    expect(r.blocked).toBe(false);
  });
});

describe('nextBump', () => {
  it('no cue when not blocked, or when no arrow is held', () => {
    expect(nextBump(null, false, 1, 0, 0, 1, 0)).toBeNull();
    expect(nextBump(null, true, 1, 0, 0, 0, 0)).toBeNull();
  });

  it('the cue sits one step ahead of the light, toward the arrow', () => {
    const b = nextBump(null, true, 2, 4995, 5000, 1, 0)!;
    expect(b.t).toBe(2);
    expect(b.x).toBeCloseTo(4995 + SPEED / FPS, 9);
    expect(b.y).toBe(5000);
  });

  it('holding an arrow into a wall for 3 s gives one cue per BUMP_GAP, no more', () => {
    let last: Bump | null = null, cues = 0;
    for (let f = 1; f <= 3 * FPS; f++) {
      const b = nextBump(last, true, f / FPS, 4995, 5000, 1, 0);
      if (b) { last = b; cues++; }
    }
    expect(cues).toBe(Math.floor(3 / BUMP_GAP));
  });
});

describe('bumpAge', () => {
  it('runs 0..1 over BUMP_S, and -1 before, after or without a cue', () => {
    const b: Bump = { t: 1, x: 0, y: 0 };
    expect(bumpAge(null, 1)).toBe(-1);
    expect(bumpAge(b, 0.9)).toBe(-1);
    expect(bumpAge(b, 1)).toBe(0);
    expect(bumpAge(b, 1 + BUMP_S / 2)).toBeCloseTo(0.5, 9);
    expect(bumpAge(b, 1 + BUMP_S + 0.01)).toBe(-1);
  });
});
