// The second-monitor board (/board): today's top 10 at 1920x1080, readable from five metres.
// Live from the server's Server-Sent Events; with no server it shows this device's board, updated by the game window
// on the same machine through a BroadcastChannel, so a laptop with two screens works with the Wi-Fi off.
// On load it also sends again the runs this device signed today that the server lost (scores.ts resendLost).
// While the game window plays a level, the live chase (live.ts, livemap.ts) shows beside the board.
import { W, H, COL, FONT, text, panel, type Box } from './render';
import { Entry, CHANNEL, localBoard, resendLost } from './scores';
import { cacheForOffline } from './offline';
import { LIVE_CHANNEL, LiveView } from './live';
import { drawLive, loadLiveMap, liveMapReady, liveBox, liveVerdict, LIVE_BOARD_X } from './livemap';

type Source = 'server' | 'local';

const cv = document.getElementById('c') as HTMLCanvasElement;
const g = cv.getContext('2d')!;
const SHOWN = 10;
const NEW_S = 8;              // the newest entry stays highlighted this long
const SLIDE_S = 0.7;
const RETRY_MS = 3000;
const LOCAL_POLL_MS = 5000;   // the local board also changes day at midnight
const ROW_Y = 318, ROW_H = 66;

let rows: Entry[] = [];
let source: Source | null = null;
let live = false;
let fresh: { key: string; since: number } | null = null;

const key = (e: Entry) => `${e.initials} ${e.score} ${e.at ?? ''}`;
const newest = (list: Entry[]) => list.reduce((a, b) => ((b.at ?? 0) > (a.at ?? 0) ? b : a));

// a row that was not there a moment ago, from the same source, is the new one
function show(list: Entry[], from: Source) {
  const top = list.slice(0, SHOWN);
  const before = new Set(rows.map(key));
  const added = top.filter(e => !before.has(key(e)));
  if (from !== source) fresh = null;
  else if (added.length) fresh = { key: key(newest(added)), since: performance.now() };
  rows = top; source = from;
}
function showLocal() { if (!live) show(localBoard(), 'local'); }

function connect() {
  const es = new EventSource('api/scores/stream');
  es.onmessage = m => { live = true; show(JSON.parse(m.data).scores, 'server'); };
  es.onerror = () => { es.close(); live = false; showLocal(); window.setTimeout(connect, RETRY_MS); };
}
function listenLocal() {
  if (typeof BroadcastChannel !== 'undefined') {
    new BroadcastChannel(CHANNEL).onmessage = e => { if (!live && Array.isArray(e.data)) show(e.data, 'local'); };
  }
  window.setInterval(showLocal, LOCAL_POLL_MS);
}
const chase = new LiveView();
function listenLive() {
  if (typeof BroadcastChannel === 'undefined') return;
  new BroadcastChannel(LIVE_CHANNEL).onmessage = e => {
    chase.take(e.data, performance.now());
    const r = chase.current(performance.now());
    if (r) loadLiveMap(r.data);
  };
}

// ---------- drawing ----------
// the board's centre: the middle of the screen, or the left half while the chase shows
let cx = W / 2;
function draw(now: number) {
  g.setTransform(cv.width / W, 0, 0, cv.height / H, 0, 0);
  g.fillStyle = COL.bg; g.fillRect(0, 0, W, H);
  const run = chase.current(now);
  cx = boardX(now);
  text(g, "TODAY'S BEST", cx, 150, 100, COL.goal, 800, 'center');
  text(g, dateLine(), cx, 218, 40, COL.dim, 600, 'center');
  text(g, live ? 'LIVE' : 'THIS DEVICE', W - 40, 56, 24, live ? COL.goal : COL.faint, 700, 'right', FONT.mono);
  panel(g, cx - 500, ROW_Y - 62, 1000, SHOWN * ROW_H + 34, 0.6);
  if (!rows.length) text(g, 'No runs yet today', cx, ROW_Y + 4 * ROW_H, 60, COL.dim, 700, 'center');
  rows.forEach((e, i) => drawRow(e, i, now));
  text(g, rows.length ? `Beat today's best: ${rows[0].score}` : 'Be the first on the board', cx, 1036, 60, COL.gold, 800, 'center');
  if (run) drawLive(g, run);
  requestAnimationFrame(draw);
}
const boardX = (now: number) => (chase.current(now) ? LIVE_BOARD_X : W / 2);
function boardBox(now: number): Box {
  const x = boardX(now);
  return [x - 500, ROW_Y - 62, x + 500, ROW_Y - 28 + SHOWN * ROW_H];
}
function dateLine() {
  return new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
}
// the new row slides in and glows, then settles; no sound
function drawRow(e: Entry, i: number, now: number) {
  const y = ROW_Y + i * ROW_H;
  const age = fresh && fresh.key === key(e) ? (now - fresh.since) / 1000 : Infinity;
  const isNew = age < NEW_S;
  const slide = isNew ? 1 - easeOut(Math.min(1, age / SLIDE_S)) : 0;
  const x = slide * 700;
  if (isNew) {
    const fade = Math.min(1, (NEW_S - age) / 1.5);
    g.fillStyle = `rgba(255,214,102,${((0.16 + 0.1 * Math.sin(age * 5)) * fade).toFixed(3)})`;
    g.fillRect(cx - 480 + x, y - 52, 960, ROW_H - 4);
  }
  const col = isNew ? COL.gold : i === 0 ? COL.goal : COL.text;
  text(g, `${i + 1}.`, cx - 300 + x, y, 56, col, 600, 'right', FONT.mono);
  text(g, e.initials, cx - 250 + x, y, 56, col, 600, 'left', FONT.mono);
  text(g, String(e.score), cx + 300 + x, y, 56, col, 600, 'right', FONT.mono);
  if (isNew) text(g, 'NEW', cx + 460 + x, y - 6, 28, COL.gold, 800, 'right');
}
function easeOut(f: number) { return 1 - (1 - f) * (1 - f) * (1 - f); }

function fit() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const sc = Math.min(window.innerWidth / W, window.innerHeight / H);
  cv.style.width = `${W * sc}px`; cv.style.height = `${H * sc}px`;
  cv.width = Math.round(W * sc * dpr); cv.height = Math.round(H * sc * dpr);
}

if (import.meta.env.VITE_TEST === '1') {
  (window as any).__board = {
    rows: () => rows, live: () => live, fresh: () => fresh?.key ?? null,
    // the live chase as /board holds it (null: the board alone), the messages heard so far, and the board's and the
    // chase's boxes (1920x1080 canvas units)
    chase: () => {
      const r = chase.current(performance.now());
      return r && { id: r.id, phase: r.phase, level: r.level, clock: r.clock, t: r.t, runner: r.runner, enemies: r.enemies.length, verdict: liveVerdict(r)[0], map: liveMapReady() };
    },
    heard: () => chase.heard,
    boxes: () => ({ board: boardBox(performance.now()), chase: liveBox() }),
  };
} else if (import.meta.env.PROD) {
  cacheForOffline();
}
window.addEventListener('resize', fit); fit();
showLocal();
listenLocal();
listenLive();
connect();
resendLost();
requestAnimationFrame(draw);
