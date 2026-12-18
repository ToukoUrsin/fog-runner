// Where to go. The intro card first frames the runner and the goal together, in the screen area between the intro's
// text band and its prompt, then eases into the follow camera before the level starts. In play, while the goal is off
// the screen, a gold arrow at the screen's edge points the way the ground goes to it (not the straight line, which
// may run into a wall). At level start the red vignette is light, so the first
// frame reads: you, the goal's direction, the walls. Pure: main.ts and render.ts draw what these return.
import { W, H, Cam, Box, MARK_LABEL, Reach } from './render';
import { MAPN, GOALR, MARK_AHEAD } from './engine';
import { overlaps } from './labels';

type Pt = [number, number];
// the play camera: map units across the screen height. Task 46.1: close enough to read from 3 m, a third of the map's
// width across the 16:9 screen (the minimap shows the rest); Task 61.1: the closest the booth camera comes
export const FOLLOW_SPAN = MAPN / 3 * H / W;
export const INTRO_MIN_SPAN = 7600;        // the intro frames no closer than this (the play span before Task 46)
// screen area the intro frames the runner and the goal's ring in: below its text band (to y 460) and above its prompt
// (from y 930) by the goal's name (about 50 px) either way, so the name fits above the ring or below it (Task 26.1),
// and by the runner's halo (render.ts RUNNER_HALO, 55 px), so its light keeps off the band's faded edge (Task 35.3)
export const FRAME_BOX: Box = [200, 520, W - 200, 870];
export const FRAME_S = 1.9;                // intro seconds with both in frame
export const CARD_FADE_S = 0.3;            // the card fades out over the last of them, before the camera moves
export const EASE_S = 1.0;                 // then this long to ease into the follow camera (both within the 3 s intro)
export const ARROW_BOX: Box = [300, 230, W - 90, H - 110];   // the arrow runs on this box's edge, clear of the HUD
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
// Task 65.2: "At 1280x720 the play camera is very tight." The flat play camera as drawn from the eased booth frame
// (boothFrame, easeCam) `aim`: the runner kept in the free screen below `top` (keepRunner), then the centre stopped at
// the map's edge (followCam). Task 63's clamp zoomed in around the centre instead, and main.ts fed that zoomed camera
// back into the ease, so near an edge the zoom ratcheted in and undid the framing; this one never zooms in (unless the
// span is wider than the map) and the ease keeps its own aim.
export function flatCam(aim: Cam, runner: Pt, top: number): Cam {
  const kept = keepRunner(aim, runner, top);
  return ontoScreen(followCam(kept.cx, kept.cy, kept.span), runner);
}
// Task 67.2: "case 33: the runner on the screen: expected false". At the map's edge the stop draws a runner standing on
// the map's edge on the screen's edge, where rounding can leave it a hair outside: the centre moves in by that hair
// (EDGE_HAIR of the screen's half-size), far less than a pixel and far less than any strip past the map's edge.
const EDGE_HAIR = 1e-11;
function ontoScreen(c: Cam, [x, y]: Pt): Cam {
  const reachX = c.span / 2 * W / H * (1 - EDGE_HAIR), reachY = c.span / 2 * (1 - EDGE_HAIR);
  return { cx: Math.max(x - reachX, Math.min(x + reachX, c.cx)), cy: Math.max(y - reachY, Math.min(y + reachY, c.cy)), span: c.span };
}
// Task 63: "YOU drawn" failed at 844x390. The camera moves the least that draws the runner within RUNNER_KEEP of the
// free screen's half-size from its centre: the screen below `top` (the phone's grown top HUD; 0 on the booth). The
// flat view's closer span (runnerSpan) and the HUD's drop had put the runner below the screen.
export function keepRunner(c: Cam, runner: Pt, top: number): Cam {
  const s = H / c.span, reachX = RUNNER_KEEP * W / 2 / s;
  const mid = (top + H) / 2, half = RUNNER_KEEP * (H - top) / 2;
  const cx = Math.max(runner[0] - reachX, Math.min(runner[0] + reachX, c.cx));
  const cy = Math.max(runner[1] + (mid - half - H / 2) / s, Math.min(runner[1] + (mid + half - H / 2) / s, c.cy));
  return { cx, cy, span: c.span };
}
// Task 65.4: "The runner and the gold ghost pass under the top-right TIME panel near the end of level 1: YOU and THIS
// WAY are half hidden." As Task 28.4 moves the camera for the top HUD, the camera moves so each thing shown (its map
// point `at` and its reach on the screen around it) keeps HUD_GAP out from under every HUD panel as drawn. Each panel
// pushes one way, toward the screen's middle row (down from a top panel, up from a bottom one), as little as takes the
// thing out, so the move grows and shrinks smoothly and never flips side; the longest push goes first, then again,
// HUD_PASSES times at most. Beside a panel at the map's top or bottom edge this shows a strip past the map's edge,
// mostly behind the panels of that row, and never a column (Task 26.4): the HUD rule wins there. project: a map point
// on the screen through camera c. Task 67.2: the first thing shown is the runner, and it stays on the screen: when no
// push keeps it there with everything clear (the ghost pushed down from a top panel, the runner over a bottom one), the
// camera zooms out around the runner by HUD_ZOOM a step (small, so the change reads as a zoom, not a jump), HUD_ZOOMS
// steps at most (1.8 times), and pushes again; with none holding, the most zoomed camera that keeps the runner on the
// screen, else the camera as given (flatCam keeps the runner on the screen). Task 68: "expected 12450 to be 12500". A
// push lands a thing exactly HUD_GAP off its panel, where rounding can leave it a hair under: the check that it is
// clear allows CLEAR_HAIR of a pixel, so that push holds instead of reading as failed and zooming out a step.
export const HUD_GAP = 8;
const CLEAR_HAIR = 1e-6;
const HUD_PASSES = 3;
export const HUD_ZOOM = 1.02;
export const HUD_ZOOMS = 30;
export interface Shown { at: Pt; reach: Reach }
type Project = (c: Cam, x: number, y: number) => Pt;
export function clearOfPanels(c: Cam, shown: Shown[], panels: Box[], project: Project): Cam {
  const padded = paddedBy(panels, HUD_GAP), checked = paddedBy(panels, HUD_GAP - CLEAR_HAIR);
  let kept = c;
  for (let i = 0; i <= HUD_ZOOMS; i++) {
    const cam = pushedClear(zoomedOut(c, shown[0].at, HUD_ZOOM ** i), shown, padded, project);
    if (!runnerShown(cam, shown[0].at, project)) continue;
    if (!anyUnder(cam, shown, checked, project)) return cam;
    kept = cam;
  }
  return kept;
}
function pushedClear(c: Cam, shown: Shown[], padded: Box[], project: Project): Cam {
  let cam = c;
  for (let i = 0; i < HUD_PASSES; i++) {
    const dy = longestPush(shownBoxes(cam, shown, project), padded);
    if (!dy) break;
    cam = { ...cam, cy: cam.cy + dy * cam.span / H };
  }
  return cam;
}
const paddedBy = (panels: Box[], d: number) => panels.map(([x0, y0, x1, y1]): Box => [x0 - d, y0 - d, x1 + d, y1 + d]);
const shownBoxes = (c: Cam, shown: Shown[], project: Project) => shown.map(s => reachBox(project(c, s.at[0], s.at[1]), s.reach));
const anyUnder = (c: Cam, shown: Shown[], padded: Box[], project: Project) =>
  shownBoxes(c, shown, project).some(b => padded.some(p => overlaps(b, p)));
