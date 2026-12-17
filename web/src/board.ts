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
// Task 61.5: opened cold on the hosted server (no game in this browser, no code given) it shows no chase, only today's
// board, the code to type and "SCAN TO WATCH A RUN" with the QR code of /call (which asks the phone for the code);
// a booth server's board follows the booth's one code, so its newest game (Task 59.5).
// Task 43.2: a window taller than wide (a phone upright, 390 px wide) draws a tall 1080x1920 canvas instead: the
// line's panel with a smaller QR code on top, the board under it, the chase (scaled down) under the board.
import { W, H, COL, FONT, text, panel, type Box } from './render';
import { Entry, CHANNEL, localBoard, resendLost } from './scores';
import { cacheForOffline } from './offline';
import { LIVE_CHANNEL, LiveView, type LiveRun } from './live';
import { freshRow } from './rows';
import { drawLive, loadLiveMap, liveMapReady, liveBox, liveVerdict, liveAssist, liveAssists, LIVE_BOARD_X } from './livemap';
import { qrCode, QR_QUIET, type QR } from './qr';
import type { Split } from './calls';
import { asSplit, boardCode, boardLine, callAddress, liveCode, shortAddress, showsLive, splitFor, wantedCode, type Where } from './line';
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
const WHERE_EVERY_MS = 5000;  // the laptop may join the venue's Wi-Fi after /board opened; a game may start

// the line's panel over the board: the QR code at its left with the booth code under it, the words to the right of it
interface LinePanel { x: number; y: number; w: number; h: number; qr: number; textX: number }
const LINE: LinePanel = { x: 20, y: 14, w: 980, h: 290, qr: 230, textX: 316 };
const TALL_LINE: LinePanel = { x: 40, y: 76, w: 1000, h: 300, qr: 240, textX: 300 };
// the board alone or beside the chase, and the board below the line's panel (smaller rows, no date and no last line);
// date and foot: the baselines of the date and of the last line (null: not drawn)
interface Layout { title: number; titleSize: number; date: number | null; rowY: number; rowH: number; font: number; foot: number | null; line?: LinePanel }
const ROOMY: Layout = { title: 150, titleSize: 100, date: 218, rowY: 318, rowH: 66, font: 56, foot: 1036 };
const UNDER_LINE: Layout = { title: 384, titleSize: 64, date: null, rowY: 470, rowH: 58, font: 50, foot: null, line: LINE };
const TALL_ALONE: Layout = { title: 260, titleSize: 100, date: 340, rowY: 520, rowH: 92, font: 64, foot: 1560 };
const TALL_OVER_CHASE: Layout = { title: 150, titleSize: 90, date: 218, rowY: 318, rowH: 62, font: 56, foot: 1020 };
const TALL_UNDER_LINE: Layout = { title: 440, titleSize: 64, date: null, rowY: 520, rowH: 56, font: 48, foot: null, line: TALL_LINE };
// the canvas: wide (1920x1080) or tall (1080x1920); chase: where the chase (drawn in wide units) goes, scale s then move
interface Frame { w: number; h: number; chase: { s: number; x: number; y: number } }
const WIDE: Frame = { w: W, h: H, chase: { s: 1, x: 0, y: 0 } };
const TALL: Frame = { w: 1080, h: 1920, chase: chaseAt(1080, 1100, 0.8) };
// the chase's box scaled by s, centred across a canvas w wide, its top at y
function chaseAt(w: number, y: number, s: number) {
  const [x0, y0, x1] = liveBox();
  return { s, x: (w - (x1 - x0) * s) / 2 - x0 * s, y: y - y0 * s };
}
let frame = WIDE;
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
// the booth server's network address and code (api/where); the address is used at localhost only, elsewhere /call is
// on this page's site
async function findWhere() {
  where = await fetch('api/where', { cache: 'no-store' }).then(r => (r.ok ? r.json() : null)).catch(() => null);
  findCallAddress();
  window.setTimeout(findWhere, WHERE_EVERY_MS);
}
// the address phones reach /call at, with the chase's code: worked out each frame and as soon as the code or the
// address changes (a board behind the game window draws no frames; its QR code and the code under it never disagree,
// Task 57.2), its QR code only when it changes; while the board asks, /call with no code (Task 61.5)
function findCallAddress() { setCallAddress(callAddress(new URL(window.location.href), where, asking() ? null : code())); }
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
  findCallAddress();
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
  g.setTransform(cv.width / frame.w, 0, 0, cv.height / frame.h, 0, 0);
  g.fillStyle = COL.bg; g.fillRect(0, 0, frame.w, frame.h);
  const run = chase.current(now);
  const lay = layout(now);
  cx = boardX(now);
  findCallAddress();
  markFresh();
  if (fresh && fresh.since === null) fresh.since = now;
  text(g, "TODAY'S BEST", cx, lay.title, lay.titleSize, COL.goal, 800, 'center');
  if (lay.date !== null) text(g, dateLine(), cx, lay.date, 40, COL.dim, 600, 'center');
  text(g, live ? 'LIVE' : 'THIS DEVICE', frame.w - 40, 56, 24, live ? COL.goal : COL.faint, 700, 'right', FONT.mono);
  panel(g, cx - 500, lay.rowY - 62, 1000, SHOWN * lay.rowH + 34, 0.6);
  if (!rows.length) text(g, 'No runs yet today', cx, lay.rowY + 4 * lay.rowH, 60, COL.dim, 700, 'center');
  rows.forEach((e, i) => drawRow(e, i, now, lay));
  if (asking()) drawAsk(lay);
  else if (lay.foot !== null) text(g, rows.length ? `Beat today's best: ${rows[0].score}` : 'Be the first on the board', cx, lay.foot, 60, COL.gold, 800, 'center');
  if (run) drawChase(run, now);
  if (run && callQr && lay.line) drawLine(run, callQr, lay.line);
  if (asking() && callQr) drawScan(callQr);
  requestAnimationFrame(draw);
}
// the chase, drawn in wide units, placed on the canvas by the frame
function drawChase(run: LiveRun, now: number) {
  const { s, x, y } = frame.chase;
  g.save();
  g.translate(x, y); g.scale(s, s);
  drawLive(g, run, chasePings(run, now), now);
  g.restore();
}
const boardX = (now: number) => (frame === WIDE && chase.current(now) ? LIVE_BOARD_X : frame.w / 2);
// the line's panel shows beside the chase while the server (which takes the calls) is live and phones have an address
const lineShown = (now: number) => !!chase.current(now) && live && !!callQr;
function layout(now: number): Layout {
  if (frame === WIDE) return lineShown(now) ? UNDER_LINE : ROOMY;
  if (lineShown(now)) return TALL_UNDER_LINE;
  return chase.current(now) ? TALL_OVER_CHASE : TALL_ALONE;
}
function boardBox(now: number): Box {
  const x = boardX(now), lay = layout(now);
  return [x - 500, lay.rowY - 62, x + 500, lay.rowY - 28 + SHOWN * lay.rowH];
}
const lineBox = (p: { x: number; y: number; w: number; h: number }): Box => [p.x, p.y, p.x + p.w, p.y + p.h];
// the chase's box as placed on the canvas
function chaseBox(): Box {
  const [x0, y0, x1, y1] = liveBox(), { s, x, y } = frame.chase;
  return [x + x0 * s, y + y0 * s, x + x1 * s, y + y1 * s];
}

