import { LevelData, Run, RC, RT, MAPN, GOALR, NWC, Threat, Alert, warns, headingTail, HEADING_S } from './engine';
import { MARK_S } from './pings';
import { wallContours, Loop } from './walls';
import { Bump, bumpAge } from './bump';
import { Box, Placed, Screen, Seg, Tag, placeYou, outTo, placeGoal, placeArrowLabel, placeTags, byPriority, dotBox, rimSegs } from './labels';
import type { SightMark } from './guide';
export type { Box, Seg };

export const W = 1920, H = 1080;
// the booth palette in both views (Task 61.1, high contrast from 3 m): red sight (1.0, 0.1, 0.07) with a solid edge
// and a 25% fill, a gold runner in a white halo, a mint goal (0.25, 1.0, 0.8); the light table and the near-black
// walls below (TEAL, TABLE, WALL)
export const COL = {
  bg: '#03050a', ally: '#58c8ff', enemy: '#ff2a1f', fan: '#ffe6c8', fanGlow: 'rgba(255,158,56,', goal: '#40ffcc',
  text: '#eef3ff', dim: 'rgba(225,235,255,0.62)', faint: 'rgba(225,235,255,0.35)', gold: '#ffd666',
};
export const FONT = { ui: '"Inter", system-ui, sans-serif', mono: '"Fog Mono", ui-monospace, monospace' };

export interface Cam { cx: number; cy: number; span: number }   // span = map units shown across the screen height

// words stay this far inside the screen's edge (canvas units; main.ts sets it from the window's size)
const screen: Screen = { w: W, h: H, margin: 12 };
export function setEdgeMargin(m: number) { screen.margin = m; }
// the words of the last drawn frame, for the test build's checks
let drawnWords: Placed[] = [];
export function drawnLabels() { return drawnWords.map(p => ({ s: p.s, box: p.box })); }
// the dots "YOU" and the tags keep off in the last drawn frame: each actor's (s: its tag) and the light's (s: 'YOU')
let drawnDots: { s: string; box: Box; enemy: boolean }[] = [];
export function drawnDotBoxes() { return drawnDots; }
// an actor's dot radius on the screen at s screen pixels per map unit
export const dotRadius = (s: number) => Math.max(7, 120 * s);
// the pros' name tags (canvas units): larger as the camera zooms in up to TAG_MAX (Task 65.5: at 1920x1080 tags about
// 60 px tall sat on the domes and on each other), never under the smallest size main.ts sets from the window
// (hud.ts tagMin()): TAG_MIN, which is 14 CSS px on a 1280x720 screen and grows with the screen (21 px on the 1080p
// booth), or more on a short screen so a tag is never under 12 CSS px (a phone held sideways; that floor wins)
export const TAG_MIN = 21;
export const TAG_MAX = 28;
let tagSmallest = TAG_MIN;
export function setTagMin(m: number) { tagSmallest = m; }
export function tagFont(s: number, smallest = tagSmallest) { return Math.max(smallest, Math.min(TAG_MAX, 22 * s / 0.135)); }
let drawnTagFont = 0;
export function drawnTagSize() { return drawnTagFont; }

export function toScreen(c: Cam, x: number, y: number): [number, number] {
  const s = H / c.span;
  return [W / 2 + (x - c.cx) * s, H / 2 - (y - c.cy) * s];
}

export function goalLabel(L: LevelData) {
  if (L.goal_kind === 'home') return 'HOME TOWER';
  return L.goal[1] > 7500 ? 'NORTH PIT' : 'SOUTH PIT';
}

// One wall look: every area that blocks the light is the smooth outline of walk.bin (walls.ts, within half a cell of the
// mask that really blocks it, small blobs included), one graphite fill, a soft inner shadow and a thin light edge.
// The floor is the light teal table (tealTable), never darker than TABLE, so no floor detail is ever as dark as a
// wall and none of it has an outline. Built once into one layer (m[i * NWC + j], i = x cell, j = y cell, y up) when
// both the art and the mask are in; the map and the minimap both draw that layer.
const WALL_PX = 12;   // layer pixels per walk cell
// Task 61.1: the floor lifted from the film's dark teal (#0b4a52 to #14b8b0, luminance about 60 to 150) to a lighter
// one (about 100 to 175: still under the gold runner and its white halo, the brightest things on the map), the walls
// near black. Task 63: darker than the film's #15191c, yet never as dark as the off-map fill (COL.bg) under the
// vignette, so a wall along the map's edge never reads as a black strip (Task 26.4)
export const WALL = '#10151a', TABLE = '#2e6e74', TEAL = '#6cc4be';   // the teal table (hue about 180-187)
let mapImg: HTMLImageElement | null = null, walkMask: Uint8Array | null = null;
let mapLayer: HTMLCanvasElement | null = null;
export function setMap(img: HTMLImageElement) { mapImg = img; buildMapLayer(); }
export function setWalls(m: Uint8Array) { walkMask = m; buildMapLayer(); }
function buildMapLayer() {
  if (!mapImg || !walkMask) return;
  const side = NWC * WALL_PX;
  const c = document.createElement('canvas');
  c.width = c.height = side;
  const w = c.getContext('2d')!;
  const floor = loopsPath(wallContours(walkMask, NWC), side);
  const walls = new Path2D();
  walls.rect(0, 0, side, side); walls.addPath(floor);
  tealTable(w, mapImg, side);
  w.fillStyle = WALL; w.fill(walls, 'evenodd');
  innerShadow(w, walls, floor);
  w.strokeStyle = 'rgba(205,225,255,0.4)'; w.lineWidth = 2; w.lineJoin = 'round'; w.stroke(floor);
  mapLayer = c;
}
// The table: a teal ramp, TABLE where no pro walked up to TEAL on the most worn paths (the footprint
// art's brightness, map.webp or map.png, tinted teal), never darker than TABLE.
function tealTable(w: CanvasRenderingContext2D, img: HTMLImageElement, side: number) {
  const tint = document.createElement('canvas');
  tint.width = tint.height = side;
  const t = tint.getContext('2d')!;
  t.drawImage(img, 0, 0, side, side);
  t.globalCompositeOperation = 'multiply'; t.fillStyle = TEAL; t.fillRect(0, 0, side, side);
  w.fillStyle = TABLE; w.fillRect(0, 0, side, side);
  w.globalCompositeOperation = 'lighten'; w.drawImage(tint, 0, 0);
  w.globalCompositeOperation = 'source-over';
}
const mapArt = () => mapLayer ?? mapImg;
// the whole map in a square on the screen (the second monitor's live chase); nothing until the art is in
export function drawMapSquare(g: CanvasRenderingContext2D, x0: number, y0: number, size: number) {
  const art = mapArt();
  if (art) g.drawImage(art, x0, y0, size, size);
}
// The slab view's table texture, at the layer's size: the same teal table as the flat view, without the walls (the
// slab raises them as graphite stone). Null until the art and the mask are both in.
export function slabLayerCanvas() {
  if (!mapImg || !walkMask) return null;
  const side = NWC * WALL_PX;
  const c = document.createElement('canvas');
  c.width = c.height = side;
  tealTable(c.getContext('2d')!, mapImg, side);
  return c;
}
// loops in walk cells (y up) to layer pixels (y down)
function loopsPath(loops: Loop[], side: number) {
  const p = new Path2D();
  for (const l of loops) {
    l.forEach(([x, y], i) => { if (i) p.lineTo(x * WALL_PX, side - y * WALL_PX); else p.moveTo(x * WALL_PX, side - y * WALL_PX); });
    p.closePath();
  }
  return p;
}
// darker just inside the wall's edge: the floor's blurred shadow, clipped to the walls (the floor itself is clipped away)
function innerShadow(w: CanvasRenderingContext2D, walls: Path2D, floor: Path2D) {
  w.save();
  w.clip(walls, 'evenodd');
  w.shadowColor = 'rgba(0,0,0,0.7)'; w.shadowBlur = WALL_PX * 1.5;
  w.fillStyle = '#000'; w.fill(floor, 'evenodd');
  w.restore();
}

