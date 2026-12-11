import { LevelData, Run, RC, RT, MAPN, GOALR, NWC } from './engine';
import { wallContours, Loop } from './walls';
import { Bump, bumpAge } from './bump';
import { Box, Placed, Screen, placeYou, placeGoal, placeTags } from './labels';
export type { Box };

export const W = 1920, H = 1080;
export const COL = {
  bg: '#03050a', ally: '#58c8ff', enemy: '#ff4a5c', fan: '#fff4c2', fanGlow: 'rgba(255,214,102,', goal: '#7dffb0',
  text: '#eef3ff', dim: 'rgba(225,235,255,0.62)', faint: 'rgba(225,235,255,0.35)', gold: '#ffd666',
};
export const FONT = { ui: '"Inter", system-ui, sans-serif', mono: '"Plex Mono", ui-monospace, monospace' };

export interface Cam { cx: number; cy: number; span: number }   // span = map units shown across the screen height

// words stay this far inside the screen's edge (canvas units; main.ts sets it from the window's size)
const screen: Screen = { w: W, h: H, margin: 12 };
export function setEdgeMargin(m: number) { screen.margin = m; }
// the words of the last drawn frame, for the test build's checks
let drawnWords: Placed[] = [];
export function drawnLabels() { return drawnWords.map(p => ({ s: p.s, box: p.box })); }

export function toScreen(c: Cam, x: number, y: number): [number, number] {
  const s = H / c.span;
  return [W / 2 + (x - c.cx) * s, H / 2 - (y - c.cy) * s];
}

export function goalLabel(L: LevelData) {
  if (L.goal_kind === 'home') return 'HOME TOWER';
  return L.goal[1] > 7500 ? 'NORTH PIT' : 'SOUTH PIT';
}

