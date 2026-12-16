// The line's phone page (/call, Task 36.1): no app and no login. A phone in the queue calls each level MADE IT or
// CAUGHT while its intro shows and until 8 s into play (calls.ts CALL_GRACE_S), one call a level. After the level it says
// whether this phone called it right, with its right calls this session. The phone's random id is kept in
// localStorage. It asks the server once a second (calls.ts says what it shows), so it never takes one of the
// event stream's watcher places that /board uses.
// Task 39.2: the calls are a booth's, named by its code: /call?b=CODE from /board's QR code. With no code, or one the
// server no longer has (mistyped, a restarted booth server, a hosted game gone quiet), the page asks for the code
// printed under /board's QR code, and puts the code it is given in its address so a reload keeps it.
// Task 39.1: while the booth's level plays, the page shows the live map (api/pings, twice a second) and a tap on it
// pings that spot on the fan's screen and /board; one ping every 4 s (pings.ts).
import type { LevelData } from './engine';
import { taskLine } from './lesson';
import { type Call, type PhoneState, type PhoneView, type Split, PHONE_ID, newPhoneId, phoneScreen } from './calls';
import { boothCodeFrom, typedCodeState } from './pairing';
import { isLiveRun, type LiveRun } from './live';
import { LIVE_MAP, drawLiveMap, fromLiveMap, loadLiveMap } from './livemap';
import { MAX_PINGS, PING_EVERY_MS, asPingView, keepPings, pingNote, type HeldPing, type PingView } from './pings';

const POLL_MS = 1000;
const PHONE_KEY = 'fog-runner-phone';
const LEVEL_ID = /^[\w-]{1,80}$/;

const phone = phoneId();
const linked = new URLSearchParams(window.location.search).get('b');
let booth = boothCodeFrom(linked);
let codeState: PhoneState['code'] = typedCodeState(linked);
let view: PhoneView = { line: null };
let online = true;
let sending = false;
let full = '';                      // "<run> <level>" the server turned this phone away from (500 calls already)
let late = '';                      // "<run> <level>" whose calls had closed when this phone's call came (Task 41.4)
let intro = { key: '', line: '' };  // the level whose intro line is loaded, and the line

function phoneId() {
  try {
    const kept = localStorage.getItem(PHONE_KEY);
    if (kept && PHONE_ID.test(kept)) return kept;
    const id = newPhoneId();
    localStorage.setItem(PHONE_KEY, id);
    return id;
  } catch {
    return newPhoneId();   // storage blocked: one id for as long as the page is open
  }
}
const levelKey = (s: Split) => `${s.run} ${s.level}`;

async function poll() {
  if (booth) await ask(booth);
  draw();
  window.setTimeout(poll, POLL_MS);
}
async function ask(code: string) {
  try {
    const r = await fetch(`api/calls?b=${code}&phone=${phone}`, { cache: 'no-store' });
    online = r.ok || r.status === 404;
    if (code !== booth) return;
    if (r.status === 404) forget();
    else if (r.ok) take(await r.json());
  } catch {
    online = false;
  }
}
// the server has no booth with this code: ask for it again
function forget() {
  booth = null; codeState = 'stale'; view = { line: null };
}
function join(typed: string) {
  const code = boothCodeFrom(typed);
  if (!code) { codeState = typedCodeState(typed); draw(); return; }
  booth = code; codeState = 'ok'; view = { line: null }; full = '';
  window.history.replaceState(null, '', `?b=${code}`);
  draw();
}
// a poll answered before this phone's call reached the server keeps the call (no flash of the buttons again)
function take(v: PhoneView) {
  const was = view.line && view.yours ? { key: levelKey(view.line), yours: view.yours } : null;
  view = v && typeof v === 'object' && 'line' in v ? v : { line: null };
  if (view.line && !view.yours && was?.key === levelKey(view.line)) view = { ...view, yours: was.yours };
  if (view.line) loadIntro(view.line);
}
// the level's intro line as the game shows it (lesson.ts taskLine), from the level file the game loads
async function loadIntro(s: Split) {
  const key = `${s.data}${s.id}`;
  if (key === intro.key || !LEVEL_ID.test(s.id)) return;
  intro = { key, line: '' };
  try {
    const r = await fetch(`${s.data}levels/${s.id}.json`);
    const L = r.ok ? ((await r.json()) as LevelData) : null;
    if (L && intro.key === key) { intro.line = taskLine(L, s.goal); draw(); }
  } catch { /* the goal's own line stands in */ }
}

async function call(c: Call) {
  const s = view.line;
  if (!s || !s.open || view.yours || sending || !booth) return;
  sending = true; draw();
  try {
    const r = await fetch('api/calls', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ b: booth, phone, run: s.run, level: s.level, call: c }),
    });
    heard(s, await r.json().catch(() => ({})));
  } catch { /* not sent: the buttons stay for another try while calls are open */ }
  sending = false; draw();
}
// the server's answer: the call it holds for this phone, or why it took none
// (a poll that came back meanwhile may have replaced the split, so the level is matched by run and number)
function heard(s: Split, a: { yours?: unknown; error?: unknown }) {
  const now = view.line;
  if (!now || levelKey(now) !== levelKey(s)) return;
  if (a.error === 'code') forget();
  else if (a.yours === 'made' || a.yours === 'caught') view = { ...view, yours: a.yours };
  else if (a.error === 'full') full = levelKey(s);
  else if (a.error === 'closed') { late = levelKey(s); view = { ...view, line: { ...now, open: false } }; }
}