export function drawMap(g: CanvasRenderingContext2D, c: Cam, alpha = 1) {
  g.fillStyle = COL.bg; g.fillRect(0, 0, W, H);
  const art = mapArt();
  if (!art) return;
  const [x0, y0] = toScreen(c, 0, MAPN);
  const s = H / c.span;
  g.globalAlpha = alpha;
  g.imageSmoothingEnabled = true;
  g.drawImage(art, x0, y0, MAPN * s, MAPN * s);
  g.globalAlpha = 1;
}

function glowDot(g: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, glow = 3) {
  const gr = g.createRadialGradient(x, y, 0, x, y, r * glow);
  gr.addColorStop(0, color); gr.addColorStop(0.35, color + '88'); gr.addColorStop(1, color + '00');
  g.fillStyle = gr; g.beginPath(); g.arc(x, y, r * glow, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#ffffff'; g.beginPath(); g.arc(x, y, r * 0.45, 0, Math.PI * 2); g.fill();
  g.fillStyle = color; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.globalAlpha = 0.9; g.fill(); g.globalAlpha = 1;
  g.fillStyle = '#ffffff'; g.beginPath(); g.arc(x, y, r * 0.42, 0, Math.PI * 2); g.fill();
}

// Task 46.1: every sight's edge is a strong red line, readable from 3 m, just inside its radius (a light touching it
// from outside is not drawn over it); Task 61.1: solid, over a flat 25% red fill (SIGHT_FILL)
const SIGHT_EDGE = 'rgb(255,48,36)', SIGHT_EDGE_W = 5;
export const SIGHT_FILL = 'rgba(255,42,31,0.25)';
function sightFill(g: CanvasRenderingContext2D, x: number, y: number, R: number) {
  g.fillStyle = SIGHT_FILL; g.beginPath(); g.arc(x, y, R, 0, Math.PI * 2); g.fill();
}
function sightEdge(g: CanvasRenderingContext2D, x: number, y: number, R: number) {
  g.strokeStyle = SIGHT_EDGE; g.lineWidth = SIGHT_EDGE_W;
  g.beginPath(); g.arc(x, y, Math.max(0, R - SIGHT_EDGE_W / 2), 0, Math.PI * 2); g.stroke();
}
// Sight zones read by shape as well as colour: a thin dashed light ring on each red edge.
// When the runner (screen px) is within 1.5x the radius, the arc facing them thickens.
const SIGHT_DASH = [18, 12];
function sightRing(g: CanvasRenderingContext2D, x: number, y: number, R: number, runner: [number, number] | null) {
  g.strokeStyle = 'rgba(255,232,236,0.85)'; g.lineWidth = 2; g.setLineDash(SIGHT_DASH);
  g.beginPath(); g.arc(x, y, R, 0, Math.PI * 2); g.stroke();
  if (runner) nearEdge(g, x, y, R, runner[0], runner[1]);
  g.setLineDash([]);
}
function nearEdge(g: CanvasRenderingContext2D, x: number, y: number, R: number, rx: number, ry: number) {
  const near = nearness(Math.hypot(rx - x, ry - y), R);
  if (near <= 0) return;
  const a = Math.atan2(ry - y, rx - x);
  g.lineWidth = 2 + 5 * near;
  g.beginPath(); g.arc(x, y, R, a - 0.6, a + 0.6); g.stroke();
}
// 0 at 1.5x the radius or further, 1 at the edge
function nearness(d: number, R: number) { return Math.max(0, Math.min(1, (1.5 * R - d) / (0.5 * R))); }

// The warning (engine.ts danger()): a thin amber ring, pulsing, where each warning sight circle will be WARN_AHEAD s
// from now, faster when an edge is under WARN_CLOSE; and the runner's halo turns amber. Both views draw it.
export interface Warning { threats: Threat[]; alert: Alert }
const AMBER = 'rgba(255,150,40,', HALO_WHITE = 'rgba(255,255,255,', HALO_WARNED = 'rgba(255,96,24,';   // the white halo turns a deep red-orange while warned
const WARN_PULSE = [0, 6, 14];   // radians per second, by alert
function drawWarning(g: CanvasRenderingContext2D, w: Warning | null, t: number, project: Project) {
  if (!w || w.alert === 0) return;
  const a = 0.55 + 0.4 * Math.sin(t * WARN_PULSE[w.alert]);
  g.strokeStyle = AMBER + a.toFixed(3) + ')'; g.lineWidth = 3; g.setLineDash([]);
  for (const th of w.threats.filter(warns)) ringAt(g, project, th.ahead[0], th.ahead[1], th.r);
}
// a circle on the ground through project (an ellipse on the slab)
function ringAt(g: CanvasRenderingContext2D, project: Project, x: number, y: number, r: number) {
  g.beginPath();
  for (let i = 0; i <= 64; i++) {
    const k = i / 64 * Math.PI * 2;
    const [sx, sy] = project(x + r * Math.cos(k), y + r * Math.sin(k), 0);
    if (i) g.lineTo(sx, sy); else g.moveTo(sx, sy);
  }
  g.stroke();
}
const warned = (w: Warning | null | undefined) => !!w && w.alert > 0;

// Where each living enemy is heading (engine.ts headingTail): a short red tail on the ground from the enemy to where its
// real path puts it HEADING_S s later, fading out toward that end. Both views draw it, under the name tags (and under
// the dots in the flat view). Task 46.3: an enemy the line pinged (marked, pings.ts) shows MARK_S s of it, brighter
// and wider, so the fan sees where the line warned it goes.
const TAIL_ALPHA = 0.7, TAIL_WIDTH = 5, TAIL_RGB = '255,42,31';
const MARK_ALPHA = 1, MARK_WIDTH = 9, MARK_RGB = '255,120,90';
function drawTails(g: CanvasRenderingContext2D, run: Run, t: number, project: Project, marked: string[]) {
  g.lineCap = 'round'; g.setLineDash([]);
  for (const e of run.enemies) {
    const on = marked.includes(e.name);
    g.lineWidth = on ? MARK_WIDTH : TAIL_WIDTH;
    tail(g, headingTail(e.tr, t, on ? MARK_S : HEADING_S).map(([x, y]) => project(x, y, 0)), on ? MARK_RGB : TAIL_RGB, on ? MARK_ALPHA : TAIL_ALPHA);
  }
  g.lineCap = 'butt';
}
// one segment per engine frame, each fainter than the last
function tail(g: CanvasRenderingContext2D, pts: [number, number][], rgb: string, alpha: number) {
  for (let i = 1; i < pts.length; i++) {
    g.strokeStyle = `rgba(${rgb},${(alpha * (1 - i / pts.length)).toFixed(3)})`;
    g.beginPath(); g.moveTo(pts[i - 1][0], pts[i - 1][1]); g.lineTo(pts[i][0], pts[i][1]); g.stroke();
  }
}

// Task 50.3: every view draws the goal ring at the arrival radius: a `line` wide stroke whose outer edge is r (the
// goal radius on the screen, pixels) has its centre this far out
export function ringRadius(r: number, line: number) { return Math.max(line / 2, r - line / 2); }
// the flat view's goal ring (s: screen pixels per map unit): a GOAL_LINE wide stroke whose outer edge is GOALR, so a
// light inside the drawn ring is a light that has reached the goal
export const GOAL_LINE = 4;
export function goalRingRadius(s: number) { return ringRadius(GOALR * s, GOAL_LINE); }
// the minimap's goal ring (size: the map square's side, pixels), drawn the same way
export const MINI_GOAL_LINE = 3;
export function miniGoalRadius(size: number) { return ringRadius(GOALR / MAPN * size, MINI_GOAL_LINE); }

// opts.runner: the fan's light (map units), drawn with "YOU"; opts.avoid: screen boxes (HUD panels, the minimap, the
// intro card's text) that words must stay off; opts.arrow: the goal's edge arrow, when the goal is off the screen;
// opts.warning: the danger warning (drawWarning); opts.lines: the result screen's route lines on screen, kept clear
// of name tags where a free spot allows; named: words already drawn elsewhere (the result screen's line tags), whose
// pro gets no second tag (Task 35.1); marked: the enemies the line pinged, drawn with a longer tail (Task 46.3)
export interface WorldOpts { circles?: boolean; labels?: boolean; fan?: boolean; pulse?: number; runner?: [number, number]; avoid?: Box[]; arrow?: EdgeArrow | null; warning?: Warning | null; lines?: Seg[]; named?: string[]; marked?: string[] }
export function drawWorld(g: CanvasRenderingContext2D, c: Cam, run: Run, t: number, opts: WorldOpts = {}) {
  const s = H / c.span;
  const L = run.L;
  const circles = opts.circles !== false, labels = opts.labels !== false;
  // goal: the ring's outer edge is the engine's goal radius, and the pulse stays inside it
  const [gx, gy] = toScreen(c, L.goal[0], L.goal[1]);
  const pulse = 0.5 + 0.5 * Math.sin((opts.pulse ?? t) * 4);
  g.strokeStyle = COL.goal; g.lineWidth = GOAL_LINE;
  g.globalAlpha = 0.5 + 0.5 * pulse;
  g.beginPath(); g.arc(gx, gy, goalRingRadius(s), 0, Math.PI * 2); g.stroke();
  g.globalAlpha = 0.25 * pulse; g.lineWidth = 2;
  g.beginPath(); g.arc(gx, gy, goalRingRadius(s) * (0.45 + pulse * 0.4), 0, Math.PI * 2); g.stroke();
  g.globalAlpha = 1;
  // enemy towers and sight
  if (circles) {
    for (const w of run.enemyTowersAt(t)) {
      const [x, y] = toScreen(c, w.x, w.y);
      sightFill(g, x, y, RT * s);
    }
    for (const e of run.enemies) {
      if (!e.tr.isAlive(t)) continue;
      const [ex, ey] = e.tr.at(t); if (Number.isNaN(ex)) continue;
      const [x, y] = toScreen(c, ex, ey);
      sightFill(g, x, y, RC * s);
    }
    const runner = opts.runner ? toScreen(c, opts.runner[0], opts.runner[1]) : null;
    for (const w of run.enemyTowersAt(t)) {
      const [x, y] = toScreen(c, w.x, w.y);
      sightEdge(g, x, y, RT * s);
      sightRing(g, x, y, RT * s, runner);
    }
    for (const e of run.enemies) {
      if (!e.tr.isAlive(t)) continue;
      const [ex, ey] = e.tr.at(t); if (Number.isNaN(ex)) continue;
      const [x, y] = toScreen(c, ex, ey);
      sightEdge(g, x, y, RC * s);
      sightRing(g, x, y, RC * s, runner);
    }
    drawWarning(g, opts.warning ?? null, opts.pulse ?? t, (x, y) => toScreen(c, x, y));
    drawTails(g, run, t, (x, y) => toScreen(c, x, y), opts.marked ?? []);
  }
  for (const w of run.towers) {
    if (w.falls !== null && w.falls <= t) continue;
    const [x, y] = toScreen(c, w.x, w.y);
    g.fillStyle = w.team === 'enemy' ? COL.enemy : COL.ally;
    g.save(); g.translate(x, y); g.rotate(Math.PI / 4); g.fillRect(-7, -7, 14, 14); g.restore();
  }
  // players
  const r = dotRadius(s);
  const tags: Omit<Tag, 'w'>[] = [];
  for (const p of [...run.allies.map(a => ({ ...a, team: 'ally' })), ...run.enemies.map(e => ({ ...e, fan: false, team: 'enemy' }))]) {
    if (!p.tr.isAlive(t)) continue;
    const [px, py] = p.tr.at(t); if (Number.isNaN(px)) continue;
    const [x, y] = toScreen(c, px, py);
    const col = p.team === 'enemy' ? COL.enemy : COL.ally;
    if (p.fan && opts.fan !== false) {
      // the real pro the fan plays: a ghost of where he really is
      g.strokeStyle = 'rgba(255,255,255,0.55)'; g.setLineDash([5, 6]); g.lineWidth = 2;
      g.beginPath(); g.arc(x, y, r * 1.5, 0, Math.PI * 2); g.stroke(); g.setLineDash([]);
    }
    glowDot(g, x, y, r, col, 2.2);
    if (labels) tags.push({ s: proTag(p.name, p.fan), x, y, enemy: p.team === 'enemy' });
  }
  const light = opts.runner ? toScreen(c, opts.runner[0], opts.runner[1]) : null;
  if (opts.runner) drawFan(g, c, run, opts.runner[0], opts.runner[1], opts.pulse ?? t, warned(opts.warning));
  if (!labels && !light) { drawnWords = []; drawnDots = []; arrowWord = null; return; }
  const goal = { x: gx, y: gy, top: gy - GOALR * s, bottom: gy + GOALR * s };
  const rims = circles ? sightRims(run, t, (x, y) => toScreen(c, x, y)) : [];
  drawLabels(g, s, L, goal, light, labels ? tags : [], opts.avoid ?? [], opts.arrow ?? null, opts.lines ?? [], rims, opts.named ?? []);
}
function proTag(name: string, fan: boolean) { return name + (fan ? ' (real)' : ''); }

// The slab view's overlay on the 2D canvas over it: the runner's core with "YOU", the goal's name and the name tags,
// each at its point on the slab (project: map point and height to 1920x1080 screen; s: screen pixels per map unit at
// the camera's target). runner: the light (map units), or null when there is none; arrow, warning, lines, named: as in
// drawWorld.
export type Project = (x: number, y: number, z?: number) => [number, number];
export function drawSlabOverlay(g: CanvasRenderingContext2D, project: Project, s: number, run: Run, t: number, tagZ: number, avoid: Box[], runner: [number, number] | null, pulse: number, arrow: EdgeArrow | null = null, warning: Warning | null = null, lines: Seg[] = [], named: string[] = [], marked: string[] = []) {
  drawWarning(g, warning, pulse, project);
  drawTails(g, run, t, project, marked);
  const L = run.L;
  const [gx, gy] = project(L.goal[0], L.goal[1]);
  const goal = { x: gx, y: gy, top: project(L.goal[0], L.goal[1] + GOALR)[1], bottom: project(L.goal[0], L.goal[1] - GOALR)[1] };
  const tags: Omit<Tag, 'w'>[] = [];
  for (const p of [...run.allies.map(a => ({ ...a, enemy: false })), ...run.enemies.map(e => ({ ...e, fan: false, enemy: true }))]) {
    if (!p.tr.isAlive(t)) continue;
    const [px, py] = p.tr.at(t); if (Number.isNaN(px)) continue;
    const [x, y] = project(px, py, tagZ);
    tags.push({ s: proTag(p.name, p.fan), x, y, enemy: p.enemy });
  }
  const light = runner ? project(runner[0], runner[1], RUNNER_Z) : null;
  if (light) runnerCore(g, light[0], light[1], flicker(pulse), warned(warning));
  const rims = lines.length ? [] : sightRims(run, t, project);   // the result screen, which has route lines, draws no domes
  drawLabels(g, s, L, goal, light, tags, avoid, arrow, lines, rims, named);
}
// each tower's and each living enemy's sight dome now: its centre and radius (map units)
function sightDomes(run: Run, t: number): [number, number, number][] {
  const domes: [number, number, number][] = run.enemyTowersAt(t).map(w => [w.x, w.y, RT]);
  for (const e of run.enemies) { if (!e.tr.isAlive(t)) continue; const [a, b] = e.tr.at(t); if (!Number.isNaN(a)) domes.push([a, b, RC]); }
  return domes;
}
// the domes' edges on the screen, which the name tags keep off where a free spot allows (Task 65.5)
function sightRims(run: Run, t: number, project: (x: number, y: number) => [number, number]): Seg[] {
  return sightDomes(run, t).flatMap(([x, y, r]) => rimSegs(x, y, r, project));
}

// The words over the actors, both views (labels.ts places them), in priority order: "YOU" above the light (light: the
// runner's core on screen), then the goal's name (goal: its centre and the top and bottom of its ring on screen; or
// beside its edge arrow), then the nearest enemy's tag and the others on free sides, never on `avoid` (HUD panels, the
// minimap, the intro card's text) and off `rims` (the sight domes' edges) where a free spot allows. The arrow's name is
// kept for drawGoalArrow, which draws over the vignette. A tag whose words are in `named` is drawn elsewhere: its dot
// stays, its words are not placed again.
type GoalOnScreen = { x: number; y: number; top: number; bottom: number };
export interface EdgeArrow { x: number; y: number; angle: number }
let arrowWord: Placed | null = null;
function drawLabels(g: CanvasRenderingContext2D, s: number, L: LevelData, goal: GoalOnScreen, light: [number, number] | null, tags: Omit<Tag, 'w'>[], avoid: Box[], arrow: EdgeArrow | null, lines: Seg[], rims: Seg[], named: string[]) {
  const taken = [...avoid];
  if (arrow) taken.push(arrowBox(arrow));
  const r = dotRadius(s);
  drawnDots = tags.map(t => ({ s: t.s, box: dotBox(t.x, t.y, r), enemy: !!t.enemy }));
  if (light) drawnDots.push({ s: 'YOU', box: dotBox(light[0], light[1], RUNNER_R), enemy: false });
  const dots = drawnDots.map(d => d.box);
  const you = light ? youSpot(g, light[0], light[1], r, [...taken, ...dots]) : null;
  if (you) { taken.push(you.box); drawYou(g, you); }
  const name = goalLabel(L);
  const gp = placeGoalName(g, s, name, goal, arrow, taken, !lines.length);
  if (gp) taken.push(gp.box);
  if (gp && !arrow) { g.fillStyle = COL.goal; g.textAlign = 'left'; g.fillText(gp.s, gp.x, gp.y); }
  arrowWord = arrow ? gp : null;
  const fs = tagFont(s);
  drawnTagFont = fs;
  g.font = `600 ${fs}px ${FONT.ui}`;
  const unnamed = tags.filter(t => !named.includes(t.s));
  const ordered = byPriority(unnamed.map(t => ({ ...t, w: g.measureText(t.s).width })), light);
  const placed = placeTags(ordered, r, fs, [...taken, ...dots], screen, [...lines, ...rims], lines.length ? tagReach(r) : []);
  placed.forEach(p => nameTag(g, p));
  g.textAlign = 'center';
  drawnWords = [...(you ? [you] : []), ...(gp ? [gp] : []), ...placed];
}
// over its ring when the goal is on the screen (else, when it may step out, around it up to GOAL_REACH past the ring),
// else beside its edge arrow; its font is left set. Task 44: only where no route lines are drawn (play, the intro): on
// the result screen the stepped-out name took the free spots beside the routes' ends that the pros' tags need, and
// they fell on the lines; there the green line's tag already names the route's end at the goal
const GOAL_REACH = 480;
function placeGoalName(g: CanvasRenderingContext2D, s: number, name: string, goal: GoalOnScreen, arrow: EdgeArrow | null, taken: Box[], stepOut: boolean) {
  const gs = arrow ? ARROW_LABEL : goalFont(s);
  g.font = `${arrow ? 800 : 700} ${gs}px ${FONT.ui}`;
  const w = g.measureText(name).width;
  if (arrow) return placeArrowLabel(name, arrow.x, arrow.y, arrow.angle, ARROW_LEN / 2 + 14, w, gs, taken, screen);
  const ring = (goal.bottom - goal.top) / 2 + 14;
  return placeGoal(name, goal.x, goal.y, goal.top, goal.bottom, w, gs, taken, screen, stepOut ? outTo(ring, ring + GOAL_REACH, 16) : []);
}
const goalFont = (s: number) => Math.max(18, 26 * s / 0.135);
// Task 45: on the result screen a tag whose eight sides all touch a route line steps out from its dot, 12 px at a
// time, up to two dot radii and 120 px past its near spots (r: the dot's radius on screen); it stays its actor's
// (labels.ts: no other dot nearer its box)
const tagReach = (r: number) => outTo(r + 20, 3 * r + 128);
function nameTag(g: CanvasRenderingContext2D, p: Placed) {
  g.lineJoin = 'round'; g.lineWidth = 4; g.strokeStyle = 'rgba(3,6,12,0.85)'; g.textAlign = 'left';
  g.strokeText(p.s, p.x, p.y); g.fillStyle = 'rgba(240,246,255,0.92)'; g.fillText(p.s, p.x, p.y);
}

// The runner reads from three metres in both views (Task 46.1): a bright gold core of radius RUNNER_R on the 1080p
// screen whatever the zoom, in a white halo (Task 61.1; a deeper, denser red-orange while warned) with a bright rim,
// and "YOU" in bold above it. The halo stays about as wide as before (RUNNER_HALO), so the
// intro still frames it clear of the card (guide.ts FRAME_BOX).
const RUNNER_R = 22;          // 44 px across at 1080p, as large as the slab's pearl at the play span
const HALO_K = 2.2;           // the halo's radius, in core radii
export const RUNNER_Z = 60;   // the slab's runner and goal ring stand this high (slab.ts)
const YOU_FONT = 36;
const flicker = (t: number) => 1 + 0.08 * Math.sin(t * 23) + 0.05 * Math.sin(t * 37);
export const RUNNER_HALO = RUNNER_R * HALO_K * 1.13;   // the core's halo at its widest flicker: the light as drawn
function runnerCore(g: CanvasRenderingContext2D, x: number, y: number, flick: number, amber = false) {
  const R = RUNNER_R * HALO_K * flick;
  const col = amber ? HALO_WARNED : HALO_WHITE;
  const halo = g.createRadialGradient(x, y, RUNNER_R * 0.8, x, y, R);
  halo.addColorStop(0, col + '0.95)'); halo.addColorStop(0.5, col + (amber ? '0.6)' : '0.45)')); halo.addColorStop(1, col + '0)');
  g.fillStyle = halo; g.beginPath(); g.arc(x, y, R, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#fffbea'; g.lineWidth = 3; g.beginPath(); g.arc(x, y, RUNNER_R + 3, 0, Math.PI * 2); g.stroke();
  g.fillStyle = COL.gold; g.beginPath(); g.arc(x, y, RUNNER_R, 0, Math.PI * 2); g.fill();
}
// "YOU" above the light at (sx, sy) on screen, else under it, else beside it or at a corner, stepping out up to eight
// dot radii (r) and 120 px more, where the spot is not taken (the fan's real pro starts on the light, other pros may
// stand around it, a HUD panel may be near); its font is set
function youSpot(g: CanvasRenderingContext2D, sx: number, sy: number, r: number, taken: Box[]) {
  g.font = `800 ${YOU_FONT}px ${FONT.ui}`;
  const gap = RUNNER_R + 12;
  const around = outTo(gap, gap + 8 * r + 120);
  return placeYou(sx, sy, sy - gap - 0.25 * YOU_FONT, g.measureText('YOU').width, YOU_FONT, screen, taken, sy + gap + YOU_FONT, around);
}
function drawYou(g: CanvasRenderingContext2D, p: Placed) {
  g.lineJoin = 'round'; g.lineWidth = 7; g.strokeStyle = 'rgba(3,6,12,0.9)'; g.textAlign = 'left';
  g.strokeText(p.s, p.x, p.y);
  g.fillStyle = COL.gold; g.fillText(p.s, p.x, p.y);
  g.textAlign = 'center';
}

// the wall stopped the light: a light ring at the contact point that grows and fades out
export function drawBump(g: CanvasRenderingContext2D, c: Cam, b: Bump | null, t: number, project: Project = (x, y) => toScreen(c, x, y)) {
  const k = bumpAge(b, t);
  if (k < 0) return;
  const [x, y] = project(b!.x, b!.y);
  const s = H / c.span;
  g.strokeStyle = `rgba(235,242,255,${(0.9 * (1 - k)).toFixed(3)})`; g.lineWidth = 5 - 3 * k;
  g.beginPath(); g.arc(x, y, Math.max(14, 90 * s) + Math.max(26, 260 * s) * k, 0, Math.PI * 2); g.stroke();
}

// a near miss counted: "CLOSE!" beside the light at (sx, sy) on screen for CLOSE_S seconds, popping in, rising, then
// fading out; age: seconds since it was counted
export const CLOSE_S = 0.6;
const CLOSE_FONT = 48;
export function drawClose(g: CanvasRenderingContext2D, sx: number, sy: number, age: number) {
  if (age < 0 || age >= CLOSE_S) return;
  const k = age / CLOSE_S;
  const size = Math.round(CLOSE_FONT * (1 + 0.3 * Math.max(0, 1 - k * 4)));
  const x = sx + RUNNER_R + 18, y = sy - 10 - 24 * k;
  g.globalAlpha = k < 0.6 ? 1 : (1 - k) / 0.4;
  g.font = `800 ${size}px ${FONT.ui}`; g.textAlign = 'left'; g.textBaseline = 'middle';
  g.lineJoin = 'round'; g.lineWidth = 8; g.strokeStyle = 'rgba(3,6,12,0.9)';
  g.strokeText('CLOSE!', x, y);
  g.fillStyle = COL.goal; g.fillText('CLOSE!', x, y);
  g.globalAlpha = 1; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
}

// Task 42.1: the guide says hold still (the route waits here): a gold ring around the light at (sx, sy) on screen and
// "WAIT" left of it ("YOU" is above, "CLOSE!" right), both pulsing WAIT_HZ times a second; t: the level clock
const WAIT_FONT = 48, WAIT_HZ = 2;
export function drawWait(g: CanvasRenderingContext2D, sx: number, sy: number, t: number) {
  const k = 0.5 + 0.5 * Math.sin(t * WAIT_HZ * 2 * Math.PI);
  g.globalAlpha = 0.55 + 0.45 * k;
  g.lineWidth = 6; g.strokeStyle = COL.gold;
  g.beginPath(); g.arc(sx, sy, RUNNER_R * (2.2 + 0.5 * k), 0, Math.PI * 2); g.stroke();
  g.font = `800 ${WAIT_FONT}px ${FONT.ui}`; g.textAlign = 'right'; g.textBaseline = 'middle';
  g.lineJoin = 'round'; g.lineWidth = 8; g.strokeStyle = 'rgba(3,6,12,0.9)';
  const x = sx - RUNNER_R * 2.8 - 14;
  g.strokeText('WAIT', x, sy);
  g.fillStyle = COL.gold; g.fillText('WAIT', x, sy);
  g.globalAlpha = 1; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
}

// Task 50.1: level 1's gold ghost at (sx, sy) on screen, the runner's size: a faint gold core in a dashed gold ring
// breathing GHOST_HZ times a second (t: the level clock), so it never reads as the light itself
const GHOST_HZ = 1;
export function drawGhost(g: CanvasRenderingContext2D, sx: number, sy: number, t: number) {
  const k = 0.5 + 0.5 * Math.sin(t * GHOST_HZ * 2 * Math.PI);
  g.save();
  g.globalAlpha = 0.35; g.fillStyle = COL.gold;
  g.beginPath(); g.arc(sx, sy, RUNNER_R, 0, Math.PI * 2); g.fill();
  g.globalAlpha = 0.7 + 0.3 * k; g.lineWidth = 5; g.strokeStyle = COL.gold; g.setLineDash([10, 8]);
  g.beginPath(); g.arc(sx, sy, RUNNER_R * (1.3 + 0.2 * k), 0, Math.PI * 2); g.stroke();
  g.restore();
}
// a word over the ghost at (sx, sy) on screen, pulsing as drawWait's: "WAIT" while it stands where the route waits,
// "THIS WAY" while it waits for a light that fell behind (Task 52.1); its box, for the words over the map to keep off
export const GHOST_WAIT = 'WAIT', GHOST_THIS_WAY = 'THIS WAY';
const ghostWordY = (sy: number) => sy - RUNNER_R * 1.6 - 18;
export function ghostWordBox(g: CanvasRenderingContext2D, sx: number, sy: number, word: string): Box {
  g.font = `800 ${WAIT_FONT}px ${FONT.ui}`;
  const w = g.measureText(word).width, y = ghostWordY(sy);
  return [sx - w / 2 - 4, y - WAIT_FONT, sx + w / 2 + 4, y + 8];
}
// Task 65.4: what the play camera keeps out from under the HUD panels, as [left, up, right, down] canvas units from the
// point drawn: the light's halo with YOU over it, and the ghost's ring with its word (THIS WAY, about 2.6 fonts wide)
export type Reach = [number, number, number, number];
export const LIGHT_REACH: Reach = [RUNNER_HALO, RUNNER_R + 12 + 1.25 * YOU_FONT, RUNNER_HALO, RUNNER_HALO];
const GHOST_WORD_HALF = 1.4 * WAIT_FONT;
export const GHOST_REACH: Reach = [GHOST_WORD_HALF, RUNNER_R * 1.6 + 18 + WAIT_FONT, GHOST_WORD_HALF, RUNNER_R * 1.5];
export function drawGhostWord(g: CanvasRenderingContext2D, sx: number, sy: number, t: number, word: string) {
  const k = 0.5 + 0.5 * Math.sin(t * WAIT_HZ * 2 * Math.PI), y = ghostWordY(sy);
  g.globalAlpha = 0.55 + 0.45 * k;
  g.font = `800 ${WAIT_FONT}px ${FONT.ui}`; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  g.lineJoin = 'round'; g.lineWidth = 8; g.strokeStyle = 'rgba(3,6,12,0.9)';
  g.strokeText(word, sx, y);
  g.fillStyle = COL.gold; g.fillText(word, sx, y);
  g.globalAlpha = 1;
}

// the line's ping (Task 39.1): a gold ring at (sx, sy) on screen pulsing out to `size` px, a still inner ring and the
// word above it, outlined dark to read on any ground; pulse: pings.ts pingPulse at the ping's age. Task 46.3: only
// outlines, and nothing inside keepOff (the runner's light: x, y, radius on screen), so a ping never hides the runner.
const PING_FONT = 34;
export function drawPing(g: CanvasRenderingContext2D, sx: number, sy: number, size: number, word: string, pulse: { grow: number; alpha: number }, keepOff: [number, number, number] | null = null) {
  if (pulse.alpha <= 0) return;
  g.save();
  if (keepOff) clipOut(g, keepOff);
  g.globalAlpha = pulse.alpha;
  g.lineWidth = 10; g.strokeStyle = 'rgba(3,6,12,0.75)';
  g.beginPath(); g.arc(sx, sy, size * pulse.grow, 0, Math.PI * 2); g.stroke();
  g.lineWidth = 6; g.strokeStyle = COL.gold; g.stroke();
  g.beginPath(); g.arc(sx, sy, size * 0.25, 0, Math.PI * 2); g.lineWidth = 5; g.stroke();
  g.font = `800 ${PING_FONT}px ${FONT.ui}`; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  g.lineJoin = 'round'; g.lineWidth = 8; g.strokeStyle = 'rgba(3,6,12,0.9)';
  g.strokeText(word, sx, sy - size - 12);
  g.fillStyle = COL.gold; g.fillText(word, sx, sy - size - 12);
  g.restore();
}
// Task 61.2: a line assist counted: `title` ("LINE ASSIST +50") big in gold and `who` ("2 phones pinged Busio") under
// it, centred at (x, y) (the fan's screen: the upper part, readable from two metres; /board: its live map), sized by
// k, for ASSIST_SHOW_S seconds, popping in, then fading out; age: seconds since it was counted
export const ASSIST_SHOW_S = 1.6;
const ASSIST_FONT = 72, ASSIST_WHO_FONT = 40;
export function drawAssist(g: CanvasRenderingContext2D, title: string, who: string, age: number, x = W / 2, y = H * 0.24, k = 1) {
  if (age < 0 || age >= ASSIST_SHOW_S) return;
  const f = age / ASSIST_SHOW_S, pop = 1 + 0.25 * Math.max(0, 1 - f * 6);
  g.save();
  g.globalAlpha = f < 0.75 ? 1 : (1 - f) / 0.25;
  g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.lineJoin = 'round'; g.strokeStyle = 'rgba(3,6,12,0.9)';
  g.font = `800 ${Math.round(ASSIST_FONT * k * pop)}px ${FONT.ui}`; g.lineWidth = 10 * k;
  g.strokeText(title, x, y); g.fillStyle = COL.gold; g.fillText(title, x, y);
  g.font = `700 ${Math.round(ASSIST_WHO_FONT * k)}px ${FONT.ui}`; g.lineWidth = 8 * k;
  g.strokeText(who, x, y + 56 * k); g.fillStyle = COL.text; g.fillText(who, x, y + 56 * k);
  g.restore();
}
// everything but the circle (x, y, r) on the 1920x1080 canvas
function clipOut(g: CanvasRenderingContext2D, [x, y, r]: [number, number, number]) {
  g.beginPath(); g.rect(0, 0, W, H); g.arc(x, y, r, 0, Math.PI * 2, true); g.clip('evenodd');
}

function drawFan(g: CanvasRenderingContext2D, c: Cam, run: Run, x: number, y: number, t: number, amber: boolean) {
  const s = H / c.span;
  // trail
  const P = run.path; const n = P.length;
  g.lineCap = 'round';
  for (let i = Math.max(1, n - 60); i < n; i++) {
    const a = toScreen(c, P[i - 1][1], P[i - 1][2]), b = toScreen(c, P[i][1], P[i][2]);
    g.strokeStyle = COL.fanGlow + ((i - (n - 60)) / 60 * 0.6).toFixed(3) + ')';
    g.lineWidth = 6; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke();
  }
  const [sx, sy] = toScreen(c, x, y);
  const rr = Math.max(10, 150 * s);
  const flick = flicker(t);
  g.globalCompositeOperation = 'lighter';
  const gr = g.createRadialGradient(sx, sy, 0, sx, sy, rr * 4.5 * flick);
  // added over the light table: fainter than over the film's dark one, so the walls near the light still read
  gr.addColorStop(0, 'rgba(255,255,255,0.8)'); gr.addColorStop(0.18, (amber ? HALO_WARNED + '0.55)' : HALO_WHITE + '0.3)')); gr.addColorStop(1, HALO_WHITE + '0)');
  g.fillStyle = gr; g.beginPath(); g.arc(sx, sy, rr * 4.5 * flick, 0, Math.PI * 2); g.fill();
  g.globalCompositeOperation = 'source-over';
  runnerCore(g, sx, sy, flick, amber);
}

export function vignette(g: CanvasRenderingContext2D, danger: number, strength = 1) {
  // danger 0..1: red edge glow when an enemy's sight is close; strength 0..1 scales the whole edge (light at level start)
  const gr = g.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, H * 0.95);
  gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, `rgba(${Math.round(40 + 200 * danger)},10,20,${((0.55 + 0.35 * danger) * strength).toFixed(3)})`);
  g.fillStyle = gr; g.fillRect(0, 0, W, H);
}