function runnerShown(c: Cam, at: Pt, project: Project): boolean {
  const [x, y] = project(c, at[0], at[1]);
  return x >= 0 && x <= W && y >= 0 && y <= H;
}
// camera c zoomed out by f around map point `at` (kept where it is on the flat screen), no wider than the map; a camera
// whose sides were on the map keeps them there (no column, Task 26.4)
function zoomedOut(c: Cam, at: Pt, f: number): Cam {
  if (f === 1) return c;
  const span = Math.min(c.span * f, MAPN * H / W), k = span / c.span;
  const cx = at[0] + (c.cx - at[0]) * k, cy = at[1] + (c.cy - at[1]) * k, halfW = c.span / 2 * W / H;
  const sidesOnMap = c.cx - halfW >= -1e-6 && c.cx + halfW <= MAPN + 1e-6;
  return sidesOnMap ? followCam(cx, cy, span) : { cx, cy, span };
}
export const reachBox = ([x, y]: Pt, [l, u, r, d]: Reach): Box => [x - l, y - u, x + r, y + d];
function longestPush(boxes: Box[], panels: Box[]): number {
  let best = 0;
  for (const p of panels) for (const b of boxes) {
    const m = pushOut(b, p);
    if (Math.abs(m) > Math.abs(best)) best = m;
  }
  return best;
}
// the move down the screen (up when negative) that takes box b out from under panel p toward the screen's middle row;
// 0 when clear
function pushOut(b: Box, p: Box): number {
  if (!overlaps(b, p)) return 0;
  return (p[1] + p[3]) / 2 < H / 2 ? p[3] - b[1] : p[1] - b[3];
}

