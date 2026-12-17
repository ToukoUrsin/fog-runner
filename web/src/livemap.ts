// The second monitor's live chase (Task 28.5, live.ts): the whole map in a square beside today's board, with the run
// the game window is playing: the goal ring, the sights of the towers and the enemies, the runner's trail and light,
// the level, the goal or the verdict, and the real game's clock. Readable from five metres, like the board.
import { MAPN, ASSIST_POINTS } from './engine';
import { LiveRun } from './live';
import { W, COL, FONT, text, drawMapSquare, drawPing, drawAssist, setMap, setWalls, ringRadius, ASSIST_SHOW_S, type Box } from './render';
import { PING_UNITS, PING_WORD, pingPulse, assistTitle, assistWho, type HeldPing } from './pings';

export const LIVE_MAP = { x: 1030, y: 180, size: 850 };   // the map's square (1920x1080 canvas units)
export const LIVE_BOARD_X = 500;                          // the board's centre while the chase shows beside it
const SIGHT_FILL = 'rgba(255,42,31,0.2)', SIGHT_EDGE = 'rgba(255,42,31,0.75)';
const RUNNER_HALO = 34;   // the runner's light on the square; a ping never draws inside it (Task 46.3)

// the map art and the walls, once, from the data folder the game plays from
let loadingMap: Promise<void> | null = null;
let mapReady = false;
export function liveMapReady() { return mapReady; }
export function loadLiveMap(data: string) {
  loadingMap ??= fetchMap(data).catch(() => { loadingMap = null; });
}
async function fetchMap(data: string) {
  const [wb, img] = await Promise.all([fetch(`${data}walk.bin`).then(r => r.arrayBuffer()), mapImage(data)]);
  setWalls(new Uint8Array(wb));
  setMap(img);
  mapReady = true;
}
async function mapImage(data: string) {
  const img = new Image(); img.src = `${data}map.webp`;
  await img.decode().catch(() => { img.src = `${data}map.png`; return img.decode(); });
  return img;
}

// the chase with the line's pings on it (Task 39.1): pings as /board and /call hold them, drawn at local time now
export function drawLive(g: CanvasRenderingContext2D, r: LiveRun, pings: HeldPing[] = [], now = 0) {
  drawLiveMap(g, r, pings, now);
  drawHeader(g, r);
}
// the map square alone, in LIVE_MAP's canvas units: /call scales it onto the phone's canvas (Task 39.1)
export function drawLiveMap(g: CanvasRenderingContext2D, r: LiveRun, pings: HeldPing[], now: number) {
  const { x: x0, y: y0, size } = LIVE_MAP;
  g.fillStyle = 'rgba(3,6,12,0.9)'; g.fillRect(x0 - 8, y0 - 8, size + 16, size + 16);
  drawMapSquare(g, x0, y0, size);
  g.strokeStyle = 'rgba(160,190,255,0.35)'; g.lineWidth = 2; g.strokeRect(x0 - 8, y0 - 8, size + 16, size + 16);
  g.save();
  g.beginPath(); g.rect(x0, y0, size, size); g.clip();
  drawSights(g, r);
  drawMarked(g, r.tails ?? []);   // isLiveRun checks a message loosely: one without tails has none
  drawGoal(g, r);
  drawTrail(g, r.trail);
  for (const a of r.allies) dot(g, a.x, a.y, 7, COL.ally);
  for (const e of r.enemies) dot(g, e.x, e.y, 9, COL.enemy);
  drawRunner(g, r);
  const keepOff: [number, number, number] = [...at(r.runner[0], r.runner[1]), RUNNER_HALO];
  for (const p of pings) {
    const [sx, sy] = at(p.x, p.y);
    drawPing(g, sx, sy, Math.max(30, scale(PING_UNITS)), PING_WORD, pingPulse(now - p.at), keepOff);
  }
  g.restore();
  const a = liveAssist(r);
  if (a) drawAssist(g, a.title, a.who, a.age, x0 + size / 2, y0 + 90, 0.8);
}
// Task 61.2: the level's last line assist while it shows (ASSIST_SHOW_S of the level clock), else null
export function liveAssist(r: LiveRun): { title: string; who: string; age: number } | null {
  const a = r.assist, age = a ? r.t - a.t : -1;
  if (!a || age < 0 || age >= ASSIST_SHOW_S) return null;
  return { title: assistTitle(ASSIST_POINTS), who: assistWho(a.phones, a.name), age };
}
// the run's line assists so far, in the header (null: none yet)
export const liveAssists = (r: LiveRun): string | null => (r.assists ? `LINE ASSISTS ${r.assists}` : null);

// map units to the square (y up on the map, down on the screen)
function at(x: number, y: number): [number, number] {
  const { x: x0, y: y0, size } = LIVE_MAP;
  return [x0 + x / MAPN * size, y0 + (1 - y / MAPN) * size];
}
// a point of the square back to map units (null: off the square)
export function fromLiveMap(sx: number, sy: number): [number, number] | null {
  const { x: x0, y: y0, size } = LIVE_MAP;
  const fx = (sx - x0) / size, fy = (sy - y0) / size;
  return fx >= 0 && fx <= 1 && fy >= 0 && fy <= 1 ? [Math.round(fx * MAPN), Math.round((1 - fy) * MAPN)] : null;
}
const scale = (d: number) => d / MAPN * LIVE_MAP.size;
// the goal ring on the square: a LIVE_GOAL_LINE wide stroke whose outer edge is the goal radius (Task 50.3)
export const LIVE_GOAL_LINE = 4;
export const liveGoalRadius = (goalR: number) => ringRadius(scale(goalR), LIVE_GOAL_LINE);

