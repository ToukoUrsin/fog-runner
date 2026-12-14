// The second-monitor board (/board): today's top 10 at 1920x1080, readable from five metres.
// Live from the server's Server-Sent Events; with no server it shows this device's board, updated by the game window
// on the same machine through a BroadcastChannel, so a laptop with two screens works with the Wi-Fi off.
// On load it also sends again the runs this device signed today that the server lost (scores.ts resendLost).
// While the game window plays a level, the live chase (live.ts, livemap.ts) shows beside the board: from the game in this
// browser over a BroadcastChannel, and from a game anywhere through the server's event stream (event "live", Task 35.4).
// Task 36: with the chase, while the server is live, a QR code and the short address of /call let the line call the
// level, with the split from the event stream (event "calls") and after the level how many called it; the board moves
// down below them. Task 39.2: the QR code opens /call?b=CODE for the booth code of the game in the chase (the booth
// server's own code, or the one the hosted server gave that game), printed small under it; the split shown is that code's.
// Task 39.1: the line's pings of that code (event "pings") ring on the chase while its level plays.
// Task 41.4: the board and its QR code belong to one game: the game window in this browser once it sends (its live src),
// else the game holding the code the board was given (/board?b=CODE, typed, or the booth server's own at localhost).
// With neither, while the server is live, the board shows no chase and asks for the code on the game's intro card.
import { W, H, COL, FONT, text, panel, type Box } from './render';
import { Entry, CHANNEL, localBoard, resendLost } from './scores';
import { cacheForOffline } from './offline';
import { LIVE_CHANNEL, LiveView, type LiveRun } from './live';
import { freshRow } from './rows';
import { drawLive, loadLiveMap, liveMapReady, liveBox, liveVerdict, LIVE_BOARD_X } from './livemap';
import { qrCode, QR_QUIET, type QR } from './qr';
import type { Split } from './calls';
import { asSplit, boardCode, boardLine, callAddress, isLoopbackHost, liveCode, shortAddress, showsLive, splitFor, wantedCode, type Where } from './line';
import { CODE_LENGTH, CODE_LETTERS, boothCodeFrom } from './pairing';
import { asPingView, keepPings, type HeldPing } from './pings';

type Source = 'server' | 'local';

const cv = document.getElementById('c') as HTMLCanvasElement;
const g = cv.getContext('2d')!;
const SHOWN = 10;
const NEW_S = 8;              // the run just signed glows this long after it is first drawn
const NEW_MS = 120000;        // and stays gold this long after it was signed, as on the game's TODAY'S BOARD
const SLIDE_S = 0.7;
const RETRY_MS = 3000;
const LOCAL_POLL_MS = 5000;   // the local board also changes day at midnight
const WHERE_EVERY_MS = 15000; // at localhost: the laptop may join the venue's Wi-Fi after /board opened

// the board alone or beside the chase, and the board below the line's panel (smaller rows, no date and no last line)
interface Layout { title: number; titleSize: number; date: boolean; rowY: number; rowH: number; font: number; foot: boolean }
const ROOMY: Layout = { title: 150, titleSize: 100, date: true, rowY: 318, rowH: 66, font: 56, foot: true };
const UNDER_LINE: Layout = { title: 384, titleSize: 64, date: false, rowY: 470, rowH: 58, font: 50, foot: false };
// the line's panel over the board: the QR code at its left with the booth code under it, the words to the right of it
const LINE = { x: 20, y: 14, w: 980, h: 290, qr: 230, textX: 316 };
const MAX_SPLITS = 256;   // the hosted server sends every game's split; the oldest are dropped

let rows: Entry[] = [];
let source: Source | null = null;
let live = false;
// the run just signed (Task 35.2): told by its time, not by arriving while the board watched, so a board opened or
// brought to the front after the sign highlights it too; since: the frame it was first drawn (null: not drawn yet)
let fresh: { key: string; since: number | null } | null = null;
// the runs this device signed today (Task 37): a board beside its game highlights that game's run, not another
// booth's signed after it; read again with each board
let mine: Entry[] = [];
// the server's clock at its last push, and performance.now() then: rows are stamped on the server's clock
let serverClock: { at: number; local: number } | null = null;
// the line (Task 36): the level being called per booth code, from the server; what api/where said (at localhost);
// the code the server put on the followed game's live messages; the /call address phones scan and its QR code
const splits = new Map<string, Split>();
let where: Where | null = null;
let chaseCode = { src: '', code: '' };
let callUrl: string | null = null;
let callQr: QR | null = null;
// the line's pings (Task 39.1) of the booth code they came under
let pings: { code: string; held: HeldPing[] } = { code: '', held: [] };
// the one game shown (Task 41.4): the game window in this browser (or a test's __board.follow), else the code given;
// typed: the code's letters so far while the board asks; stale: the last code given is on no game now
let gameSrc: string | null = null;
let asked = boothCodeFrom(new URLSearchParams(window.location.search).get('b'));
let typed = '';
let stale = false;

