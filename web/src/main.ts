import { LevelData, EventData, Run, Walk, FPS, RC, MAPN } from './engine';
import { W, H, COL, FONT, Cam, Box, drawMap, drawWorld, drawFan, drawBump, vignette, minimap, minimapBox, text, panel, setMap, setWalls, goalLabel, toScreen } from './render';
import { sfx, unlock, startDrone, stopDrone } from './audio';
import { Dir, PadInput, readPads } from './pad';
import { touchDirs, touchEnd } from './touch';
import { LEVELS_PER_RUN, pickLevels as pickDaily, today } from './daily';
import { Recorder } from './record';
import { Bump, nextBump } from './bump';
import { Route, replayRoute } from './route';
import { Entry, loadBoard, signRun, keepSending } from './scores';
import { cacheForOffline } from './offline';

type IndexEntry = { id: string; tier: number; title: string };
type State = 'loading' | 'attract' | 'intro' | 'play' | 'result' | 'final' | 'initials' | 'unsigned' | 'board';

const TEST = import.meta.env.VITE_TEST === '1';
const cv = document.getElementById('c') as HTMLCanvasElement;
const g = cv.getContext('2d')!;
const IDLE_S = 10;
const INTRO_S = 4.5;      // the intro counts down and starts the level by itself
const FINAL_S = 3;        // the final score, then the initials screen by itself
const SIGN_S = 30;        // the initials screen signs (or gives up) after this long without a press
const UNSIGNED_S = 2;

let state: State = 'loading';
let stateT = 0;                  // seconds in this state (wall clock)
let idleT = 0;
let index: IndexEntry[] = [];
let featured: string | null = null;   // the real moment every run ends on
const cache = new Map<string, LevelData>();
let walk: Walk;
// ids and inputs (one record.ts string per level) are what the server replays to score the run
let session: { ids: string[]; levels: LevelData[]; i: number; scores: number[]; outcomes: string[]; inputs: string[] } | null = null;
let run: Run | null = null;
let recorder = new Recorder();
let attractRun: Run | null = null;
let cam: Cam = { cx: 7500, cy: 7500, span: 15600 };
let acc = 0;
let initials = ['A', 'A', 'A']; let initPos = 0; let initChanged = false;
let resultCam: Cam = { cx: 7500, cy: 7500, span: 15600 };
// the unseen route the level search found, drawn green on the result screen (see routeToShow)
let shownRoute: { route: Route; label: string; legend: string } | null = null;
let bump: Bump | null = null;   // the last time a wall stopped the light (see bump.ts)
let board: Entry[] = [];
let lastRank = 0;
const keys = new Set<Dir>();
let sessions = 0;
let touched = false;   // any key, button or finger during the current level

// ---------- data ----------
async function loadLevel(id: string): Promise<LevelData> {
  if (cache.has(id)) return cache.get(id)!;
  const L = await (await fetch(`data/levels/${id}.json`)).json();
  cache.set(id, L);
  return L;
}
async function boot() {
  const [ix, wb] = await Promise.all([fetch('data/index.json').then(r => r.json()), fetch('data/walk.bin').then(r => r.arrayBuffer())]);
  index = ix.levels;
  featured = ix.featured ?? null;
  walk = new Walk(new Uint8Array(wb));
  setWalls(walk.m);
  const img = new Image(); img.src = 'data/map.png';
  await img.decode(); setMap(img);
  await Promise.all([document.fonts.load('600 20px "Inter"'), document.fonts.load('700 20px "Inter"'), document.fonts.load('500 20px "Plex Mono"')]).catch(() => {});
  const att = index.find(l => l.id === ix.attract) || index[0];
  attractRun = new Run(await loadLevel(att.id), walk);
  for (const l of index) loadLevel(l.id);   // warm the cache
  if (featured) loadLevel(featured);
  await fetchBoard();
  keepSending();
  if (import.meta.env.PROD && !TEST) cacheForOffline(['data/index.json', ...pickLevels().map(id => `data/levels/${id}.json`)]);
  go('attract');
}

// ---------- leaderboard (server, with a local fallback so a booth works offline; see scores.ts) ----------
async function fetchBoard() { board = await loadBoard(); }
async function submitScore(ini: string, score: number) {
  await signRun({ initials: ini, levels: session!.ids, inputs: session!.inputs }, score);
  await fetchBoard();
}

// ---------- flow ----------
function pickLevels(day = today()): string[] { return pickDaily(index, featured, day); }
async function newSession() {
  const ids = pickLevels();
  session = { ids, levels: await Promise.all(ids.map(loadLevel)), i: 0, scores: [], outcomes: [], inputs: [] };
  sessions++;
  startLevel();
}
function startLevel() {
  run = new Run(session!.levels[session!.i], walk);
  recorder = new Recorder();
  touched = false;
  shownRoute = null;
  bump = null;
  cam = { cx: run.x, cy: run.y, span: 15600 };
  acc = 0;
  go('intro');
}
function go(s: State) {
  state = s; stateT = 0; idleT = 0;
  if (s === 'play') { startDrone(); sfx.start(); }
  if (s === 'result') { stopDrone(); }
  if (s === 'attract') { session = null; run = null; shownRoute = null; keys.clear(); stopDrone(); fetchBoard(); }
  if (s === 'initials') { initials = ['A', 'A', 'A']; initPos = 0; initChanged = false; }
}
function total() { return session ? session.scores.reduce((a, b) => a + b, 0) : 0; }