const el = (id: string) => document.getElementById(id) as HTMLElement;
const buttons = [el('made'), el('caught')] as HTMLButtonElement[];
function draw() {
  const key = view.line ? levelKey(view.line) : null;
  const s = phoneScreen(view, { intro: intro.line, online, full: full === key, code: codeState, late: late === key });
  el('head').textContent = s.head;
  el('line').textContent = s.line;
  el('note').textContent = s.note;
  el('tally').textContent = s.tally;
  el('ask').hidden = !s.ask;
  el('code').hidden = !s.askCode;
  document.body.dataset.tone = s.tone;
  for (const b of buttons) b.disabled = sending;
}

// ---------- the line's pings (Task 39.1) ----------
const PINGS_POLL_MS = 500;
const MAP_EDGE = 8;   // livemap.ts draws its frame this far outside the square
const mapCv = el('map') as HTMLCanvasElement;
const mapG = mapCv.getContext('2d')!;
let pingView: PingView = asPingView(null);
let playing: LiveRun | null = null;
let heldPings: HeldPing[] = [];
let nextPingAt = -Infinity;   // local ms: this phone pings again from then
let pingsFull = false;
let pinging = false;

async function pollPings() {
  if (booth) await askPings(booth);
  window.setTimeout(pollPings, playing ? PINGS_POLL_MS : POLL_MS);
}
async function askPings(code: string) {
  try {
    const r = await fetch(`api/pings?b=${code}`, { cache: 'no-store' });
    if (code === booth && r.ok) seePings(asPingView(await r.json()));
  } catch { /* the calls' poll says when the phone is offline */ }
}
const pingLevel = (v: PingView) => (v.id ? `${v.run} ${v.level}` : '');
function seePings(v: PingView) {
  if (pingLevel(v) !== pingLevel(pingView)) { heldPings = []; pingsFull = false; }
  pingView = v;
  playing = isLiveRun(v.live) && v.live.phase === 'play' ? v.live : null;
  if (playing) loadLiveMap(playing.data);
  heldPings = keepPings(heldPings, v.pings, performance.now());
  if (pingsFull && v.pings.length < MAX_PINGS) pingsFull = false;
}

// the map square of livemap.ts, frame and all, filling the phone's canvas
function drawPingMap() {
  const box = el('ping');
  box.hidden = !playing;
  if (!playing) return;
  const now = performance.now(), k = mapCv.width / (LIVE_MAP.size + 2 * MAP_EDGE);
  mapG.setTransform(k, 0, 0, k, -(LIVE_MAP.x - MAP_EDGE) * k, -(LIVE_MAP.y - MAP_EDGE) * k);
  mapG.clearRect(LIVE_MAP.x - MAP_EDGE, LIVE_MAP.y - MAP_EDGE, LIVE_MAP.size + 2 * MAP_EDGE, LIVE_MAP.size + 2 * MAP_EDGE);
  drawLiveMap(mapG, playing, keepPings(heldPings, [], now), now);
  el('ping-note').textContent = pingNote(nextPingAt, now, pingsFull);
}
function drawLoop() {
  drawPingMap();
  requestAnimationFrame(drawLoop);
}

// a tap on the canvas, in livemap.ts's canvas units, back to map units
function tapSpot(e: PointerEvent): [number, number] | null {
  const r = mapCv.getBoundingClientRect();
  const k = (LIVE_MAP.size + 2 * MAP_EDGE) / r.width;
  return fromLiveMap(LIVE_MAP.x - MAP_EDGE + (e.clientX - r.left) * k, LIVE_MAP.y - MAP_EDGE + (e.clientY - r.top) * k);
}
async function ping(e: PointerEvent) {
  const spot = tapSpot(e), v = pingView;
  if (!spot || !booth || !playing || pinging || performance.now() < nextPingAt || v.run === null) return;
  pinging = true;
  try {
    const r = await fetch('api/pings', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ b: booth, phone, run: v.run, level: v.level, x: spot[0], y: spot[1] }),
    });
    pinged(await r.json().catch(() => ({})));
  } catch { /* not sent: tap again */ }
  pinging = false;
}
// the server's answer: taken (the ring shows with the next poll), wait so long, the screen is full, or play is over
function pinged(a: { ok?: unknown; error?: unknown; in?: unknown }) {
  const now = performance.now();
  if (a.ok) { nextPingAt = now + PING_EVERY_MS; pingsFull = false; }
  else if (a.error === 'wait' && typeof a.in === 'number') nextPingAt = now + a.in;
  else if (a.error === 'full') pingsFull = true;
  else if (a.error === 'closed') playing = null;
  else if (a.error === 'code') forget();
}

if (import.meta.env.VITE_TEST === '1') {
  (window as any).__call = {
    phone: () => phone, view: () => view, intro: () => intro.line, booth: () => booth,
    // the line's pings (Task 39.1): the level playing on the map (null: no map), the rings on it, the note under it
    pings: () => ({ level: playing ? pingView.level : null, rings: keepPings(heldPings, [], performance.now()).length, note: el('ping-note').textContent }),
  };
}
el('code').addEventListener('submit', e => { e.preventDefault(); join((el('code-in') as HTMLInputElement).value); });
el('made').addEventListener('click', () => call('made'));
el('caught').addEventListener('click', () => call('caught'));
mapCv.addEventListener('pointerdown', e => { e.preventDefault(); ping(e); });
draw();
poll();
pollPings();
drawLoop();