// One wall look: every area that blocks the light is the smooth outline of walk.bin (walls.ts, within half a cell of the
// mask that really blocks it, small blobs included), one solid fill, a soft inner shadow and a thin light edge.
// The floor is the footprint art (map.png, the worn paths where pros walked) lifted to at least FLOOR, so no floor
// detail is ever as dark as a wall and none of it has an outline. Built once into one layer (m[i * NWC + j], i = x cell,
// j = y cell, y up) when both the art and the mask are in; the map and the minimap both draw that layer.
const WALL_PX = 12;   // layer pixels per walk cell
export const WALL = '#010205', FLOOR = '#0d1e29';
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
  floorArt(w, mapImg, side);
  w.fillStyle = WALL; w.fill(walls, 'evenodd');
  innerShadow(w, walls, floor);
  w.strokeStyle = 'rgba(205,225,255,0.4)'; w.lineWidth = 2; w.lineJoin = 'round'; w.stroke(floor);
  mapLayer = c;
}
// the footprint art lifted to at least FLOOR
function floorArt(w: CanvasRenderingContext2D, img: HTMLImageElement, side: number) {
  w.fillStyle = FLOOR; w.fillRect(0, 0, side, side);
  w.globalCompositeOperation = 'lighten'; w.drawImage(img, 0, 0, side, side);
  w.globalCompositeOperation = 'source-over';
}
const mapArt = () => mapLayer ?? mapImg;
// The slab view's board texture, at the layer's size: the stone tops (slabgeo.ts maps them onto it as the floor is) and
// the floor between them. Only raised stone may look like a wall: the floor is SLAB_FLOOR with the worn paths added
// faintly on top, so it is only ever lighter than that and well above the stone; the stone tops are STONE_TOP with a
// lighter rim just inside their edge, so raised walls pop. Null until the art and the mask are both in.
export const SLAB_FLOOR = '#2f4b58', STONE_TOP = '#0b1a21', STONE_RIM = '#1b3642';
const PATHS_ALPHA = 0.25;               // the worn paths' share added over the slab floor
const RIM_PX = WALL_PX * 0.35;          // the rim's width on the stone tops
export function slabLayerCanvas() {
  if (!mapImg || !walkMask) return null;
  const side = NWC * WALL_PX;
  const c = document.createElement('canvas');
  c.width = c.height = side;
  const w = c.getContext('2d')!;
  w.fillStyle = SLAB_FLOOR; w.fillRect(0, 0, side, side);
  w.globalCompositeOperation = 'lighter'; w.globalAlpha = PATHS_ALPHA;
  w.drawImage(mapImg, 0, 0, side, side);
  w.globalCompositeOperation = 'source-over'; w.globalAlpha = 1;
  const floor = loopsPath(wallContours(walkMask, NWC), side);
  const walls = new Path2D();
  walls.rect(0, 0, side, side); walls.addPath(floor);
  w.fillStyle = STONE_TOP; w.fill(walls, 'evenodd');
  w.save();
  w.clip(walls, 'evenodd');
  w.strokeStyle = STONE_RIM; w.lineWidth = 2 * RIM_PX; w.lineJoin = 'round'; w.stroke(floor);
  w.restore();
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

// opts.avoid: screen boxes (HUD panels, minimap) that name tags must stay off
export function drawWorld(g: CanvasRenderingContext2D, c: Cam, run: Run, t: number, opts: { circles?: boolean; labels?: boolean; fan?: boolean; pulse?: number; runner?: [number, number]; avoid?: Box[] } = {}) {
  const s = H / c.span;
  const L = run.L;
  const circles = opts.circles !== false, labels = opts.labels !== false;
  // goal
  const [gx, gy] = toScreen(c, L.goal[0], L.goal[1]);
  const pulse = 0.5 + 0.5 * Math.sin((opts.pulse ?? t) * 4);
  g.strokeStyle = COL.goal; g.lineWidth = 4;
  g.globalAlpha = 0.5 + 0.5 * pulse;
  g.beginPath(); g.arc(gx, gy, GOALR * s, 0, Math.PI * 2); g.stroke();
  g.globalAlpha = 0.25 * pulse; g.lineWidth = 2;
  g.beginPath(); g.arc(gx, gy, GOALR * s * (1.4 + pulse * 0.5), 0, Math.PI * 2); g.stroke();
  g.globalAlpha = 1;
  // enemy towers and sight
  if (circles) {
    g.globalCompositeOperation = 'lighter';
    for (const w of run.enemyTowersAt(t)) {
      const [x, y] = toScreen(c, w.x, w.y);
      const gr = g.createRadialGradient(x, y, RT * s * 0.2, x, y, RT * s);
      gr.addColorStop(0, 'rgba(255,74,92,0.02)'); gr.addColorStop(0.85, 'rgba(255,74,92,0.10)'); gr.addColorStop(1, 'rgba(255,74,92,0.22)');
      g.fillStyle = gr; g.beginPath(); g.arc(x, y, RT * s, 0, Math.PI * 2); g.fill();
    }
    for (const e of run.enemies) {
      if (!e.tr.isAlive(t)) continue;
      const [ex, ey] = e.tr.at(t); if (Number.isNaN(ex)) continue;
      const [x, y] = toScreen(c, ex, ey);
      const gr = g.createRadialGradient(x, y, RC * s * 0.15, x, y, RC * s);
      gr.addColorStop(0, 'rgba(255,74,92,0.03)'); gr.addColorStop(0.8, 'rgba(255,74,92,0.13)'); gr.addColorStop(1, 'rgba(255,74,92,0.30)');
      g.fillStyle = gr; g.beginPath(); g.arc(x, y, RC * s, 0, Math.PI * 2); g.fill();
    }
    g.globalCompositeOperation = 'source-over';
    const runner = opts.runner ? toScreen(c, opts.runner[0], opts.runner[1]) : null;
    for (const w of run.enemyTowersAt(t)) {
      const [x, y] = toScreen(c, w.x, w.y);
      sightRing(g, x, y, RT * s, runner);
    }
    for (const e of run.enemies) {
      if (!e.tr.isAlive(t)) continue;
      const [ex, ey] = e.tr.at(t); if (Number.isNaN(ex)) continue;
      const [x, y] = toScreen(c, ex, ey);
      g.strokeStyle = 'rgba(255,90,105,0.75)'; g.lineWidth = 2;
      g.beginPath(); g.arc(x, y, RC * s, 0, Math.PI * 2); g.stroke();
      sightRing(g, x, y, RC * s, runner);
    }
  }
  for (const w of run.towers) {
    if (w.falls !== null && w.falls <= t) continue;
    const [x, y] = toScreen(c, w.x, w.y);
    g.fillStyle = w.team === 'enemy' ? COL.enemy : COL.ally;
    g.save(); g.translate(x, y); g.rotate(Math.PI / 4); g.fillRect(-7, -7, 14, 14); g.restore();
  }
  // players
  const r = Math.max(7, 120 * s);
  const tags: { s: string; x: number; y: number }[] = [];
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
    if (labels) tags.push({ s: p.name + (p.fan ? ' (real)' : ''), x, y });
  }
  const goal = { x: gx, y: gy, top: gy - GOALR * s, bottom: gy + GOALR * s };
  drawLabels(g, s, L, goal, opts.runner ? toScreen(c, opts.runner[0], opts.runner[1]) : null, tags, opts.avoid ?? []);
}