// ---------- input: arrow keys (WASD also works), a gamepad or a finger ----------
const DIRK: Record<string, Dir> = { ArrowUp: 'u', ArrowDown: 'd', ArrowLeft: 'l', ArrowRight: 'r', KeyW: 'u', KeyS: 'd', KeyA: 'l', KeyD: 'r' };
function press(code: string) {
  const k = DIRK[code];
  if (!k) return;
  words = 'keys';
  keys.add(k);
  act(k);
}
// one press from any device; 'a' is the pad's A button or a tap, which only counts where a screen just needs a press
function act(k: Dir | 'a') {
  unlock();
  idleT = 0;
  if (state === 'play') touched = true;
  if (state === 'attract') { sfx.blip(); newSession(); return; }
  if (state === 'intro' && stateT > 0.6) { go('play'); return; }
  if (state === 'result' && stateT > 2.2) { next(); return; }
  if (state === 'final' && stateT > 1.2) { go('initials'); return; }
  if (state === 'initials') {
    if (k === 'a') return;
    const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';   // the server only accepts three letters
    if (k === 'u' || k === 'd') { const i = A.indexOf(initials[initPos]); initials[initPos] = A[(i + (k === 'u' ? 1 : A.length - 1)) % A.length]; initChanged = true; sfx.move(); }
    if (k === 'r') { if (initPos < 2) { initPos++; sfx.blip(); } else { sfx.reached(); finish(initials.join('')); } }
    if (k === 'l' && initPos > 0) { initPos--; sfx.blip(); }
    return;
  }
  if (state === 'board' && stateT > 1.5) { go('attract'); }
}
function release(code: string) { const k = DIRK[code]; if (k) keys.delete(k); }
window.addEventListener('keydown', e => {
  if (DIRK[e.code]) e.preventDefault();
  if (e.repeat) return;
  if (e.code === 'KeyR' && e.shiftKey) operatorR(performance.now()); else press(e.code);
});
window.addEventListener('keyup', e => { if (e.code === 'KeyR' || e.key === 'Shift') operatorRelease(); release(e.code); });
window.addEventListener('blur', () => { keys.clear(); touchCancel(); operatorRelease(); });

// the pad is polled once a frame; a new direction or A is a press, a held stick or d-pad steers like a held arrow
let pad: PadInput = { dirs: new Set(), a: false, connected: false };
// prompts name the device in hand; a touch-first device (phone, tablet) says TAP / SWIPE from the first screen
let words: 'keys' | 'pad' | 'touch' = window.matchMedia('(pointer: coarse)').matches ? 'touch' : 'keys';
function pollPad() {
  const now = readPads(navigator.getGamepads?.() ?? []);
  if (now.connected && !pad.connected) words = 'pad';
  const fresh = [...now.dirs].filter(d => !pad.dirs.has(d));
  const pressA = now.a && !pad.a;
  pad = now;
  if (fresh.length || pressA) words = 'pad';
  for (const d of fresh) act(d);
  if (pressA) act('a');
}

// a finger: held, it steers like held arrows toward where it moved from its first touch; lifted, a tap is a press
// and a swipe is an arrow (the initials screen takes swipes)
let finger: { id: number; x0: number; y0: number; farthest: number } | null = null;
const fingerDirs = new Set<Dir>();
function touchStart(e: TouchEvent) {
  e.preventDefault();
  words = 'touch';
  if (finger) return;
  const t = e.changedTouches[0];
  finger = { id: t.identifier, x0: t.clientX, y0: t.clientY, farthest: 0 };
  if (state === 'play') act('a');
}
function fingerOffset(e: TouchEvent): [number, number] | null {
  const t = [...e.changedTouches].find(c => c.identifier === finger?.id);
  return t && finger ? [t.clientX - finger.x0, t.clientY - finger.y0] : null;
}
function touchMove(e: TouchEvent) {
  e.preventDefault();
  const d = fingerOffset(e);
  if (!d || !finger) return;
  finger.farthest = Math.max(finger.farthest, Math.hypot(d[0], d[1]));
  fingerDirs.clear();
  for (const k of touchDirs(d[0], d[1])) fingerDirs.add(k);
}
function touchFinish(e: TouchEvent) {
  e.preventDefault();
  const d = fingerOffset(e);
  if (!d || !finger) return;
  const end = touchEnd(d[0], d[1], Math.max(finger.farthest, Math.hypot(d[0], d[1])));
  finger = null; fingerDirs.clear();
  if (state === 'play' || !end) return;
  act(end === 'tap' ? 'a' : end);
}
function touchCancel() { finger = null; fingerDirs.clear(); }
cv.addEventListener('touchstart', touchStart, { passive: false });
cv.addEventListener('touchmove', touchMove, { passive: false });
cv.addEventListener('touchend', touchFinish, { passive: false });
cv.addEventListener('touchcancel', touchCancel);