// the QR code, the short address, and the split of the level the chase shows (or how many called it, after it)
function drawLine(run: LiveRun, q: QR, p: LinePanel) {
  const tx = p.x + p.textX;
  panel(g, p.x, p.y, p.w, p.h, 0.6);
  drawQr(q, p.x + 14, p.y + 14, p.qr);
  const b = code();
  if (b) text(g, `CODE ${b}`, p.x + 14 + p.qr / 2, p.y + p.h - 14, 30, COL.text, 700, 'center', FONT.mono);
  text(g, 'CALL IT ON YOUR PHONE', tx, p.y + 78, 44, COL.gold, 800);
  text(g, shortAddress(callUrl ?? ''), tx, p.y + 146, 38, COL.text, 600, 'left', FONT.mono);
  const s = splitFor(codeSplit(), run);
  text(g, boardLine(s), tx, p.y + 222, 34, s?.outcome ? COL.goal : COL.text, 700);
}
// Task 61.5: while the board asks, beside it (under it on the tall canvas) the QR code of /call with no code: the phone
// asks for the code on the game's intro card, then watches and calls that run
interface ScanPanel { x: number; y: number; w: number; h: number; qr: number }
const SCAN: ScanPanel = { x: 1490, y: 256, w: 400, h: 520, qr: 340 };
const TALL_SCAN: ScanPanel = { x: 40, y: 1620, w: 1000, h: 270, qr: 240 };
const scanPanel = () => (frame === WIDE ? SCAN : TALL_SCAN);
function drawScan(q: QR) {
  const p = scanPanel();
  panel(g, p.x, p.y, p.w, p.h, 0.6);
  if (frame === WIDE) {
    text(g, 'SCAN TO', p.x + p.w / 2, p.y + 66, 48, COL.gold, 800, 'center');
    text(g, 'WATCH A RUN', p.x + p.w / 2, p.y + 124, 48, COL.gold, 800, 'center');
    drawQr(q, p.x + (p.w - p.qr) / 2, p.y + 156, p.qr);
    return;
  }
  drawQr(q, p.x + 14, p.y + 14, p.qr);
  text(g, 'SCAN TO WATCH A RUN', p.x + 300, p.y + 120, 48, COL.gold, 800);
  text(g, shortAddress(callUrl ?? ''), p.x + 300, p.y + 190, 34, COL.text, 600, 'left', FONT.mono);
}
const typedLetters = () => typed.padEnd(CODE_LENGTH, '_').split('').join(' ');
// under the board, in place of its last line: what to type (on one line on the wide canvas, stacked on the tall one),
// and the letters typed so far
function drawAsk(lay: Layout) {
  const y = lay.foot ?? frame.h - 44;
  const say = stale ? ['That code is on no game now.', "Type the code on the game's intro card"] : ["Type the booth code on the game's intro card"];
  const lines = frame === WIDE ? [say.join(' ')] : say;
  lines.forEach((l, i) => text(g, l, cx, y - 36 - (lines.length - 1 - i) * 52, 40, COL.gold, 800, 'center'));
  text(g, typedLetters(), cx, y + 24, 52, COL.text, 700, 'center', FONT.mono);
}
// the QR code's square on the canvas: whole canvas units a module, the quiet zone included
function qrSide(q: QR, size: number) {
  const n = q.length + 2 * QR_QUIET;
  return Math.floor(size / n) * n;
}
// dark modules on white with the quiet zone, in whole canvas units a module
function drawQr(q: QR, x: number, y: number, size: number) {
  const side = qrSide(q, size), m = side / (q.length + 2 * QR_QUIET);
  g.fillStyle = '#ffffff'; g.fillRect(x, y, side, side);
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
  frame = window.innerWidth < window.innerHeight ? TALL : WIDE;
  const sc = Math.min(window.innerWidth / frame.w, window.innerHeight / frame.h);
  cv.style.width = `${frame.w * sc}px`; cv.style.height = `${frame.h * sc}px`;
  cv.width = Math.round(frame.w * sc * dpr); cv.height = Math.round(frame.h * sc * dpr);
}