// the goal off the screen: an arrow at (x, y) pointing along angle, and its name just inside it where drawLabels
// found room for it this frame, both in `color` (gold; level 1's marker is white, Task 50.1)
const ARROW_LEN = 46, ARROW_W = 30, ARROW_LABEL = 30;
export const arrowBox = (a: EdgeArrow): Box => [a.x - ARROW_LEN / 2 - 6, a.y - ARROW_LEN / 2 - 6, a.x + ARROW_LEN / 2 + 6, a.y + ARROW_LEN / 2 + 6];
// what the arrow at a and its name (as drawLabels places it) cover on the screen
export function arrowFootprint(g: CanvasRenderingContext2D, name: string, a: EdgeArrow): Box[] {
  g.font = `800 ${ARROW_LABEL}px ${FONT.ui}`;
  const p = placeArrowLabel(name, a.x, a.y, a.angle, ARROW_LEN / 2 + 14, g.measureText(name).width, ARROW_LABEL, [], screen);
  return p ? [arrowBox(a), p.box] : [arrowBox(a)];
}
export function drawGoalArrow(g: CanvasRenderingContext2D, { x, y, angle }: EdgeArrow, color = COL.gold) {
  const ux = Math.cos(angle), uy = Math.sin(angle);
  g.beginPath();
  g.moveTo(x + ux * ARROW_LEN / 2, y + uy * ARROW_LEN / 2);
  g.lineTo(x - ux * ARROW_LEN / 2 - uy * ARROW_W / 2, y - uy * ARROW_LEN / 2 + ux * ARROW_W / 2);
  g.lineTo(x - ux * ARROW_LEN / 4, y - uy * ARROW_LEN / 4);
  g.lineTo(x - ux * ARROW_LEN / 2 + uy * ARROW_W / 2, y - uy * ARROW_LEN / 2 - ux * ARROW_W / 2);
  g.closePath();
  g.lineJoin = 'round'; g.lineWidth = 6; g.strokeStyle = 'rgba(3,6,12,0.85)'; g.stroke();
  g.fillStyle = color; g.fill();
  if (!arrowWord) return;
  g.font = `800 ${ARROW_LABEL}px ${FONT.ui}`;
  g.textAlign = 'left'; g.textBaseline = 'alphabetic';
  g.lineWidth = 5; g.strokeText(arrowWord.s, arrowWord.x, arrowWord.y);
  g.fillText(arrowWord.s, arrowWord.x, arrowWord.y);
  g.textAlign = 'center';
}