function held(k: Dir) { return keys.has(k) || pad.dirs.has(k) || fingerDirs.has(k); }
function cue(keyWords: string, padText: string, touchText: string) { return words === 'touch' ? touchText : words === 'pad' ? padText : keyWords; }

// ---------- operator keys (staff only, hidden) ----------
// Shift+R twice within a second: back to the attract loop from any screen.
// The same combo on the attract screen, kept held for three seconds: clear today's board on this device.
// Only the local fallback board is cleared; the server board is never touched from the browser.
const OP_DOUBLE_MS = 1000;
const OP_HOLD_MS = 3000;
let opLastR = -Infinity;
let opHold: number | undefined;
let notice: { text: string; until: number } | null = null;

function showNotice(text: string, ms = 2500) { notice = { text, until: performance.now() + ms }; }
function noticeText() { return notice && performance.now() < notice.until ? notice.text : ''; }
function operatorR(now: number) {
  if (now - opLastR > OP_DOUBLE_MS) { opLastR = now; return; }
  opLastR = -Infinity;
  if (state === 'loading') return;
  if (state === 'attract') {
    operatorRelease();
    showNotice("Keep holding to clear this device's board", OP_HOLD_MS);
    opHold = window.setTimeout(clearLocalBoard, OP_HOLD_MS);
    return;
  }
  go('attract');
  showNotice('Back to attract');
}
function operatorRelease() {
  if (opHold === undefined) return;
  clearTimeout(opHold); opHold = undefined;
  notice = null;
}
function clearLocalBoard() {
  opHold = undefined;
  localStorage.removeItem('fog-board-' + today());
  fetchBoard();
  showNotice("Today's board cleared on this device");
}

// leaves the initials screen at once, so a second press or the countdown can never sign twice
async function finish(ini: string) {
  const sc = total();
  lastRank = 0;
  go('board');
  await submitScore(ini, sc);
  lastRank = board.findIndex(b => b.initials === ini && b.score === sc) + 1;
}
// the countdown ran out: keep the run if the fan picked any letter, else let it go
function signOrLetGo() {
  if (initChanged) finish(initials.join(''));
  else go('unsigned');
}
function next() {
  session!.i++;
  if (session!.i >= session!.levels.length) go('final');
  else startLevel();
}

// ---------- loop ----------
let last = performance.now();
let speed = 1;   // test builds may run the clock faster
let manual = false;   // film capture: the host steps the clock frame by frame
function frame(now: number) {
  let dt = Math.min(0.1, (now - last) / 1000); last = now;
  pollPad();
  if (!manual) { update(dt * speed); draw(); }
  requestAnimationFrame(frame);
}
function update(dt: number) {
  stateT += dt; idleT += dt;
  if (state === 'attract' && attractRun) { attractRun.t = (attractRun.t + dt) % attractRun.L.dur; }
  if (state === 'intro' && stateT > INTRO_S) go('play');
  if (state === 'play' && run) {
    acc += dt;
    while (acc >= 1 / FPS && !run.outcome) {
      acc -= 1 / FPS;
      const dx = (held('r') ? 1 : 0) - (held('l') ? 1 : 0), dy = (held('u') ? 1 : 0) - (held('d') ? 1 : 0);
      run.step(dx, dy);
      recorder.push(dx, dy);
      const b = nextBump(bump, run.blocked, run.t, run.x, run.y, dx, dy);
      if (b) { bump = b; sfx.bump(); }
    }
    sfx.danger(nearestMargin(run), dt);
    if (run.outcome) {
      session!.scores.push(run.score()); session!.outcomes.push(run.outcome.kind); session!.inputs.push(recorder.text());
      if (run.outcome.kind === 'caught') sfx.caught(); else if (run.outcome.kind === 'reached') sfx.reached(); else sfx.timeout();
      shownRoute = routeToShow(run);
      resultCam = fitResult(run);
      go('result');
    }
  }
  if (state === 'result' && stateT > 12) next();
  // a fan who walks off after the last level keeps the run: the final screen moves on, the initials screen signs
  if (state === 'final' && stateT > FINAL_S) go('initials');
  if (state === 'initials' && idleT > SIGN_S) signOrLetGo();
  if (state === 'unsigned' && stateT > UNSIGNED_S) go('attract');
  // idle reset: a fan who walks away never blocks the next one
  if ((state === 'intro' && idleT > IDLE_S * 2) || (state === 'result' && idleT > IDLE_S + 12) || (state === 'board' && stateT > IDLE_S)) {
    go('attract');
  }
  // nobody touched the keys for a whole level: the fan has gone, free the booth
  if (state === 'result' && stateT > 5 && !touched) go('attract');
  // camera
  if (state === 'play' || state === 'intro') {
    const target: Cam = { cx: run!.x, cy: run!.y, span: state === 'intro' ? 15600 - Math.min(1, stateT / 3.5) * (15600 - 7600) : 7600 };
    const k = state === 'intro' ? 1 : 1 - Math.pow(0.02, dt);
    cam = { cx: cam.cx + (target.cx - cam.cx) * k, cy: cam.cy + (target.cy - cam.cy) * k, span: target.span };
    const half = cam.span / 2 * (W / H);
    cam.cx = Math.max(half * 0.55, Math.min(MAPN - half * 0.55, cam.cx));
    cam.cy = Math.max(cam.span * 0.3, Math.min(MAPN - cam.span * 0.3, cam.cy));
  }
  if (state === 'result') {
    const k = 1 - Math.pow(0.05, dt);
    cam = { cx: cam.cx + (resultCam.cx - cam.cx) * k, cy: cam.cy + (resultCam.cy - cam.cy) * k, span: cam.span + (resultCam.span - cam.span) * k };
  }
}

