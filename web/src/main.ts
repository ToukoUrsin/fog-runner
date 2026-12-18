import { LevelData, Run, Walk, FPS, RC, ASSIST_POINTS, MAPN, GOALR, downhill, wayPath, danger, alertLevel, closingSights, Closing, realPieces } from './engine';
import { W, H, COL, FONT, Cam, Box, Seg, Project, EdgeArrow, Warning, RUNNER_Z, RUNNER_HALO, drawMap, drawWorld, drawBump, drawClose, drawAssist, drawWait, drawGhost, drawGhostWord, ghostWordBox, LIGHT_REACH, GHOST_REACH, GHOST_WAIT, GHOST_THIS_WAY, drawPing, drawSlabOverlay, drawGoalArrow, arrowFootprint, arrowBox, vignette, minimap, minimapBox, text, panel, setMap, setWalls, slabLayerCanvas, goalLabel, toScreen, wrapText, fitSize, setEdgeMargin, drawnLabels, drawnDotBoxes, drawnTagSize, setTagMin, TAG_MIN, dotRadius, drawSightMark, markNameWidth } from './render';
import { hudScale, scaleBox, edgeMargin, legendShown, minimapShown, miniScale, tagMin, resultScale, HUD_SMALLEST, MINI_SIZE } from './hud';
import { Placed, Tag, placeTags, dotBox, underHud } from './labels';
import { stackLines, stackScale, lineBox } from './card';
import { Slab, createSlab, PUCK_H } from './slab';
import { fairTilt, lookAhead, cameraPose, screenPoint, SLAB_FOV, runnerSpan, sightCircles, slabFrame, FAIR_TILT_MIN } from './slabgeo';
import { sfx, unlock, startDrone, stopDrone } from './audio';
import { Dir, PadInput, readPads } from './pad';
import { Press, PressQueue, SeenPress, Chords, pressedOn, padPresses } from './presses';
import { touchDirs, touchEnd, stickKnob, keepClear } from './touch';
import { LEVELS_PER_RUN, pickLevels as pickDaily, today, DailyEntry } from './daily';
import { Recorder, rewindsFor, moves, heardPings, pingsText, MAX_LEVEL_PINGS, type HeardPing } from './record';
import { Bump, nextBump } from './bump';
import { Route, replayRoute, guide, Guide, routeNext, TRAIL_S, ghostKeeper, GhostKeeper, ghostNearGoal } from './route';
import { Entry, loadBoard, signRun, keepSending, clearDeviceBoard, withRow, mergeSigned, rankOf, makesBoard, newRunId } from './scores';
import { cacheForOffline } from './offline';
import { keepRun, dropRun, keptRun, replayed, comesBack, KeptRun, Moment, MOMENTS } from './resume';
import { lessonIn, countWords, reallyLine, clockAt, whoLine, taskLine, madeItLine, waitLine, callsPhrase } from './lesson';
import { chosenView, ladderFor, measuredTier, rememberView, TierLadder, backingScale, VIEW_KEY, GUARD_OFF_KEY } from './speed';
import { routeText, unrouteText, needsTextLayer } from './textlayer';
import { introCam, frameAll, introPoints, followCam, flatCam, clearOfPanels, Shown, FOLLOW_SPAN, edgeArrow, arrowTarget, arrowRunBox, ARROW_BOX, ARROW_CLEAR, clearOfHud, markGap, clearOfSight, Circle, vignetteStrength, warningsOn, introLayout, ontoMap, IntroLayout, TOP_LAYOUT, BAND_FADE, cardAlpha, sightMark, SightMark, layMarks, markLabelAt, markBox, boothFrame, easeCam, STILL } from './guide';
import { INTRO_S, INTRO_DEAF_S, WALK_OFF_S, INITIALS_DEAF_S, RESULT_DEAF_S, RESULT_WAIT_S, FINAL_WAIT_S, FINAL_DEAF_S, runLine, frameSeconds } from './session';
import { LIVE_CHANNEL, LIVE_URL, LiveRun, LiveSender, Post, ServerRelay, allOf, liveRun } from './live';
import { asSplit, calledLine, splitFor } from './line';
import { isBoothCode, keepCode, keptPair } from './pairing';
import { PING_UNITS, PING_WORD, asPingView, keepPings, pingPulse, pingedLine, assistTitle, assistWho, assistsLine, type HeldPing, type Ping } from './pings';
import type { BotKind } from '../../scripts/bots.ts';

type IndexEntry = DailyEntry & { title: string };
type State = 'loading' | 'attract' | 'intro' | 'play' | 'result' | 'final' | 'initials' | 'unsigned' | 'board';

const TEST = import.meta.env.VITE_TEST === '1';
const cv = document.getElementById('c') as HTMLCanvasElement;
const g = cv.getContext('2d')!;
// The slab view (slab.ts) draws attract, intro, play and result in 3D under #c, at the full or the lite tier; the flat
// tier keeps the 2D drawing. The speed guard (speed.ts) steps down the tiers on a slow device, and (Task 69.4) the tier
// this device was measured at stays in localStorage, so every load starts there and a reload never flips the view;
// ?view=flat, remembered in localStorage, or no WebGL2 starts flat. The Playwright flat project sets
// the same localStorage key, so it needs no URL. ?film (the film capture) always draws the full tier. The test build
// runs the guard as the booth does, unless a test asks it not to act (GUARD_OFF_KEY, as the Playwright projects do:
// their software WebGL is slow on purpose).
const slabCv = document.getElementById('slab') as HTMLCanvasElement;
// Task 59.8: the words' full-resolution canvas over #c, used while the flat view draws below full resolution
// (textlayer.ts; fit turns it on and off)
const textCv = document.getElementById('text') as HTMLCanvasElement;
const tg = textCv.getContext('2d')!;
let textLayer = false;
const QUERY = new URLSearchParams(location.search);
const VIEW = QUERY.get('view');
rememberView(VIEW, localStorage);
const CHOSEN = chosenView(VIEW, localStorage.getItem(VIEW_KEY));
// only a load with no view chosen by hand measures the device (and starts at its measured tier)
const DEVICE = CHOSEN === null && !QUERY.has('film') ? localStorage : undefined;
const LADDER = ladderFor(CHOSEN, QUERY.has('film'), DEVICE ? measuredTier(DEVICE) : null);
let ladder = new TierLadder(LADDER.start, LADDER.floor, sessionStorage, DEVICE);   // measures attract and play, guard acting or not
let watching = !(TEST && localStorage.getItem(GUARD_OFF_KEY) === 'off');
const ATTRACT_TILT = 40 * Math.PI / 180;   // attract: the whole table, 40 degrees from straight down
const ORBIT = Math.PI * 2 / 150;  // attract: one slow turn every 150 s
let slab: Slab | null = null;
// The slab's camera in intro and play (slabgeo.ts): the intro frames the runner and the goal from 30 degrees; play
// eases down to the film's low camera looking ahead of the runner, and back up whenever a sight near the runner would
// leave the screen (fairTilt). Eased on the game clock, so the film clock draws the same frames.
let slabTilt = FAIR_TILT_MIN;
let slabLook = 0;                 // how far into the look-ahead, 0..1
const IDLE_S = 10;
const SIGN_S = 30;        // the initials screen signs (or gives up) after this long without a press
const UNSIGNED_S = 2;

let state: State = 'loading';
let stateT = 0;                  // seconds in this state (wall clock)
let idleT = 0;
let index: IndexEntry[] = [];
let featured: string | null = null;   // the real moment every run ends on
const cache = new Map<string, LevelData>();
let walk: Walk;
// ids, inputs (one record.ts string per level) and pings (one record.ts pingsText per level, Task 61.2) are what the
// server replays to score the run; assists: each finished level's line assists
type Session = { ids: string[]; levels: LevelData[]; i: number; scores: number[]; outcomes: string[]; assists: number[]; inputs: string[]; pings: string[] };
let session: Session | null = null;
let run: Run | null = null;
let recorder = new Recorder();
let attractRun: Run | null = null;
let cam: Cam = { cx: 7500, cy: 7500, span: 15600 };
let camAim: Cam = cam;   // the eased play camera (guide.ts easeCam), before the flat view keeps it on the map
let camVel = STILL;   // its rates, still when play starts
let acc = 0;
let initials = ['A', 'A', 'A']; let initPos = 0; let initChanged = false;
// the unseen route the level search found, drawn green on the result screen (see routeToShow)
let shownRoute: { route: Route; label: string } | null = null;
// the same route for the level now playing: the gold arrow follows it, level 1 draws its trail (Task 41.1) and its
// gold ghost instead of the arrow (Task 50.1)
let playRoute: Route | null = null;
let bump: Bump | null = null;   // the last time a wall stopped the light (see bump.ts)
let closeAt = -1;   // the level time the last near miss was counted (engine.ts), -1 if none: "CLOSE!" shows from then
// Task 50.2: stateT when one of level 1's rewinds last took the run back (Task 61.3: it has two), -1 if none has
let rewoundAt = -1;
let resultView: ResultView | null = null;   // the result panel, laid out once when the level ends
let asking = false;   // "Still playing?": the level ended with no move input after its first second, or an intro waited WALK_OFF_S
let askedAt = 0;      // the stateT "Still playing?" opened at
let board: Entry[] = [];
let boardOffline = false;   // the server did not answer: the last board it gave, kept on this device
let lastRank = 0;
const keys = new Set<Dir>();
let sessions = 0;
let signed = 0;   // runs signed since the page loaded
// a fan is there: an arrow, stick or finger moved the light after the level's first MOVE_GRACE_S seconds (the press
// that starts or skips the intro, and a key still held from it, are not play)
let touched = false;
const MOVE_GRACE_S = 1;
let moved = false;   // the light has left the level's start: the danger warning may show (guide.ts warningsOn)
let nudge: Dir | null = null;   // the arrow that cut the intro short: the light's first step goes that way
// the intro's countdown began at this stateT; null while an intro after a result waits for a press (no time limit)
let countFrom: number | null = 0;
// seconds on an intro waiting for its press since the card opened or the last new press (a held key is not one)
let introIdleT = 0;
// arrows still held from the level before: they do not steer until released (or pressed again)
const stale = new Set<Dir>();

// ---------- data ----------
// the level data: data/ (GRID-derived, never in git), else on a clone without it the hand-made sample level in
// sample/ (scripts/sample.mjs), marked on screen
let dataDir = 'data/';
const SAMPLE_NOTE = 'Sample level, not real match data';
// a folder's index.json, or null when it is missing (a dev server answers a missing file with the page: not JSON)
async function indexIn(dir: string) {
  const r = await fetch(`${dir}index.json`).catch(() => null);
  return r?.ok ? r.json().catch(() => null) : null;
}
const loading = new Map<string, Promise<LevelData>>();   // one request per level, however many ask for it
function loadLevel(id: string): Promise<LevelData> {
  if (!loading.has(id)) loading.set(id, fetchLevel(id));
  return loading.get(id)!;
}
// ahead of need: a failed fetch is tried again when the level is needed
function prefetch(id: string) { loadLevel(id).catch(() => {}); }
async function fetchLevel(id: string): Promise<LevelData> {
  const r = await fetch(`${dataDir}levels/${id}.json`);
  const L = r.ok ? await r.json().catch(() => null) : null;
  if (!L) { loading.delete(id); throw new Error(`level ${id}: ${r.status}`); }
  cache.set(id, L);
  return L;
}
// first load (Task 27.4): only what attract's first frame draws, the index, the walk grid, the map and the fonts. The
// attract screen shows on the map alone (the board follows from go('attract')); its replay level and today's three
// load after that. The other levels load only on a staff key.
// Task 64: attract waits for no server call but the level index. Its first frame is the title on the dark table; the
// map layer and the slab (seconds of work on a slow or busy machine, as under software WebGL) are built just after it
// (dressMap), and the outbox is sent from then on. The marks below (performance.mark, fog:*) time each step.
async function boot() {
  const ix = (await indexIn('data/')) ?? (await indexIn('sample/'));
  performance.mark('fog:index');
  if (ix.sample) dataDir = 'sample/';
  const [wb, img] = await Promise.all([fetch(`${dataDir}walk.bin`).then(r => r.arrayBuffer()), loadMap(), loadFonts()]);
  performance.mark('fog:files');
  index = ix.levels;
  featured = ix.featured ?? null;
  walk = new Walk(new Uint8Array(wb));
  const kept = keptRun(sessionStorage, today(), id => id === featured || index.some(l => l.id === id));
  const back = kept && comesBack(kept, reloaded(), Date.now()) ? kept : null;
  go('attract');
  performance.mark('fog:attract');
  // a reload during a run resumes it (resume.ts); a level that fails to load leaves attract, as a fresh start would
  if (back) newSession(back.ids, back.inputs, back.pings, back).catch(() => {});
  else if (startWhenReady) newSession();
  startWhenReady = false;
  await afterFirstFrame();
  performance.mark('fog:shown');
  dressMap(img);
  keepSending();
  // a level that fails here leaves attract on the map alone; a press still starts a session, which asks again
  await startAttractReplay(index.find(l => l.id === ix.attract) || index[0]).catch(() => {});
  performance.mark('fog:replay');
  if (import.meta.env.PROD && !TEST) keepForOffline();
}
// the map layer and the slab, once attract has shown; a session starts only after them (newSession)
let dressed = false;
let mapDressed = () => {};
const dressedMap = new Promise<void>(done => { mapDressed = done; });
function dressMap(img: HTMLImageElement) {
  setWalls(walk.m);
  setMap(img);
  startSlab();
  dressed = true;
  performance.mark('fog:dressed');
  mapDressed();
}
// once the next frame is drawn, or after a moment where frames are held back (a hidden tab)
function afterFirstFrame() {
  return new Promise<void>(done => { requestAnimationFrame(() => done()); setTimeout(done, 250); });
}
// the map art as WebP (a tenth of the PNG's bytes); the PNG only where the WebP is missing or cannot be decoded
async function loadMap(): Promise<HTMLImageElement> {
  return decodedImage(`${dataDir}map.webp`).catch(() => decodedImage(`${dataDir}map.png`));
}
async function decodedImage(src: string): Promise<HTMLImageElement> {
  const img = new Image(); img.src = src;
  await img.decode();
  return img;
}
// the three faces the game draws with (index.html preloads them); a face that fails falls back to the system font
function loadFonts() {
  return Promise.all([document.fonts.load('600 20px "Inter"'), document.fonts.load('700 20px "Inter"'), document.fonts.load('500 20px "Fog Mono"')]).catch(() => {});
}
// after attract's first frame: the level it replays (the slab orbits the featured level), then today's three
async function startAttractReplay(att: { id: string }) {
  const first = loadLevel(slab && featured ? featured : att.id);
  for (const id of pickLevels()) prefetch(id);
  attractRun = new Run(await first, walk);
}