// The slab view's labels on the 2D canvas over it: the goal's name and the name tags, each at its point on the slab
// (project: map point and height to 1920x1080 screen; s: screen pixels per map unit at the camera's target).
export type Project = (x: number, y: number, z?: number) => [number, number];
// runner: the light (map units) whose "YOU" drawSlabYou draws, or null when there is none
export function drawSlabLabels(g: CanvasRenderingContext2D, project: Project, s: number, run: Run, t: number, tagZ: number, avoid: Box[], runner: [number, number] | null) {
  const L = run.L;
  const [gx, gy] = project(L.goal[0], L.goal[1]);
  const goal = { x: gx, y: gy, top: project(L.goal[0], L.goal[1] + GOALR)[1], bottom: project(L.goal[0], L.goal[1] - GOALR)[1] };
  const tags: { s: string; x: number; y: number }[] = [];
  for (const p of [...run.allies, ...run.enemies.map(e => ({ ...e, fan: false }))]) {
    if (!p.tr.isAlive(t)) continue;
    const [px, py] = p.tr.at(t); if (Number.isNaN(px)) continue;
    const [x, y] = project(px, py, tagZ);
    tags.push({ s: p.name + (p.fan ? ' (real)' : ''), x, y });
  }
  drawLabels(g, s, L, goal, runner ? project(runner[0], runner[1]) : null, tags, avoid);
}
// "YOU" under the runner's light on the slab
export function drawSlabYou(g: CanvasRenderingContext2D, project: Project, s: number, x: number, y: number) {
  const [sx, sy] = project(x, y);
  drawYou(g, sx, sy, s);
}