// a camera that puts both points inside `box` on the screen, with their midpoint at its centre, never closer than
// INTRO_MIN_SPAN
export function frameBoth(a: Pt, b: Pt, box: Box = FRAME_BOX): Cam { return frameAll([a, b], box); }
// the same for any points: their bounding box's centre at the box's centre
export function frameAll(pts: Pt[], box: Box = FRAME_BOX): Cam {
  const [x0, y0, x1, y1] = box;
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
  const [lx, hx, ly, hy] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const span = Math.max(INTRO_MIN_SPAN, (hy - ly) * H / (y1 - y0), (hx - lx) * H / (x1 - x0));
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
// FRAME_BOX), then eased into the follow camera at `span` (the play span, so play starts where the intro left off)
export function introCam(runner: Pt, goal: Pt, t: number, span = FOLLOW_SPAN, frame = frameAll(introPoints(runner, goal))): Cam {
  const k = smooth((t - FRAME_S) / EASE_S);
  return blendCam(frame, followCam(runner[0], runner[1], span), k);
}
// Task 35.3: the intro card (its band and lines) t seconds into the countdown: fully drawn, then gone by FRAME_S, so
// the camera never brings the runner or the goal under it; the countdown line stays
export function cardAlpha(t: number) { return smooth((FRAME_S - t) / CARD_FADE_S); }

// Task 34: no catch from off the screen. A sight that can reach the light within MARK_AHEAD s (engine.ts
// closingSights) while its enemy's dot is off the screen gets a red chevron on ARROW_BOX's edge, pointing at the
// enemy, with the player's name; it grows from MARK_MIN to MARK_MAX as the sight closes in. Task 59.1: so does one
// whose dot is on the screen under a HUD part (hidden), which the HUD now covers like any other part of the map.
export const MARK_MIN = 40, MARK_MAX = 88;   // the chevron's length, canvas units at hudK 1
// how far the marks' edge keeps from the HUD (clearOfHud) at HUD scale k: the largest chevron's half and its outline
export const markGap = (k: number) => (MARK_MAX / 2 + 6) * k;
// names: the players the mark stands for (more than one once marks are merged, layMarks)
export interface SightMark { x: number; y: number; angle: number; size: number; name: string; names: string[] }
export function sightMark(p: Pt, name: string, reachIn: number, box: Box = ARROW_BOX, hidden = false): SightMark | null {
  const off = p[0] < 0 || p[0] > W || p[1] < 0 || p[1] > H;
  const a = hidden || off ? toEdge(boxCentre(box), p, box) : null;
  if (!a) return null;
  const close = 1 - Math.max(0, Math.min(1, reachIn / MARK_AHEAD));
  return { ...a, size: MARK_MIN + (MARK_MAX - MARK_MIN) * close, name, names: [name] };
}
// the mark's name: MARK_LABEL high (times k, the HUD's scale), w wide, centred just inside the chevron
export function markLabelAt({ x, y, angle, size }: SightMark, k: number, w: number): Pt {
  const ux = Math.cos(angle), uy = Math.sin(angle);
  const off = size * k / 2 + 14 * k + Math.abs(ux) * w / 2 + Math.abs(uy) * MARK_LABEL * k / 2;
  return [x - ux * off, y - uy * off];
}
// what the chevron and its name (w wide) cover on the screen, their dark outline included
export function markBox(m: SightMark, k: number, w: number): Box {
  const half = m.size * k / 2 + 3 * k;
  const [lx, ly] = markLabelAt(m, k, w), lw = w / 2 + 3 * k, lh = MARK_LABEL * k / 2 + 3 * k;
  return [Math.min(m.x - half, lx - lw), Math.min(m.y - half, ly - lh), Math.max(m.x + half, lx + lw), Math.max(m.y + half, ly + lh)];
}
// Task 56.2: marks that would overlap (BVOY, CONTRACTZ and FUDGE stacked into one blob at 1280x720) merge into one
// mark with a count, "3 CLOSING", where the closest of them is (the largest chevron); the merged mark is checked
// again, as its name is wider. width: a name's width as drawn at scale k.
export const closingWord = (n: number) => `${n} CLOSING`;
export function layMarks(marks: SightMark[], k: number, width: (s: string) => number): SightMark[] {
  let laid: SightMark[] = [];
  for (const m of [...marks].sort((a, b) => b.size - a.size)) laid = addMark(laid, m, k, width);
  return laid;
}
function addMark(laid: SightMark[], m: SightMark, k: number, width: (s: string) => number): SightMark[] {
  const box = markBox(m, k, width(m.name));
  const hit = laid.findIndex(o => overlaps(markBox(o, k, width(o.name)), box));
  if (hit < 0) return [...laid, m];
  const o = laid[hit], names = [...o.names, ...m.names];
  const merged = { ...(o.size >= m.size ? o : m), names, name: closingWord(names.length) };
  return addMark(laid.filter((_, i) => i !== hit), merged, k, width);
}
// Task 61.1: the booth camera, read from 3 m ("the line watches a glowing dot in fog"). It frames the runner, a point
// GOAL_LEAD toward the goal (its direction) and the centre of every live enemy sight whose edge is within FRAME_REACH
// of the runner (its dot, and with it the dome's side facing the runner), each FRAME_PAD map units inside the screen,
// at a span from SPAN_MIN (a third of the map's width across the 16:9 screen) to SPAN_MAX (two thirds). When they do
// not fit at SPAN_MAX the runner stays within RUNNER_KEEP of the screen's half-size from its centre.
export const FRAME_REACH = 2500;
export const SPAN_MIN = FOLLOW_SPAN, SPAN_MAX = 2 * FOLLOW_SPAN;
export const GOAL_LEAD = 1500;
export const FRAME_PAD = 300;
export const RUNNER_KEEP = 0.7;
export type SightCircle = [number, number, number];   // x, y, radius (slabgeo.ts sightCircles)
export function framedSights(runner: Pt, sights: SightCircle[]): SightCircle[] {
  return sights.filter(([x, y, r]) => Math.hypot(x - runner[0], y - runner[1]) - r <= FRAME_REACH);
}
export function boothFrame(runner: Pt, goal: Pt, sights: SightCircle[]): Cam {
  const pts: Pt[] = [runner, towardGoal(runner, goal), ...framedSights(runner, sights).map(([x, y]): Pt => [x, y])];
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
  const lx = Math.min(...xs) - FRAME_PAD, hx = Math.max(...xs) + FRAME_PAD;
  const ly = Math.min(...ys) - FRAME_PAD, hy = Math.max(...ys) + FRAME_PAD;
  const span = Math.min(SPAN_MAX, Math.max(SPAN_MIN, hy - ly, (hx - lx) * H / W));
  const keepY = span / 2 * RUNNER_KEEP, keepX = keepY * W / H;
  return {
    cx: Math.max(runner[0] - keepX, Math.min(runner[0] + keepX, (lx + hx) / 2)),
    cy: Math.max(runner[1] - keepY, Math.min(runner[1] + keepY, (ly + hy) / 2)),
    span,
  };
}
// the point GOAL_LEAD from the runner toward the goal, or the goal when it is nearer
export function towardGoal(runner: Pt, goal: Pt): Pt {
  const d = Math.hypot(goal[0] - runner[0], goal[1] - runner[1]);
  const k = d > GOAL_LEAD ? GOAL_LEAD / d : 1;
  return [runner[0] + (goal[0] - runner[0]) * k, runner[1] + (goal[1] - runner[1]) * k];
}
// The play camera eases in and out toward the frame: a critically damped spring (CAM_SPRING per second) on its centre
// and on the log of its span (so the zoom reads steady), stepped exactly for any dt, so it settles without ringing and
// never jumps. vel: the rates of cx, cy and ln span, per second.
export const CAM_SPRING = 5;
export interface CamMotion { cam: Cam; vel: [number, number, number] }
export const STILL: [number, number, number] = [0, 0, 0];
export function easeCam({ cam, vel }: CamMotion, to: Cam, dt: number): CamMotion {
  const [cx, vx] = spring(cam.cx, vel[0], to.cx, dt), [cy, vy] = spring(cam.cy, vel[1], to.cy, dt);
  const [ls, vs] = spring(Math.log(cam.span), vel[2], Math.log(to.span), dt);
  return { cam: { cx, cy, span: Math.exp(ls) }, vel: [vx, vy, vs] };
}
function spring(x: number, v: number, to: number, dt: number): [number, number] {
  const d = x - to, c = v + CAM_SPRING * d, e = Math.exp(-CAM_SPRING * dt);
  return [to + (d + c * dt) * e, (v - CAM_SPRING * c * dt) * e];
}

// k = 0: a, k = 1: b; the span blends geometrically, so the zoom reads steady
export function blendCam(a: Cam, b: Cam, k: number): Cam {
  return { cx: a.cx + (b.cx - a.cx) * k, cy: a.cy + (b.cy - a.cy) * k, span: a.span * Math.pow(b.span / a.span, k) };
}

export interface Arrow { x: number; y: number; angle: number }   // screen point, and the direction it points (radians)
// the arrow to a goal drawn at screen point p: null while p is on the screen, else where the line from the camera's
// centre (the screen's) to p leaves `box`, pointing at p. Task 59.2: it pointed along the route ("the NORTH PIT arrow
// sat bottom-left pointing down while the pit was up-left"); it now always shows the goal's true direction.
export const CAM_CENTRE: Pt = [W / 2, H / 2];
export function edgeArrow(p: Pt, box: Box = ARROW_BOX): Arrow | null {
  if (p[0] >= 0 && p[0] <= W && p[1] >= 0 && p[1] <= H) return null;
  return toEdge(inBox(CAM_CENTRE, box), p, box);
}
// Task 65.3: "Level 2: at the start the off-screen goal marker 'SOUTH PIT' sits at the top edge pointing up; the pit is
// south." The slab's tilted camera stands well south of what it looks at, and a goal behind it projects mirrored
// (three.js keeps no point behind the eye), so a far-south pit came out above the screen. The ground line from the
// camera's aim (the map point at the screen's centre) to the goal is drawn as a straight screen line through the
// centre; a step of ARROW_STEP spans along it shows which way it leaves. A goal drawn on that side is where the
// arrow points; one drawn on the other side is behind the camera, and the arrow points at a point ARROW_FAR screen
// widths out along the step instead. project: map point to the screen as drawn.
export const ARROW_STEP = 0.25, ARROW_FAR = 4;
export function arrowTarget(project: (x: number, y: number) => Pt, aim: Pt, goal: Pt, span: number): Pt {
  const d = Math.hypot(goal[0] - aim[0], goal[1] - aim[1]);
  const seen = project(goal[0], goal[1]);
  if (d <= ARROW_STEP * span) return seen;
  const k = ARROW_STEP * span / d, [cx, cy] = project(aim[0], aim[1]);
  const [sx, sy] = project(aim[0] + (goal[0] - aim[0]) * k, aim[1] + (goal[1] - aim[1]) * k);
  const ux = sx - cx, uy = sy - cy, len = Math.hypot(ux, uy) || 1;
  if ((seen[0] - cx) * ux + (seen[1] - cy) * uy > 0) return seen;
  return [cx + ux / len * ARROW_FAR * W, cy + uy / len * ARROW_FAR * W];
}
const inBox = ([x, y]: Pt, [x0, y0, x1, y1]: Box): Pt => [Math.min(x1, Math.max(x0, x)), Math.min(y1, Math.max(y0, y))];
// the arrow at (x, y), pointing at p
export const aimAt = (x: number, y: number, p: Pt): Arrow => ({ x, y, angle: Math.atan2(p[1] - y, p[0] - x) });
const boxCentre = ([x0, y0, x1, y1]: Box): Pt => [(x0 + x1) / 2, (y0 + y1) / 2];
// where the line from `from` (inside box) toward p leaves box, pointing toward p; null when p is `from`
function toEdge([cx, cy]: Pt, p: Pt, [x0, y0, x1, y1]: Box): Arrow | null {
  const dx = p[0] - cx, dy = p[1] - cy;
  if (!dx && !dy) return null;
  const tx = dx ? ((dx > 0 ? x1 : x0) - cx) / dx : Infinity, ty = dy ? ((dy > 0 ? y1 : y0) - cy) / dy : Infinity;
  const t = Math.min(tx, ty);
  return { x: cx + dx * t, y: cy + dy * t, angle: Math.atan2(dy, dx) };
}
// Task 59.1: the box the edge marks and the goal arrow run on, kept `gap` clear of every HUD part (hud: their boxes as
// drawn), so the HUD never covers them and they never cover it. A part within gap of the box takes off the box's side
// that loses the least of it.
export function clearOfHud(box: Box, hud: Box[], gap: number): Box {
  return hud.reduce((b, h) => trimOff(b, [h[0] - gap, h[1] - gap, h[2] + gap, h[3] + gap]), box);
}
function trimOff(b: Box, [hx0, hy0, hx1, hy1]: Box): Box {
  const [x0, y0, x1, y1] = b;
  if (hx1 <= x0 || hx0 >= x1 || hy1 <= y0 || hy0 >= y1) return b;
  const cuts: Box[] = [[Math.max(x0, hx1), y0, x1, y1], [x0, y0, Math.min(x1, hx0), y1], [x0, Math.max(y0, hy1), x1, y1], [x0, y0, x1, Math.min(y1, hy0)]];
  return cuts.reduce((best, c) => (area(c) > area(best) ? c : best));
}
const area = ([x0, y0, x1, y1]: Box) => Math.max(0, x1 - x0) * Math.max(0, y1 - y0);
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
// where neither does (searched every SLIDE_STEP px both ways); with no such spot it stays where it is.
export type Circle = [number, number, number];
const SLIDE_STEP = 8;
// Task 59.2: given `target` (the goal on the screen), a slid arrow turns to point at it again. Task 67.3: "camera at
// level start: on the goal's side: expected > 0, received -85753.99": with sights around the start the slide went
// round the box past the screen's centre, so the arrow sat on the far side of the screen pointing back across it.
// Given a target, it slides only along the goal's side of the screen's centre (goalSide); with no clear spot there it
// stays where it is.
export function clearOfSight(a: Arrow, circles: Circle[], footprint: (a: Arrow) => Box[], box: Box = ARROW_BOX, target: Pt | null = null): Arrow {
  const clear = (b: Arrow) => !footprint(b).some(f => circles.some(c => boxInCircle(f, c)));
  if (clear(a)) return a;
  const around = perimeter(box);
  const at = alongEdge(box, a.x, a.y);
  for (let d = SLIDE_STEP; d <= around / 2; d += SLIDE_STEP) {
    for (const s of [at + d, at - d]) {
      const [x, y] = edgePoint(box, s);
      if (target && !goalSide([x, y], target)) continue;
      const b = target ? aimAt(x, y, target) : { x, y, angle: a.angle };
      if (clear(b)) return b;
    }
  }
  return a;
}
// screen point p lies on the target's side of the screen's centre
export const goalSide = ([x, y]: Pt, [tx, ty]: Pt) => (x - CAM_CENTRE[0]) * (tx - CAM_CENTRE[0]) + (y - CAM_CENTRE[1]) * (ty - CAM_CENTRE[1]) > 0;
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