// ---------- the route that existed ----------
// after a catch or time running out, the unseen route the level was shipped with; after a win, only when it was faster
function routeToShow(r: Run) {
  const route = replayRoute(r.L, walk), o = r.outcome!;
  if (!route) return null;
  const s = route.arrival.toFixed(1);
  if (o.kind !== 'reached') return { route, label: `A route existed: ${s} s, unseen.`, legend: 'Green: the route that existed' };
  if (Math.round(o.t * 10) > Math.round(route.arrival * 10)) return { route, label: `The fastest route: ${s} s.`, legend: 'Green: the fastest route' };
  return null;
}

// ---------- result camera: all paths and the catch mark in the free area below the panels ----------
function resultLeft(): Box { return [28, 26, 888, shownRoute ? 360 : 316]; }   // the verdict panel grows a line for the route
const RESULT_LINES = 9;
const RESULT_FOOT: Box = [W / 2 - 700, 1012, W / 2 + 700, 1062];
function resultRight(lines: number): Box { return [W - 640, 26, W - 28, 26 + 60 + Math.max(1, lines) * 44]; }
function resultFree(L: LevelData): Box {
  const lines = Math.min(RESULT_LINES, L.events.filter(e => e.t <= L.dur + 45).length);
  return [40, Math.max(resultLeft()[3], resultRight(lines)[3]) + 24, W - 40, RESULT_FOOT[1] - 12];
}
function fitResult(r: Run): Cam {
  const L = r.L, o = r.outcome!;
  const pts: [number, number][] = [...r.path.map(p => [p[1], p[2]] as [number, number]), ...L.fan_path.filter(p => p[0] <= L.dur + 45).map(p => [p[1], p[2]] as [number, number])];
  if (o.kind === 'caught') pts.push([o.x, o.y]);
  if (shownRoute) pts.push(...shownRoute.route.pts);
  const pad = 350, minSide = 2000;
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
  const mx = (Math.min(...xs) + Math.max(...xs)) / 2, my = (Math.min(...ys) + Math.max(...ys)) / 2;
  const bw = Math.max(minSide, Math.max(...xs) - Math.min(...xs) + 2 * pad), bh = Math.max(minSide, Math.max(...ys) - Math.min(...ys) + 2 * pad);
  const [fx0, fy0, fx1, fy1] = resultFree(L);
  const span = Math.max(bw * H / (fx1 - fx0), bh * H / (fy1 - fy0));
  const s = H / span;
  return { cx: mx - ((fx0 + fx1) / 2 - W / 2) / s, cy: my + ((fy0 + fy1) / 2 - H / 2) / s, span };
}
function nearestMargin(r: Run) {
  let m = 1e9;
  for (const e of r.enemies) { if (!e.tr.isAlive(r.t)) continue; const [x, y] = e.tr.at(r.t); m = Math.min(m, Math.hypot(r.x - x, r.y - y) - RC); }
  return m;
}

