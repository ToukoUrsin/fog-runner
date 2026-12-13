// Where to go. The intro card first frames the runner and the goal together, in the screen area between the intro's
// text band and its prompt, then eases into the follow camera before the level starts. In play, while the goal is off
// the screen, a gold arrow at the screen's edge points the way the ground goes to it (not the straight line, which
// may run into a wall). At level start the red vignette is light, so the first
// frame reads: you, the goal's direction, the walls. Pure: main.ts and render.ts draw what these return.
import { W, H, Cam, Box } from './render';
import { MAPN, GOALR, RC, MARK_AHEAD } from './engine';

type Pt = [number, number];
export const FOLLOW_SPAN = 7600;           // the play camera: map units across the screen height
// screen area the intro frames the runner and the goal's ring in: below its text band (to y 460) and above its prompt
// (from y 930) by the goal's name (about 50 px) either way, so the name fits above the ring or below it (Task 26.1),
// and by the runner's halo (render.ts RUNNER_HALO, 54 px), so its light keeps off the band's faded edge (Task 35.3)
export const FRAME_BOX: Box = [200, 520, W - 200, 870];
export const FRAME_S = 1.9;                // intro seconds with both in frame
export const CARD_FADE_S = 0.3;            // the card fades out over the last of them, before the camera moves
export const EASE_S = 1.0;                 // then this long to ease into the follow camera (both within the 3 s intro)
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

