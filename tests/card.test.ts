// Task 28.4: the intro card's lines, the league line included, stack in the band's solid part: each the same gap
// below the one before, none on the band's faded edge over the map, all above where the goal's ring and name are framed.
import { describe, it, expect } from 'vitest';
import { stackLines, stackScale, lineBox, ASCENT, DESCENT } from '../web/src/card';
import { FRAME_BOX } from '../web/src/guide';

// the card as main.ts draws it: level, match, task, who (featured level only), league; the band's solid part
const SIZES = [36, 44, 40, 34, 26];
const SOLID: [number, number] = [130 + 330 * 0.15, 130 + 330 * 0.9];
const GAP = 12;
const boxes = (sizes: number[], ys: number[]) => sizes.map((s, i) => lineBox(960, ys[i], s, 400));

describe('the intro card stacks its lines', () => {
  for (const sizes of [SIZES, SIZES.filter((_, i) => i !== 3), SIZES.slice(0, 3)]) {
    describe(`${sizes.length} lines`, () => {
      const bs = boxes(sizes, stackLines(sizes, SOLID[0], SOLID[1], GAP));
      it('all inside the solid band', () => {
        for (const b of bs) {
          expect(b[1]).toBeGreaterThanOrEqual(SOLID[0] - 1e-9);
          expect(b[3]).toBeLessThanOrEqual(SOLID[1] + 1e-9);
        }
      });
      it('each line the same gap below the one before, the league line too', () => {
        bs.slice(1).forEach((b, i) => expect(b[1] - bs[i][3]).toBeCloseTo(GAP, 9));
      });
      it('centred in the band', () => {
        expect(bs[0][1] - SOLID[0]).toBeCloseTo(SOLID[1] - bs[bs.length - 1][3], 9);
      });
      it('every line above the area the goal ring and its name are framed in', () => {
        for (const b of bs) expect(b[3]).toBeLessThan(FRAME_BOX[1]);
      });
    });
  }
  it('the old card put the league line on the faded edge (the case this fixes)', () => {
    const league = lineBox(960, 445, 26, 400);
    expect(league[3]).toBeGreaterThan(SOLID[1]);
  });
  it('a line box spans its capitals to its descenders', () => {
    expect(lineBox(100, 50, 40, 20)).toEqual([90, 50 - ASCENT * 40, 110, 50 + DESCENT * 40]);
  });
  it('no lines, no baselines', () => {
    expect(stackLines([], 0, 100)).toEqual([]);
  });
});

// Task 42.3: level 1's card of the featured level, with "Follow the gold trail." and the booth code, was taller than
// the band's solid part, so its first line sat on the faded edge
describe('a card taller than the band shrinks to fit it', () => {
  const FULL = [36, 44, 40, 36, 34, 26, 26];
  it('the full level 1 card does not fit at its sizes (the case this fixes)', () => {
    const bs = boxes(FULL, stackLines(FULL, SOLID[0], SOLID[1], GAP));
    expect(bs[0][1]).toBeLessThan(SOLID[0]);
  });
  it('scaled, every line is inside the solid band, the same gap apart', () => {
    const k = stackScale(FULL, SOLID[0], SOLID[1], GAP);
    expect(k).toBeLessThan(1);
    const sizes = FULL.map(s => s * k), bs = boxes(sizes, stackLines(sizes, SOLID[0], SOLID[1], GAP));
    for (const b of bs) {
      expect(b[1]).toBeGreaterThanOrEqual(SOLID[0] - 1e-9);
      expect(b[3]).toBeLessThanOrEqual(SOLID[1] + 1e-9);
    }
    bs.slice(1).forEach((b, i) => expect(b[1] - bs[i][3]).toBeCloseTo(GAP, 9));
  });
  it('a card that fits keeps its sizes', () => {
    expect(stackScale(SIZES, SOLID[0], SOLID[1], GAP)).toBe(1);
    expect(stackScale([], 0, 100)).toBe(1);
  });
});