// ---------- drawing ----------
function draw() {
  const k = cv.width / W;   // one scale for both axes, so text is never squeezed
  g.setTransform(k, 0, 0, k, 0, 0);
  // lay text out as at 1920x1080 and scale it, instead of hinting it at the tiny device size of a phone,
  // where whole-pixel glyph advances eat the spaces ("TODAY'S BEST" at 390 px wide)
  g.textRendering = 'geometricPrecision';
  drawScreen();
  drawNotice();
}
function drawNotice() {
  const t = noticeText();
  if (!t) return;
  panel(g, W / 2 - 440, 24, 880, 80, 0.9);
  text(g, t, W / 2, 78, 34, COL.gold, 700, 'center');
}
function drawScreen() {
  if (state === 'loading') { g.fillStyle = COL.bg; g.fillRect(0, 0, W, H); text(g, 'FOG RUNNER', W / 2, H / 2, 96, COL.text, 800, 'center'); return; }
  if (state === 'attract') return drawAttract();
  if (state === 'intro') return drawIntro();
  if (state === 'play') return drawPlay();
  if (state === 'result') return drawResult();
  if (state === 'final') return drawFinal();
  if (state === 'initials') return drawInitials();
  if (state === 'unsigned') return drawUnsigned();
  if (state === 'board') return drawBoard();
}
function hudLevel(L: LevelData, gameClock: string) {
  panel(g, 28, 26, 640, 150);
  text(g, `${L.event?.replace(' - ', ' · ') ?? ''}`, 52, 66, 24, COL.dim, 600);
  text(g, `${L.teams} · Game ${L.game}`, 52, 104, 30, COL.text, 700);
  text(g, gameClock, 52, 156, 40, COL.gold, 500, 'left', FONT.mono);
  text(g, L.date, 260, 154, 24, COL.faint, 500, 'left', FONT.mono);
}
function clockAt(L: LevelData, t: number) { const s = Math.floor(L.t0 + t); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; }
function drawAttract() {
  const r = attractRun!;
  const c: Cam = { cx: 7500, cy: 7500, span: 15600 };
  drawMap(g, c, 0.95);
  drawWorld(g, c, r, r.t, { circles: true, labels: false, fan: false });
  vignette(g, 0);
  g.fillStyle = 'rgba(3,5,10,0.55)'; g.fillRect(0, 0, W, H);
  text(g, 'FOG RUNNER', W / 2, 330, 150, COL.text, 800, 'center');
  text(g, 'Real Cloud9 games. Ten real pros. Stay unseen.', W / 2, 410, 40, COL.dim, 600, 'center');
  if (Math.floor(stateT * 1.6) % 2 === 0) text(g, cue('PRESS ANY ARROW KEY', 'PRESS A OR ANY DIRECTION', 'TAP TO PLAY'), W / 2, 560, 46, COL.gold, 800, 'center');
  text(g, `Replaying: ${r.L.teams}, game ${r.L.game}, ${clockAt(r.L, r.t)}`, W / 2, 1040, 24, COL.faint, 500, 'center', FONT.mono);
  if (board.length) {
    panel(g, W - 420, 640, 380, 330);
    text(g, "TODAY'S BEST", W - 392, 685, 26, COL.goal, 800);
    board.slice(0, 5).forEach((b, i) => { text(g, `${i + 1}. ${b.initials}`, W - 392, 735 + i * 46, 30, COL.text, 700, 'left', FONT.mono); text(g, String(b.score), W - 70, 735 + i * 46, 30, COL.gold, 700, 'right', FONT.mono); });
  }
}
const INTRO_BAND: Box = [0, 130, W, 460];
const INTRO_PROMPT: Box = [W / 2 - 560, 930, W / 2 + 560, 1000];
function drawIntro() {
  const r = run!; const L = r.L;
  drawMap(g, cam);
  drawWorld(g, cam, r, 0, { circles: stateT > 1.5, runner: [r.x, r.y], avoid: [INTRO_BAND, INTRO_PROMPT] });
  drawFan(g, cam, r, r.x, r.y, stateT);
  vignette(g, 0);
  g.fillStyle = `rgba(3,5,10,${Math.max(0, 0.75 - stateT * 0.12).toFixed(3)})`; g.fillRect(0, 0, W, H);
  const band = g.createLinearGradient(0, 130, 0, 460);
  band.addColorStop(0, 'rgba(3,5,10,0)'); band.addColorStop(0.2, 'rgba(3,5,10,0.82)'); band.addColorStop(0.8, 'rgba(3,5,10,0.82)'); band.addColorStop(1, 'rgba(3,5,10,0)');
  g.fillStyle = band; g.fillRect(0, 130, W, 330);
  const tier = ['', 'ROOKIE', 'PRO', 'THE REAL MOMENT'][Math.min(3, session!.i + 1)];
  text(g, `LEVEL ${session!.i + 1} / ${LEVELS_PER_RUN} · ${tier}`, W / 2, 210, 36, COL.goal, 800, 'center');
  text(g, `${L.teams} · Game ${L.game} · ${L.date}`, W / 2, 280, 44, COL.text, 800, 'center');
  text(g, `You start where ${L.fan} stood at ${L.clock_start}.`, W / 2, 350, 36, COL.dim, 600, 'center');
  text(g, `Reach the ${goalLabel(L).toLowerCase()} in ${L.dur} s. Stay out of the red.`, W / 2, 400, 36, COL.dim, 600, 'center');
  const n = Math.max(1, Math.min(3, Math.ceil(INTRO_S - stateT)));
  text(g, `GO IN ${n} · ${cue('or press an arrow key', 'or press A', 'or tap')}`, W / 2, 980, 40, COL.gold, 800, 'center');
}
// HUD panels, the minimap with its legend, and the bottom lines: name tags stay off them
const MINI = { x: 40, y: H - 400, size: 220 };
const PLAY_HUD: Box[] = [
  [28, 26, 668, 176], [W - 330, 26, W - 28, 184],
  minimapBox(MINI.x, MINI.y, MINI.size),
  [W / 2 - 380, 1014, W / 2 + 380, 1064], [W - 600, 1020, W - 30, 1062],
];
function drawPlay() {
  const r = run!; const L = r.L;
  const t = r.t + Math.min(acc, 1 / FPS);
  drawMap(g, cam);
  drawWorld(g, cam, r, t, { runner: [r.x, r.y], avoid: PLAY_HUD });
  drawFan(g, cam, r, r.x, r.y, t);
  drawBump(g, cam, bump, t);
  const m = nearestMargin(r);
  vignette(g, Math.max(0, Math.min(1, 1 - m / 900)));
  hudLevel(L, clockAt(L, r.t));
  const left = Math.max(0, L.dur - r.t);
  panel(g, W - 330, 26, 302, 150);
  text(g, 'TIME', W - 302, 66, 24, COL.dim, 700);
  text(g, left.toFixed(1), W - 302, 150, 76, left < 10 ? COL.enemy : COL.text, 500, 'left', FONT.mono);
  g.fillStyle = 'rgba(255,255,255,0.12)'; g.fillRect(W - 330, 176, 302, 8);
  g.fillStyle = left < 10 ? COL.enemy : COL.goal; g.fillRect(W - 330, 176, 302 * left / L.dur, 8);
  text(g, `Reach the ${goalLabel(L)} unseen`, W / 2, 1052, 34, COL.goal, 800, 'center');
  text(g, `LEVEL ${session!.i + 1}/${LEVELS_PER_RUN}   SCORE ${total()}`, W - 40, 1052, 26, COL.dim, 700, 'right', FONT.mono);
  minimap(g, r, t, r.x, r.y, MINI.x, MINI.y, MINI.size);
}
function drawResult() {
  const r = run!; const L = r.L; const o = r.outcome!;
  const tEnd = Math.min(L.dur + 45, o.t + stateT * 6);   // the real game plays on at 6x
  const shown = L.events.filter(e => e.t <= tEnd);
  const lines = Math.min(RESULT_LINES, shown.length);
  drawMap(g, cam);
  drawWorld(g, cam, r, Math.min(tEnd, L.dur + 3), { circles: false, labels: true, avoid: [resultLeft(), resultRight(lines), RESULT_FOOT] });
  // the route that existed (green, under the others), the fan's path (gold) and the real pro's path (white)
  if (shownRoute) drawRoute(shownRoute.route);
  g.lineWidth = 5; g.strokeStyle = 'rgba(255,214,102,0.95)'; g.beginPath();
  r.path.forEach((p, i) => { const [x, y] = toScreen(cam, p[1], p[2]); if (i) g.lineTo(x, y); else g.moveTo(x, y); }); g.stroke();
  g.lineWidth = 4; g.strokeStyle = 'rgba(255,255,255,0.85)'; g.setLineDash([10, 8]); g.beginPath();
  L.fan_path.filter(p => p[0] <= tEnd).forEach((p, i) => { const [x, y] = toScreen(cam, p[1], p[2]); if (i) g.lineTo(x, y); else g.moveTo(x, y); }); g.stroke(); g.setLineDash([]);
  if (o.kind === 'caught') { const [x, y] = toScreen(cam, o.x, o.y); cross(x, y, COL.gold); }
  for (const e of shown) if (e.kind === 'death' && e.x != null) { const [x, y] = toScreen(cam, e.x, e.y!); cross(x, y, COL.enemy); }
  vignette(g, 0);
  // verdict
  const [vx0, vy0, vx1, vy1] = resultLeft();
  panel(g, vx0, vy0, vx1 - vx0, vy1 - vy0, 0.86);
  const fanDeath = L.events.find(e => e.kind === 'death' && e.text.startsWith(L.fan + ' '));
  let head = '', sub = '';
  if (o.kind === 'reached') { head = 'YOU MADE IT'; sub = fanDeath ? `${L.fan} didn't make it: caught at ${fanDeath.clock}.` : `You got there in ${o.t.toFixed(1)} s.`; }
  else if (o.kind === 'caught') { head = `SEEN BY ${o.by.toUpperCase()}`; sub = `You were seen at ${clockAt(L, o.t)}.` + (fanDeath ? ` The real ${L.fan} was caught at ${fanDeath.clock}.` : ''); }
  else { head = "TIME'S UP"; sub = fanDeath ? `The real ${L.fan} was caught at ${fanDeath.clock}.` : 'The clock ran out before you got there.'; }
  text(g, head, 56, 96, 60, o.kind === 'reached' ? COL.goal : COL.gold, 800);
  text(g, sub, 56, 146, 30, COL.text, 600);
  text(g, `+${session!.scores[session!.i]} points`, 56, 196, 30, COL.gold, 700, 'left', FONT.mono);
  let y = 236;
  if (shownRoute) { text(g, shownRoute.label, 56, 240, 28, COL.goal, 700); y = 280; }
  text(g, 'Gold: you   White: the real one' + (shownRoute ? '   ' + shownRoute.legend : ''), 56, y, 22, COL.dim, 500);
  if (stateT > 2.2 && Math.floor(stateT * 2) % 2 === 0) text(g, cue('ARROW KEY FOR NEXT', 'PRESS A FOR NEXT', 'TAP FOR NEXT'), 56, y + 54, 26, COL.gold, 800);
  // what really happened, as it happened
  const [px0, py0, px1, py1] = resultRight(lines);
  panel(g, px0, py0, px1 - px0, py1 - py0, 0.86);
  text(g, 'WHAT REALLY HAPPENED', W - 612, 66, 24, COL.goal, 800);
  shown.slice(-RESULT_LINES).forEach((e, i) => text(g, fitText(`${e.clock}  ${short(eventText(e))}`, 560, 24, 600), W - 612, 110 + i * 44, 24, e.kind === 'death' ? '#ff9aa5' : e.kind === 'objective' ? COL.gold : COL.text, 600, 'left'));
  if (tEnd >= L.dur + 45) text(g, `${L.winner} won the game at ${L.game_end}.`, W / 2, 1050, 30, COL.text, 700, 'center');
}
// Level files written before the pipeline used original names still carry the official objective names.
const OLD_WORDS: [RegExp, string][] = [
  [/\bthe Elder Dragon\b/g, 'the elder beast'], [/\bElder\b/g, 'elder beast'],
  [/\ba (dragon|drake)\b/gi, 'a south beast'], [/\b(dragon|drake)s?\b/gi, 'south beast'],
  [/\bRift Herald\b/g, 'river herald'], [/\bvoid grubs\b/gi, 'the river grubs'],
  [/\bBaron\b/g, 'the north boss'], [/\bAtakhan\b/g, 'the river titan'],
  [/\ban (inhibitor|fortifier)\b/gi, 'a base gate'], [/\b(inhibitor|fortifier)\b/gi, 'base gate'],
  [/\bthe Nexus\b/gi, 'the core'], [/\bnexus\b/gi, 'core'],
];
function eventText(e: EventData) {
  return e.kind === 'objective' ? OLD_WORDS.reduce((s, [re, w]) => s.replace(re, w), e.text) : e.text;
}
// "Loki caught by Quid, River, FBI, Eyla" -> "Loki caught by Quid and 3 more": one line at booth distance
function short(s: string) {
  const m = s.match(/^(.*? caught by )(.*)$/);
  if (!m) return s;
  const who = m[2].split(', ');
  return who.length > 2 ? `${m[1]}${who[0]} and ${who.length - 1} more` : s;
}
function fitText(s: string, maxW: number, size: number, weight: number) {
  g.font = `${weight} ${size}px ${FONT.ui}`;
  if (g.measureText(s).width <= maxW) return s;
  while (s.length > 4 && g.measureText(s + '…').width > maxW) s = s.slice(0, -1);
  return s + '…';
}
// a green dashed line that grows from the start to the goal over ROUTE_GROW_S
const ROUTE_GROW_S = 2;
function drawRoute(rt: Route) {
  const n = Math.max(2, Math.ceil(rt.pts.length * Math.min(1, stateT / ROUTE_GROW_S)));
  g.lineWidth = 5; g.lineCap = 'round'; g.strokeStyle = 'rgba(125,255,176,0.95)'; g.setLineDash([16, 12]); g.beginPath();
  rt.pts.slice(0, n).forEach(([px, py], i) => { const [x, y] = toScreen(cam, px, py); if (i) g.lineTo(x, y); else g.moveTo(x, y); });
  g.stroke(); g.setLineDash([]);
}
function cross(x: number, y: number, col: string) {
  g.strokeStyle = col; g.lineWidth = 6; g.beginPath(); g.moveTo(x - 14, y - 14); g.lineTo(x + 14, y + 14); g.moveTo(x + 14, y - 14); g.lineTo(x - 14, y + 14); g.stroke();
}
function drawFinal() {
  drawMap(g, { cx: 7500, cy: 7500, span: 15600 }, 0.5);
  g.fillStyle = 'rgba(3,5,10,0.6)'; g.fillRect(0, 0, W, H);
  text(g, 'YOUR RUN', W / 2, 220, 48, COL.goal, 800, 'center');
  text(g, String(total()), W / 2, 400, 180, COL.gold, 600, 'center', FONT.mono);
  session!.levels.forEach((L, i) => text(g, `${L.teams} · G${L.game} · ${L.clock_start}   ${session!.outcomes[i] === 'reached' ? 'MADE IT' : session!.outcomes[i] === 'caught' ? 'CAUGHT' : 'TIME'}   +${session!.scores[i]}`, W / 2, 520 + i * 56, 32, COL.text, 600, 'center'));
  if (stateT > 1.2 && Math.floor(stateT * 2) % 2 === 0) text(g, cue('ARROW KEY TO SIGN THE BOARD', 'PRESS A TO SIGN THE BOARD', 'TAP TO SIGN THE BOARD'), W / 2, 900, 36, COL.gold, 800, 'center');
}
function drawInitials() {
  drawMap(g, { cx: 7500, cy: 7500, span: 15600 }, 0.4);
  g.fillStyle = 'rgba(3,5,10,0.7)'; g.fillRect(0, 0, W, H);
  text(g, 'YOUR INITIALS', W / 2, 260, 52, COL.goal, 800, 'center');
  initials.forEach((ch, i) => {
    const x = W / 2 + (i - 1) * 170;
    if (i === initPos) { g.fillStyle = 'rgba(255,214,102,0.15)'; g.fillRect(x - 70, 360, 140, 200); }
    text(g, ch, x, 520, 150, i === initPos ? COL.gold : COL.text, 600, 'center', FONT.mono);
  });
  text(g, cue('↑ ↓ letter    → next    ← back', '↑ ↓ letter    → next    ← back', 'SWIPE ↑ ↓ letter    → next    ← back'), W / 2, 680, 34, COL.dim, 600, 'center');
  text(g, String(total()), W / 2, 820, 64, COL.gold, 600, 'center', FONT.mono);
  const left = Math.max(0, Math.ceil(SIGN_S - idleT));
  text(g, `${initChanged ? 'Signs itself' : 'Gives up'} in ${left} s`, W / 2, 940, 36, left <= 10 ? COL.enemy : COL.dim, 700, 'center', FONT.mono);
}
function drawUnsigned() {
  drawMap(g, { cx: 7500, cy: 7500, span: 15600 }, 0.4);
  g.fillStyle = 'rgba(3,5,10,0.7)'; g.fillRect(0, 0, W, H);
  text(g, 'Not signed', W / 2, H / 2, 72, COL.dim, 800, 'center');
}
function drawBoard() {
  drawMap(g, { cx: 7500, cy: 7500, span: 15600 }, 0.4);
  g.fillStyle = 'rgba(3,5,10,0.7)'; g.fillRect(0, 0, W, H);
  text(g, "TODAY'S BOARD", W / 2, 170, 56, COL.goal, 800, 'center');
  board.slice(0, 10).forEach((b, i) => {
    const me = i + 1 === lastRank;
    text(g, `${String(i + 1).padStart(2, ' ')}. ${b.initials}`, W / 2 - 300, 260 + i * 70, 44, me ? COL.gold : COL.text, 600, 'left', FONT.mono);
    text(g, String(b.score), W / 2 + 300, 260 + i * 70, 44, me ? COL.gold : COL.text, 600, 'right', FONT.mono);
  });
  if (lastRank > 10) text(g, `You: #${lastRank}`, W / 2, 1000, 40, COL.gold, 700, 'center');
}