// the slab at the ladder's tier; with no slab (flat chosen, no WebGL2) the ladder starts flat
function startSlab() {
  const layer = ladder.tier === 'flat' ? null : slabLayerCanvas();
  slab = layer ? createSlab(slabCv, walk.m, layer, TEST, ladder.tier) : null;
  if (!slab) { ladder = new TierLadder('flat', LADDER.floor, sessionStorage); return; }
  slabCv.style.display = 'block';
  cv.style.background = 'transparent';
  fit();
}
// the speed guard, for as long as the booth runs: whenever the last seconds of attract and play were too slow, the
// slab steps down a tier (full, lite, then the flat view), and a slow flat view draws at the next lower resolution
function watchSpeed(ms: number) {
  if (state !== 'attract' && state !== 'play') return;
  if (ladder.measure(ms) === 'slow') slowDown();
}
function slowDown() { if (watching) stepDown(); }
function stepDown() {
  const tier = ladder.tier, res = ladder.res;
  if (!ladder.stepDown()) return;
  if (ladder.tier === 'flat' && slab) goFlat();
  else if (ladder.tier !== tier) { slab?.setTier(ladder.tier); fit(); }
  if (ladder.res !== res) fit();
}
// mid-session too: from this frame on every screen draws flat (each checks `slab`). The slab is dropped before its
// GPU memory is freed, so a context that fails to close cannot leave the game half on a dead slab.
function goFlat() {
  const old = slab!;
  slab = null;
  slabCv.style.display = 'none';
  cv.style.background = '';
  try { old.dispose(); } catch { /* the flat view has taken over; the canvas is hidden either way */ }
}

// ---------- leaderboard (server, with a local fallback so a booth works offline; see scores.ts) ----------
async function fetchBoard() {
  const b = await loadBoard();
  board = b.scores; boardOffline = b.offline;
}
// the signed row shows at once; the server's board, when it answers, is merged around it, matched by the run id
async function submitScore(ini: string, score: number) {
  const row = { initials: ini, score, at: Date.now(), run: newRunId() };
  showBoard(withRow(board, row), row);
  await signRun({ initials: ini, levels: session!.ids, inputs: session!.inputs, pings: session!.pings }, row);
  const b = await loadBoard();
  boardOffline = b.offline;
  if (state === 'board') showBoard(mergeSigned(b.scores, row), row);
  else board = b.scores;
}
function showBoard(list: Entry[], row: Entry) {
  board = list;
  lastRank = rankOf(list, row);   // one row per run (rows.ts)
}

// the service worker keeps the game and today's level files; the test build starts it only when a test asks (offline)
function keepForOffline() { cacheForOffline([`${dataDir}index.json`, ...pickLevels().map(id => `${dataDir}levels/${id}.json`)]); }

// ---------- flow ----------
function pickLevels(day = today()): string[] { return pickDaily(index, featured, day); }
let starting = false;   // two presses in one frame on attract start one session, not two
let startWhenReady = false;   // a press came while the game was still loading: start once it is ready
// inputs and pings: the levels already finished, one record.ts input and pingsText each, when a reload resumes the run
// (resume.ts); their scores and outcomes are their replay. back: the run kept when the page left, to come back then
async function newSession(ids = pickLevels(), inputs: string[] = [], pings: string[] = [], back: KeptRun | null = null) {
  if (starting) return;
  starting = true;
  try {
    const levels = await Promise.all(ids.map(loadLevel));
    await dressedMap;
    const kept = inputs.map((_, i) => pings[i] ?? '');
    session = { ids, levels, i: inputs.length, ...replayed(levels, walk, inputs, kept), inputs: [...inputs], pings: kept };
    sessions++;
    keepSession();
    if (back) resumeAt(back.at ?? 'intro', back.level ?? '', back.levelPings ?? '');
    else if (session.i < levels.length) startLevel(); else go('final');
  } finally { starting = false; }
}
// the run so far, kept for a reload in this tab: the levels and each finished level's input (resume.ts)
function keepSession() { if (session) keepRun(sessionStorage, { day: today(), ids: session.ids, inputs: session.inputs, pings: session.pings }); }
// Task 59.6: how this page was opened: a reload of this tab, or a new navigation
function reloaded() {
  const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
  return nav?.type === 'reload';
}
// the moment the page leaves, kept with the run for a reload within RESUME_S (resume.ts)
function keepLeaving() {
  const at = state as Moment;
  if (!session || !MOMENTS.includes(at)) return;
  const playing = at === 'play';
  keepRun(sessionStorage, {
    day: today(), ids: session.ids, inputs: session.inputs, pings: session.pings, at,
    level: playing ? recorder.text() : '', levelPings: playing ? pingsText(levelPings) : '', left: Date.now(),
  });
}
window.addEventListener('pagehide', keepLeaving);
// a reloaded run comes back on the screen the page left: the level in play at the frame it reached (its input so far
// played again), the result of the level just finished, the initials; else the next level's intro or the final screen
function resumeAt(at: Moment, level: string, pings: string) {
  const s = session!;
  if (at === 'result' && s.i > 0) resumeResult();
  else if (s.i >= s.levels.length) go(at === 'initials' ? 'initials' : 'final');
  else { startLevel(); if (at === 'play') resumePlay(level, pings); }
}
function resumeResult() {
  const s = session!;
  s.i--;
  startLevel();
  const hear = playAgain(s.inputs[s.i], s.pings[s.i]);
  while (!run!.outcome) { hear(); playFrame(run!, 0, 0); }   // as the server's replay ends a level whose input ran out
  showResult(run!);
}
function resumePlay(level: string, pings: string) {
  playAgain(level, pings);
  go('play');
  cam = camAim = playCam(run!); camVel = STILL;
}
// the level's frames played again on a kept input and the line's pings it heard (each before the step it came at, as
// record.ts replay hears them), with the light's state and record kept as play keeps them, and no sound; a rewind
// taken before the reload is not noted again (only play's update notes one). Gives the hearing of the pings still due,
// for frames played on after it
function playAgain(input: string, pings: string): () => void {
  const due = heardPings(pings) ?? [];
  let i = 0;
  const hear = () => { for (; i < due.length && due[i][0] <= run!.steps; i++) markFor(run!, due[i][1], due[i][2], due[i][3]); };
  for (const [dx, dy] of moves(input)) {
    if (run!.outcome) break;
    hear();
    playFrame(run!, dx, dy);
  }
  hear();
  return hear;
}
function startLevel() {
  run = new Run(session!.levels[session!.i], walk, rewindsFor(session!.i));
  playRoute = replayRoute(run.L, walk);
  ghostKeep = playRoute ? ghostKeeper(playRoute) : null;
  recorder = new Recorder();
  levelPings = [];
  assistAt = -1;
  touched = false;
  moved = false;
  nudge = null;
  shownRoute = null;
  bump = null;
  closeAt = -1;
  rewoundAt = -1;
  countFrom = session!.i === 0 ? 0 : null;
  stale.clear();
  if (session!.i > 0) for (const k of ALL_DIRS) if (rawHeld(k)) stale.add(k);
  introFrame = frameIntro(run);
  cam = introCam([run.x, run.y], run.L.goal, 0, viewSpan(FOLLOW_SPAN), introFrame);
  slabTilt = FAIR_TILT_MIN; slabLook = 0;
  acc = 0;
  go('intro');
}
// The intro card shows the runner and the goal together (Task 26.1): its camera frames both, the goal's whole ring
// in the card layout's frame, clear of the card's text, as the view draws them (the slab tilted as its intro is), and
// holds them there until the countdown is under way; the card fades out, and only then does the camera ease into the
// follow camera (Task 35.3: the card never covers the runner or the goal on the way). Task 28.4: the
// card's text goes in a side column where the map would leave a side of the screen dark (guide.ts introLayout), and
// the flat view moves the pair off the map's edge as far as the frame allows, so no third of the screen is empty.
let introFrame: Cam = { cx: 0, cy: 0, span: 1 };
let introLay: IntroLayout = TOP_LAYOUT;
function frameIntro(r: Run): Cam {
  const pts = introPoints([r.x, r.y], r.L.goal);
  introLay = introLayout(pts);
  const flat = frameAll(pts, introLay.frame);
  return slab ? slabFrame(flat, pts, introLay.frame, FAIR_TILT_MIN, RUNNER_Z) : ontoMap(flat, pts, introLay.frame, introLay.view);
}
// seconds into the intro's countdown: none while it waits for a press
const introClock = () => (countFrom === null ? 0 : stateT - countFrom);
function go(s: State) {
  if (state !== 'loading') screen++;   // a press on the loading screen is meant for attract: it starts the run (Task 22)
  state = s; stateT = 0; idleT = 0; introIdleT = 0; asking = false; lineCalled = null; linePinged = null; heldPings = []; resultHeardAt = 0;
  if (s !== 'result') slab?.setPaths(null);
  if (s === 'play') { startDrone(); sfx.start(); }
  if (s === 'result') { stopDrone(); }
  if (s === 'attract') { session = null; run = null; shownRoute = null; playRoute = null; ghostKeep = null; resultView = null; keys.clear(); stopDrone(); fetchBoard(); }
  if (s === 'attract' || s === 'board' || s === 'unsigned') dropRun(sessionStorage);   // signed or let go: a reload starts fresh
  if (s === 'initials') { initials = ['A', 'A', 'A']; initPos = 0; initChanged = false; }
}
function total() { return session ? session.scores.reduce((a, b) => a + b, 0) : 0; }

// ---------- input: arrow keys (WASD also works), a gamepad or a finger ----------
// Held arrows steer (held()). Presses go through a queue: every keydown, pad button or tap counts once, however short,
// and the screen answers it on the next frame (actOnPresses), in the order the presses came.
const DIRK: Record<string, Dir> = { ArrowUp: 'u', ArrowDown: 'd', ArrowLeft: 'l', ArrowRight: 'r', KeyW: 'u', KeyS: 'd', KeyA: 'l', KeyD: 'r' };
const presses = new PressQueue<SeenPress>();
// go() numbers each screen it opens; draw() notes the one on display. A press counts only on the screen that was on
// display when it came, so one meant for a screen that has just moved on never lands on the next (Task 23).
let screen = 0;
let shownScreen = 0;
// two arrows pressed together are one press, on the screen the first came on (presses.ts): a diagonal on a result
// leaves it and never also starts the next intro's countdown (Task 24)
const chords = new Chords();
let tickedMs = 0;   // test builds: the time __fog.tick stepped, so presses a test spaces by ticks are apart
// a press is timed when it was made (the event's own time), not when the page got round to it: keys pressed apart
// behind one slow frame arrive together, and are still apart
function pressNow(at = performance.now()) { return at + tickedMs; }
// test builds: act on the presses, then n frames of 1/fps seconds on a frozen wall clock
function advance(n: number, fps: number) {
  actOnPresses();
  for (let i = 0; i < n; i++) update(1 / fps);
  tickedMs += n * 1000 / fps;
}
function press(code: string, at?: number) {
  const k = DIRK[code];
  if (!k) return;
  words = 'keys';
  keys.add(k);
  queuePress(k, at);
}
// what the browser only allows inside an input event (sound, the Back guard) happens now; the screen's answer next frame
function queuePress(p: Press, at?: number) {
  unlock();
  guardBackOnce();
  if (p !== 'a') stale.delete(p);   // pressed again: it steers
  const filed = chords.file(p, pressNow(at), shownScreen, lettersShown());
  if (filed) presses.push(filed);
}
// the initials' letters are on display: every arrow there is a letter step of its own, however quick (Task 27)
function lettersShown() { return state === 'initials' && shownScreen === screen; }
function actOnPresses() { for (const s of presses.take()) if (pressedOn(s, screen)) act(s.p); }
// one press from any device; 'a' is the pad's A button or a tap, which only counts where a screen just needs a press
function act(k: Press) {
  idleT = 0; introIdleT = 0;
  if (state === 'loading') { if (!startWhenReady) sfx.blip(); startWhenReady = true; return; }
  if (state === 'attract') { sfx.blip(); newSession(); return; }
  if (state === 'intro') { introPress(k); return; }
  if (state === 'result') { resultPress(); return; }
  // the press that leaves YOUR RUN opens the initials and is used up here; the initials are deaf to any press after it
  if (state === 'final') { if (stateT >= FINAL_DEAF_S) go('initials'); return; }
  if (state === 'initials') {
    if (k === 'a' || stateT < INITIALS_DEAF_S) return;   // a press meant for the screen before is not a letter
    const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';   // the server only accepts three letters
    if (k === 'u' || k === 'd') { const i = A.indexOf(initials[initPos]); initials[initPos] = A[(i + (k === 'u' ? 1 : A.length - 1)) % A.length]; initChanged = true; sfx.move(); }
    if (k === 'r') { if (initPos < 2) { initPos++; sfx.blip(); } else { sfx.reached(); finish(initials.join('')); } }
    if (k === 'l' && initPos > 0) { initPos--; sfx.blip(); }
    return;
  }
  if (state === 'board' && stateT > 1.5) { go('attract'); }
}
// level 1: a press on the intro card starts the level at once; an arrow also moves the light, however short the tap.
// After a result: a press starts the countdown, and presses during it do nothing (play starts when it ends). Presses
// in its first INTRO_DEAF_S are a second tap meant for the result: the countdown waits for one of its own. A press
// that answers "Still playing?" only puts the card back: it waits for its press again.
function introPress(k: Press) {
  if (asking) { asking = false; sfx.blip(); return; }
  if (session!.i === 0) startNow(k);
  else if (countFrom === null && stateT >= INTRO_DEAF_S) { countFrom = stateT; sfx.blip(); }
}
function startNow(k: Press) {
  nudge = k === 'a' ? null : k;
  go('play');
}
function release(code: string) {
  downCodes.delete(code);
  const k = DIRK[code];
  if (!k) return;
  keys.delete(k);
  dropReleased();   // let go now, not at the next frame: an arrow up is never "held from the level before"
  letGo(k);
}
// Task 56.1: a key that goes down while it is already down is the keyboard repeating a held key, even when the event
// does not say so (some keyboards and remote desktops send repeats without the flag): never a new press
const downCodes = new Set<string>();
function repeated(e: KeyboardEvent) {
  const again = e.repeat || downCodes.has(e.code);
  downCodes.add(e.code);
  return again;
}
window.addEventListener('keydown', e => {
  if (DIRK[e.code]) e.preventDefault();
  if (repeated(e)) return;
  if (e.code === 'KeyR' && e.shiftKey) operatorR(performance.now());
  else if (e.code === 'KeyL' && e.shiftKey) loadAllLevels();
  else if (DIRK[e.code]) press(e.code, e.timeStamp || undefined);
  else if (asking) queuePress('a');   // "Still playing? Press any key": any key at all
});
window.addEventListener('keyup', e => { if (e.code === 'KeyR' || e.key === 'Shift') operatorRelease(); release(e.code); });
window.addEventListener('blur', () => { keys.clear(); downCodes.clear(); touchCancel(); operatorRelease(); });