// Task 34: an enemy's sight closing in from off the screen (guide.ts sightMark): a red chevron `size` long (times k,
// the HUD's scale) pointing at the enemy, and the player's name at `label` (guide.ts markLabelAt), both outlined dark
// to read on any ground; the name MARK_LABEL high (times k)
export const MARK_LABEL = 30;
const markFont = (k: number) => `800 ${MARK_LABEL * k}px ${FONT.ui}`;
export function markNameWidth(g: CanvasRenderingContext2D, name: string, k = 1) {
  g.font = markFont(k);
  return g.measureText(name).width;
}
export function drawSightMark(g: CanvasRenderingContext2D, { x, y, angle, size, name }: SightMark, label: [number, number], k = 1) {
  const len = size * k, wide = len * 0.9, ux = Math.cos(angle), uy = Math.sin(angle);
  g.beginPath();
  g.moveTo(x + ux * len / 2, y + uy * len / 2);
  g.lineTo(x - ux * len / 2 - uy * wide / 2, y - uy * len / 2 + ux * wide / 2);
  g.lineTo(x - ux * len / 8, y - uy * len / 8);
  g.lineTo(x - ux * len / 2 + uy * wide / 2, y - uy * len / 2 - ux * wide / 2);
  g.closePath();
  g.lineJoin = 'round'; g.lineWidth = 6 * k; g.strokeStyle = 'rgba(3,6,12,0.9)'; g.stroke();
  g.fillStyle = COL.enemy; g.fill();
  g.font = markFont(k);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineWidth = 6 * k; g.strokeText(name, label[0], label[1]);
  g.fillStyle = COL.enemy; g.fillText(name, label[0], label[1]);
  g.textBaseline = 'alphabetic';
}