// ---------- size ----------
// at most 3840 backing pixels across (a 1920 booth screen at 2x); a small phone gets its full pixel ratio
const MAX_BACKING = 3840;
function fit() {
  const sw = window.innerWidth, sh = window.innerHeight;
  const sc = Math.min(sw / W, sh / H);
  const dpr = Math.min(window.devicePixelRatio || 1, MAX_BACKING / (W * sc));
  cv.style.width = `${W * sc}px`; cv.style.height = `${H * sc}px`;
  cv.width = Math.round(W * sc * dpr); cv.height = Math.round(cv.width * H / W);
}
window.addEventListener('resize', fit); fit();

// ---------- test hooks (only in the test build) ----------
if (TEST) {
  (window as any).__fog = {
    state: () => ({ state, stateT, level: session?.i ?? -1, sessions, outcome: run?.outcome ?? null, score: total(), board: board.length, cache: cache.size, notice: noticeText(), words, route: shownRoute?.label ?? '' }),
    press: (code: string) => press(code), release: (code: string) => release(code),
    setSpeed: (s: number) => { speed = s; },
    // film capture: freeze the wall clock, then advance n frames of 1/fps seconds and draw once
    manual: (on: boolean) => { manual = on; },
    tick: (n = 1, fps = 60) => { for (let i = 0; i < n; i++) update(1 / fps); draw(); return state; },
    // look checks: point the camera at a map spot (map units) and draw once, with the clock frozen (manual)
    view: (cx: number, cy: number, span: number) => { cam = { cx, cy, span }; draw(); },
    levels: () => pickLevels(),
    run: () => run,
  };
}

boot().catch(e => { console.error(e); g.fillStyle = '#300'; g.fillRect(0, 0, W, H); text(g, 'Could not load the game data: ' + e, 40, 80, 30); });
requestAnimationFrame(frame);
