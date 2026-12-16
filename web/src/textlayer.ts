// Task 59.8: "on slow GPUs the game steps down to the flat view and then halves the canvas resolution; text turns
// visibly blurry". While the flat view draws below full resolution (speed.ts RES_STEPS), every fillText and strokeText
// on the game's context goes to `top`, a full-resolution canvas laid over it, with the same transform (scaled to the
// top canvas's pixels) and the same text style; everything else stays on the lower-resolution canvas. Words are drawn
// after the shapes they sit on (panels first, then their text), so drawing them on top keeps the picture.

type Ctx = CanvasRenderingContext2D;
const COPIED = ['font', 'fillStyle', 'strokeStyle', 'lineWidth', 'lineJoin', 'miterLimit', 'textAlign', 'textBaseline',
  'globalAlpha', 'globalCompositeOperation', 'shadowColor', 'textRendering'] as const;

// top's pixels per base pixel: the ratio of their widths
export const layerRatio = (base: Ctx, top: Ctx) => top.canvas.width / base.canvas.width;

// top takes base's transform and text style, so the next words land where base would have drawn them
export function matchStyle(base: Ctx, top: Ctx) {
  const m = base.getTransform(), k = layerRatio(base, top);
  top.setTransform(m.a * k, m.b * k, m.c * k, m.d * k, m.e * k, m.f * k);
  for (const p of COPIED) (top as unknown as Record<string, unknown>)[p] = base[p];
  top.shadowBlur = base.shadowBlur * k;
  top.shadowOffsetX = base.shadowOffsetX * k; top.shadowOffsetY = base.shadowOffsetY * k;
}

// from now on base's words are drawn on top
export function routeText(base: Ctx, top: Ctx) {
  base.fillText = (s: string, x: number, y: number, w?: number) => {
    matchStyle(base, top);
    if (w === undefined) top.fillText(s, x, y); else top.fillText(s, x, y, w);
  };
  base.strokeText = (s: string, x: number, y: number, w?: number) => {
    matchStyle(base, top);
    if (w === undefined) top.strokeText(s, x, y); else top.strokeText(s, x, y, w);
  };
}

// base draws its own words again
export function unrouteText(base: Ctx) {
  delete (base as Partial<Ctx>).fillText;
  delete (base as Partial<Ctx>).strokeText;
}

// whether a frame drawn at backing scale `scale` (backing pixels per CSS pixel) needs the overlay: below `full`, the
// scale the screen gets at the top resolution step
export const needsTextLayer = (scale: number, full: number) => scale < full - 1e-9;