// the pad is polled every PAD_POLL_MS, more often than a slow frame, so a short tap is never missed between two
// readings; a new direction or A is a press, a held stick or d-pad steers like a held arrow
const PAD_POLL_MS = 8;
let pad: PadInput = { dirs: new Set(), a: false, connected: false };
// prompts name the device in hand; a touch-first device (phone, tablet) says TAP / SWIPE from the first screen
let words: 'keys' | 'pad' | 'touch' = window.matchMedia('(pointer: coarse)').matches ? 'touch' : 'keys';
function pollPad() {
  const now = readPads(navigator.getGamepads?.() ?? []);
  const fresh = padPresses(pad, now);
  if ((now.connected && !pad.connected) || fresh.length) words = 'pad';
  for (const d of pad.dirs) if (!now.dirs.has(d)) letGo(d);
  pad = now;
  for (const p of fresh) queuePress(p);
}
setInterval(pollPad, PAD_POLL_MS);

// a finger: held, it steers like held arrows toward where it moved from its first touch; lifted, a tap is a press
// and a swipe is an arrow (the initials screen takes swipes)
// pressed: the finger down was already the press (intro, play), so lifting it is not a second one
let finger: { id: number; x0: number; y0: number; x: number; y: number; farthest: number; pressed: boolean } | null = null;
const fingerDirs = new Set<Dir>();
function touchStart(e: TouchEvent) {
  e.preventDefault();
  words = 'touch';
  if (finger) return;
  const t = e.changedTouches[0];
  const pressed = state === 'intro' || state === 'play';
  finger = { id: t.identifier, x0: t.clientX, y0: t.clientY, x: t.clientX, y: t.clientY, farthest: 0, pressed };
  if (pressed) queuePress('a');   // a finger down starts the level and steers at once
}
function fingerOffset(e: TouchEvent): [number, number] | null {
  const t = [...e.changedTouches].find(c => c.identifier === finger?.id);
  return t && finger ? [t.clientX - finger.x0, t.clientY - finger.y0] : null;
}
function touchMove(e: TouchEvent) {
  e.preventDefault();
  const d = fingerOffset(e);
  if (!d || !finger) return;
  finger.x = finger.x0 + d[0]; finger.y = finger.y0 + d[1];
  finger.farthest = Math.max(finger.farthest, Math.hypot(d[0], d[1]));
  fingerDirs.clear();
  for (const k of touchDirs(d[0], d[1])) fingerDirs.add(k);
}
function touchFinish(e: TouchEvent) {
  e.preventDefault();
  const d = fingerOffset(e);
  if (!d || !finger) return;
  const end = touchEnd(d[0], d[1], Math.max(finger.farthest, Math.hypot(d[0], d[1])));
  const pressed = finger.pressed;
  finger = null; fingerDirs.clear();
  if (pressed || state === 'play' || !end) return;
  queuePress(end === 'tap' ? 'a' : end);
}
function touchCancel() { finger = null; fingerDirs.clear(); }
cv.addEventListener('touchstart', touchStart, { passive: false });
cv.addEventListener('touchmove', touchMove, { passive: false });
cv.addEventListener('touchend', touchFinish, { passive: false });
cv.addEventListener('touchcancel', touchCancel);

const ALL_DIRS: Dir[] = ['u', 'd', 'l', 'r'];
function rawHeld(k: Dir) { return keys.has(k) || pad.dirs.has(k) || fingerDirs.has(k); }
function held(k: Dir) { return rawHeld(k) && !stale.has(k); }
// a stale arrow, once released, steers again the next time it is held
function dropReleased() { for (const k of stale) if (!rawHeld(k)) stale.delete(k); }
function steer(k: Dir) { return held(k) || nudge === k; }
function cue(keyWords: string, padText: string, touchText: string) { return words === 'touch' ? touchText : words === 'pad' ? padText : keyWords; }

// ---------- operator keys (staff only, hidden) ----------
// Shift+R twice within a second: back to the attract loop from any screen.
// The same combo on the attract screen, kept held for three seconds: clear today's board on this device.
// Only the local fallback board is cleared; the server board is never touched from the browser.
// Shift+L: fetch every level file (the first load fetches only today's).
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
  // the combo's own Shift may have answered "Still playing?": a press still queued for the screen it left would
  // start a session from the attract loop, or cut the next intro short
  presses.take();
  go('attract');
  showNotice('Back to attract');
}
function operatorRelease() {
  if (opHold === undefined) return;
  clearTimeout(opHold); opHold = undefined;
  notice = null;
}
// Shift+L: fetch every level, not only today's (a staff check of the whole set; the booth never needs it)
function loadAllLevels() {
  for (const l of index) prefetch(l.id);
  showNotice(`Loading all ${index.length} levels`);
}
function clearLocalBoard() {
  opHold = undefined;
  clearDeviceBoard();
  fetchBoard();
  showNotice("Today's board cleared on this device");
}

// ---------- kiosk: browser Back stays in the game ----------
// Back lands on an entry of the game's own, which is put back at once. It is pushed again on the first press, as
// browsers skip entries a page added before any user gesture.
let backGuarded = false;
function guardBack() { history.pushState({ fog: true }, ''); }
function guardBackOnce() {
  if (backGuarded) return;
  backGuarded = true;
  guardBack();
}
window.addEventListener('popstate', guardBack);
guardBack();

