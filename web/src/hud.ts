// The play HUD on short screens (a phone held sideways): the panels and the minimap grow from their corners so no HUD
// text is drawn under MIN_TEXT_CSS CSS px; the minimap drops its legend there, and hides if it would still be smaller
// than MINI_MIN_CSS. Words keep a margin from the edge that reads on a small screen. Pure (no DOM).
import { Box } from './labels';

const CANVAS_H = 1080;
export const MIN_TEXT_CSS = 12;    // no HUD text smaller than this many CSS px
export const HUD_SMALLEST = 24;    // the smallest HUD font, canvas units at full size (the minimap's legend aside)
const SHORT_CSS_H = 720;           // shorter than this (CSS px): the minimap's legend is left out
export const MINI_MIN_CSS = 110;   // the minimap is at least this many CSS px across, or hidden
// the minimap's width at full size (Task 34: at least 260 at 1920x1080, where a judge called 150 px tiny); it ends
// before x 320, where the HUD-free part of the play screen starts
export const MINI_SIZE = 270;
const MARGIN = 12;                 // canvas units at full size
const MARGIN_CSS = 8;              // at least this many CSS px on a small screen

// the HUD's scale for a canvas shown cssH CSS px tall: 1 on the booth screen, larger where its text would be too small
export function hudScale(cssH: number) {
  return Math.max(1, MIN_TEXT_CSS * CANVAS_H / (cssH * HUD_SMALLEST));
}
// The result screen is read from two metres: its text is at least RESULT_MIN_CSS CSS px (Task 27.1). Its scale for a
// canvas shown cssH CSS px tall whose smallest text is `smallest` canvas units at full size: 1 on the booth screen.
export const RESULT_MIN_CSS = 18;
export function resultScale(cssH: number, smallest: number) {
  return Math.max(1, RESULT_MIN_CSS * CANVAS_H / (cssH * smallest));
}
// the pros' name tags' smallest size (canvas units) for a canvas shown cssH CSS px tall: atFull where that reads, else
// enough for MIN_TEXT_CSS CSS px (a phone held sideways)
export function tagMin(cssH: number, atFull: number) {
  return Math.max(atFull, MIN_TEXT_CSS * CANVAS_H / cssH);
}
// the minimap's legend is drawn only on a screen tall enough to read it
export function legendShown(cssH: number) { return cssH >= SHORT_CSS_H; }
// the minimap (size canvas units across at full size, scaled by k) is drawn only when it is at least MINI_MIN_CSS
export function minimapShown(cssH: number, size: number, k: number) { return size * k * cssH / CANVAS_H >= MINI_MIN_CSS - 0.5; }
// the minimap's scale (size canvas units across at full size; hudK: the HUD's scale). Task 43.4: grown with the HUD
// on a phone held sideways it covered the left quarter of the play field, so on a short screen (no legend, no text in
// it) it is only as large as MINI_MIN_CSS needs, never smaller than at full size nor larger than the HUD
export function miniScale(cssH: number, size: number, hudK: number) {
  if (legendShown(cssH)) return hudK;
  return Math.min(hudK, Math.max(1, MINI_MIN_CSS * CANVAS_H / (cssH * size)));
}
// a box scaled by k toward its anchor (the screen corner or edge it sits on)
export function scaleBox(b: Box, ax: number, ay: number, k: number): Box {
  return [ax + (b[0] - ax) * k, ay + (b[1] - ay) * k, ax + (b[2] - ax) * k, ay + (b[3] - ay) * k];
}
// how far words stay inside the edge, in canvas units, for a canvas canvasW units wide shown cssW CSS px wide
export function edgeMargin(cssW: number, canvasW: number) {
  return Math.max(MARGIN, MARGIN_CSS * canvasW / cssW);
}