const key = (e: Entry) => `${e.initials} ${e.score} ${e.at ?? ''}`;

function show(list: Entry[], from: Source) {
  rows = list.slice(0, SHOWN); source = from;
  mine = localBoard();
  markFresh();
}
function rowsClock() {
  return source === 'server' && serverClock ? serverClock.at + performance.now() - serverClock.local : Date.now();
}
function markFresh() {
  const row = freshRow(rows, mine, rowsClock(), Date.now(), NEW_MS);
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
  es.addEventListener('calls', m => keepSplit(asSplit(JSON.parse((m as MessageEvent).data))));
  es.addEventListener('pings', m => hearPings(JSON.parse((m as MessageEvent).data)));
  es.onerror = () => { es.close(); live = false; splits.clear(); showLocal(); window.setTimeout(connect, RETRY_MS); };
}
function keepSplit(s: Split | null) {
  if (!s) return;
  splits.delete(s.b); splits.set(s.b, s);
  if (splits.size > MAX_SPLITS) splits.delete(splits.keys().next().value!);
}
// only the chase's booth code's pings are kept: the hosted server sends every game's
function hearPings(m: { b?: unknown }) {
  const b = code();
  if (!b || m?.b !== b) return;
  pings = { code: b, held: keepPings(pings.code === b ? pings.held : [], asPingView(m).pings, performance.now()) };
}
// the pings to draw on the chase now: its code's, while its level plays
function chasePings(run: LiveRun, now: number): HeldPing[] {
  if (run.phase !== 'play' || pings.code !== code()) return [];
  return keepPings(pings.held, [], now);
}
// the booth code of the game in the chase (null: none known yet)
const code = () => boardCode(chaseCode.src === chase.source() ? chaseCode.code : null, where, asked);
const wanted = () => wantedCode(asked, where);
// the board asks for a code while the server (which hands out codes) is live and it knows no game to show
const asking = () => live && !gameSrc && !wanted();
const codeSplit = () => splits.get(code() ?? '') ?? null;
// the booth server's network address and code (api/where), asked at localhost; elsewhere /call is on this page's site
async function findWhere() {
  if (!isLoopbackHost(window.location.hostname)) return;
  where = await fetch('api/where', { cache: 'no-store' }).then(r => (r.ok ? r.json() : null)).catch(() => null);
  window.setTimeout(findWhere, WHERE_EVERY_MS);
}
// the address phones reach /call at, with the chase's code: worked out each frame, its QR code only when it changes
function setCallAddress(url: string | null) {
  if (url === callUrl) return;
  callUrl = url;
  callQr = url ? qrCode(url) : null;
}
function listenLocal() {
  if (typeof BroadcastChannel !== 'undefined') {
    new BroadcastChannel(CHANNEL).onmessage = e => { if (!live && Array.isArray(e.data)) show(e.data, 'local'); };
  }
  window.setInterval(showLocal, LOCAL_POLL_MS);
}
let chase = new LiveView();
function listenLive() {
  if (typeof BroadcastChannel === 'undefined') return;
  new BroadcastChannel(LIVE_CHANNEL).onmessage = e => hearLocal(e.data);
}
// a game window in this browser: the board is its board from its first message
function hearLocal(m: unknown) {
  const src = (m as { src?: unknown } | null)?.src;
  if (typeof src === 'string' && src) gameSrc = src;
  hearLive(m);
}
function hearLive(m: unknown) {
  if (!showsLive(m, gameSrc, wanted())) return;
  chase.take(m, performance.now());
  const b = liveCode(m);
  if (b && (m as { src: string }).src === chase.source()) chaseCode = { src: chase.source(), code: b };
  const r = chase.current(performance.now());
  if (r) loadLiveMap(r.data);
}
// a code typed on the board's keyboard while it asks (letters, Backspace); four letters take it
function typeCode(e: KeyboardEvent) {
  if (!asking()) return;
  const k = e.key.toUpperCase();
  if (e.key === 'Backspace') typed = typed.slice(0, -1);
  else if (k.length === 1 && CODE_LETTERS.includes(k)) typed += k;
  else return;
  if (typed.length < CODE_LENGTH) return;
  takeCode(typed);
  typed = '';
}
// the address keeps the code, so a reload shows the same game
function takeCode(c: string) {
  asked = c; stale = false;
  window.history.replaceState(null, '', `?b=${c}`);
  checkCode(c);
}
// a code no game holds now (mistyped, or from before a restart) is dropped and the board asks again
async function checkCode(c: string) {
  const r = await fetch(`api/calls?b=${c}`, { cache: 'no-store' }).catch(() => null);
  if (r?.status === 404 && asked === c) { asked = null; stale = true; }
}

