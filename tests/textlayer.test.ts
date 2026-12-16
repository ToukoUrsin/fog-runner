// Task 59.8: words are never drawn below full resolution. While the flat view draws at a lower resolution, the
// game's fillText and strokeText go to a full-resolution canvas over it, where they land as they would have.
import { describe, it, expect } from 'vitest';
import { routeText, unrouteText, needsTextLayer } from '../web/src/textlayer';
import { backingScale } from '../web/src/speed';

type M = { a: number; b: number; c: number; d: number; e: number; f: number };
// a 2D context that records its words with the transform and style they were drawn with
class FakeCtx {
  font = '10px sans-serif'; fillStyle = '#000'; strokeStyle = '#000'; lineWidth = 1; lineJoin = 'miter'; miterLimit = 10;
  textAlign = 'start'; textBaseline = 'alphabetic'; globalAlpha = 1; globalCompositeOperation = 'source-over';
  shadowColor = 'transparent'; shadowBlur = 0; shadowOffsetX = 0; shadowOffsetY = 0; textRendering = 'auto';
  words: { kind: string; s: string; x: number; y: number; w?: number; m: M; font: string; fill: string; stroke: string; alpha: number; line: number; blur: number }[] = [];
  private m: M = { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 };
  constructor(public canvas: { width: number }) {}
  getTransform() { return { ...this.m }; }
  setTransform(a: number, b: number, c: number, d: number, e: number, f: number) { this.m = { a, b, c, d, e, f }; }
  fillText(s: string, x: number, y: number, w?: number) { this.note('fill', s, x, y, w); }
  strokeText(s: string, x: number, y: number, w?: number) { this.note('stroke', s, x, y, w); }
  private note(kind: string, s: string, x: number, y: number, w?: number) {
    this.words.push({ kind, s, x, y, w, m: { ...this.m }, font: this.font, fill: this.fillStyle, stroke: this.strokeStyle, alpha: this.globalAlpha, line: this.lineWidth, blur: this.shadowBlur });
  }
}
const pair = () => {
  const base = new FakeCtx({ width: 960 }), top = new FakeCtx({ width: 1920 });   // the map at half, the words at full
  base.setTransform(0.5, 0, 0, 0.5, 0, 0);   // 1920x1080 canvas units onto 960 backing pixels
  routeText(base as unknown as CanvasRenderingContext2D, top as unknown as CanvasRenderingContext2D);
  return { base, top };
};

describe('the words layer', () => {
  it('draws the words on the full-resolution canvas, at full scale, in their style', () => {
    const { base, top } = pair();
    base.font = '500 40px "Fog Mono"'; base.fillStyle = '#ffd666'; base.globalAlpha = 0.6;
    base.fillText('2:14', 1800, 120);
    expect(base.words).toEqual([]);
    expect(top.words).toHaveLength(1);
    const w = top.words[0];
    expect([w.s, w.x, w.y, w.font, w.fill, w.alpha]).toEqual(['2:14', 1800, 120, '500 40px "Fog Mono"', '#ffd666', 0.6]);
    expect(w.m).toEqual({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 });   // 1920 canvas units onto 1920 pixels
  });

  it('keeps the HUD\'s scaling and offsets (hudAt), and a stroke\'s width and shadow in step', () => {
    const { base, top } = pair();
    base.setTransform(0.75, 0, 0, 0.75, 120, 30);
    base.lineWidth = 8; base.strokeStyle = 'rgba(3,6,12,0.9)'; base.shadowBlur = 6;
    base.strokeText('CLOSE!', 10, 20, 300);
    const w = top.words[0];
    expect(w.m).toEqual({ a: 1.5, b: 0, c: 0, d: 1.5, e: 240, f: 60 });
    expect([w.kind, w.w, w.line, w.stroke, w.blur]).toEqual(['stroke', 300, 8, 'rgba(3,6,12,0.9)', 12]);
  });

  it('gives the game its own words back when the layer is off', () => {
    const { base, top } = pair();
    unrouteText(base as unknown as CanvasRenderingContext2D);
    base.fillText('TIME', 1618, 66);
    expect(top.words).toEqual([]);
    expect(base.words.map(w => w.s)).toEqual(['TIME']);
  });
});

describe('when the words layer is on', () => {
  it('only while the flat view draws below the screen\'s full resolution', () => {
    for (const dpr of [1, 1.5, 2]) {
      expect(needsTextLayer(backingScale(0, dpr), dpr), `dpr ${dpr}, top step`).toBe(false);
      expect(needsTextLayer(backingScale(3, dpr), dpr), `dpr ${dpr}, half`).toBe(true);
    }
    expect(needsTextLayer(backingScale(1, 1), 1), 'a 1x screen at step 1 is still full').toBe(false);
    expect(needsTextLayer(backingScale(1, 2), 2), 'a 2x screen at step 1 is not').toBe(true);
  });
});
