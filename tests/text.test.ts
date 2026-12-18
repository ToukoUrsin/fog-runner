// Result-screen text wraps to the panel and is never cut with an ellipsis; one-liners shrink to fit.
// A fake 2D context measures every character as half the font size wide.
import { describe, it, expect } from 'vitest';
import { wrapText, fitSize, tagFont, TAG_MIN, TAG_MAX, W } from '../web/src/render';

function fakeCtx() {
  const g = {
    font: '',
    measureText: (s: string) => ({ width: s.length * +(g.font.match(/(\d+)px/)?.[1] ?? 0) / 2 }),
  };
  return g as unknown as CanvasRenderingContext2D;
}

describe('wrapText', () => {
  const g = fakeCtx();   // size 20: 10 px a character

  it('breaks between words at the width and keeps every character', () => {
    const lines = wrapText(g, 'aa bb cc dd', 50, 20);
    expect(lines).toEqual(['aa bb', 'cc dd']);
    expect(lines.join(' ')).toBe('aa bb cc dd');
    expect(lines.some(l => l.includes('\u2026'))).toBe(false);
  });

  it('a short text stays on one line', () => {
    expect(wrapText(g, 'aa bb', 500, 20)).toEqual(['aa bb']);
  });

  it('later lines take their own width, and a run of spaces inside a line is kept', () => {
    expect(wrapText(g, '00:10  aa bb cc', 120, 20, 600, 60)).toEqual(['00:10  aa bb', 'cc']);
  });

  it('a word longer than the width gets a line of its own, whole', () => {
    expect(wrapText(g, 'aa abcdefghij bb', 50, 20)).toEqual(['aa', 'abcdefghij', 'bb']);
  });

  it('sets the font it measured with', () => {
    wrapText(g, 'aa', 50, 28, 800);
    expect(g.font).toMatch(/^800 28px /);
  });
});

describe('fitSize', () => {
  const g = fakeCtx();
  it('keeps the size when the line fits', () => {
    expect(fitSize(g, 'abcde', 100, 40)).toBe(40);    // 100 px at 40
  });
  it('shrinks to the size at which the line fits', () => {
    const size = fitSize(g, 'abcdefghij', 100, 40);  // 200 px at 40
    expect(size).toBe(20);
    g.font = `700 ${size}px x`;
    expect(g.measureText('abcdefghij').width).toBeLessThanOrEqual(100);
  });
});

// the pros' name tags: at least 14 CSS px on a 1280x720 screen however far out the camera is, larger zoomed in
describe('tagFont', () => {
  it('never draws a tag under 14 CSS px at 1280 wide', () => {
    expect(TAG_MIN * 1280 / W).toBeCloseTo(14, 6);
    for (const s of [0.02, 0.06, 0.1]) expect(tagFont(s) * 1280 / W).toBeGreaterThanOrEqual(14 - 1e-9);
  });
  it('grows as the camera zooms in, up to TAG_MAX (Task 65.5)', () => {
    expect(tagFont(0.16)).toBeGreaterThan(tagFont(0.14));
    expect(tagFont(0.27)).toBe(TAG_MAX);
    expect(tagFont(1)).toBe(TAG_MAX);
  });
  it('keeps the phone floor above the cap', () => {
    expect(tagFont(0.27, 40)).toBe(40);
  });
});
