// The intro card's lines as one stack (Task 28.4): top to bottom, each line CARD_GAP below the one before (from its
// descenders to the next line's capitals), the whole stack centred in the card's dark band, so no line sits on the
// band's faded edge over the map, near the goal's ring or name. Pure (no DOM): main.ts measures and draws.
import type { Box } from './labels';

export const ASCENT = 0.8;     // of a line's font size: its capitals above the baseline
export const DESCENT = 0.25;   // and its descenders below it
export const CARD_GAP = 16;

// the baselines of lines of these font sizes, stacked in order and centred between top and bottom
export function stackLines(sizes: number[], top: number, bottom: number, gap = CARD_GAP): number[] {
  const heights = sizes.map(s => (ASCENT + DESCENT) * s);
  const total = heights.reduce((a, b) => a + b, 0) + gap * Math.max(0, sizes.length - 1);
  let y = (top + bottom - total) / 2;
  return sizes.map((s, i) => {
    const base = y + ASCENT * s;
    y += heights[i] + gap;
    return base;
  });
}

// Task 42.3: the one factor (at most 1) that shrinks every line's size so the stack, gaps kept, fits between top and
// bottom: a card with more lines (level 1's "Follow the gold trail.", the booth code) stays on the band's solid part
export function stackScale(sizes: number[], top: number, bottom: number, gap = CARD_GAP): number {
  const text = sizes.reduce((a, s) => a + (ASCENT + DESCENT) * s, 0);
  const room = bottom - top - gap * Math.max(0, sizes.length - 1);
  return text > room ? Math.max(0, room) / text : 1;
}

// a line centred on x, w wide, with its baseline at y: from its capitals to its descenders
export function lineBox(x: number, y: number, size: number, w: number): Box {
  return [x - w / 2, y - ASCENT * size, x + w / 2, y + DESCENT * size];
}