if (import.meta.env.VITE_TEST === '1') {
  (window as any).__board = {
    rows: () => rows, live: () => live, fresh: () => fresh?.key ?? null,
    // the live chase as /board holds it (null: the board alone), the messages heard so far, and the board's, the
    // chase's and the line's boxes (canvas units; the line's null while its panel is not shown)
    chase: () => {
      const r = chase.current(performance.now());
      // tails: the real paths ahead the chase draws for the enemies the line pinged (Task 46.3)
      // assists: the run's line assists in the header, assist: the level's last one while it shows (Task 61.2)
      return r && { id: r.id, phase: r.phase, level: r.level, clock: r.clock, t: r.t, runner: r.runner, enemies: r.enemies.length, verdict: liveVerdict(r)[0], map: liveMapReady(), tails: (r.tails ?? []).length,
        assists: liveAssists(r), assist: liveAssist(r) };
    },
    heard: () => chase.heard,
    follow: (src: string) => { gameSrc = src; chase = new LiveView(); },
    // Task 41.4: whether the board asks for a code, and the code it was given (null: none)
    asking: () => asking(), asked: () => asked,
    // Task 61.5: the /call address in the "SCAN TO WATCH A RUN" QR code and its panel's box while the board asks
    // (null: not drawn)
    scan: () => (asking() && callQr ? { url: callUrl, box: lineBox(scanPanel()) } : null),
    // Task 43.2: the canvas's size in its units ([1920, 1080] wide, [1080, 1920] tall) and the QR code's drawn square
    boxes: () => {
      const lay = layout(performance.now()), p = lineShown(performance.now()) ? lay.line ?? null : null;
      const qr = p && callQr ? qrSide(callQr, p.qr) : 0;
      return {
        frame: [frame.w, frame.h], board: boardBox(performance.now()), chase: chaseBox(), line: p && lineBox(p),
        qr: p && qr ? [p.x + 14, p.y + 14, p.x + 14 + qr, p.y + 14 + qr] : null,
      };
    },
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