// Task 28.4: the intro card in one of two layouts, so no third of the screen is left empty. 'top': the card's text in
// a band across the top, its prompt at the bottom, the runner and the goal framed in FRAME_BOX between them. A pair far
// apart north to south would be framed so far out there that the map is narrower than the screen; then the card's
// text and prompt go in a column on the side of the screen the map leaves dark, and the pair is framed in the rest,
// at nearly the screen's full height. band: the card's dark backing; prompt: its bottom line; text: where its lines
// are stacked; frame: where the pair is framed; view: the screen the map should fill.
export type CardSide = 'top' | 'left' | 'right';
export interface IntroLayout { side: CardSide; band: Box; prompt: Box; text: Box; frame: Box; view: Box }
export const CARD_COLUMN = 720;            // the side card's width
export const BAND_FADE = [0.15, 0.9];      // the card's backing is solid between these fractions of its depth
const CARD_PAD = 80;                       // its text's margin from the column's edges (inside its solid part)
const NAME_ROOM = 50;                      // the goal's name fits above its ring or below it
const SIDE_MARGIN = 160;                   // the framed pair keeps this far from the column and the screen's side
const TOP_BAND: Box = [0, 130, W, 460];
export const TOP_LAYOUT: IntroLayout = {
  side: 'top', band: TOP_BAND, prompt: [W / 2 - 560, 930, W / 2 + 560, 1000],
  text: [80, TOP_BAND[1] + (TOP_BAND[3] - TOP_BAND[1]) * BAND_FADE[0], W - 80, TOP_BAND[1] + (TOP_BAND[3] - TOP_BAND[1]) * BAND_FADE[1]],
  frame: FRAME_BOX, view: [0, 0, W, H],
};
export function sideLayout(side: 'left' | 'right'): IntroLayout {
  const x0 = side === 'left' ? 0 : W - CARD_COLUMN, x1 = x0 + CARD_COLUMN;
  const prompt: Box = [x0 + CARD_PAD, H - 150, x1 - CARD_PAD, H - 80];
  return {
    side, band: [x0, 0, x1, H], prompt,
    text: [x0 + CARD_PAD, 80, x1 - CARD_PAD, prompt[1] - 30],
    frame: side === 'left' ? [x1 + SIDE_MARGIN, 60 + NAME_ROOM, W - SIDE_MARGIN, H - 60] : [SIDE_MARGIN, 60 + NAME_ROOM, x0 - SIDE_MARGIN, H - 60],
    view: side === 'left' ? [x1, 0, W, H] : [0, 0, x0, H],
  };
}
// the top layout, unless it would frame the map narrower than the screen and the side layout frames the pair closer;
// the column goes on the side of the map's nearer edge, where the map leaves the screen dark
export function introLayout(pts: Pt[]): IntroLayout {
  const top = frameAll(pts, TOP_LAYOUT.frame).span;
  const mid = (Math.min(...pts.map(p => p[0])) + Math.max(...pts.map(p => p[0]))) / 2;
  const side = sideLayout(mid < MAPN / 2 ? 'left' : 'right');
  return top > MAPN * H / W && frameAll(pts, side.frame).span < top ? side : TOP_LAYOUT;
}
// The flat view past the map's edges is the dark off-map fill. The camera `c` moved toward the middle of the map as
// far as every point stays inside `box` on the screen, so the map covers `view` (or, narrower than it, is centred in
// it) as nearly as the points allow.
export function ontoMap(c: Cam, pts: Pt[], box: Box, view: Box): Cam {
  const s = H / c.span;
  const sx = pts.map(p => W / 2 + (p[0] - c.cx) * s), sy = pts.map(p => H / 2 - (p[1] - c.cy) * s);
  const left = W / 2 - c.cx * s, top = H / 2 - (MAPN - c.cy) * s;   // the map's edges on the screen: x 0 and y MAPN
  const dx = shift(left, left + MAPN * s, view[0], view[2], box[0] - Math.min(...sx), box[2] - Math.max(...sx));
  const dy = shift(top, top + MAPN * s, view[1], view[3], box[1] - Math.min(...sy), box[3] - Math.max(...sy));
  return { cx: c.cx - dx / s, cy: c.cy + dy / s, span: c.span };
}
// how far to move a map drawn from a to b on the screen: the least move that makes it cover v0..v1 (when narrower, the
// move that centres it there), kept within lo..hi
function shift(a: number, b: number, v0: number, v1: number, lo: number, hi: number) {
  const want = b - a >= v1 - v0 ? Math.max(v1 - b, Math.min(0, v0 - a)) : (v0 + v1) / 2 - (a + b) / 2;
  return Math.max(lo, Math.min(hi, want));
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
// Task 35.3: the intro card (its band and lines) t seconds into the countdown: fully drawn, then gone by FRAME_S, so
// the camera never brings the runner or the goal under it; the countdown line stays
export function cardAlpha(t: number) { return smooth((FRAME_S - t) / CARD_FADE_S); }

// the follow camera's span t seconds into play of level `level` (0 = the first): level 1 opens OPEN_CLOSER closer,
// so the runner reads big and moves fast on screen, and eases out to FOLLOW_SPAN over OPEN_S; the other levels keep it
export function playSpan(level: number, t: number): number {
  if (level !== 0) return FOLLOW_SPAN;
  return FOLLOW_SPAN * (1 - OPEN_CLOSER * (1 - smooth(t / OPEN_S)));
}

// Task 34: no catch from off the screen. A sight that can reach the light within MARK_AHEAD s (engine.ts
// closingSights) while its enemy's dot is off the screen gets a red chevron on ARROW_BOX's edge, pointing at the
// enemy, with the player's name; it grows from MARK_MIN to MARK_MAX as the sight closes in.
export const MARK_MIN = 40, MARK_MAX = 88;   // the chevron's length, canvas units at hudK 1
export interface SightMark { x: number; y: number; angle: number; size: number; name: string }
export function sightMark(p: Pt, name: string, reachIn: number, box: Box = ARROW_BOX): SightMark | null {
  const a = edgeArrow(p, box);
  if (!a) return null;
  const close = 1 - Math.max(0, Math.min(1, reachIn / MARK_AHEAD));
  return { ...a, size: MARK_MIN + (MARK_MAX - MARK_MIN) * close, name };
}
// The play camera widens, up to WIDEN_MAX times its span, to keep the nearest closing sight in frame with the runner:
// the part of its dome SIGHT_DEPTH map units deep on the runner's side, within WIDEN_IN of the screen's half-size
// from the runner. sightTarget: that point for a sight of radius r at `at` (null when the runner is inside it already).
export const WIDEN_MAX = 1.3;
const SIGHT_DEPTH = 500;
const WIDEN_IN = 0.85;
export function sightTarget(runner: Pt, at: Pt, r = RC): Pt | null {
  const d = Math.hypot(runner[0] - at[0], runner[1] - at[1]);
  if (d <= r) return null;
  const k = (d - r + SIGHT_DEPTH) / d;
  return [runner[0] + (at[0] - runner[0]) * k, runner[1] + (at[1] - runner[1]) * k];
}
// the span, from `span` up to WIDEN_MAX times it, at which `p` shows with the runner at the camera's centre
export function widenFor(runner: Pt, p: Pt | null, span: number): number {
  if (!p) return span;
  const need = Math.max(2 * Math.abs(p[1] - runner[1]), 2 * Math.abs(p[0] - runner[0]) * H / W) / WIDEN_IN;
  return Math.min(span * WIDEN_MAX, Math.max(span, need));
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
// Task 35.6: on a short screen the HUD grows (main.ts hudK) and the "Reach the ... unseen" banner rose over ARROW_BOX's
// bottom edge, so the gold arrow sat on it. The goal arrow runs on ARROW_BOX with its bottom edge kept ARROW_CLEAR
// above the banner's top as drawn (render.ts arrowBox is 29 units from the arrow's point to its edge, then a gap).
export const ARROW_CLEAR = 36;
export function arrowRunBox(bannerTop: number, box: Box = ARROW_BOX): Box {
  return [box[0], box[1], box[2], Math.min(box[3], bannerTop - ARROW_CLEAR)];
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