// the minimap's panel: the map, and under it the legend for the red (left out on a short screen, where it would be
// too small to read)
export const LEGEND_H = 104, LEGEND_FONT = 20;
export function minimapBox(x0: number, y0: number, size: number, withLegend = true): Box { return [x0 - 6, y0 - 6, x0 + size + 6, y0 + size + (withLegend ? LEGEND_H : 6)]; }
// way: the walk cells from the runner to the goal along the falling walking distance (engine.ts wayPath()), drawn as a
// dashed gold line into the goal ring, so the goal mark reads the way the ground goes, not the straight line
export function minimap(g: CanvasRenderingContext2D, run: Run, t: number, fx: number, fy: number, x0: number, y0: number, size: number, withLegend = true, way: [number, number][] = []) {
  const [bx0, by0, bx1, by1] = minimapBox(x0, y0, size, withLegend);
  g.fillStyle = 'rgba(3,6,12,0.86)'; g.fillRect(bx0, by0, bx1 - bx0, by1 - by0);
  g.strokeStyle = 'rgba(160,190,255,0.35)'; g.lineWidth = 1.5; g.strokeRect(bx0, by0, bx1 - bx0, by1 - by0);
  const art = mapArt();
  if (art) { g.globalAlpha = 0.85; g.drawImage(art, x0, y0, size, size); g.globalAlpha = 1; }
  if (withLegend) legend(g, x0, y0 + size, size);
  const m = (x: number, y: number): [number, number] => [x0 + x / MAPN * size, y0 + (1 - y / MAPN) * size];
  if (way.length) miniWay(g, [m(fx, fy), ...way.map(([x, y]) => m(x, y))]);
  const [gx, gy] = m(run.L.goal[0], run.L.goal[1]);
  g.strokeStyle = COL.goal; g.lineWidth = MINI_GOAL_LINE; g.beginPath(); g.arc(gx, gy, miniGoalRadius(size), 0, Math.PI * 2); g.stroke();
  miniDomes(g, run, t, m, size / MAPN);
  for (const e of run.enemies) { if (!e.tr.isAlive(t)) continue; const [a, b] = e.tr.at(t); if (Number.isNaN(a)) continue; const [x, y] = m(a, b); g.fillStyle = COL.enemy; g.beginPath(); g.arc(x, y, 5, 0, Math.PI * 2); g.fill(); }
  for (const e of run.allies) { if (!e.tr.isAlive(t)) continue; const [a, b] = e.tr.at(t); if (Number.isNaN(a)) continue; const [x, y] = m(a, b); g.fillStyle = COL.ally; g.beginPath(); g.arc(x, y, 4, 0, Math.PI * 2); g.fill(); }
  const [x, y] = m(fx, fy); g.fillStyle = COL.gold; g.beginPath(); g.arc(x, y, 6, 0, Math.PI * 2); g.fill();
}
// Task 34: the sights on the minimap too, at their true size (k: minimap px per map unit): each tower's and each
// living enemy's dome, filled faint red with a red rim
function miniDomes(g: CanvasRenderingContext2D, run: Run, t: number, m: (x: number, y: number) => [number, number], k: number) {
  const domes = sightDomes(run, t);
  g.fillStyle = 'rgba(255,42,31,0.22)'; g.strokeStyle = 'rgba(255,90,80,0.85)'; g.lineWidth = 1.5;
  for (const [a, b, r] of domes) { const [x, y] = m(a, b); g.beginPath(); g.arc(x, y, r * k, 0, Math.PI * 2); g.fill(); g.stroke(); }
}
function miniWay(g: CanvasRenderingContext2D, pts: [number, number][]) {
  g.save();
  g.strokeStyle = COL.gold; g.globalAlpha = 0.75; g.lineWidth = 2.5; g.setLineDash([5, 5]); g.lineCap = 'round';
  g.beginPath(); g.moveTo(pts[0][0], pts[0][1]);
  for (const [x, y] of pts.slice(1)) g.lineTo(x, y);
  g.stroke();
  g.restore();
}
// what the red means, large and bright enough to read from two metres; long lines squeeze to the panel width
function legend(g: CanvasRenderingContext2D, x: number, y: number, w: number) {
  g.fillStyle = COL.enemy; g.beginPath(); g.arc(x + 10, y + 28, 9, 0, Math.PI * 2); g.fill();
  g.textAlign = 'left'; g.textBaseline = 'alphabetic';
  g.font = `800 24px ${FONT.ui}`; g.fillStyle = COL.text; g.fillText('Red = in sight', x + 28, y + 37, w - 28);
  g.font = `600 ${LEGEND_FONT}px ${FONT.ui}`; g.fillStyle = 'rgba(225,235,255,0.82)';
  g.fillText(`Sight: ${RC.toLocaleString('en-US')} units`, x, y + 68, w);
  g.fillText('The data has no wards', x, y + 94, w);
}