// ---------- drawing ----------
// the board's centre: the middle of the screen, or the left half while the chase shows
let cx = W / 2;
function draw(now: number) {
  g.setTransform(cv.width / W, 0, 0, cv.height / H, 0, 0);
  g.fillStyle = COL.bg; g.fillRect(0, 0, W, H);
  const run = chase.current(now);
  const lay = layout(now);
  cx = boardX(now);
  setCallAddress(asking() ? null : callAddress(new URL(window.location.href), where, code()));
  markFresh();
  if (fresh && fresh.since === null) fresh.since = now;
  text(g, "TODAY'S BEST", cx, lay.title, lay.titleSize, COL.goal, 800, 'center');
  if (lay.date) text(g, dateLine(), cx, 218, 40, COL.dim, 600, 'center');
  text(g, live ? 'LIVE' : 'THIS DEVICE', W - 40, 56, 24, live ? COL.goal : COL.faint, 700, 'right', FONT.mono);
  panel(g, cx - 500, lay.rowY - 62, 1000, SHOWN * lay.rowH + 34, 0.6);
  if (!rows.length) text(g, 'No runs yet today', cx, lay.rowY + 4 * lay.rowH, 60, COL.dim, 700, 'center');
  rows.forEach((e, i) => drawRow(e, i, now, lay));
  if (asking()) drawAsk();
  else if (lay.foot) text(g, rows.length ? `Beat today's best: ${rows[0].score}` : 'Be the first on the board', cx, 1036, 60, COL.gold, 800, 'center');
  if (run) drawLive(g, run, chasePings(run, now), now);
  if (run && callQr && lay === UNDER_LINE) drawLine(run, callQr);
  requestAnimationFrame(draw);
}
const boardX = (now: number) => (chase.current(now) ? LIVE_BOARD_X : W / 2);
// the line's panel shows beside the chase while the server (which takes the calls) is live and phones have an address
const lineShown = (now: number) => !!chase.current(now) && live && !!callQr;
const layout = (now: number) => (lineShown(now) ? UNDER_LINE : ROOMY);
function boardBox(now: number): Box {
  const x = boardX(now), lay = layout(now);
  return [x - 500, lay.rowY - 62, x + 500, lay.rowY - 28 + SHOWN * lay.rowH];
}
const lineBox = (): Box => [LINE.x, LINE.y, LINE.x + LINE.w, LINE.y + LINE.h];

