// Where to go. The intro card first frames the runner and the goal together, in the screen area between the intro's
// text band and its prompt, then eases into the follow camera before the level starts. In play, while the goal is off
// the screen, a gold arrow at the screen's edge points the way the ground goes to it (not the straight line, which
// may run into a wall). At level start the red vignette is light, so the first
// frame reads: you, the goal's direction, the walls. Pure: main.ts and render.ts draw what these return.
import { W, H, Cam, Box } from './render';
import { MAPN, GOALR } from './engine';

type Pt = [number, number];
export const FOLLOW_SPAN = 7600;           // the play camera: map units across the screen height
// screen area the intro frames the runner and the goal's ring in: below its text band (to y 460) and above its prompt
// (from y 930) by the goal's name (about 50 px) either way, so the name fits above the ring or below it (Task 26.1)
export const FRAME_BOX: Box = [200, 510, W - 200, 870];
export const FRAME_S = 1.6;                // intro seconds with both in frame
export const EASE_S = 1.3;                 // then this long to ease into the follow camera (both within the 3 s intro)
export const ARROW_BOX: Box = [300, 230, W - 90, H - 110];   // the arrow runs on this box's edge, clear of the HUD
export const OPEN_CLOSER = 0.15;           // level 1 opens this much closer than the play camera (span 15% smaller)
export const OPEN_S = 3;                   // and eases out to it over this many seconds of play
const CALM_S = 3;                          // seconds of play over which the vignette comes up to full strength
const CALM_MIN = 0.35;                     // its strength at the very start
export const CALM_WARN_S = 2;              // the danger warning waits this long into play for a runner who has not moved

// the play camera on the runner, never showing past the map's edges (Task 26.4: no black strip): at an edge the view
// stops and the runner moves off its centre; a span wider than the map is narrowed until the map fills the screen.
// The slab view (stopAtEdge false) keeps the older, looser stop: its tilted view is narrower near the bottom of the
// screen, so the flat stop would push a runner near a side edge off the screen; past the edge it shows the table's side.
export function followCam(x: number, y: number, span = FOLLOW_SPAN, stopAtEdge = true): Cam {
  if (!stopAtEdge) {
    const half = span / 2 * (W / H);
    return { cx: Math.max(half * 0.55, Math.min(MAPN - half * 0.55, x)), cy: Math.max(span * 0.3, Math.min(MAPN - span * 0.3, y)), span };
  }
  const s = Math.min(span, MAPN * H / W);
  const halfW = s / 2 * (W / H), halfH = s / 2;
  return {
    cx: Math.max(halfW, Math.min(MAPN - halfW, x)),
    cy: Math.max(halfH, Math.min(MAPN - halfH, y)),
    span: s,
  };
}

// a camera that puts both points inside `box` on the screen, with their midpoint at its centre, never closer than play
export function frameBoth(a: Pt, b: Pt, box: Box = FRAME_BOX): Cam { return frameAll([a, b], box); }
// the same for any points: their bounding box's centre at the box's centre
export function frameAll(pts: Pt[], box: Box = FRAME_BOX): Cam {
  const [x0, y0, x1, y1] = box;
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
  const [lx, hx, ly, hy] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const span = Math.max(FOLLOW_SPAN, (hy - ly) * H / (y1 - y0), (hx - lx) * H / (x1 - x0));
  const s = H / span;
  return {
    cx: (lx + hx) / 2 - ((x0 + x1) / 2 - W / 2) / s,
    cy: (ly + hy) / 2 + ((y0 + y1) / 2 - H / 2) / s,
    span,
  };
}
// the runner and the whole goal ring: the points the intro frames
export function introPoints(runner: Pt, goal: Pt): Pt[] {
  return [runner, ...Array.from({ length: 8 }, (_, k): Pt => [goal[0] + GOALR * Math.cos(k * Math.PI / 4), goal[1] + GOALR * Math.sin(k * Math.PI / 4)])];
}

// the intro camera at t seconds into its countdown: `frame` (by default the runner and the goal's ring framed in
// FRAME_BOX), then eased into the follow camera at `span` (the level's opening span, so play starts where the intro
// left off)
export function introCam(runner: Pt, goal: Pt, t: number, span = FOLLOW_SPAN, frame = frameAll(introPoints(runner, goal))): Cam {
  const k = smooth((t - FRAME_S) / EASE_S);
  return blendCam(frame, followCam(runner[0], runner[1], span), k);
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

// Task 26.2: the arrow and its name are never drawn inside an enemy's sight, where the goal would read as inside the
// danger. circles: every sight on the screen [x, y, radius]; footprint: the boxes the arrow at a spot and its name
// cover. When they touch a circle, the arrow slides along `box`'s edge, keeping its direction, to the nearest spot
// where neither does (searched every ARROW_STEP px both ways); with no such spot it stays where it is.
export type Circle = [number, number, number];
const ARROW_STEP = 8;
export function clearOfSight(a: Arrow, circles: Circle[], footprint: (a: Arrow) => Box[], box: Box = ARROW_BOX): Arrow {
  const clear = (b: Arrow) => !footprint(b).some(f => circles.some(c => boxInCircle(f, c)));
  if (clear(a)) return a;
  const around = perimeter(box);
  const at = alongEdge(box, a.x, a.y);
  for (let d = ARROW_STEP; d <= around / 2; d += ARROW_STEP) {
    for (const s of [at + d, at - d]) {
      const [x, y] = edgePoint(box, s);
      const b = { x, y, angle: a.angle };
      if (clear(b)) return b;
    }
  }
  return a;
}
// a box and a circle share some point
export function boxInCircle([x0, y0, x1, y1]: Box, [cx, cy, r]: Circle) {
  const nx = Math.max(x0, Math.min(x1, cx)), ny = Math.max(y0, Math.min(y1, cy));
  return Math.hypot(nx - cx, ny - cy) < r;
}
const perimeter = ([x0, y0, x1, y1]: Box) => 2 * (x1 - x0 + y1 - y0);
// how far along the box's edge (clockwise from its top-left corner) the edge spot nearest (x, y) is
function alongEdge([x0, y0, x1, y1]: Box, x: number, y: number) {
  const w = x1 - x0, h = y1 - y0;
  const cx = Math.max(x0, Math.min(x1, x)), cy = Math.max(y0, Math.min(y1, y));
  const sides = [[cy - y0, cx - x0], [x1 - cx, w + cy - y0], [y1 - cy, w + h + x1 - cx], [cx - x0, 2 * w + h + y1 - cy]];
  return sides.reduce((a, b) => (b[0] < a[0] ? b : a))[1];
}
// the spot s along the box's edge, clockwise from its top-left corner (any s: it wraps)
function edgePoint(box: Box, s: number): Pt {
  const [x0, y0, x1, y1] = box;
  const w = x1 - x0, h = y1 - y0, p = perimeter(box);
  const k = ((s % p) + p) % p;
  if (k < w) return [x0 + k, y0];
  if (k < w + h) return [x1, y0 + k - w];
  if (k < 2 * w + h) return [x1 - (k - w - h), y1];
  return [x0, y1 - (k - 2 * w - h)];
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