export function text(g: CanvasRenderingContext2D, s: string, x: number, y: number, size: number, color = COL.text, weight = 700, align: CanvasTextAlign = 'left', font = FONT.ui) {
  g.font = `${weight} ${size}px ${font}`; g.fillStyle = color; g.textAlign = align; g.textBaseline = 'alphabetic';
  g.fillText(s, x, y);
}

// greedy word wrap to the given widths (the first line, then the rest), never cut with an ellipsis;
// runs of spaces inside a line are kept
export function wrapText(g: CanvasRenderingContext2D, s: string, firstW: number, size: number, weight = 700, restW = firstW, font = FONT.ui): string[] {
  g.font = `${weight} ${size}px ${font}`;
  const lines: string[] = [];
  let cur = '';
  for (const word of s.split(' ')) {
    const next = cur ? cur + ' ' + word : word;
    if (cur.trim() && g.measureText(next).width > (lines.length ? restW : firstW)) { lines.push(cur.trimEnd()); cur = word; } else cur = next;
  }
  if (cur.trim()) lines.push(cur.trimEnd());
  return lines;
}
// the largest size up to `size` at which one line fits maxW
export function fitSize(g: CanvasRenderingContext2D, s: string, maxW: number, size: number, weight = 700, font = FONT.ui) {
  g.font = `${weight} ${size}px ${font}`;
  const w = g.measureText(s).width;
  return w <= maxW ? size : Math.floor(size * maxW / w);
}

export function panel(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, a = 0.78) {
  g.fillStyle = `rgba(4,8,16,${a})`; g.fillRect(x, y, w, h);
  g.fillStyle = 'rgba(125,255,176,0.9)'; g.fillRect(x, y, 4, h);
}
