// Where to go. The intro card first frames the runner and the goal together, in the screen area between the intro's
// text band and its prompt, then eases into the follow camera before the level starts. In play, while the goal is off
// the screen, a gold arrow at the screen's edge points the way the ground goes to it (not the straight line, which
// may run into a wall). At level start the red vignette is light, so the first
// frame reads: you, the goal's direction, the walls. Pure: main.ts and render.ts draw what these return.
import { W, H, Cam, Box } from './render';
import { MAPN } from './engine';

type Pt = [number, number];
export const FOLLOW_SPAN = 7600;           // the play camera: map units across the screen height
export const FRAME_BOX: Box = [140, 480, W - 140, 900];   // screen area the intro frames both in (below its text band)
export const FRAME_S = 1.6;                // intro seconds with both in frame
export const EASE_S = 1.3;                 // then this long to ease into the follow camera (both within the 3 s intro)
export const ARROW_BOX: Box = [300, 230, W - 90, H - 110];   // the arrow runs on this box's edge, clear of the HUD
export const OPEN_CLOSER = 0.15;           // level 1 opens this much closer than the play camera (span 15% smaller)
export const OPEN_S = 3;                   // and eases out to it over this many seconds of play
const CALM_S = 3;                          // seconds of play over which the vignette comes up to full strength
const CALM_MIN = 0.35;                     // its strength at the very start
export const CALM_WARN_S = 2;              // the danger warning waits this long into play for a runner who has not moved

// the play camera on the runner, kept from showing much past the map's edges
export function followCam(x: number, y: number, span = FOLLOW_SPAN): Cam {
  const half = span / 2 * (W / H);
  return {
    cx: Math.max(half * 0.55, Math.min(MAPN - half * 0.55, x)),
    cy: Math.max(span * 0.3, Math.min(MAPN - span * 0.3, y)),
    span,
  };
}

// a camera that puts both points inside `box` on the screen, with their midpoint at its centre, never closer than play
export function frameBoth(a: Pt, b: Pt, box: Box = FRAME_BOX): Cam {
  const [x0, y0, x1, y1] = box;
  const span = Math.max(FOLLOW_SPAN, Math.abs(a[1] - b[1]) * H / (y1 - y0), Math.abs(a[0] - b[0]) * H / (x1 - x0));
  const s = H / span;
  return {
    cx: (a[0] + b[0]) / 2 - ((x0 + x1) / 2 - W / 2) / s,
    cy: (a[1] + b[1]) / 2 + ((y0 + y1) / 2 - H / 2) / s,
    span,
  };
}

// the intro camera at t seconds into the card: both in frame, then eased into the follow camera at `span` (the
// level's opening span, so play starts where the intro left off)
export function introCam(runner: Pt, goal: Pt, t: number, span = FOLLOW_SPAN): Cam {
  const k = smooth((t - FRAME_S) / EASE_S);
  return blendCam(frameBoth(runner, goal), followCam(runner[0], runner[1], span), k);
}

// the follow camera's span t seconds into play of level `level` (0 = the first): level 1 opens OPEN_CLOSER closer,
// so the runner reads big and moves fast on screen, and eases out to FOLLOW_SPAN over OPEN_S; the other levels keep it
export function playSpan(level: number, t: number): number {
  if (level !== 0) return FOLLOW_SPAN;
  return FOLLOW_SPAN * (1 - OPEN_CLOSER * (1 - smooth(t / OPEN_S)));
}

// k = 0: a, k = 1: b; the span blends geometrically, so the zoom reads steady
export function blendCam(a: Cam, b: Cam, k: number): Cam {
  return { cx: a.cx + (b.cx - a.cx) * k, cy: a.cy + (b.cy - a.cy) * k, span: a.span * Math.pow(b.span / a.span, k) };
}

export interface Arrow { x: number; y: number; angle: number }   // screen point, and the direction it points (radians)
// the arrow to a goal drawn at screen point p: null while p is on the screen, else where a line from the box's centre
// leaves `box`, pointing along that line: along `way` (a screen direction, the way the ground goes from the runner:
// main.ts projects engine.ts downhill()), or straight at p without one
export function edgeArrow(p: Pt, box: Box = ARROW_BOX, way: Pt | null = null): Arrow | null {
  if (p[0] >= 0 && p[0] <= W && p[1] >= 0 && p[1] <= H) return null;
  const [x0, y0, x1, y1] = box;
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  const [dx, dy] = way && (way[0] || way[1]) ? way : [p[0] - cx, p[1] - cy];
  const tx = dx ? ((dx > 0 ? x1 : x0) - cx) / dx : Infinity, ty = dy ? ((dy > 0 ? y1 : y0) - cy) / dy : Infinity;
  const t = Math.min(tx, ty);
  return { x: cx + dx * t, y: cy + dy * t, angle: Math.atan2(dy, dx) };
}

// the vignette's strength t seconds into play: light at the start, full after CALM_S
export function vignetteStrength(t: number) { return 1 - (1 - CALM_MIN) * (1 - smooth(t / CALM_S)); }

// A calm start (Task 23): a level never opens with the runner inside a warning ring and a red edge. The danger warning,
// its sounds and the red of the vignette come on once the runner has moved or after CALM_WARN_S of play. Drawn only:
// sight and the rules are unchanged.
export function warningsOn(t: number, moved: boolean) { return moved || t >= CALM_WARN_S; }

function smooth(x: number) {
  const k = Math.max(0, Math.min(1, x));
  return k * k * (3 - 2 * k);
}