// The words over the actors, both views (labels.ts places them). "YOU" keeps its spot under the light (light: the
// runner on screen; drawFan or drawSlabYou draws it), then the goal's name (goal: its centre and the top and bottom
// of its ring on screen), then the name tags on free sides, never on `avoid` (HUD panels, the minimap).
type GoalOnScreen = { x: number; y: number; top: number; bottom: number };
function drawLabels(g: CanvasRenderingContext2D, s: number, L: LevelData, goal: GoalOnScreen, light: [number, number] | null, tags: { s: string; x: number; y: number }[], avoid: Box[]) {
  const taken = [...avoid];
  const you = light ? youSpot(g, light[0], light[1], s) : null;
  if (you) taken.push(you.box);
  const gs = goalFont(s);
  g.font = `700 ${gs}px ${FONT.ui}`;
  const name = goalLabel(L);
  const gp = placeGoal(name, goal.x, goal.y, goal.top, goal.bottom, g.measureText(name).width, gs, taken, screen);
  if (gp) { taken.push(gp.box); g.fillStyle = COL.goal; g.textAlign = 'left'; g.fillText(gp.s, gp.x, gp.y); }
  const fs = Math.max(15, 22 * s / 0.135);
  g.font = `600 ${fs}px ${FONT.ui}`;
  const placed = placeTags(tags.map(t => ({ ...t, w: g.measureText(t.s).width })), Math.max(7, 120 * s), fs, taken, screen);
  placed.forEach(p => nameTag(g, p));
  g.textAlign = 'center';
  drawnWords = [...(you ? [you] : []), ...(gp ? [gp] : []), ...placed];
}
const goalFont = (s: number) => Math.max(18, 26 * s / 0.135);
function nameTag(g: CanvasRenderingContext2D, p: Placed) {
  g.lineJoin = 'round'; g.lineWidth = 4; g.strokeStyle = 'rgba(3,6,12,0.85)'; g.textAlign = 'left';
  g.strokeText(p.s, p.x, p.y); g.fillStyle = 'rgba(240,246,255,0.92)'; g.fillText(p.s, p.x, p.y);
}
// "YOU" under the light at (sx, sy) on screen: its font is set, its spot is kept inside the screen
function youSpot(g: CanvasRenderingContext2D, sx: number, sy: number, s: number) {
  const fs = Math.max(16, 24 * s / 0.135);
  g.font = `800 ${fs}px ${FONT.ui}`;
  return placeYou(sx, sy, sy + Math.max(10, 150 * s) * 2.6 + 14, g.measureText('YOU').width, fs, screen);
}
function drawYou(g: CanvasRenderingContext2D, sx: number, sy: number, s: number) {
  const p = youSpot(g, sx, sy, s);
  if (!p) return;
  g.fillStyle = COL.gold; g.textAlign = 'left';
  g.fillText(p.s, p.x, p.y);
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

export function drawFan(g: CanvasRenderingContext2D, c: Cam, run: Run, x: number, y: number, t: number) {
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
  const flick = 1 + 0.08 * Math.sin(t * 23) + 0.05 * Math.sin(t * 37);
  g.globalCompositeOperation = 'lighter';
  const gr = g.createRadialGradient(sx, sy, 0, sx, sy, rr * 4.5 * flick);
  gr.addColorStop(0, 'rgba(255,244,194,0.95)'); gr.addColorStop(0.18, 'rgba(255,214,102,0.55)'); gr.addColorStop(1, 'rgba(255,170,40,0)');
  g.fillStyle = gr; g.beginPath(); g.arc(sx, sy, rr * 4.5 * flick, 0, Math.PI * 2); g.fill();
  g.globalCompositeOperation = 'source-over';
  g.fillStyle = '#ffffff'; g.beginPath(); g.arc(sx, sy, rr * 0.55, 0, Math.PI * 2); g.fill();
  drawYou(g, sx, sy, s);
}

export function vignette(g: CanvasRenderingContext2D, danger: number, strength = 1) {
  // danger 0..1: red edge glow when an enemy's sight is close; strength 0..1 scales the whole edge (light at level start)
  const gr = g.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, H * 0.95);
  gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, `rgba(${Math.round(40 + 200 * danger)},10,20,${((0.55 + 0.35 * danger) * strength).toFixed(3)})`);
  g.fillStyle = gr; g.fillRect(0, 0, W, H);
}

