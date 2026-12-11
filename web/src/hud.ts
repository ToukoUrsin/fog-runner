// The play HUD on short screens (a phone held sideways): the panels and the minimap shrink toward their corners so
// they cover less of the map, and words keep a margin from the edge that reads on a small screen. Pure (no DOM).
import { Box } from './labels';

const FULL_CSS_H = 720;   // this tall (CSS px) or taller: the HUD at full size
const SHORT_CSS_H = 390;  // this short or shorter: the HUD at HUD_MIN
export const HUD_MIN = 0.7;
const MARGIN = 12;        // canvas units at full size
const MARGIN_CSS = 8;     // at least this many CSS px on a small screen

// the HUD's scale for a canvas shown cssH CSS px tall
export function hudScale(cssH: number) {
  const k = (cssH - SHORT_CSS_H) / (FULL_CSS_H - SHORT_CSS_H);
  return HUD_MIN + (1 - HUD_MIN) * Math.max(0, Math.min(1, k));
}
// a box scaled by k toward its anchor (the screen corner or edge it sits on)
export function scaleBox(b: Box, ax: number, ay: number, k: number): Box {
  return [ax + (b[0] - ax) * k, ay + (b[1] - ay) * k, ax + (b[2] - ax) * k, ay + (b[3] - ay) * k];
}
// how far words stay inside the edge, in canvas units, for a canvas canvasW units wide shown cssW CSS px wide
export function edgeMargin(cssW: number, canvasW: number) {
  return Math.max(MARGIN, MARGIN_CSS * canvasW / cssW);
}