// leaves the initials screen at once, so a second press or the countdown can never sign twice
async function finish(ini: string) {
  signed++;
  go('board');
  await submitScore(ini, total());
}
// the countdown ran out: keep the run if the fan picked any letter, else let it go. Task 56.3: a run that makes
// today's top 10 is always kept, signed with the letters shown (the server takes three letters only, so not "???")
const keepsRun = () => initChanged || makesBoard(board, total());
function signOrLetGo() {
  if (keepsRun()) finish(initials.join(''));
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
let busyMs = 0;       // test builds: a slow device, this many ms of busy work every frame
let botDrive: ((r: Run) => [number, number]) | null = null;   // test builds: a scripted bot steers (__fog.bot)
function frame(now: number) {
  if (busyMs) spin(busyMs);
  const ms = now - last;
  last = now;
  actOnPresses();
  if (!manual) { watchSpeed(ms); update(frameSeconds(ms, speed)); draw(); }
  liveOut.tick(now, liveNow);
  askLine(now);
  askPings(now);
  askCode(now);
  requestAnimationFrame(frame);
}
function spin(ms: number) { const end = performance.now() + ms; while (performance.now() < end); }
// the live chase on the second monitor (live.ts, Task 28.5): the intro, play and result of the level being played, sent
// to /board in another window of this browser and, through the server (Task 35.4), to /board anywhere; nothing on the
// other screens. Task 50.4: the server's copy carries this window's booth code and key (pairing.ts), the same across
// levels and reloads
const pick = (n: number) => crypto.getRandomValues(new Uint32Array(1))[0] % n;
const paired = (out: Post): Post => ({ postMessage: m => out.postMessage({ ...m, pair: keptPair(sessionStorage, pick) }) });
const liveOut = new LiveSender(allOf(liveOuts()));
function liveOuts(): Post[] {
  const relay = paired(new ServerRelay(postLive, () => performance.now()));
  return typeof BroadcastChannel !== 'undefined' ? [new BroadcastChannel(LIVE_CHANNEL), relay] : [relay];
}
function postLive(body: string): Promise<boolean> {
  return fetch(LIVE_URL, { method: 'POST', headers: { 'content-type': 'application/json' }, body }).then(r => r.ok);
}
// ---------- the line's calls (Task 36) and pings (Task 39.1) ----------
// While the result shows, the game asks the server what the line called on this level (?game=: its own line only, so
// a second game on the same server never shows another's), and how many times it pinged. The called line shows once
// the level is settled, and only when a phone called; the pinged line only when a phone pinged; with no server neither.
const CALLS_URL = 'api/calls';
const CALLS_ASK_MS = 1000;
const PINGS_URL = 'api/pings';
let lineCalled: string | null = null;   // "The line called it: 7 of 10" on this result screen
let linePinged: string | null = null;   // "The line pinged 4 times" on this result screen
let callsAskedAt = -Infinity;
let callsAsking = false;
const askGame = (url: string) => fetch(`${url}?game=${encodeURIComponent(liveOut.src)}`, { cache: 'no-store' }).then(r => (r.ok ? r.json() : null));
function askLine(now: number) {
  if (state !== 'result' || lineCalled || callsAsking || now - callsAskedAt < CALLS_ASK_MS || !run || !session) return;
  callsAskedAt = now; callsAsking = true;
  const on = screen, level = { id: run.L.id, level: session.i };
  Promise.all([askGame(CALLS_URL), askGame(PINGS_URL)])
    .then(([c, p]) => {
      if (screen !== on) return;
      lineCalled = calledLine(splitFor(asSplit(c?.line), level));
      linePinged = pingedLine(asPingView(p).pinged);
    })
    .catch(() => {})
    .finally(() => { callsAsking = false; });
}
// While a level plays, the game asks for the line's pings twice a second and rings each for PING_MS where it was
// tapped (pings.ts); only pings on this level, and none once the level ends.
const PINGS_ASK_MS = 500;
let heldPings: HeldPing[] = [];
let pingsAskedAt = -Infinity;
let pingsAsking = false;
function askPings(now: number) {
  if (state !== 'play' || pingsAsking || now - pingsAskedAt < PINGS_ASK_MS || !run) return;
  pingsAskedAt = now; pingsAsking = true;
  const on = screen, id = run.L.id;
  askGame(PINGS_URL)
    .then(v => {
      const p = asPingView(v);
      if (screen === on && p.id === id) hearPings(p.pings, performance.now());
    })
    .catch(() => {})
    .finally(() => { pingsAsking = false; });
}
// Task 46.3: each new ping on an enemy's dot or dome marks that enemy, whose real path ahead the fan's screen and
// /board then draw. Task 61.2: the engine marks him (Run.ping, LINE_MARK_S of play), tested where the enemies stand
// as the game hears it (at most PINGS_ASK_MS late, well inside a dome), and each ping that marks one is kept with the
// level's input (levelPings), at the step it came, for the server's replay. A ping from an older server counts as phone 1.
let levelPings: HeardPing[] = [];
function hearPings(heard: Ping[], now: number) {
  const known = new Set(heldPings.map(p => p.id));
  heldPings = keepPings(heldPings, heard, now);
  for (const p of heard) if (!known.has(p.id)) markFor(run!, p.x, p.y, p.by ?? 1);
}
function markFor(r: Run, x: number, y: number, by: number) {
  if (levelPings.length < MAX_LEVEL_PINGS && r.ping(x, y, by)) levelPings.push([r.steps, x, y, by]);
}
const markedNow = () => run?.markedNow() ?? [];
// Task 61.2: the level time the last line assist was counted (engine.ts), -1 if none: "LINE ASSIST +50" shows from then
let assistAt = -1;
function drawLineAssist(r: Run, t: number) {
  const a = r.assists[r.assists.length - 1];
  if (assistAt >= 0 && a) drawAssist(g, assistTitle(ASSIST_POINTS), assistWho(a.phones, a.name), t - assistAt);
}
// the run's line assists so far: the levels finished, and the one in play (a finished level's are in session.assists)
function runAssists(): number {
  if (!session) return 0;
  const done = session.assists.reduce((a, b) => a + b, 0);
  return state === 'play' ? done + (run?.assists.length ?? 0) : done;
}
// Task 41.4: while an intro shows, the game asks once a second for the booth code its server gave it, and the intro
// card prints it, so a /board opened away from this game window can be told which game to show (null: no server, or
// its booth follows another game)
let gameCode: string | null = null;
let codeAskedAt = -Infinity;
let codeAsking = false;
function askCode(now: number) {
  if (state !== 'intro' || codeAsking || now - codeAskedAt < CALLS_ASK_MS) return;
  codeAskedAt = now; codeAsking = true;
  askGame(CALLS_URL)
    .then(c => {
      gameCode = isBoothCode(c?.b) ? c.b : null;
      if (gameCode) keepCode(sessionStorage, gameCode, pick);
    })
    .catch(() => { gameCode = null; })
    .finally(() => { codeAsking = false; });
}
function drawPings(r: Run) {
  const now = performance.now(), size = Math.max(36, PING_UNITS * H / cam.span);
  const keepOff: [number, number, number] = [...runnerLight(r), RUNNER_HALO];
  for (const p of heldPings) {
    const [x, y] = onScreen(p.x, p.y);
    drawPing(g, x, y, size, PING_WORD, pingPulse(now - p.at), keepOff);
  }
}
function liveNow(): LiveRun | null {
  const phase = state === 'intro' || state === 'play' || state === 'result' ? state : null;
  if (!phase || !run || !session) return null;
  const clock = clockAt(run.L, run.outcome?.t ?? run.t);
  const place = { level: session.i, levels: session.levels.length, phase, data: dataDir, goalName: goalLabel(run.L), clock, assists: runAssists() };
  return liveRun(run, place, markedNow());
}
function update(dt: number) {
  stateT += dt; idleT += dt;
  dropReleased();
  if (state === 'attract' && attractRun) { attractRun.t = (attractRun.t + dt) % attractRun.L.dur; }
  watchIntroIdle(dt);
  if (state === 'intro' && countFrom !== null && stateT - countFrom > INTRO_S) go('play');
  if (state === 'play' && run) {
    acc = rewindHeld() ? 0 : acc + dt;
    while (acc >= 1 / FPS && !run.outcome) {
      acc -= 1 / FPS;
      const [dx, dy] = botDrive ? botDrive(run) : [(steer('r') ? 1 : 0) - (steer('l') ? 1 : 0), (steer('u') ? 1 : 0) - (steer('d') ? 1 : 0)];
      nudge = null;
      const assisted = run.assists.length, rewinds = run.rewinds;
      if (playFrame(run, dx, dy)) { closeAt = run.t; sfx.close(); }
      if (run.assists.length > assisted) { assistAt = run.t; sfx.close(); }
      const b = nextBump(bump, run.blocked, run.t, run.x, run.y, dx, dy);
      if (b) { bump = b; sfx.bump(); }
      if (run.rewinds < rewinds) noteRewind();
    }
    sfx.danger(warningsOn(run.t, moved) ? nearestMargin(run) : Infinity, dt);
    sfx.tick(!run.outcome && shownWarning(run).alert === 2, dt);
    if (run.outcome) {
      session!.scores.push(run.score()); session!.outcomes.push(run.outcome.kind); session!.inputs.push(recorder.text());
      session!.assists.push(run.assists.length); session!.pings.push(pingsText(levelPings));
      keepSession();
      if (run.outcome.kind === 'caught') sfx.caught(); else if (run.outcome.kind === 'reached') sfx.reached(); else sfx.timeout();
      showResult(run);
    }
  }
  // the result waits for the fan; only one who walked off (no press for RESULT_WAIT_S) is moved on
  if (state === 'result' && !asking && idleT > RESULT_WAIT_S) next();
  // nobody touched anything for a whole level, or an intro waited WALK_OFF_S: ask, then free the booth
  if (asking && stillLeft() <= 0) go('attract');
  // a fan who walks off after the last level keeps the run: the final screen moves on, the initials screen signs
  if (state === 'final' && stateT > FINAL_WAIT_S) go('initials');
  if (state === 'initials' && idleT > SIGN_S) signOrLetGo();
  if (state === 'unsigned' && stateT > UNSIGNED_S) go('attract');
  // idle reset: a fan who walks away never blocks the next one
  if (state === 'board' && stateT > IDLE_S) go('attract');
  // camera (guide.ts): the intro frames the runner and the goal, then eases into the follow camera play keeps
  if (state === 'intro') { cam = camAim = introCam([run!.x, run!.y], run!.L.goal, introClock(), viewSpan(FOLLOW_SPAN), introFrame); camVel = STILL; }
  if (state === 'play') ({ cam: camAim, vel: camVel } = easeCam({ cam: camAim, vel: camVel }, playCam(run!), dt));
  if (state === 'play') cam = slab ? camAim : flatPlayCam(camAim, run!);
  if (state === 'play' && slab) easeSlabCam(run!, dt);
  if (state === 'play') cam = offHud(cam, run!);
}
// Task 65.2: the flat camera as drawn: the eased booth frame with the runner kept in the free screen under the
// phone's top HUD, stopped at the map's edge (guide.ts flatCam); the ease goes on from its own aim, never from this
function flatPlayCam(aim: Cam, r: Run): Cam {
  return flatCam(aim, [r.x, r.y], hudK > 1 ? topHudBottom() : 0);
}
// Task 65.4: the camera as drawn, moved so the light with YOU and level 1's ghost with its word keep out from under
// every HUD panel (guide.ts clearOfPanels); the ease goes on from its own aim, so the move goes once they are clear
function offHud(c: Cam, r: Run): Cam {
  const shown: Shown[] = [{ at: [r.x, r.y], reach: LIGHT_REACH }];
  if (trailShown()) shown.push({ at: ghostKeep!(r.frame, r.x, r.y).at, reach: GHOST_REACH });
  return clearOfPanels(c, shown, playHud(), slab ? onSlabAt : toScreen);
}
// a map point (at the light's height) on the screen of the slab camera that would aim at camera c (slab.ts aim)
function onSlabAt(c: Cam, x: number, y: number): [number, number] {
  const [ax, ay] = lookAhead(c.cx, c.cy, c.span, slabLook);
  return screenPoint(cameraPose(ax, ay, c.span, slabTilt, 0, SLAB_FOV), SLAB_FOV, x, y, PUCK_H) ?? [W / 2, H / 2];
}
// one engine frame of play on the move given, with the light's state and its record kept; whether it made a near miss
function playFrame(r: Run, dx: number, dy: number): boolean {
  if ((dx || dy) && r.t >= MOVE_GRACE_S) touched = true;
  const near = r.nearMisses.length, [x0, y0] = [r.x, r.y];
  r.step(dx, dy);
  if (trailShown()) ghostKeep!(r.frame, r.x, r.y);
  if (r.x !== x0 || r.y !== y0) moved = true;
  recorder.push(dx, dy);
  return r.nearMisses.length > near;
}
// Task 50.2: each catch level 1 takes back (engine.ts rewind; Task 61.3: the first two) holds the game REWIND_HOLD_S
// on the run where the rewind put it (Task 69.1: back in time, where the light itself was then, clear of every sight),
// under the rewind's note, then play goes on from there
const REWIND_HOLD_S = 1.2;
function noteRewind() {
  rewoundAt = stateT; acc = 0; closeAt = -1; assistAt = -1; bump = null;
  sfx.caught();
}
const rewindHeld = () => rewoundAt >= 0 && stateT - rewoundAt < REWIND_HOLD_S;
const rewindNote = () => (state === 'play' && rewindHeld() ? 'SEEN — TRY AGAIN FROM HERE' : '');
// Task 39.3: an intro card never drops a run. One waiting for its press asks "Still playing?" after WALK_OFF_S with no
// new press, as a level played with no move input does; only no answer in STILL_S frees the booth. Task 61.4: a held
// arrow, stick or finger is not activity (a stuck key kept the card up for minutes); only a key, button or finger
// going down is (act). Play has its own clock, the countdown ends in play, and the result moves on by itself
// (RESULT_WAIT_S).
function watchIntroIdle(dt: number) {
  if (state !== 'intro' || countFrom !== null || asking) return;
  introIdleT += dt;
  if (introIdleT > WALK_OFF_S) askStill();
}
function askStill() { asking = true; askedAt = stateT; introIdleT = 0; }
// seconds left before "Still playing?" with no answer goes back to attract
const stillLeft = () => STILL_S - (stateT - askedAt);
// down toward the film's tilt gently, back up to keep a sight in view quickly
function easeSlabCam(r: Run, dt: number) {
  slabLook += (1 - slabLook) * (1 - Math.pow(0.2, dt));
  const want = fairTilt([r.x, r.y], slabAim(), cam.span, sightCircles(r, r.t));
  slabTilt += (want - slabTilt) * (1 - Math.pow(want < slabTilt ? 0.0005 : 0.3, dt));
}
// the play camera's aim: a little ahead of the runner-centred camera
function slabAim() { return lookAhead(cam.cx, cam.cy, cam.span, slabLook); }
const slabCam = (): Cam => { const [cx, cy] = slabAim(); return { cx, cy, span: cam.span }; };
// the play camera's span in the view drawn: the flat view draws the light at the slab's size, so it moves as far on screen
const viewSpan = (span: number) => (slab ? span : runnerSpan(span));

// ---------- the route that existed ----------
// after any run, the unseen route the level was shipped with, drawn whole; the label compares it with the run
function routeToShow(r: Run, route: Route | null) {
  const o = r.outcome!;
  if (!route) return null;
  const s = route.arrival.toFixed(1);
  if (o.kind !== 'reached') return { route, label: `A route existed: ${s} s, unseen.` };
  const yours = Math.round(o.t * 10), its = Math.round(route.arrival * 10);
  if (yours > its) return { route, label: `The level's route: ${s} s.` };
  return { route, label: yours < its ? `Faster than the level's route: ${s} s.` : `As fast as the level's route: ${s} s.` };
}
// ---------- result screen ----------
// The replay freezes at the moment the level ended. One look (Task 27.1): the verdict, one lesson in big type, what
// really happened in one line, the points and close calls, then the prompt; at most PANEL_WORDS words, all in one
// panel on the left, laid out once (lines wrap, never cut). The lines on the map carry their own tags instead of a
// legend. The camera fits the paths into the free area beside the panel, so the panel never covers them.
type Line = { s: string; x: number; y: number; size: number; color: string; weight: number };
interface ResultView { box: Box; lines: Line[]; promptY: number; k: number }
const PANEL_X = 28, PANEL_Y = 26, PANEL_W = 780, PANEL_PAD = 28, PANEL_MAX_W = 1150;
const STILL_S = 10;           // "Still playing?" counts down this long, then back to attract
const PANEL_WORDS = 25;
const VERDICT_SIZE = 64, LESSON_SIZE = 48, SMALL_SIZE = 30;   // canvas units at full size; SMALL_SIZE is the smallest
const LINE_TAG_SIZE = 30;
const FREE_GAP = 32, FIT_PAD = 350, FIT_MIN = 2000;
// the result panel's and the line tags' scale (hud.ts resultScale), set by fit(): 1 on the booth screen
let resultK = 1;

function showResult(r: Run) {
  const route = replayRoute(r.L, walk);
  shownRoute = routeToShow(r, route);
  go('result');
  heldOver = new Set(ALL_DIRS.filter(rawHeld));
  if (!touched && r.outcome!.t >= MOVE_GRACE_S) askStill();   // over inside its first second: no time to have moved
  resultView = layoutResult(r, route);
  cam = fitResult(r, resultView.box);
  slab?.setPaths({ gold: [goldPath(r)], white: realPath(r), green: shownRoute ? [shownRoute.route.pts] : [], span: cam.span });
}
// Task 46.3: the result takes a press only after RESULT_DEAF_S with no arrow. A press inside that, or an arrow let go,
// starts it again, so taps or a hold that go on across the level's end never skip the result. Task 56.1: only a new
// press leaves it: an arrow held down makes no press however long it is held (keydown skips repeats), so a hold
// never leaves the result, and a new arrow pressed while another is held still does once the wait is over.
// Task 57.2: only letting go of an arrow held across the level's end starts the wait again. The release of a press
// made on the result itself does not: that press already did what it does (left, restarted the wait, or answered
// "Still playing?"), and a quick tap whose key comes up before the next frame acts on its press still leaves.
let resultHeardAt = 0;   // stateT when the result last heard an arrow it did not take, or one held over let go
let heldOver = new Set<Dir>();   // arrows already held when the result opened, not yet let go
const resultOpen = () => stateT - resultHeardAt > RESULT_DEAF_S;
function letGo(k: Dir) { if (state === 'result' && heldOver.delete(k)) resultHeardAt = stateT; }
function resultPress() {
  if (asking) { asking = false; stateT = RESULT_DEAF_S; resultHeardAt = 0; sfx.blip(); return; }   // the run goes on where it was
  if (resultOpen()) next();   // "ARROW KEY FOR NEXT" shows, and works, from then on
  else resultHeardAt = stateT;
}

function layoutResult(r: Run, route: Route | null): ResultView {
  const k = resultK, textW = Math.min(PANEL_W * k, PANEL_MAX_W) - 2 * PANEL_PAD;
  const lines: Line[] = [];
  const x = PANEL_X + PANEL_PAD;
  let y = PANEL_Y + 8 * k;
  const add = (s: string, size: number, color: string, weight = 700) => {
    for (const part of wrapText(g, s, textW, size * k, weight)) { y += Math.round(size * k * 1.3); lines.push({ s: part, x, y, size: size * k, color, weight }); }
    y += Math.round(10 * k);
  };
  const head = verdict(r), really = reallyLine(r.L);
  const left = PANEL_WORDS - [head, really, ...promptLines().map(p => p.s)].reduce((n, s) => n + countWords(s), 0);
  // the lesson is the takeaway (Task 27.1): the points line gives up the route's share before the lesson goes
  const forms = pointsLines(r, route);
  const points = forms.find(p => lessonIn(r, route, left - countWords(p))) ?? forms[0];
  const teach = lessonIn(r, route, left - countWords(points));
  add(head, VERDICT_SIZE, r.outcome!.kind === 'reached' ? COL.goal : COL.gold, 800);
  if (teach) add(teach, LESSON_SIZE, COL.text, 800);
  add(really, SMALL_SIZE, COL.dim, 600);
  add(points, SMALL_SIZE, COL.gold, 700);
  const promptY = y + Math.round(56 * k);
  y = promptY + promptLines().length * Math.round(42 * k);
  return { box: [PANEL_X, PANEL_Y, PANEL_X + textW + 2 * PANEL_PAD, y + PANEL_PAD], lines, promptY, k };
}
// one line; a catch level's win is the rescue ("You got Loki out.", lesson.ts madeItLine)
function verdict(r: Run) {
  const o = r.outcome!;
  if (o.kind === 'reached') return madeItLine(r.L);
  return o.kind === 'caught' ? `SEEN BY ${o.by.toUpperCase()}` : "TIME'S UP";
}
// the level's score with what it paid for, longest first: short of the goal, the share of the route gained (never the
// time survived, Task 41.2); and the close calls, as the lesson's closest call reads (lesson.ts callsPhrase)
function pointsLines(r: Run, route: Route | null): string[] {
  if (!r.moved) return ['+0 POINTS: the light never moved'];
  const pts = `+${r.score()} POINTS`, calls = callsPhrase(r, route);
  if (r.outcome!.kind === 'reached') return [`${pts} · ${calls}`];
  return [`${pts} · ${Math.round(r.progress() * 100)}% of the route · ${calls}`, `${pts} · ${calls}`];
}

// the fan's path up to where the light stopped, and the real pro's up to where he stood at that moment, in pieces
// broken at his deaths, blinks and gaps, never across a wall (engine.ts realPieces, Task 59.3)
function goldPath(r: Run): [number, number][] { return [...r.path.map(p => [p[1], p[2]] as [number, number]), [r.x, r.y]]; }
function realPath(r: Run): [number, number][][] {
  return realPieces(r.L.fan_path, r.allies.find(a => a.fan)?.tr ?? null, r.walk, r.outcome!.t);
}
function resultFree(box: Box): Box { return [box[2] + FREE_GAP, 40, W - 40, H - 40]; }
// the goal ring's left, right, bottom and top points (map units)
function goalRingPoints(L: LevelData): [number, number][] {
  const [gx, gy] = L.goal;
  return [[gx - GOALR, gy], [gx + GOALR, gy], [gx, gy - GOALR], [gx, gy + GOALR]];
}
// the start, all paths, the catch mark (the light's last point) and the whole goal ring inside the free area beside
// the panel, FIT_PAD map units in from its edges
function fitResult(r: Run, box: Box): Cam {
  const pts = [r.L.start, ...goalRingPoints(r.L), ...goldPath(r), ...realPath(r).flat(), ...(shownRoute?.route.pts ?? [])];
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const bw = Math.max(FIT_MIN, x1 - x0 + 2 * FIT_PAD), bh = Math.max(FIT_MIN, y1 - y0 + 2 * FIT_PAD);
  const [fx0, fy0, fx1, fy1] = resultFree(box);
  const span = Math.max(bw * H / (fx1 - fx0), bh * H / (fy1 - fy0));
  const s = H / span;
  return { cx: (x0 + x1) / 2 - ((fx0 + fx1) / 2 - W / 2) / s, cy: (y0 + y1) / 2 + ((fy0 + fy1) / 2 - H / 2) / s, span };
}
// the danger warning (engine.ts danger()) for where the light is now
function warningAt(r: Run): Warning {
  const threats = danger(r.L, r.t, r.x, r.y);
  return { threats, alert: alertLevel(threats) };
}
// the warning and the red edge as drawn: off at a calm start (guide.ts warningsOn), however close a sight is
function shownWarning(r: Run): Warning {
  return warningsOn(r.t, moved) ? warningAt(r) : { threats: [], alert: 0 };
}
function dangerEdge(r: Run) {
  return warningsOn(r.t, moved) ? Math.max(0, Math.min(1, 1 - nearestMargin(r) / 900)) : 0;
}
function nearestMargin(r: Run) {
  let m = 1e9;
  for (const e of r.enemies) { if (!e.tr.isAlive(r.t)) continue; const [x, y] = e.tr.at(r.t); m = Math.min(m, Math.hypot(r.x - x, r.y - y) - RC); }
  return m;
}

// ---------- drawing ----------
function draw() {
  shownScreen = screen;
  const k = cv.width / W;   // one scale for both axes, so text is never squeezed
  g.setTransform(k, 0, 0, k, 0, 0);
  // lay text out as at 1920x1080 and scale it, instead of hinting it at the tiny device size of a phone,
  // where whole-pixel glyph advances eat the spaces ("TODAY'S BEST" at 390 px wide)
  g.textRendering = 'geometricPrecision';
  if (textLayer) { tg.setTransform(1, 0, 0, 1, 0, 0); tg.clearRect(0, 0, textCv.width, textCv.height); }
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
// The level panel in the top-left corner: the teams (on two lines when long), the game and its clock. At most 22% of
// the screen's width at 1280x720, where the HUD is drawn at full size (Task 26.4); the event and the date are on the
// intro card.
// Task 61.6: on a short screen (a phone held sideways, hud.ts legendShown false) the HUD is compact: the teams on one
// line and the goal line ("Reach the ... unseen") in this panel, under them, instead of a banner over the play area;
// a shorter time panel. Grown by hudK, the whole HUD (these, the score line and the minimap) stays under a fifth of
// the screen at 844x390. The booth screens (1920x1080, 1280x720) are unchanged.
const LEVEL_PANEL: Box = [28, 26, 418, 176];
const SHORT_LEVEL_PANEL: Box = [28, 26, 548, 196];
const GOAL_ROW: Box = [28, 72, 548, 116];   // the goal line's row in SHORT_LEVEL_PANEL
const compactHud = () => !hudLegend;
const levelPanel = () => (compactHud() ? SHORT_LEVEL_PANEL : LEVEL_PANEL);
function hudLevel(L: LevelData, gameClock: string) {
  const [x0, y0, x1, y1] = levelPanel(), w = x1 - x0 - 44;
  panel(g, x0, y0, x1 - x0, y1 - y0);
  if (compactHud()) {
    text(g, L.teams, x0 + 24, y0 + 36, Math.max(HUD_SMALLEST, fitSize(g, L.teams, w, 26)), COL.text, 700);
    const goal = `Reach the ${goalLabel(L)} unseen`;
    text(g, goal, x0 + 24, GOAL_ROW[3] - 10, Math.max(HUD_SMALLEST, fitSize(g, goal, w, 30, 800)), COL.goal, 800);
  } else {
    wrapText(g, L.teams, w, 26).slice(0, 2).forEach((s, i) => text(g, s, x0 + 24, y0 + 36 + i * 32, 26, COL.text, 700));
  }
  text(g, `Game ${L.game}`, x0 + 24, y1 - 20, 24, COL.dim, 600);
  text(g, gameClock, x1 - 20, y1 - 18, 40, COL.gold, 500, 'right', FONT.mono);
}
// the slab under the 2D canvas, which is cleared so the slab shows; the HUD is drawn on top as before
function drawSlab(c: Cam, tilt: number, yaw: number, r: Run, t: number, circles: boolean, runner: [number, number] | null, pulse: number) {
  g.clearRect(0, 0, W, H);
  slab!.render({ cam: c, tilt, yaw, run: r, t, circles, runner, pulse });
}
const onSlab: Project = (x, y, z) => slab!.project(x, y, z);
// how long a session takes, from the median measured by scripts/runlength.mjs (numbers.json, read at build time)
const RUN_LINE = __RUN_MEDIAN_S__ === null ? '' : runLine(LEVELS_PER_RUN, __RUN_MEDIAN_S__);
// until its replay level is in (the first frame, Task 27.4), attract is the map alone, flat in both views.
// Task 28.4: the flat map ran under the footer ("Replaying: ..."); it is now framed whole in ATTRACT_MAP, above the
// footer and left of today's best. The slab's orbit keeps its own, wider camera.
const ATTRACT_MAP: Box = [W / 2 - 485, 30, W / 2 + 485, 1000];
const ATTRACT_SLAB: Cam = { cx: MAPN / 2, cy: MAPN / 2, span: 15600 };
const ATTRACT_FLAT: Cam = (() => {
  const [, y0, , y1] = ATTRACT_MAP, span = MAPN * H / (y1 - y0);
  return { cx: MAPN / 2, cy: MAPN / 2 + ((y0 + y1) / 2 - H / 2) * span / H, span };
})();
const BEST_PANEL: Box = [W - 420, 640, W - 40, 970];
function attractFooter(r: Run | null): { s: string; box: Box } | null {
  if (!r) return null;
  const s = `Replaying: ${r.L.teams}, game ${r.L.game}, ${clockAt(r.L, r.t)}`;
  g.font = `500 24px ${FONT.mono}`;
  return { s, box: lineBox(W / 2, 1040, 24, g.measureText(s).width) };
}
function drawAttract() {
  const r = attractRun;
  if (!r) drawMap(g, ATTRACT_FLAT, 0.95);
  else if (slab) drawSlab(ATTRACT_SLAB, ATTRACT_TILT, stateT * ORBIT, r, r.t, true, null, stateT);
  else { drawMap(g, ATTRACT_FLAT, 0.95); drawWorld(g, ATTRACT_FLAT, r, r.t, { circles: true, labels: false, fan: false }); }
  vignette(g, 0);
  g.fillStyle = 'rgba(3,5,10,0.55)'; g.fillRect(0, 0, W, H);
  text(g, 'FOG RUNNER', W / 2, 330, 150, COL.text, 800, 'center');
  text(g, dataDir === 'sample/' ? SAMPLE_NOTE : 'Real Cloud9 games. Ten real pros. Stay unseen.', W / 2, 410, 40, dataDir === 'sample/' ? COL.gold : COL.dim, 600, 'center');
  if (RUN_LINE) text(g, RUN_LINE, W / 2, 470, 32, COL.goal, 700, 'center');
  g.globalAlpha = 0.75 + 0.25 * Math.sin(stateT * 5);   // always shown: it breathes, it never blinks off
  text(g, cue('PRESS ANY ARROW KEY', 'PRESS A OR ANY DIRECTION', 'TAP TO PLAY'), W / 2, 560, 46, COL.gold, 800, 'center');
  g.globalAlpha = 1;
  const foot = attractFooter(r);
  if (foot) text(g, foot.s, W / 2, 1040, 24, COL.faint, 500, 'center', FONT.mono);
  if (board.length) {
    const [px0, py0, px1, py1] = BEST_PANEL;
    panel(g, px0, py0, px1 - px0, py1 - py0);
    text(g, "TODAY'S BEST", W - 392, 685, 26, COL.goal, 800);
    if (boardOffline) text(g, 'offline', W - 70, 685, 24, COL.dim, 700, 'right', FONT.mono);
    board.slice(0, 5).forEach((b, i) => { text(g, `${i + 1}. ${b.initials}`, W - 392, 735 + i * 46, 30, COL.text, 700, 'left', FONT.mono); text(g, String(b.score), W - 70, 735 + i * 46, 30, COL.gold, 700, 'right', FONT.mono); });
  }
}
function drawIntro() {
  const r = run!;
  const card = cardAlpha(introClock());
  const avoid = card > 0 ? [introLay.band, introLay.prompt] : [introLay.prompt];
  if (slab) {
    drawSlab(cam, FAIR_TILT_MIN, 0, r, 0, stateT > 1.5, [r.x, r.y], stateT);
    drawSlabOverlay(g, onSlab, H / cam.span, r, 0, PUCK_H, avoid, [r.x, r.y], stateT);
  } else {
    drawMap(g, cam);
    drawWorld(g, cam, r, 0, { circles: stateT > 1.5, runner: [r.x, r.y], pulse: stateT, avoid });
  }
  vignette(g, 0, vignetteStrength(0));
  g.fillStyle = `rgba(3,5,10,${Math.max(0, 0.45 - stateT * 0.3).toFixed(3)})`; g.fillRect(0, 0, W, H);
  if (card > 0) {
    g.globalAlpha = card;
    drawCardBand(introLay);
    for (const l of introLines()) text(g, l.s, l.x, l.y, l.size, l.color, l.weight, 'center');
    g.globalAlpha = 1;
  }
  const p = introPromptLine();
  text(g, p.s, p.x, p.y, p.size, COL.gold, 800, 'center');
  if (asking) text(g, stillCountdown(), p.x, p.y + 46, SMALL_SIZE, COL.dim, 800, 'center', FONT.mono);
}
// the card's dark backing: solid between BAND_FADE's fractions, fading to nothing toward the map; a side column is
// solid from the screen's edge and fades only on its inner edge
function drawCardBand(lay: IntroLayout) {
  const [x0, y0, x1, y1] = lay.band;
  const top = lay.side === 'top';
  const grad = top ? g.createLinearGradient(0, y0, 0, y1) : lay.side === 'left' ? g.createLinearGradient(x0, 0, x1, 0) : g.createLinearGradient(x1, 0, x0, 0);
  grad.addColorStop(0, top ? 'rgba(3,5,10,0)' : 'rgba(3,5,10,0.82)');
  if (top) grad.addColorStop(BAND_FADE[0], 'rgba(3,5,10,0.82)');
  grad.addColorStop(BAND_FADE[1], 'rgba(3,5,10,0.82)'); grad.addColorStop(1, 'rgba(3,5,10,0)');
  g.fillStyle = grad; g.fillRect(x0, y0, x1 - x0, y1 - y0);
}
// the intro's bottom line, centred in the layout's prompt box, on one line that fits it
function introPromptLine() {
  const [x0, , x1, y1] = introLay.prompt, s = introPrompt();
  return { s, x: (x0 + x1) / 2, y: y1 - 20, size: fitSize(g, s, x1 - x0, 40, 800) };
}
// The card's lines, the league line with them (Task 28.4: it sat 53 px under the others, on the band's faded edge,
// over the map by the goal's ring and name): stacked from the top, centred in the layout's text box (card.ts). Across
// the top each line is shrunk to fit on one line; in a side column a long line wraps at its size instead. Level 1's
// card is one line in either (Task 47.4: wrapped in a side column, it read as two), shrunk to fit.
const INTRO_GAP = 12;
function introLines(): { s: string; size: number; color: string; weight: number; x: number; y: number; box: Box }[] {
  const lines = firstCard() ? firstCardLines() : cardLines();
  const [x0, top, x1, bottom] = introLay.text, x = (x0 + x1) / 2;
  const wrapped = introLay.side === 'top' || firstCard()
    ? lines.map(l => ({ ...l, size: fitSize(g, l.s, x1 - x0, l.size, l.weight) }))
    : lines.flatMap(l => wrapText(g, l.s, x1 - x0, l.size, l.weight).map(s => ({ ...l, s })));
  const k = stackScale(wrapped.map(l => l.size), top, bottom, INTRO_GAP);
  const laid = wrapped.map(l => ({ ...l, size: l.size * k }));
  const ys = stackLines(laid.map(l => l.size), top, bottom, INTRO_GAP);
  return laid.map((l, i) => {
    g.font = `${l.weight} ${l.size}px ${FONT.ui}`;
    return { ...l, x, y: ys[i], box: lineBox(x, ys[i], l.size, g.measureText(l.s).width) };
  });
}
// Task 46.2: a fast first win. Level 1's card is one line, then the booth code when a line can call (the phones need
// it). The featured level keeps its rescue card even when a test plays it first (a fan's session has it third).
// Task 53.2: it says only what is true: the ghost walks the proven route (a way out), not that following it gets a fan
// out (re-measured at 0a6f509, the ghost follower got out from 0% of starts on every level)
const FIRST_LINE = 'The gold ghost shows a way out. Get out unseen.';
const firstCard = () => session!.i === 0 && run!.L.id !== featured;
const boothCodeLine = () => (gameCode ? [{ s: `BOOTH CODE ${gameCode}`, size: 26, color: COL.dim, weight: 700 }] : []);
function firstCardLines() {
  return [{ s: FIRST_LINE, size: 56, color: COL.gold, weight: 800 }, ...boothCodeLine()];
}
function cardLines() {
  const L = run!.L;
  const tier = ['', 'ROOKIE', 'PRO', 'THE REAL MOMENT'][Math.min(3, session!.i + 1)];
  const task = taskLine(L, goalLabel(L));
  const who = introWho();
  const wait = waitLine(L, playRoute, trailShown());
  return [
    { s: `LEVEL ${session!.i + 1} / ${LEVELS_PER_RUN} · ${tier}`, size: 36, color: COL.goal, weight: 800 },
    { s: `${L.teams} · Game ${L.game} · ${L.date}`, size: 44, color: COL.text, weight: 800 },
    { s: task, size: 40, color: COL.text, weight: 600 },
    ...(trailShown() ? [{ s: 'The gold ghost shows a way out.', size: 36, color: COL.gold, weight: 800 }] : []),
    ...(wait ? [{ s: wait, size: 34, color: COL.gold, weight: 700 }] : []),
    ...(who ? [{ s: who, size: 34, color: COL.gold, weight: 600 }] : []),
    ...(L.event ? [{ s: L.event.replace(' - ', ' · '), size: 26, color: COL.dim, weight: 600 }] : []),
    ...boothCodeLine(),
  ];
}
// on the featured level, who the player is (Task 24: "a non-fan won't know who Loki is")
function introWho() { return run && run.L.id === featured ? whoLine(run.L) : ''; }
// a later level waits for a press, then counts down; the countdown says only that (Task 24: no "or press" on it)
function introPrompt() {
  if (asking) return stillAsk();
  if (countFrom === null) return cue('PRESS AN ARROW KEY TO START', 'PRESS A OR ANY DIRECTION TO START', 'TAP TO START');
  return `GO IN ${Math.max(1, Math.min(3, Math.ceil(INTRO_S - (stateT - countFrom))))}`;
}
// HUD panels, the minimap (with its legend on a tall screen), and the bottom lines, each with the screen corner or
// edge it grows from on a short screen (hud.ts); words over the map stay off them. Grown, the goal line at the bottom
// would meet the score line, so it is lifted above it.
const MINI = { x: 40, y: H - 450, size: MINI_SIZE };
const SCORE_LINE: Box = [W - 600, 1020, W - 30, 1062];
let hudK = 1;          // the play HUD's scale, from the canvas's height on screen (fit)
let hudLegend = true;  // the minimap's legend is drawn (fit)
let hudMini = true;    // the minimap is drawn (fit)
let miniK = 1;         // the minimap's scale, at most hudK (fit)
const goalLift = () => (hudK > 1 ? (H - SCORE_LINE[1]) * hudK + 8 : 0);
const GOAL_BANNER: Box = [W / 2 - 380, 1014, W / 2 + 380, 1064];   // "Reach the ... unseen" at hudK 1
function playHud(): Box[] {
  const banner = compactHud() ? [] : [{ box: GOAL_BANNER, at: [W / 2, H] as [number, number], lift: goalLift() }];
  const parts: { box: Box; at: [number, number]; lift?: number; k?: number }[] = [
    { box: levelPanel(), at: [0, 0] },
    { box: timePanel(), at: [W, 0] },
    ...banner,
    { box: SCORE_LINE, at: [W, H] },
  ];
  if (hudMini) parts.push({ box: minimapBox(MINI.x, MINI.y, MINI.size, hudLegend), at: [0, H], k: miniK });
  return parts.map(p => hudBox(p.box, p.at, p.lift, p.k));
}
// a HUD part's box as drawn: scaled by k (hudK unless given) toward its anchor, lifted `lift` canvas units
function hudBox(box: Box, [ax, ay]: [number, number], lift = 0, k = hudK): Box {
  const [x0, y0, x1, y1] = scaleBox(box, ax, ay, k);
  return [x0, y0 - lift, x1, y1 - lift];
}
// where the goal line is drawn: the banner, or on a short screen its row in the level panel (Task 61.6)
const bannerBox = () => (compactHud() ? hudBox(GOAL_ROW, [0, 0]) : hudBox(GOAL_BANNER, [W / 2, H], goalLift()));
// draw one HUD part scaled by k (hudK unless given) toward its corner or edge (ax, ay), lifted `lift` canvas units
function hudAt(ax: number, ay: number, drawPart: () => void, lift = 0, k = hudK) {
  g.save(); g.translate(ax, ay - lift); g.scale(k, k); g.translate(-ax, -ay);
  drawPart();
  g.restore();
}
function drawPlay() {
  const r = run!; const L = r.L;
  const t = r.t + Math.min(acc, 1 / FPS);
  const hud = playHud();
  seeSights(r);   // aims the slab first: the arrow and the ghost are placed through this frame's camera (Task 65.3)
  const arrow = goalArrow(r, t);
  shownArrow = arrow;
  const warning = shownWarning(r);
  const ghost = ghostNow(r);
  shownGhost = ghost;
  const word = ghost && ghostWord(ghost);
  const avoid = [...hud, ...shownMarks.map(m => m.box), ...(word ? [ghostWordBox(g, ...ghost!.at, word)] : [])];
  if (slab) {
    drawSlab(slabCam(), slabTilt, 0, r, t, true, [r.x, r.y], t);
    drawTrail(r);
    if (ghost) drawGhost(g, ...ghost.at, t);
    drawSlabOverlay(g, onSlab, H / cam.span, r, t, PUCK_H, avoid, [r.x, r.y], t, arrow, warning, [], [], markedNow());
    drawBump(g, cam, bump, t, onSlab);
  } else {
    drawMap(g, cam);
    drawTrail(r);
    if (ghost) drawGhost(g, ...ghost.at, t);
    drawWorld(g, cam, r, t, { runner: [r.x, r.y], avoid, arrow, warning, marked: markedNow() });
    drawBump(g, cam, bump, t);
  }
  vignette(g, dangerEdge(r), vignetteStrength(r.t));
  if (closeAt >= 0) drawClose(g, ...runnerOnScreen(r), t - closeAt);
  drawPings(r);
  drawLineAssist(r, t);
  if (guideNow(r)?.wait) drawWait(g, ...runnerOnScreen(r), t);
  if (word) drawGhostWord(g, ...ghost!.at, t, word);
  if (arrow) drawGoalArrow(g, arrow, arrowColor());
  for (const m of shownMarks) drawSightMark(g, m.mark, m.label, hudK);
  hudAt(0, 0, () => hudLevel(L, clockAt(L, r.t)));
  hudAt(W, 0, () => hudTime(L.dur - r.t, L.dur));
  if (!compactHud()) hudAt(W / 2, H, () => text(g, `Reach the ${goalLabel(L)} unseen`, W / 2, 1052, 34, COL.goal, 800, 'center'), goalLift());
  hudAt(W, H, () => text(g, `LEVEL ${session!.i + 1}/${LEVELS_PER_RUN}   SCORE ${total()}`, W - 40, 1052, 26, COL.dim, 700, 'right', FONT.mono));
  if (hudMini) hudAt(0, H, () => minimap(g, r, t, r.x, r.y, MINI.x, MINI.y, MINI.size, hudLegend, miniWay(r)), 0, miniK);
  if (finger) drawStick(stickView(finger));
  drawRewindNote();
}
// over the top third, clear of the runner the camera keeps in the middle
function drawRewindNote() {
  const s = rewindNote();
  if (!s) return;
  hudAt(W / 2, 0, () => {
    panel(g, W / 2 - 520, 230, 1040, 130, 0.9);
    text(g, s, W / 2, 318, 64, COL.enemy, 800, 'center');
  });
}
const runnerOnScreen = (r: Run): [number, number] => (slab ? onSlab(r.x, r.y, PUCK_H) : toScreen(cam, r.x, r.y));
// Task 42.1: what the gold arrow shows now: where the route is a second on, or WAIT (route.ts guide); null for a
// level without a route, and on level 1, which has the gold ghost instead (Task 50.1)
function guideNow(r: Run): Guide | null {
  return playRoute && !trailShown() ? guide(playRoute, r.L.goal, r.x, r.y, r.frame) : null;
}
// Task 41.1: on level 1 (the rookie level) the next TRAIL_S of the route as a gold dotted trail from the light, under
// the actors; by the route's time while the light keeps it (Task 42.1); fainter since the ghost leads (Task 50.1)
const trailShown = () => !!playRoute && session?.i === 0;
function drawTrail(r: Run) {
  if (!trailShown()) return;
  const pts = [[r.x, r.y] as [number, number], ...routeNext(playRoute!, r.x, r.y, r.frame, TRAIL_S)].map(([x, y]) => onScreen(x, y));
  g.save();
  g.strokeStyle = COL.gold; g.globalAlpha = 0.3; g.lineWidth = 7; g.lineCap = 'round'; g.setLineDash([1, 18]);
  g.beginPath(); g.moveTo(pts[0][0], pts[0][1]);
  for (const [x, y] of pts.slice(1)) g.lineTo(x, y);
  g.stroke();
  g.restore();
}
// Task 50.1: level 1's gold ghost now (Task 52.1: route.ts ghostKeeper, fed every engine frame in update, so it
// waits for a light that fell behind): where it is on the screen as drawn (at the light's height on the slab), whether
// it shows WAIT, and whether THIS WAY; null on the other levels
type GhostView = { at: [number, number]; wait: boolean; thisWay: boolean };
let ghostKeep: GhostKeeper | null = null;
let shownGhost: GhostView | null = null;   // as last drawn in play
function ghostNow(r: Run): GhostView | null {
  if (!trailShown()) return null;
  const { at: [x, y], wait, thisWay } = ghostKeep!(r.frame, r.x, r.y);
  return { at: slab ? onSlab(x, y, PUCK_H) : toScreen(cam, x, y), wait, thisWay };
}
const ghostWord = (v: GhostView) => (v.thisWay ? GHOST_THIS_WAY : v.wait ? GHOST_WAIT : '');
const ghostNearsGoal = (r: Run) => ghostNearGoal(r.L.goal, ghostKeep!(r.frame, r.x, r.y).at);
// the minimap's gold line: the rest of the route (as the trail follows it), else the walking way to the goal
function miniWay(r: Run): [number, number][] {
  return playRoute ? routeNext(playRoute, r.x, r.y, r.frame, Infinity) : wayPath(r.field, r.x, r.y);
}
// Task 28.4: on a short screen (a phone held sideways) the grown top HUD covered enemies coming from the top edge. The
// play camera's centre moves down there by the top HUD's height, so the runner is drawn that much below the middle of
// the screen; an enemy dot the HUD still covers gets an edge mark (sightsShown). The booth screen (hudK 1) is unchanged.
// Task 61.1: it frames the runner, the goal's direction and every live enemy sight near the runner (guide.ts
// boothFrame), zooming between a third and two thirds of the map's width; update eases it there (easeCam).
// Task 65.2: the flat view frames at the booth frame's own span (runnerSpan's closer span cut its padding), clamped to
// the map; flatPlayCam no longer zooms it back in.
function playCam(r: Run): Cam {
  const drop = hudK > 1 ? topHudBottom() : 0;
  const f = boothFrame([r.x, r.y], r.L.goal, sightCircles(r, r.t));
  return followCam(f.cx, f.cy + drop * f.span / H, f.span, !slab);
}
// Task 34: no catch from off the screen. Every sight closing in on the runner (engine.ts closingSights) as last drawn:
// whether its dome shows on the screen, and its red chevron on the screen's edge while its dot is off the screen.
// Task 59.1: the HUD draws over the map and its dots; a dot under a HUD part gets a chevron too, and the chevrons run
// on ARROW_BOX kept clear of the HUD as drawn (guide.ts clearOfHud).
type ShownSight = Closing & { inView: boolean; mark: SightMark | null };
let shownSights: ShownSight[] = [];
// Task 56.2: the chevrons as drawn, overlapping ones merged (guide.ts layMarks): each with its name's centre and
// what it covers, which the name tags keep off
type ShownMark = { mark: SightMark; label: [number, number]; box: Box };
let shownMarks: ShownMark[] = [];
// shownSights and shownMarks for this frame, with the camera aimed (drawPlay; test builds: nothing drawn)
function seeSights(r: Run) {
  slab?.aim(slabCam(), slabTilt, 0);
  shownSights = sightsShown(r, r.t + Math.min(acc, 1 / FPS));
  shownMarks = laidMarks(shownSights);
}
function laidMarks(sights: ShownSight[]): ShownMark[] {
  const width = (s: string) => markNameWidth(g, s, hudK);
  const marks = layMarks(sights.flatMap(s => (s.mark ? [s.mark] : [])), hudK, width);
  return marks.map(m => ({ mark: m, label: markLabelAt(m, hudK, width(m.name)), box: markBox(m, hudK, width(m.name)) }));
}
function sightsShown(r: Run, t: number): ShownSight[] {
  const hud = playHud(), box = clearOfHud(ARROW_BOX, hud, markGap(hudK)), dotR = dotRadius(H / cam.span);
  return closingSights(r.L, t, r.x, r.y).map(c => {
    const [cx, cy, rad] = screenCircle(c.at[0], c.at[1], c.r);
    const inView = cx + rad > 0 && cx - rad < W && cy + rad > 0 && cy - rad < H;
    const hidden = underHud(dotBox(cx, cy, dotR), hud);
    return { ...c, inView, mark: sightMark([cx, cy], c.name.toUpperCase(), c.reachIn, box, hidden) };
  });
}
const topHudBottom = () => Math.max(...playHud().slice(0, 2).map(b => b[3]));
// the time panel with its bar under it (Task 61.6: shorter on a short screen)
const TIME_PANEL: Box = [W - 330, 26, W - 28, 184];
const SHORT_TIME_PANEL: Box = [W - 250, 26, W - 28, 134];
const timePanel = () => (compactHud() ? SHORT_TIME_PANEL : TIME_PANEL);
function hudTime(timeLeft: number, dur: number) {
  const left = Math.max(0, timeLeft), [x0, y0, x1, y1] = timePanel(), w = x1 - x0, bar = y1 - 8, low = left < 10;
  const [size, rise] = compactHud() ? [52, 12] : [76, 26];
  panel(g, x0, y0, w, bar - y0);
  text(g, 'TIME', x0 + 28, y0 + 40, 24, COL.dim, 700);
  text(g, left.toFixed(1), x0 + 28, bar - rise, size, low ? COL.enemy : COL.text, 500, 'left', FONT.mono);
  g.fillStyle = 'rgba(255,255,255,0.12)'; g.fillRect(x0, bar, w, 8);
  g.fillStyle = low ? COL.enemy : COL.goal; g.fillRect(x0, bar, w * left / dur, 8);
}
// the virtual stick under a steering finger: a ring where the thumb first touched, a semi-transparent knob under the
// finger (held on the ring), its edge never within STICK_CLEAR_PX CSS px of the runner, so YOU stays in sight
const STICK_RING = 110, STICK_KNOB = 46, STICK_CLEAR_PX = 80;
type StickView = { ring: [number, number]; knob: [number, number]; runner: [number, number]; clear: number };
function stickView(f: { x0: number; y0: number; x: number; y: number }): StickView {
  const ring = canvasAt(f.x0, f.y0), [fx, fy] = canvasAt(f.x, f.y);
  const [kx, ky] = stickKnob(fx - ring[0], fy - ring[1], STICK_RING);
  const r = run!;
  const runner = slab ? onSlab(r.x, r.y, 0) : toScreen(cam, r.x, r.y);
  const clear = STICK_CLEAR_PX * W / cv.getBoundingClientRect().width + STICK_KNOB;
  return { ring, knob: keepClear([ring[0] + kx, ring[1] + ky], runner, clear, ring), runner, clear };
}
function drawStick(s: StickView) {
  g.strokeStyle = 'rgba(255,214,102,0.5)'; g.lineWidth = 6;
  g.beginPath(); g.arc(s.ring[0], s.ring[1], STICK_RING, 0, Math.PI * 2); g.stroke();
  g.fillStyle = 'rgba(4,8,16,0.25)'; g.fill();
  g.fillStyle = 'rgba(255,214,102,0.45)';
  g.beginPath(); g.arc(s.knob[0], s.knob[1], STICK_KNOB, 0, Math.PI * 2); g.fill();
  g.strokeStyle = 'rgba(255,214,102,0.7)'; g.lineWidth = 3; g.stroke();
}
// page pixels to the 1920x1080 canvas
function canvasAt(px: number, py: number): [number, number] {
  const b = cv.getBoundingClientRect();
  return [(px - b.left) * W / b.width, (py - b.top) * H / b.height];
}
// the goal off the screen: the gold arrow at the edge in the goal's true direction from the camera's centre, pointing
// at it (Task 59.2: it pointed along the route, goalWay, and read as the wrong way); its name is
// placed with the other words. Neither sits in a sight at level time t (guide.ts clearOfSight, Task 26.2), nor the arrow
// on the goal banner however large the HUD (Task 35.6). No arrow while the guide shows WAIT (Task 42.1). Task 50.1: on
// level 1 no gold pointer: a white marker straight at the goal, only while the ghost is within GHOST_GOAL of it.
let shownArrow: EdgeArrow | null = null;   // as last drawn in play
const arrowColor = () => (trailShown() ? COL.text : COL.gold);
function goalArrow(r: Run, t: number): EdgeArrow | null {
  if (guideNow(r)?.wait) return null;
  if (trailShown() && !ghostNearsGoal(r)) return null;
  const goal = arrowTarget(onScreen, camAt(), r.L.goal, cam.span);
  // Task 61.6: on a short screen the goal line is in the level panel, so the arrow keeps clear of every HUD part
  const box = compactHud() ? clearOfHud(ARROW_BOX, playHud(), ARROW_CLEAR) : arrowRunBox(bannerBox()[1]);
  const a = edgeArrow(goal, box);
  if (!a) return null;
  const name = goalLabel(r.L);
  return clearOfSight(a, screenSights(r, t), b => arrowFootprint(g, name, b), box, goal);
}
// every enemy sight at level time t as a circle on the screen as drawn: around its centre, out to the farthest of
// its rim and (the slab's dome) its top
const RIM = 8;
function screenSights(r: Run, t: number): Circle[] {
  return sightCircles(r, t).map(([x, y, rad]) => screenCircle(x, y, rad));
}
function screenCircle(x: number, y: number, rad: number): Circle {
  const [cx, cy] = onScreen(x, y);
  const edge = Array.from({ length: RIM }, (_, k) => onScreen(x + rad * Math.cos(k * 2 * Math.PI / RIM), y + rad * Math.sin(k * 2 * Math.PI / RIM)));
  if (slab) edge.push(onSlab(x, y, rad));
  return [cx, cy, Math.max(...edge.map(([ex, ey]) => Math.hypot(ex - cx, ey - cy)))];
}
// Task 41.1: the way on along the level's route, as a direction on the screen as drawn (route.ts guide, Task 42.1),
// or the way the ground goes toward the goal (engine.ts downhill()) for a level without one; null where that way is
// empty or the guide shows WAIT. Since Task 59.2 the gold arrow no longer points this way (it points at the goal);
// the test build keeps it (__fog.goalWay) for ground.spec.ts's stranger, who follows the route as the trail shows it.
function goalWay(r: Run): [number, number] | null {
  const now = guideNow(r);
  if (now?.wait) return null;
  const ahead = now ? now.to : downhill(r.field, r.x, r.y);
  if (!ahead) return null;
  const from = onScreen(r.x, r.y), to = onScreen(ahead[0], ahead[1]);
  return [to[0] - from[0], to[1] - from[1]];
}
function onScreen(x: number, y: number) { return slab ? onSlab(x, y, 0) : toScreen(cam, x, y); }
// the map point at the screen's centre: the slab looks a little ahead of the play camera (slabAim)
const camAt = (): [number, number] => (slab && state === 'play' ? slabAim() : [cam.cx, cam.cy]);
// the runner's light on the screen (the slab draws it RUNNER_Z high)
const runnerLight = (r: Run) => (slab ? onSlab(r.x, r.y, RUNNER_Z) : toScreen(cam, r.x, r.y));
function runnerLightBox(r: Run): Box {
  const [x, y] = runnerLight(r);
  return [x - RUNNER_HALO, y - RUNNER_HALO, x + RUNNER_HALO, y + RUNNER_HALO];
}
// frozen at the end of the level: every actor where it stood, the paths up to that moment
function drawResult() {
  const r = run!, o = r.outcome!, view = resultView!;
  const crosses = resultCrosses(r);
  const xs = crosses.map(c => crossBox(c.at));
  if (slab) {
    // straight down, so the fitted camera keeps the paths beside the panel; the paths glow on the slab
    drawSlab(cam, 0, 0, r, o.t, false, null, stateT);
    lineTags = placeLineTags(r, view, xs);
    drawSlabOverlay(g, onSlab, H / cam.span, r, o.t, PUCK_H, [...resultPanels(view), ...xs, ...lineTags.map(t => t.box)], null, stateT, null, null, resultLines(r), lineTags.map(t => t.s));
  } else {
    drawMap(g, cam);
    lineTags = placeLineTags(r, view, xs);
    drawWorld(g, cam, r, o.t, { circles: false, labels: true, avoid: [...resultPanels(view), ...xs, ...lineTags.map(t => t.box)], lines: resultLines(r), named: lineTags.map(t => t.s) });
    // the fan's path (gold), the real pro's path (white), then the route that existed on top (green, narrower)
    g.lineCap = 'round'; g.lineJoin = 'round';
    g.lineWidth = 9; g.strokeStyle = 'rgba(255,214,102,0.95)'; stroke(goldPath(r));
    g.lineWidth = 4; g.strokeStyle = 'rgba(255,255,255,0.85)'; g.setLineDash([10, 8]); realPath(r).forEach(p => stroke(p)); g.setLineDash([]);
    if (shownRoute) { g.lineWidth = 5; g.strokeStyle = 'rgb(125,255,176)'; stroke(shownRoute.route.pts); }
  }
  for (const c of crosses) cross(c.at[0], c.at[1], c.color);
  vignette(g, 0);
  const [x0, y0, x1, y1] = view.box;
  panel(g, x0, y0, x1 - x0, y1 - y0, 0.88);
  for (const l of view.lines) text(g, l.s, l.x, l.y, l.size, l.color, l.weight);
  drawResultPrompt(view);
  drawCalled(view);
  drawLineTags(view.k);
}
// "The line called it: 7 of 10" and "The line pinged 4 times" in their own panel under the result panel, which stays
// as laid out (Tasks 36, 39.1)
const CALLED_SIZE = 36, CALLED_PAD = 18, CALLED_GAP = 16;
// Task 61.2: and "The line's assists: 2 (+100)" for the run so far
const lineNotes = () => [lineCalled, linePinged, assistsLine(runAssists(), ASSIST_POINTS)].filter((s): s is string => !!s);
function calledBox(view: ResultView): Box | null {
  const n = lineNotes().length;
  if (!n) return null;
  const y0 = view.box[3] + Math.round(CALLED_GAP * view.k);
  return [view.box[0], y0, view.box[2], y0 + Math.round((n * CALLED_SIZE * 1.3 + 2 * CALLED_PAD) * view.k)];
}
function drawCalled(view: ResultView) {
  const b = calledBox(view);
  if (!b) return;
  panel(g, b[0], b[1], b[2] - b[0], b[3] - b[1], 0.88);
  lineNotes().forEach((s, i) => {
    const y = b[1] + Math.round((CALLED_PAD + CALLED_SIZE + i * CALLED_SIZE * 1.3) * view.k);
    text(g, s, PANEL_X + PANEL_PAD, y, CALLED_SIZE * view.k, COL.goal, 800);
  });
}
// what the name tags and line tags keep off: the result panel, and the line's call under it when shown
function resultPanels(view: ResultView): Box[] {
  const called = calledBox(view);
  return called ? [view.box, called] : [view.box];
}
// Each line on the map names itself at its end (Task 27.1): "you" on the gold, "<name> (real)" on the white,
// "unseen route" on the green; placed as the pros' name tags are (labels.ts), clear of the panel and of each other,
// and the pros' tags keep off them; the white line's pro gets no second, smaller tag of the same words (Task 35.1)
const LINE_TAG_COLOR: Record<string, string> = { gold: COL.gold, white: COL.text, green: COL.goal };
let lineTags: (Placed & { color: string })[] = [];
function lineEnds(r: Run): { s: string; color: string; at: [number, number] }[] {
  const ends = [{ s: 'you', color: LINE_TAG_COLOR.gold, at: [r.x, r.y] as [number, number] }];
  const real = realPath(r), last = real[real.length - 1];
  if (last) ends.push({ s: `${r.L.fan} (real)`, color: LINE_TAG_COLOR.white, at: last[last.length - 1] });
  const green = shownRoute?.route.pts;
  if (green && green.length > 1) ends.push({ s: 'unseen route', color: LINE_TAG_COLOR.green, at: green[green.length - 1] });
  return ends;
}
function placeLineTags(r: Run, view: ResultView, crosses: Box[]) {
  const size = LINE_TAG_SIZE * view.k;
  g.font = `800 ${size}px ${FONT.ui}`;
  const ends = lineEnds(r);
  const tags: Tag[] = ends.map(e => { const [x, y] = onScreen(e.at[0], e.at[1]); return { s: e.s, x, y, w: g.measureText(e.s).width }; });
  const placed = placeTags(tags, 14 * view.k, size, [...resultPanels(view), ...crosses], { w: W, h: H, margin: 12 }, resultLines(r));
  return placed.map(p => ({ ...p, color: ends.find(e => e.s === p.s)!.color }));
}
function drawLineTags(k: number) {
  for (const t of lineTags) {
    const [x0, y0, x1, y1] = t.box;
    g.fillStyle = 'rgba(3,5,10,0.78)'; g.fillRect(x0, y0, x1 - x0, y1 - y0);
    text(g, t.s, t.x, t.y, LINE_TAG_SIZE * k, t.color, 800);
  }
}
// the gold, white and green lines as drawn on the result screen, segment by segment: name tags keep off them (Task 23)
function resultLines(r: Run): Seg[] {
  return [goldPath(r), ...realPath(r), shownRoute?.route.pts ?? []].flatMap(pts => {
    const on = pts.map(([x, y]) => onScreen(x, y));
    return on.slice(1).map(([x, y], i): Seg => [on[i][0], on[i][1], x, y]);
  });
}
// the two lines that ask whether the fan is still there (the result's panel, an intro's prompt)
function stillAsk() { return cue('Still playing? Press any key', 'Still playing? Press A', 'Still playing? Tap'); }
function stillCountdown() { return `Back to the start in ${Math.max(0, Math.ceil(stillLeft()))} s`; }
// the prompt under the panel's lines: the next screen's, or the two lines that ask whether the fan is still there
function promptLines(): { s: string; size: number; color: string; font: string }[] {
  if (!asking) return [{ s: cue('ARROW KEY FOR NEXT', 'PRESS A FOR NEXT', 'TAP FOR NEXT'), size: SMALL_SIZE, color: COL.gold, font: FONT.ui }];
  return [
    { s: stillAsk(), size: 34, color: COL.gold, font: FONT.ui },
    { s: stillCountdown(), size: SMALL_SIZE, color: COL.dim, font: FONT.mono },
  ];
}
function drawResultPrompt(view: ResultView) {
  if (!asking && !(resultOpen() && Math.floor(stateT * 2) % 2 === 0)) return;
  promptLines().forEach((p, i) => text(g, p.s, PANEL_X + PANEL_PAD, view.promptY + i * Math.round(42 * view.k), p.size * view.k, p.color, 800, 'left', p.font));
}
function stroke(pts: [number, number][]) {
  g.beginPath();
  pts.forEach(([px, py], i) => { const [x, y] = toScreen(cam, px, py); if (i) g.lineTo(x, y); else g.moveTo(x, y); });
  g.stroke();
}
// The X marks on the result (Task 28.4): gold where the fan was caught, red where pros died up to that moment, at the
// points the paths are drawn through (onScreen, so the slab's too); every name tag and line tag keeps off their boxes.
const CROSS_R = 14;
const CROSS_W = 6;
function resultCrosses(r: Run): { at: [number, number]; color: string }[] {
  const o = r.outcome!;
  const deaths = r.L.events.filter(e => e.t <= o.t && e.kind === 'death' && e.x != null && e.y != null);
  return [
    ...(o.kind === 'caught' ? [{ at: onScreen(o.x, o.y), color: COL.gold }] : []),
    ...deaths.map(e => ({ at: onScreen(e.x!, e.y!), color: COL.enemy })),
  ];
}
// an X's box as drawn: its arms reach CROSS_R each way, and the stroke's ends at most half its width further
const crossBox = ([x, y]: [number, number]): Box => {
  const e = CROSS_R + CROSS_W / 2;
  return [x - e, y - e, x + e, y + e];
};
function cross(x: number, y: number, col: string) {
  const d = CROSS_R;
  g.strokeStyle = col; g.lineWidth = CROSS_W; g.beginPath(); g.moveTo(x - d, y - d); g.lineTo(x + d, y + d); g.moveTo(x + d, y - d); g.lineTo(x - d, y + d); g.stroke();
}
function drawFinal() {
  drawMap(g, { cx: 7500, cy: 7500, span: 15600 }, 0.5);
  g.fillStyle = 'rgba(3,5,10,0.6)'; g.fillRect(0, 0, W, H);
  text(g, 'YOUR RUN', W / 2, 220, 48, COL.goal, 800, 'center');
  text(g, String(total()), W / 2, 400, 180, COL.gold, 600, 'center', FONT.mono);
  session!.levels.forEach((L, i) => text(g, `${L.teams} · G${L.game} · ${L.clock_start}   ${session!.outcomes[i] === 'reached' ? 'MADE IT' : session!.outcomes[i] === 'caught' ? 'CAUGHT' : 'TIME'}   +${session!.scores[i]}`, W / 2, 520 + i * 56, 32, COL.text, 600, 'center'));
  text(g, cue('ARROW KEY TO SIGN THE BOARD', 'PRESS A TO SIGN THE BOARD', 'TAP TO SIGN THE BOARD'), W / 2, 900, 36, COL.gold, 800, 'center');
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
  text(g, `${keepsRun() ? 'Signs itself' : 'Gives up'} in ${left} s`, W / 2, 940, 36, left <= 10 ? COL.enemy : COL.dim, 700, 'center', FONT.mono);
  const hint = initialsHint();
  if (hint) text(g, hint, W / 2, 1015, 44, COL.gold, 800, 'center');
}
// with no letter picked a run off today's top 10 is not signed when the countdown ends: say so
function initialsHint() { return state === 'initials' && !keepsRun() ? 'Pick a letter to keep your score' : ''; }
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
  const most = MAX_BACKING / (W * sc), full = Math.min(window.devicePixelRatio || 1, most);
  const dpr = Math.min(backingScale(ladder.res, window.devicePixelRatio || 1), most);
  cv.style.width = `${W * sc}px`; cv.style.height = `${H * sc}px`;
  cv.width = Math.round(W * sc * dpr); cv.height = Math.round(cv.width * H / W);
  fitTextLayer(sc, needsTextLayer(dpr, full) ? full : 0);
  slab?.resize(W * sc, H * sc, window.devicePixelRatio || 1);
  hudK = hudScale(H * sc);
  resultK = resultScale(H * sc, SMALL_SIZE);
  hudLegend = legendShown(H * sc);
  miniK = miniScale(H * sc, MINI.size, hudK);
  hudMini = minimapShown(H * sc, MINI.size, miniK);
  setEdgeMargin(edgeMargin(W * sc, W));
  setTagMin(tagMin(H * sc, TAG_MIN));
}
// the words' canvas at backing scale `scale` over #c, or off (0)
function fitTextLayer(sc: number, scale: number) {
  textLayer = scale > 0;
  textCv.style.display = textLayer ? 'block' : 'none';
  textCv.style.width = cv.style.width; textCv.style.height = cv.style.height;
  textCv.width = textLayer ? Math.round(W * sc * scale) : 0; textCv.height = Math.round(textCv.width * H / W);
  if (textLayer) routeText(g, tg); else unrouteText(g);
}
window.addEventListener('resize', fit); fit();

// ---------- test hooks (only in the test build) ----------
if (TEST) {
  (window as any).__fog = {
    // counting: the intro's countdown is on; prompt: the intro's bottom line as drawn; who: its line on who the
    // featured level's player is ('' elsewhere); stale: arrows held from the level before, not steering; data: the
    // level data folder (sample/ without GRID data); alert and edge: the danger warning and the vignette's red as
    // drawn in play; rawAlert: the warning danger() gives, drawn or not; replay: attract's replay level is in; ready:
    // the map layer and the slab are built (Task 64: just after attract's first frame)
    state: () => ({ state, stateT, level: session?.i ?? -1, sessions, signed, outcome: run?.outcome ?? null, score: total(), board: board.length, cache: cache.size, notice: noticeText(), words, route: shownRoute?.label ?? '', asking, offline: boardOffline, initials: initials.join(''), cursor: initPos, hint: initialsHint(), counting: countFrom !== null, prompt: state === 'intro' && run ? introPrompt() : '', who: state === 'intro' ? introWho() : '', stale: [...stale], data: dataDir, alert: run && state === 'play' ? shownWarning(run).alert : 0, edge: run && state === 'play' ? dangerEdge(run) : 0, rawAlert: run ? warningAt(run).alert : 0, replay: !!attractRun, ready: dressed }),
    // the result panel's box and lines, the gold path, and the start, the green route and the goal ring's left, right,
    // bottom and top points, and the route lines name tags keep off (segs), as drawn (1920x1080 canvas units)
    result: () => resultView && run?.outcome ? {
      box: resultView.box, lines: resultView.lines.map(l => l.s), gold: goldPath(run).map(([x, y]) => toScreen(cam, x, y)),
      start: onScreen(run.L.start[0], run.L.start[1]),
      green: (shownRoute?.route.pts ?? []).map(([x, y]) => onScreen(x, y)),
      ring: goalRingPoints(run.L).map(([x, y]) => onScreen(x, y)),
      segs: resultLines(run),
      // Task 27.1: the line tags on the map as drawn, the panel's text sizes, and its words (the prompt's included)
      tags: lineTags.map(t => ({ s: t.s, box: t.box })), sizes: [...resultView.lines.map(l => l.size), ...promptLines().map(p => p.size * resultView!.k)],
      words: [...resultView.lines.map(l => l.s), ...promptLines().map(p => p.s)].reduce((n, s) => n + countWords(s), 0),
      // Task 28.4: the X marks' boxes as drawn (the catch first when caught)
      crosses: resultCrosses(run).map(c => crossBox(c.at)),
      // Task 36: the line's call under the panel as drawn (null when no phone called, or with no server), and its box
      called: lineCalled, calledBox: calledBox(resultView),
      // Task 39.1: "The line pinged 4 times" in the same panel (null when no phone pinged)
      pinged: linePinged,
      // Task 61.2: "The line's assists: 2 (+100)" in the same panel (null when none)
      assists: assistsLine(runAssists(), ASSIST_POINTS),
    } : null,
    // a key press from a test acts at once, as if a frame had passed
    press: (code: string) => { press(code); actOnPresses(); }, release: (code: string) => release(code),
    // the pad's A button pressed once: starts level 1's intro without moving the light
    padA: () => { queuePress('a'); actOnPresses(); },
    setSpeed: (s: number) => { speed = s; },
    // film capture: freeze the wall clock, then advance n frames of 1/fps seconds and draw once
    manual: (on: boolean) => { manual = on; },
    tick: (n = 1, fps = 60) => { advance(n, fps); draw(); return state; },
    // Task 49: the same steps, nothing drawn (a long bot session in a test): the screen counts as shown, and in play
    // the camera is aimed and the sights on it are worked out as drawPlay would draw them (__fog.sights)
    step: (n = 1, fps = 60) => { advance(n, fps); shownScreen = screen; if (state === 'play' && run) seeSights(run); return state; },
    // look checks: point the camera at a map spot (map units) and draw once, with the clock frozen (manual)
    view: (cx: number, cy: number, span: number) => { cam = { cx, cy, span }; draw(); },
    // the slab view: whether it is on, and a map point (map units, z up) on the 1920x1080 screen as last drawn
    slab: () => !!slab,
    // TODAY'S BOARD as the game holds it, "INI score" per row
    boardList: () => board.map(b => `${b.initials} ${b.score}`),
    // the touch stick as drawn (canvas units): ring centre, knob centre, the runner and the clearance kept from it
    stick: () => (finger && run && state === 'play' ? stickView(finger) : null),
    // a slow device: busy work every frame, with the speed guard on. It acts at once on the frames it has measured
    // (slow under software WebGL already), as one slab frame there can outlast a test's wait. The tier and the flat
    // view's resolution step, and the draw calls of the last slab frame (0 in the flat view).
    slow: (ms: number) => { busyMs = ms; watching = true; if (ladder.slow()) slowDown(); },
    // one real step from full to lite, as the guard takes on a slow device: tests that are not about the tiers run
    // where software WebGL would put them, not at the full tier's shadows and focus blur
    lite: () => { if (ladder.tier === 'full') stepDown(); return ladder.tier; },
    tier: () => ladder.tier,
    resStep: () => ladder.res,
    // Task 59.8: the words' canvas (on while the flat view draws below full resolution) and both canvases' backing
    // widths
    textLayer: () => ({ on: textLayer, width: textCv.width, game: cv.width }),
    drawCalls: () => slab?.drawCalls() ?? 0,
    project: (x: number, y: number, z = 0) => (slab ? slab.project(x, y, z) : toScreen(cam, x, y)),
    // the slab view: draw once with only the ground circle of the sight dome centred at (x, y) on the slab canvas
    ring: (x: number, y: number) => { slab?.probeRing([x, y]); draw(); slab?.probeRing(null); },
    // the daily levels of a day (YYYY-MM-DD, UTC), today's by default
    levels: (day?: string) => pickLevels(day),
    // start a session whose first level is this one (the day's others after it), as a fan pressing on the attract loop;
    // second: as level 2 instead, after another of the day's levels finished standing still, its countdown started as
    // level 1's is (Task 50.1: level 1 has the gold ghost, the later levels the gold arrow)
    playFirst: async (id: string, second = false) => {
      const others = pickLevels().filter(x => x !== id);
      const ids = second ? [others[0], id, ...others.slice(1)] : [id, ...others];
      await newSession(ids.slice(0, LEVELS_PER_RUN), second ? [''] : []);
      if (second) countFrom = 0;
    },
    run: () => run,
    // the name this window's live chase messages carry (live.ts LiveSender): a test's /board follows only this game
    liveSrc: () => liveOut.src,
    // the booth code the intro card prints (Task 41.4; null: none known)
    code: () => gameCode,
    // the line's pings ringing in play now (Task 39.1), in map units
    pings: () => keepPings(heldPings, [], performance.now()).map(p => [p.x, p.y]),
    // Task 46.3: the enemies the line's pings mark now, and how many bytes of the runner's light as drawn the pings
    // change (drawn once without them, once with; 0: they never cover it)
    marked: () => markedNow(),
    lightCovered: () => {
      if (!run) return 0;
      const k = cv.width / W, [x0, y0, x1, y1] = runnerLightBox(run).map(v => Math.round(v * k));
      const pixels = () => g.getImageData(x0, y0, x1 - x0, y1 - y0).data;
      const held = heldPings;
      heldPings = []; draw();
      const bare = pixels();
      heldPings = held; draw();
      return pixels().reduce((n, v, i) => n + (v === bare[i] ? 0 : 1), 0);
    },
    // the screen direction on along the route from the runner (the gold arrow pointed this way before Task 59.2)
    goalWay: () => (run ? goalWay(run) : null),
    // Task 59.2: the goal arrow as last drawn in play (its point and angle, null when not drawn) and the point it aims
    // at on the screen, both in canvas units (Task 65.3: the goal as drawn, or far along its way when behind the
    // slab's camera); at: the map point at the screen's centre, and mapGoal: the goal on the map
    goalArrow: () => (state === 'play' && run && shownArrow
      ? { ...shownArrow, goal: arrowTarget(onScreen, camAt(), run.L.goal, cam.span), at: camAt(), mapGoal: run.L.goal }
      : null),
    // Task 42.1: the guide shows WAIT on the light now (the route waits there)
    guideWait: () => !!(run && guideNow(run)?.wait),
    // Task 50.2: the rewind's note as drawn in play ('' when none shows), the latest catch a rewind took back, and the
    // rewinds left (Task 61.3)
    rewind: () => ({ note: rewindNote(), rewound: run?.rewound ?? null, left: run?.rewinds ?? 0 }),
    // Task 50.1: level 1's gold ghost as last drawn in play (screen point, WAIT shown) and whether it is within
    // GHOST_GOAL of the goal (the goal marker may show); null on the other levels
    ghost: () => (state === 'play' && run && shownGhost ? { ...shownGhost, nearGoal: ghostNearsGoal(run) } : null),
    // the intro card as last drawn (1920x1080 canvas units): the runner, the goal ring's points (at the height the
    // slab draws them), the goal's name, and the card's dark band and prompt
    intro: () => (run && state === 'intro' ? {
      runner: onScreen(run.x, run.y),
      ring: goalRingPoints(run.L).map(([x, y]) => (slab ? onSlab(x, y, RUNNER_Z) : toScreen(cam, x, y))),
      goal: goalLabel(run.L), band: introLay.band, prompt: introLay.prompt, counting: countFrom !== null,
      // Task 28.4: the card's lines as drawn (text and box, top to bottom), the box they are stacked in (inside the
      // band's solid part), the card's side ('top', 'left' or 'right'), and the map's corners on the screen
      lines: introLines().map(l => ({ s: l.s, box: l.box })), text: introLay.text, side: introLay.side,
      map: [[0, 0], [MAPN, 0], [MAPN, MAPN], [0, MAPN]].map(([x, y]) => onScreen(x, y)),
      // Task 35.3: the runner's light as drawn (its core's halo, at the height the slab draws it) and the card's
      // opacity (its band and lines; 0: not drawn, only the countdown line is)
      light: runnerLightBox(run), card: cardAlpha(introClock()),
    } : null),
    // the attract screen as last drawn (Task 28.4): the map's corners in the flat view (null on the slab), the footer
    // line's box (null before the replay is in) and today's best panel (null when the board is empty)
    attract: () => (state === 'attract' ? {
      map: slab && attractRun ? null : [[0, 0], [MAPN, MAPN]].map(([x, y]) => toScreen(ATTRACT_FLAT, x, y)),
      footer: attractFooter(attractRun)?.box ?? null, best: board.length ? BEST_PANEL : null,
    } : null),
    // the words drawn over the map in the last frame (YOU, the goal's name, name tags), the dots YOU and the tags keep
    // off (s: the actor's tag, or YOU for the light; enemy: an enemy's) and the play HUD's boxes (drawn over the map,
    // Task 59.1); tagPx: the pros' name tags as last drawn, in CSS px; arrow: the gold
    // goal arrow's box as last drawn in play (null when not drawn), banner: the goal banner's box (Task 35.6); goal:
    // the goal's name and its centre on the screen (Task 43.4)
    labels: () => ({
      words: drawnLabels(), dots: drawnDotBoxes(), hud: playHud(), tagPx: drawnTagSize() * cv.getBoundingClientRect().width / W,
      arrow: state === 'play' && shownArrow ? arrowBox(shownArrow) : null, banner: bannerBox(),
      goal: run ? { s: goalLabel(run.L), at: onScreen(run.L.goal[0], run.L.goal[1]) } : null,
    }),
    // the play HUD's smallest text in CSS px, and the minimap's size in CSS px (0 when hidden)
    hudSizes: () => {
      const css = cv.getBoundingClientRect().height / H;
      return { text: HUD_SMALLEST * hudK * css, minimap: hudMini ? MINI.size * miniK * css : 0, legend: hudMini && hudLegend };
    },
    // start the service worker as the public build does after loading (the other tests run without it)
    offline: () => keepForOffline(),
    // Task 34: a scripted bot (scripts/bots.ts) steers every level from here on, instead of the keys; a session of a
    // day's levels, as the attract loop starts it; and the sights closing in on the light as last drawn in play, each
    // with whether its dome is on the screen and its edge chevron (null while its dot is on the screen)
    bot: async (kind: string, seed: number) => { const b = await import('../../scripts/bots.ts'); botDrive = b.botSteer(kind as BotKind, b.random(seed)); },
    playDay: (day: string) => newSession(pickLevels(day)),
    sights: () => shownSights.map(s => ({ name: s.name, reachIn: s.reachIn, inView: s.inView, mark: s.mark })),
    // Task 56.2: the edge chevrons as last drawn in play, overlapping ones merged: the name shown, the players it
    // stands for, and the box the chevron and its name cover (canvas units)
    marks: () => (state === 'play' ? shownMarks.map(m => ({ name: m.mark.name, names: m.mark.names, box: m.box })) : []),
  };
}

boot().catch(e => { console.error(e); g.fillStyle = '#300'; g.fillRect(0, 0, W, H); text(g, 'Could not load the game data: ' + e, 40, 80, 30); });
requestAnimationFrame(frame);