function drawSights(g: CanvasRenderingContext2D, r: LiveRun) {
  g.fillStyle = SIGHT_FILL; g.strokeStyle = SIGHT_EDGE; g.lineWidth = 2;
  for (const [x, y] of r.towers) circle(g, x, y, r.towerR);
  for (const e of r.enemies) circle(g, e.x, e.y, r.sightR);
}
function circle(g: CanvasRenderingContext2D, x: number, y: number, rad: number) {
  const [sx, sy] = at(x, y);
  g.beginPath(); g.arc(sx, sy, scale(rad), 0, Math.PI * 2); g.fill(); g.stroke();
}
// Task 46.3: the path ahead of each enemy the line pinged, as the game's tail draws it: bright, fading to its end
function drawMarked(g: CanvasRenderingContext2D, tails: [number, number][][]) {
  g.lineWidth = 6; g.lineCap = 'round';
  for (const pts of tails) {
    for (let i = 1; i < pts.length; i++) {
      g.strokeStyle = `rgba(255,120,90,${(1 - i / pts.length).toFixed(3)})`;
      const [ax, ay] = at(pts[i - 1][0], pts[i - 1][1]), [bx, by] = at(pts[i][0], pts[i][1]);
      g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.stroke();
    }
  }
}
function drawGoal(g: CanvasRenderingContext2D, r: LiveRun) {
  const [gx, gy] = at(r.goal[0], r.goal[1]);
  g.strokeStyle = COL.goal; g.lineWidth = LIVE_GOAL_LINE;
  g.beginPath(); g.arc(gx, gy, liveGoalRadius(r.goalR), 0, Math.PI * 2); g.stroke();
}
function drawTrail(g: CanvasRenderingContext2D, trail: [number, number][]) {
  if (trail.length < 2) return;
  g.strokeStyle = 'rgba(255,214,102,0.8)'; g.lineWidth = 4; g.lineCap = 'round'; g.lineJoin = 'round';
  g.beginPath();
  trail.forEach(([x, y], i) => { const [sx, sy] = at(x, y); if (i) g.lineTo(sx, sy); else g.moveTo(sx, sy); });
  g.stroke();
}
function drawRunner(g: CanvasRenderingContext2D, r: LiveRun) {
  const [sx, sy] = at(r.runner[0], r.runner[1]);
  const halo = g.createRadialGradient(sx, sy, 0, sx, sy, RUNNER_HALO);
  halo.addColorStop(0, 'rgba(255,230,200,0.95)'); halo.addColorStop(0.3, COL.fanGlow + '0.6)'); halo.addColorStop(1, COL.fanGlow + '0)');
  g.fillStyle = halo; g.beginPath(); g.arc(sx, sy, RUNNER_HALO, 0, Math.PI * 2); g.fill();
  dot(g, r.runner[0], r.runner[1], 10, COL.gold);
}
function dot(g: CanvasRenderingContext2D, x: number, y: number, rad: number, color: string) {
  const [sx, sy] = at(x, y);
  g.fillStyle = color; g.beginPath(); g.arc(sx, sy, rad, 0, Math.PI * 2); g.fill();
  g.strokeStyle = 'rgba(3,6,12,0.85)'; g.lineWidth = 2; g.stroke();
}

// above the map: LIVE and the level, then the goal (or the verdict once the level ended) and the game's clock
function drawHeader(g: CanvasRenderingContext2D, r: LiveRun) {
  const { x: x0, size } = LIVE_MAP;
  text(g, `LIVE CHASE   LEVEL ${r.level + 1}/${r.levels}`, x0, 96, 44, COL.text, 800);
  const assists = liveAssists(r);
  if (assists) text(g, assists, x0 + size, 96, 36, COL.gold, 800, 'right');
  const [line, color] = liveVerdict(r);
  text(g, line, x0, 156, 36, color, 800);
  text(g, r.clock, x0 + size, 156, 44, COL.text, 500, 'right', FONT.mono);
}
export function liveVerdict(r: LiveRun): [string, string] {
  if (r.outcome === 'reached') return ['MADE IT', COL.goal];
  if (r.outcome === 'caught') return [`SEEN BY ${(r.by ?? '').toUpperCase()}`.trim(), COL.enemy];
  if (r.outcome === 'time') return ["TIME'S UP", COL.gold];
  return [`Reach the ${r.goalName} unseen`, COL.goal];
}
// the square the chase covers on the screen, its header included (the board keeps clear of it)
export const liveBox = (): Box => [LIVE_MAP.x - 8, 50, Math.min(W, LIVE_MAP.x + LIVE_MAP.size + 8), LIVE_MAP.y + LIVE_MAP.size + 8];