// the QR code, the short address, and the split of the level the chase shows (or how many called it, after it)
function drawLine(run: LiveRun, q: QR) {
  const tx = LINE.x + LINE.textX;
  panel(g, LINE.x, LINE.y, LINE.w, LINE.h, 0.6);
  drawQr(q, LINE.x + 14, LINE.y + 14, LINE.qr);
  const b = code();
  if (b) text(g, `CODE ${b}`, LINE.x + 14 + LINE.qr / 2, LINE.y + LINE.h - 14, 30, COL.text, 700, 'center', FONT.mono);
  text(g, 'CALL IT ON YOUR PHONE', tx, LINE.y + 78, 44, COL.gold, 800);
  text(g, shortAddress(callUrl ?? ''), tx, LINE.y + 146, 38, COL.text, 600, 'left', FONT.mono);
  const s = splitFor(codeSplit(), run);
  text(g, boardLine(s), tx, LINE.y + 222, 34, s?.outcome ? COL.goal : COL.text, 700);
}
// under the board, in place of its last line: what to type, and the letters typed so far
function drawAsk() {
  const say = stale ? 'That code is on no game now. Type the code on the game\'s intro card' : "Type the booth code on the game's intro card";
  text(g, say, cx, 1000, 40, COL.gold, 800, 'center');
  text(g, typed.padEnd(CODE_LENGTH, '_').split('').join(' '), cx, 1060, 52, COL.text, 700, 'center', FONT.mono);
}
// dark modules on white with the quiet zone, in whole canvas units a module
function drawQr(q: QR, x: number, y: number, size: number) {
  const n = q.length + 2 * QR_QUIET, m = Math.floor(size / n);
  g.fillStyle = '#ffffff'; g.fillRect(x, y, m * n, m * n);
  g.fillStyle = '#000000';
  q.forEach((row, r) => row.forEach((dark, c) => { if (dark) g.fillRect(x + (c + QR_QUIET) * m, y + (r + QR_QUIET) * m, m, m); }));
}
function dateLine() {
  return new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
}
// the run just signed slides in and glows when first drawn, then stays gold with a steady glow; no sound
function drawRow(e: Entry, i: number, now: number, lay: Layout) {
  const y = lay.rowY + i * lay.rowH;
  const isNew = fresh?.key === key(e);
  const age = isNew ? (now - (fresh?.since ?? now)) / 1000 : Infinity;
  const slide = isNew ? 1 - easeOut(Math.min(1, age / SLIDE_S)) : 0;
  const x = slide * 700;
  if (isNew) {
    const glow = age < NEW_S ? 0.16 + 0.1 * Math.sin(age * 5) : 0.12;
    g.fillStyle = `rgba(255,214,102,${glow.toFixed(3)})`;
    g.fillRect(cx - 480 + x, y - lay.rowH + 14, 960, lay.rowH - 4);
  }
  const col = isNew ? COL.gold : i === 0 ? COL.goal : COL.text;
  text(g, `${i + 1}.`, cx - 300 + x, y, lay.font, col, 600, 'right', FONT.mono);
  text(g, e.initials, cx - 250 + x, y, lay.font, col, 600, 'left', FONT.mono);
  text(g, String(e.score), cx + 300 + x, y, lay.font, col, 600, 'right', FONT.mono);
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
    // the live chase as /board holds it (null: the board alone), the messages heard so far, and the board's, the
    // chase's and the line's boxes (1920x1080 canvas units; the line's null while its panel is not shown)
    chase: () => {
      const r = chase.current(performance.now());
      return r && { id: r.id, phase: r.phase, level: r.level, clock: r.clock, t: r.t, runner: r.runner, enemies: r.enemies.length, verdict: liveVerdict(r)[0], map: liveMapReady() };
    },
    heard: () => chase.heard,
    follow: (src: string) => { gameSrc = src; chase = new LiveView(); },
    // Task 41.4: whether the board asks for a code, and the code it was given (null: none)
    asking: () => asking(), asked: () => asked,
    boxes: () => ({ board: boardBox(performance.now()), chase: liveBox(), line: lineShown(performance.now()) ? lineBox() : null }),
    // the line's panel (Task 36): shown or not, the /call address in its QR code, the words under the address, and the
    // booth code under the QR code (Task 39.2)
    line: () => {
      const r = chase.current(performance.now());
      return { shown: lineShown(performance.now()), url: callUrl, qr: callQr?.length ?? 0, words: r ? boardLine(splitFor(codeSplit(), r)) : null, code: code() };
    },
    // the line's pings ringing on the chase now (Task 39.1), in map units
    pings: () => {
      const r = chase.current(performance.now());
      return r ? chasePings(r, performance.now()).map(p => [p.x, p.y]) : [];
    },
  };
} else if (import.meta.env.PROD) {
  cacheForOffline();
}
window.addEventListener('resize', fit); fit();
window.addEventListener('keydown', typeCode);
if (asked) checkCode(asked);
showLocal();
listenLocal();
listenLive();
connect();
findWhere();
resendLost();
requestAnimationFrame(draw);
