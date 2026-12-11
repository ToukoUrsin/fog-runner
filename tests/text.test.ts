// Result-screen text wraps to the panel and is never cut with an ellipsis; one-liners shrink to fit.
// A fake 2D context measures every character as half the font size wide.
import { describe, it, expect } from 'vitest';
import { wrapText, fitSize } from '../web/src/render';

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