// the goal off the screen: a gold arrow at (x, y) pointing along angle, its name just inside it
const ARROW_LEN = 46, ARROW_W = 30, ARROW_LABEL = 30;
export function drawGoalArrow(g: CanvasRenderingContext2D, x: number, y: number, angle: number, label: string) {
  const ux = Math.cos(angle), uy = Math.sin(angle);
  g.beginPath();
  g.moveTo(x + ux * ARROW_LEN / 2, y + uy * ARROW_LEN / 2);
  g.lineTo(x - ux * ARROW_LEN / 2 - uy * ARROW_W / 2, y - uy * ARROW_LEN / 2 + ux * ARROW_W / 2);
  g.lineTo(x - ux * ARROW_LEN / 4, y - uy * ARROW_LEN / 4);
  g.lineTo(x - ux * ARROW_LEN / 2 + uy * ARROW_W / 2, y - uy * ARROW_LEN / 2 - ux * ARROW_W / 2);
  g.closePath();
  g.lineJoin = 'round'; g.lineWidth = 6; g.strokeStyle = 'rgba(3,6,12,0.85)'; g.stroke();
  g.fillStyle = COL.gold; g.fill();
  g.font = `800 ${ARROW_LABEL}px ${FONT.ui}`;
  const w = g.measureText(label).width;
  // inward from the arrow, far enough along the way back that the whole name clears it
  const back = ARROW_LEN / 2 + 14 + Math.abs(ux) * w / 2 + Math.abs(uy) * ARROW_LABEL / 2;
  const lx = x - ux * back, ly = y - uy * back + ARROW_LABEL / 3;
  g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  g.lineWidth = 5; g.strokeText(label, lx, ly);
  g.fillText(label, lx, ly);
}

// the minimap's panel: the map, and under it the legend for the red
const LEGEND_H = 104;
export function minimapBox(x0: number, y0: number, size: number): Box { return [x0 - 6, y0 - 6, x0 + size + 6, y0 + size + LEGEND_H]; }
export function minimap(g: CanvasRenderingContext2D, run: Run, t: number, fx: number, fy: number, x0: number, y0: number, size: number) {
  const [bx0, by0, bx1, by1] = minimapBox(x0, y0, size);
  g.fillStyle = 'rgba(3,6,12,0.86)'; g.fillRect(bx0, by0, bx1 - bx0, by1 - by0);
  g.strokeStyle = 'rgba(160,190,255,0.35)'; g.lineWidth = 1.5; g.strokeRect(bx0, by0, bx1 - bx0, by1 - by0);
  const art = mapArt();
  if (art) { g.globalAlpha = 0.85; g.drawImage(art, x0, y0, size, size); g.globalAlpha = 1; }
  legend(g, x0, y0 + size, size);
  const m = (x: number, y: number): [number, number] => [x0 + x / MAPN * size, y0 + (1 - y / MAPN) * size];
  const [gx, gy] = m(run.L.goal[0], run.L.goal[1]);
  g.strokeStyle = COL.goal; g.lineWidth = 3; g.beginPath(); g.arc(gx, gy, 9, 0, Math.PI * 2); g.stroke();
  for (const e of run.enemies) { if (!e.tr.isAlive(t)) continue; const [a, b] = e.tr.at(t); if (Number.isNaN(a)) continue; const [x, y] = m(a, b); g.fillStyle = COL.enemy; g.beginPath(); g.arc(x, y, 5, 0, Math.PI * 2); g.fill(); }
  for (const e of run.allies) { if (!e.tr.isAlive(t)) continue; const [a, b] = e.tr.at(t); if (Number.isNaN(a)) continue; const [x, y] = m(a, b); g.fillStyle = COL.ally; g.beginPath(); g.arc(x, y, 4, 0, Math.PI * 2); g.fill(); }
  const [x, y] = m(fx, fy); g.fillStyle = COL.gold; g.beginPath(); g.arc(x, y, 6, 0, Math.PI * 2); g.fill();
}
// what the red means, large and bright enough to read from two metres; long lines squeeze to the panel width
function legend(g: CanvasRenderingContext2D, x: number, y: number, w: number) {
  g.fillStyle = COL.enemy; g.beginPath(); g.arc(x + 10, y + 28, 9, 0, Math.PI * 2); g.fill();
  g.textAlign = 'left'; g.textBaseline = 'alphabetic';
  g.font = `800 24px ${FONT.ui}`; g.fillStyle = COL.text; g.fillText('Red = in sight', x + 28, y + 37, w - 28);
  g.font = `600 20px ${FONT.ui}`; g.fillStyle = 'rgba(225,235,255,0.82)';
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
