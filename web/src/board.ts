// The second-monitor board (/board): today's top 10 at 1920x1080, readable from five metres.
// Live from the server's Server-Sent Events; with no server it shows this device's board, updated by the game window
// on the same machine through a BroadcastChannel, so a laptop with two screens works with the Wi-Fi off.
// On load it also sends again the runs this device signed today that the server lost (scores.ts resendLost).
// While the game window plays a level, the live chase (live.ts, livemap.ts) shows beside the board: from the game in this
// browser over a BroadcastChannel, and from a game anywhere through the server's event stream (event "live", Task 35.4).
import { W, H, COL, FONT, text, panel, type Box } from './render';
import { Entry, CHANNEL, localBoard, resendLost } from './scores';
import { cacheForOffline } from './offline';
import { LIVE_CHANNEL, LiveView } from './live';
import { justSigned } from './rows';
import { drawLive, loadLiveMap, liveMapReady, liveBox, liveVerdict, LIVE_BOARD_X } from './livemap';

type Source = 'server' | 'local';

const cv = document.getElementById('c') as HTMLCanvasElement;
const g = cv.getContext('2d')!;
const SHOWN = 10;
const NEW_S = 8;              // the run just signed glows this long after it is first drawn
const NEW_MS = 120000;        // and stays gold this long after it was signed, as on the game's TODAY'S BOARD
const SLIDE_S = 0.7;
const RETRY_MS = 3000;
const LOCAL_POLL_MS = 5000;   // the local board also changes day at midnight
const ROW_Y = 318, ROW_H = 66;

let rows: Entry[] = [];
let source: Source | null = null;
let live = false;
// the run just signed (Task 35.2): told by its time, not by arriving while the board watched, so a board opened or
// brought to the front after the sign highlights it too; since: the frame it was first drawn (null: not drawn yet)
let fresh: { key: string; since: number | null } | null = null;
// the server's clock at its last push, and performance.now() then: rows are stamped on the server's clock
let serverClock: { at: number; local: number } | null = null;

const key = (e: Entry) => `${e.initials} ${e.score} ${e.at ?? ''}`;

function show(list: Entry[], from: Source) {
  rows = list.slice(0, SHOWN); source = from;
  markFresh();
}
function rowsClock() {
  return source === 'server' && serverClock ? serverClock.at + performance.now() - serverClock.local : Date.now();
}
function markFresh() {
  const row = justSigned(rows, rowsClock(), NEW_MS);
  const k = row ? key(row) : null;
  if (k !== (fresh?.key ?? null)) fresh = k ? { key: k, since: null } : null;
}
function fromServer(board: { scores: Entry[]; now?: number }) {
  serverClock = typeof board.now === 'number' ? { at: board.now, local: performance.now() } : null;
  live = true;
  show(board.scores, 'server');
}
function showLocal() { if (!live) show(localBoard(), 'local'); }

function connect() {
  const es = new EventSource('api/scores/stream');
  es.onmessage = m => fromServer(JSON.parse(m.data));
  es.addEventListener('live', m => hearLive(JSON.parse((m as MessageEvent).data)));
  es.onerror = () => { es.close(); live = false; showLocal(); window.setTimeout(connect, RETRY_MS); };
}
function listenLocal() {
  if (typeof BroadcastChannel !== 'undefined') {
    new BroadcastChannel(CHANNEL).onmessage = e => { if (!live && Array.isArray(e.data)) show(e.data, 'local'); };
  }
  window.setInterval(showLocal, LOCAL_POLL_MS);
}
let chase = new LiveView();
// test builds: the one game this board takes (__board.follow), as the Playwright workers' games share one server
let following: string | null = null;
function listenLive() {
  if (typeof BroadcastChannel === 'undefined') return;
  new BroadcastChannel(LIVE_CHANNEL).onmessage = e => hearLive(e.data);
}
function hearLive(m: unknown) {
  if (following !== null && (m as { src?: unknown } | null)?.src !== following) return;
  chase.take(m, performance.now());
  const r = chase.current(performance.now());
  if (r) loadLiveMap(r.data);
}

// ---------- drawing ----------
// the board's centre: the middle of the screen, or the left half while the chase shows
let cx = W / 2;
function draw(now: number) {
  g.setTransform(cv.width / W, 0, 0, cv.height / H, 0, 0);
  g.fillStyle = COL.bg; g.fillRect(0, 0, W, H);
  const run = chase.current(now);
  cx = boardX(now);
  markFresh();
  if (fresh && fresh.since === null) fresh.since = now;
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
// the run just signed slides in and glows when first drawn, then stays gold with a steady glow; no sound
function drawRow(e: Entry, i: number, now: number) {
  const y = ROW_Y + i * ROW_H;
  const isNew = fresh?.key === key(e);
  const age = isNew ? (now - (fresh?.since ?? now)) / 1000 : Infinity;
  const slide = isNew ? 1 - easeOut(Math.min(1, age / SLIDE_S)) : 0;
  const x = slide * 700;
  if (isNew) {
    const glow = age < NEW_S ? 0.16 + 0.1 * Math.sin(age * 5) : 0.12;
    g.fillStyle = `rgba(255,214,102,${glow.toFixed(3)})`;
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
    follow: (src: string) => { following = src; chase = new LiveView(); },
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
