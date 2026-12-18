// Static files plus a daily leaderboard. Scores live in DATA_DIR (a Fly volume, ./booth-data at a booth) or in memory.
// A score is never taken from the client: the server replays each run's recorded input through the game's own
// engine (web/src/*.ts, loaded by Node's type stripping, so plain "node server/server.mjs" on Node 22.18+).
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import os from 'node:os';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { Walk } from '../web/src/engine.ts';
import { replay, isInput, isPingsText, rewindsFor, Recorder, playedText } from '../web/src/record.ts';
import { LEVELS_PER_RUN, pickLevels, today } from '../web/src/daily.ts';
import { topRuns } from '../web/src/rows.ts';
import { boothCodeFrom, isBoothCode, isPair, newBoothCode } from '../web/src/pairing.ts';
import { callsCloseAt, callsOpenAt } from '../web/src/calls.ts';
import { PING_MS, PING_EVERY_MS, MAX_PINGS, isMapSpot } from '../web/src/pings.ts';
import { asTally, count, lineNow, newHeard, newTally, phoneHeard, runHeard, runnerOut, startRun, summary, tallyCsv } from '../web/src/tally.ts';
import { reachableHost } from './lan.mjs';
import { staffPage } from './staff.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(process.env.WEB_ROOT || path.join(HERE, '..', 'web', 'dist'));
const ROOT_PREFIX = ROOT.endsWith(path.sep) ? ROOT : ROOT + path.sep;
const LEVELS = path.join(ROOT, 'data');
const DATA = process.env.DATA_DIR || '';
const PORT = +(process.env.PORT || 8080);
const HOST = process.env.HOST || undefined;
// Fly's proxy sets fly-client-ip; anywhere else that header is just the client's own claim.
const TRUST_FLY_IP = !!process.env.FLY_APP_NAME;
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png',
  '.woff2': 'font/woff2', '.bin': 'application/octet-stream', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.webp': 'image/webp', '.mp4': 'video/mp4' };
const MAX_BODY_BYTES = 32 * 1024;   // three recorded levels (record.ts MAX_INPUT_CHARS and MAX_LEVEL_PINGS each) and the rest
const BOARD_SIZE = 10;
const KEPT_PER_DAY = 200;
const RATE_WINDOW_MS = 60000;
const RATE_MAX_POSTS = 30;
const RUN_ID = /^[a-z0-9]{8,40}$/;
const MAX_ASKED = 50;   // run ids one board request may ask about (scores.ts keeps at most this many a day)
const MAX_WATCHERS = 100;
const PUSH_EVERY_MS = 30000;
const MAX_LIVE_BYTES = 8 * 1024;   // one live.ts message: about 2 KB with its 15 s trail
const LIVE_MAX_PER_S = 15;         // live messages per game window in one second: the game sends ten
const LIVE_IP_MAX_PER_S = 120;     // and per IP (a booth's laptops, or fans behind one venue router)
const LIVE_DATA = new Set(['data/', 'sample/']);   // the level folders a live message may name (the board loads its map)
const PHONE_ID = /^[a-z0-9]{8,40}$/;
const MAX_PHONES = 500;            // calls one level takes
const MAX_CALL_BYTES = 256;
const CALLS = new Set(['made', 'caught']);
const PHASES = new Set(['intro', 'play', 'result']);
const FOLLOW_STALE_MS = 1500;      // live.ts LIVE_STALE_MS: a game this quiet is no longer followed
const PINGS_IP_MAX_PER_S = 20;     // pings per IP in one second (fans behind one venue router)
const SAVE_TALLY_MS = 5 * 60000;   // the staff counts are written at least this often (and with the board, and on stop)

// ---------- scores ----------
const mem = new Map();
const scoreFile = day => path.join(DATA, `scores-${day}.json`);
const isEntry = e => !!e && typeof e.initials === 'string' && Number.isInteger(e.score);

function readDay(day) {
  if (!DATA) return [];
  try {
    const s = JSON.parse(fs.readFileSync(scoreFile(day), 'utf8'));
    return Array.isArray(s) ? topRuns(s.filter(isEntry)) : [];
  } catch { return []; }
}
function load(day) {
  if (!mem.has(day)) { mem.clear(); mem.set(day, readDay(day)); }
  return mem.get(day);
}
function save(day, s) {
  mem.set(day, s);
  writeData(scoreFile(day), s);
  saveTally();
}
// a file in DATA_DIR, written whole or not at all
function writeData(file, value) {
  if (!DATA) return;
  try {
    fs.mkdirSync(DATA, { recursive: true });
    fs.writeFileSync(file + '.tmp', JSON.stringify(value));
    fs.renameSync(file + '.tmp', file);
  } catch (e) { console.error('save', e.message); }
}
// every run is its own row, ties by the earlier run (rows.ts, as the game lists them); two runs with the same initials
// are two rows. A run sent with an id is listed with it, so the game that signed it finds its own row by that id
// (Task 59.4) whatever its clock says.
function boardNow() {
  const day = today();
  return { day, scores: load(day).slice(0, BOARD_SIZE).map(({ initials, score, at, run }) => ({ initials, score, at, ...(run ? { run } : {}) })) };
}
const rankOf = (rows, row) => rows.indexOf(row) + 1;
// which of the asked run ids (?have=id,id) are stored today: a device re-posts its signed runs that are not, as after a
// restart that lost them (scores.ts resendLost)
function heldRuns(asked) {
  const ids = (asked || '').split(',').filter(id => RUN_ID.test(id)).slice(0, MAX_ASKED);
  const kept = new Set(load(today()).map(e => e.run));
  return ids.filter(id => kept.has(id));
}

// ---------- runs: { initials, levels: today's three ids, inputs: one record.ts string per level, pings?: the line's
// pings each level heard (record.ts pingsText, Task 61.2; none when left out), id? } ----------
const isList = (v, ok) => Array.isArray(v) && v.length === LEVELS_PER_RUN && v.every(ok);
const NO_PINGS = Array(LEVELS_PER_RUN).fill('');
function parseRun(body) {
  let v;
  try { v = JSON.parse(body); } catch { return null; }
  if (!v || typeof v !== 'object') return null;
  const { initials, levels, inputs, pings = NO_PINGS, id } = v;
  if (typeof initials !== 'string' || !/^[A-Za-z]{3}$/.test(initials)) return null;
  if (!isList(levels, l => typeof l === 'string') || !isList(inputs, isInput) || !isList(pings, isPingsText)) return null;
  if (id !== undefined && !(typeof id === 'string' && RUN_ID.test(id))) return null;
  return { initials: initials.toUpperCase(), levels, inputs, pings, id };
}
const readJson = f => JSON.parse(fs.readFileSync(f, 'utf8'));
let todays = { day: '', ids: [], levels: [] };
let walk = null;
// today's three levels from WEB_ROOT/data, read once a day (throws when the data is missing)
function todaysLevels(day) {
  if (todays.day !== day) {
    const ix = readJson(path.join(LEVELS, 'index.json'));
    const ids = pickLevels(ix.levels, ix.featured ?? null, day);
    todays = { day, ids, levels: ids.map(id => readJson(path.join(LEVELS, 'levels', `${id}.json`))) };
  }
  return todays;
}
function walkMask() {
  walk ??= new Walk(new Uint8Array(fs.readFileSync(path.join(LEVELS, 'walk.bin'))));
  return walk;
}
// the run as the engine replays it (level 1 with its rewinds and each level with the line's pings, as the game played
// it): its score and the key of the moves it played (movesKey), or null when the run is not on today's three levels
function replayed(run, day) {
  const { ids, levels } = todaysLevels(day);
  if (run.levels.some((id, i) => id !== ids[i])) return null;
  const w = walkMask();
  const played = levels.map(() => new Recorder());
  const score = levels.reduce((sum, L, i) => sum + replay(L, w, run.inputs[i], rewindsFor(i), run.pings[i], played[i]).score(), 0);
  return { score, moves: movesKey(played.map(playedText)) };
}
// Task 69.2: the same moves on each level give the same key, kept on the run's row (never shown on a board)
const movesKey = texts => crypto.createHash('sha256').update(texts.join('/')).digest('base64url').slice(0, 22);
// a run sent twice (an offline booth retrying) is stored once; null when another run on today's board played the same
// moves on every level (Task 69.2: a run re-posted under a new id and new initials)
function storeRun(day, run, { score, moves }) {
  const kept = load(day);
  const seen = run.id && kept.find(e => e.run === run.id);
  if (seen) return { ok: true, rank: rankOf(kept, seen), score: seen.score };
  if (kept.some(e => e.moves === moves)) return null;
  const row = { initials: run.initials, score, at: Date.now(), moves, ...(run.id ? { run: run.id } : {}) };
  const s = topRuns([...kept, row]);
  save(day, s.slice(0, KEPT_PER_DAY));
  pushToWatchers();
  return { ok: true, rank: rankOf(s, row), score };
}

// ---------- live board: Server-Sent Events, the list on connect, on each new score and every PUSH_EVERY_MS ----------
// with the server's clock (now), so /board tells the run just signed by its time on the clock that stamped it
const watchers = new Set();
function pushBoard(res) { res.write(`data: ${JSON.stringify({ ...boardNow(), now: Date.now() })}\n\n`); }
function pushToWatchers() { for (const res of watchers) pushBoard(res); }
function pushLive(json) { for (const res of watchers) res.write(`event: live\ndata: ${json}\n\n`); }
setInterval(pushToWatchers, PUSH_EVERY_MS).unref();
function streamScores(req, res) {
  if (watchers.size >= MAX_WATCHERS) return send(res, 503, { error: 'busy' });
  res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store', 'x-accel-buffering': 'no' });
  res.write('retry: 3000\n\n');
  watchers.add(res);
  req.on('close', () => watchers.delete(res));
  pushBoard(res);
  for (const b of booths.values()) if (b.line) res.write(`event: calls\ndata: ${b.lastSplit}\n\n`);
}

// ---------- live chase relay (Task 35.4): the game's live.ts message, re-sent at once to every watcher; nothing kept ----------
const isLive = m => !!m && typeof m === 'object' && typeof m.src === 'string' && m.src.length <= 40 && Number.isInteger(m.seq)
  && (m.run === null || isLiveRun(m.run));
const isLiveRun = r => !!r && typeof r === 'object' && typeof r.id === 'string' && LIVE_DATA.has(r.data)
  && Array.isArray(r.runner) && Array.isArray(r.enemies);
const parsedJson = s => { try { return JSON.parse(s); } catch { return null; } };
function postLive(req, res) {
  const ip = clientIp(req);
  if (liveLimited(ip, LIVE_IP_MAX_PER_S)) return send(res, 429, { error: 'slow down' });
  readBody(req, body => {
    const m = body === null ? null : parsedJson(body);
    if (!isLive(m)) return send(res, 400, { error: 'bad live message' });
    if (liveLimited(`${ip} ${m.src}`, LIVE_MAX_PER_S)) return send(res, 429, { error: 'slow down' });
    const b = followLive(m, Date.now());
    delete m.pair;   // the game's secret key goes no further (pairing.ts, Task 50.4)
    pushLive(JSON.stringify(b ? { ...m, b } : m));
    res.writeHead(204, { 'cache-control': 'no-store' }); res.end();
  }, MAX_LIVE_BYTES);
}
const liveHits = new Map();   // "ip" or "ip src" -> { sec, n }: live messages in the current second
function liveLimited(key, max) {
  const sec = Math.floor(Date.now() / 1000), h = liveHits.get(key);
  if (!h || h.sec !== sec) { liveHits.set(key, { sec, n: 1 }); return false; }
  return ++h.n > max;
}

// ---------- booth pairing (Task 39.2): the line's calls are kept per booth code (web/src/pairing.ts) ----------
// A booth server (PAIRING=booth, the default off Fly; npm run booth) has one code, BOOTH_CODE or made when it starts,
// and its calls follow one game at a time. The hosted server (PAIRING=game, the default on Fly) gives each game window
// (its live src, new with each page load) its own code with its first live message, so two visitors never share calls;
// a code whose game has been quiet for CODE_IDLE_MS is forgotten (looked at with each request, so no timer), and a phone
// holding it is asked for the code again. With MAX_BOOTHS games already the one quiet longest makes room.
// Task 50.4: a game window sends the code it keeps with a secret key (m.pair): its booth takes that code when no other
// game has it, and a reloaded window (a new src) gets its booth back with the right key once the old page is quiet.
const PAIRING = ['booth', 'game'].includes(process.env.PAIRING) ? process.env.PAIRING : process.env.FLY_APP_NAME ? 'game' : 'booth';
const CODE_IDLE_MS = 30 * 60000;
const MAX_BOOTHS = 200;
// code -> { code, key: its game window's secret (Task 50.4), src: its game (PAIRING=game), followed, line, runs,
// lastSplit, live, pings, pingedAt } (the last three: the line's pings, Task 39.1)
const booths = new Map();
const codeOfGame = new Map();   // live src -> code (PAIRING=game)
const BOOTH_CODE = PAIRING === 'booth' ? boothCodeFrom(process.env.BOOTH_CODE) ?? freshCode() : null;
if (BOOTH_CODE) booths.set(BOOTH_CODE, newBooth(BOOTH_CODE));

function freshCode() {
  let code;
  do code = newBoothCode(n => crypto.randomInt(n)); while (booths.has(code));
  return code;
}
function newBooth(code, key = '') {
  return {
    code, key, src: '', followed: { src: '', seq: 0, at: -Infinity, place: '' }, line: null, runs: 0, lastSplit: '',
    live: null, pings: [], pingedAt: new Map(),
  };
}
// the booth a live message belongs to (null: a game with no run to call has no code yet)
function boothOf(m, now) {
  if (BOOTH_CODE) return booths.get(BOOTH_CODE);
  forgetQuietGames();
  const kept = booths.get(codeOfGame.get(m.src));
  if (kept || !m.run) return kept ?? null;
  const pair = isPair(m.pair) ? m.pair : null;
  const b = reclaimed(pair, now) ?? gameBooth(pair);
  codeOfGame.delete(b.src);
  b.src = m.src;
  booths.set(b.code, b); codeOfGame.set(m.src, b.code);
  return b;
}
// the booth of the window that keeps this pair, once its old page has gone quiet (null: none, or another key)
function reclaimed(pair, now) {
  const b = pair && booths.get(pair.b);
  return b && b.key === pair.key && now - b.followed.at >= FOLLOW_STALE_MS ? b : null;
}
// a new booth: under the window's own code when no game has it, else a fresh one
function gameBooth(pair) {
  if (booths.size >= MAX_BOOTHS) forgetGame(quietest());
  return newBooth(pair && !booths.has(pair.b) ? pair.b : freshCode(), pair?.key ?? '');
}
// the booth a phone names (undefined: no booth has that code now)
function boothNamed(code) {
  if (!BOOTH_CODE) forgetQuietGames();
  return booths.get(code);
}
function forgetQuietGames() {
  const now = Date.now();
  for (const b of booths.values()) if (now - b.followed.at >= CODE_IDLE_MS) forgetGame(b);
}
const quietest = () => [...booths.values()].reduce((a, b) => (b.followed.at < a.followed.at ? b : a));
function forgetGame(b) {
  booths.delete(b.code); codeOfGame.delete(b.src);
}

// ---------- the line's calls (Task 36.2): phones call each level MADE IT or CAUGHT; the current run only, in memory ----------
// A booth's calls follow one game at a time, from the live messages it already posts: another game is taken up when the
// followed one has said no run is playing or has gone quiet. A level-0 intro after anything else starts a new run and
// clears every call; a level's intro opens its calls, they close CALL_GRACE_S into play (calls.ts callsOpenAt, Task
// 41.4: on level 1 a fan's first press starts play at once), its result settles them (a timed-out fan did not make it,
// so CAUGHT called it right). Level 0 after another level starts a new run even when its intro message was missed.
// followed.place: "<level> <phase>", '' when no run is playing; line: { n, levels, right: phone -> right calls this run,
// level: { n, id, data, goal, open, calls: phone -> call, outcome } }
const placeOf = r => (r ? `${r.level} ${r.phase}` : '');
const isPlace = r => Number.isInteger(r.level) && r.level >= 0 && Number.isInteger(r.levels) && r.level < r.levels && PHASES.has(r.phase);
function takesLive(b, m, now) {
  if (m.src === b.followed.src) return m.seq > b.followed.seq;
  return !b.followed.place || now - b.followed.at >= FOLLOW_STALE_MS;
}
// the booth code of the game that sent m when its booth follows it (the relayed message carries it to /board), or null
function followLive(m, now) {
  const b = boothOf(m, now);
  if (!b) return null;
  if (takesLive(b, m, now) && (!m.run || isPlace(m.run))) follow(b, m, now);
  return b.followed.src === m.src ? b.code : null;
}
function follow(b, m, now) {
  const was = m.src === b.followed.src ? b.followed.place : null;
  b.followed = { src: m.src, seq: m.seq, at: now, place: placeOf(m.run) };
  b.live = m.run;
  if (m.run?.phase !== 'play') b.pings = [];
  if (!m.run) return;
  lineHears(b, m.run, was, now);
  pushSplit(b);
}
function lineHears(b, r, was, now) {
  if (was === null || !b.line || (r.level === 0 && !was.startsWith('0 '))) {
    b.line = { n: ++b.runs, levels: r.levels, right: new Map(), level: null };
    b.tallied = startRun(tallyNow(), now);
  }
  tallyHears(b.tallied, r, now);
  const line = b.line;
  if (line.level?.n !== r.level) line.level = levelCalls(r);
  const L = line.level;
  if (!callsOpenAt(r)) L.open = false;
  else if (r.phase === 'play') L.closesAt = Math.min(L.closesAt, callsCloseAt(r.t, now));
  if (r.phase === 'result' && r.outcome && !L.outcome) settle(line, r.outcome === 'reached' ? 'made' : 'caught');
}
const levelCalls = r => ({
  n: r.level, id: r.id, data: r.data, goal: typeof r.goalName === 'string' ? r.goalName.slice(0, 60) : '',
  open: callsOpenAt(r), closesAt: Infinity, calls: new Map(), outcome: null, pinged: 0, pingers: new Map(),
});
// Task 69.3: a level's calls close the moment play reaches CALL_GRACE_S on the server's clock (closesAt: the earliest
// that the play messages heard put it at), between the game's live messages too
function closeDue(L, now) {
  if (L.open && now >= L.closesAt) L.open = false;
}
function settle(line, outcome) {
  const L = line.level;
  L.outcome = outcome;
  for (const [phone, call] of L.calls) if (call === outcome) line.right.set(phone, (line.right.get(phone) ?? 0) + 1);
}
const countOf = (L, call) => [...L.calls.values()].filter(c => c === call).length;
// what /board and the booth's phones see: the booth code, the level being called, the split, and once settled how many
// called it right
function split(b) {
  const line = b.line;
  if (!line) return null;
  const L = line.level;
  closeDue(L, Date.now());
  return {
    b: b.code, run: line.n, level: L.n, levels: line.levels, id: L.id, data: L.data, goal: L.goal, open: L.open,
    made: countOf(L, 'made'), caught: countOf(L, 'caught'), outcome: L.outcome, right: L.outcome ? countOf(L, L.outcome) : null,
  };
}
function pushSplit(b) {
  const json = JSON.stringify(split(b));
  if (json === b.lastSplit) return;
  b.lastSplit = json;
  for (const res of watchers) res.write(`event: calls\ndata: ${json}\n\n`);
}
// a phone's view: the split, its own call on this level and its right calls this run
function phoneView(b, phone) {
  const line = b.line;
  if (!line || !PHONE_ID.test(phone || '')) return { line: split(b) };
  return { line: split(b), yours: line.level.calls.get(phone) ?? null, yourRight: line.right.get(phone) ?? 0 };
}
// the game's view (?game=<its live src>): its booth code and the split while its booth follows that game, so its result
// screen tells only its own line
function gameView(src) {
  const b = boothNamed(BOOTH_CODE ?? codeOfGame.get(src));
  return b && src && src === b.followed.src ? { b: b.code, line: split(b) } : { b: null, line: null };
}
// GET ?game=<src>, or ?b=<code>&phone=<id>; a code no booth has (none, mistyped, or from before a restart) is a 404
function getCalls(q, res) {
  if (q.has('game')) return send(res, 200, gameView(q.get('game')));
  const b = boothNamed(q.get('b'));
  if (!b) return send(res, 404, { error: 'code' });
  if (PHONE_ID.test(q.get('phone') || '')) tallyPhone(q.get('phone'));
  send(res, 200, phoneView(b, q.get('phone')));
}
// { b, phone, run, level, call }: the booth, and the run and level the phone saw open, so a late call never lands on the
// next level
function parseCall(body) {
  const v = body === null ? null : parsedJson(body);
  if (!v || typeof v !== 'object' || !isBoothCode(v.b)) return null;
  if (typeof v.phone !== 'string' || !PHONE_ID.test(v.phone) || !CALLS.has(v.call)) return null;
  return Number.isInteger(v.run) && Number.isInteger(v.level) ? v : null;
}
function takeCall(c) {
  const b = boothNamed(c.b);
  if (!b) return { code: 404, body: { error: 'code' } };
  const line = b.line, L = line?.level;
  if (L) closeDue(L, Date.now());
  if (!L || c.run !== line.n || c.level !== L.n || !L.open) return { code: 409, body: { error: 'closed' } };
  if (L.calls.has(c.phone)) return { code: 409, body: { error: 'called', yours: L.calls.get(c.phone) } };
  if (L.calls.size >= MAX_PHONES) return { code: 409, body: { error: 'full' } };
  L.calls.set(c.phone, c.call);
  tallyPhone(c.phone, 'calls');
  pushSplit(b);
  return { code: 200, body: { ok: true, yours: c.call } };
}
function postCall(req, res) {
  readBody(req, body => {
    const c = parseCall(body);
    if (!c) return send(res, 400, { error: 'bad call' });
    const { code, body: answer } = takeCall(c);
    send(res, code, answer);
  }, MAX_CALL_BYTES);
}

// ---------- the line's pings (Task 39.1, web/src/pings.ts): a phone taps the live map, the game and /board ring it ----------
// Only while the booth's followed game plays a level (its live messages say "play" and are fresh), one ping per phone
// every PING_EVERY_MS, at most MAX_PINGS younger than PING_MS (a ping over that is turned away: the screen stays
// readable), and PINGS_IP_MAX_PER_S per IP (phone ids are the phones' own word). In memory only; the pings go when the
// level stops playing, the count of the level's pings stays with its calls for the result screen.
let lastPingId = 0;
const NO_PING_VIEW = { run: null, level: null, id: null, pinged: 0, live: null, pings: [] };
const playing = (b, now) => !!b.live && b.live.phase === 'play' && now - b.followed.at < FOLLOW_STALE_MS;
const freshPings = (b, now) => (b.pings = b.pings.filter(p => now - p.at < PING_MS));
// what a phone, /board or the game sees: the level playing, the pings of the booth's current level (also after it
// played, for the result screen), the pings with their age and, for a phone, the live state it draws the map from
function pingView(b, now, withLive) {
  const L = playing(b, now) ? b.line?.level : null;
  if (!L) return { ...NO_PING_VIEW, pinged: b.line?.level?.pinged ?? 0 };
  const pings = freshPings(b, now).map(p => ({ id: p.id, x: p.x, y: p.y, by: p.by, age: now - p.at }));
  return { run: b.line.n, level: L.n, id: L.id, pinged: L.pinged, live: withLive ? b.live : null, pings };
}
// { b, phone, run, level, x, y }: the booth, the run and level the phone saw playing, and the spot in map units
function parsePing(body) {
  const v = body === null ? null : parsedJson(body);
  if (!v || typeof v !== 'object' || !isBoothCode(v.b) || typeof v.phone !== 'string' || !PHONE_ID.test(v.phone)) return null;
  return Number.isInteger(v.run) && Number.isInteger(v.level) && isMapSpot(v.x, v.y) ? v : null;
}
function takePing(p, now) {
  const b = boothNamed(p.b);
  if (!b) return { code: 404, body: { error: 'code' } };
  const L = playing(b, now) ? b.line?.level : null;
  if (!L || p.run !== b.line.n || p.level !== L.n) return { code: 409, body: { error: 'closed' } };
  for (const [phone, at] of b.pingedAt) if (now - at >= PING_EVERY_MS) b.pingedAt.delete(phone);
  const last = b.pingedAt.get(p.phone);
  if (last !== undefined) return { code: 429, body: { error: 'wait', in: PING_EVERY_MS - (now - last) } };
  if (freshPings(b, now).length >= MAX_PINGS) return { code: 409, body: { error: 'full' } };
  // Task 61.2: by, the phone's number on this level (1 for its first phone to ping), lets an assist count its phones
  if (!L.pingers.has(p.phone)) L.pingers.set(p.phone, L.pingers.size + 1);
  const ping = { id: ++lastPingId, x: Math.round(p.x), y: Math.round(p.y), by: L.pingers.get(p.phone), at: now };
  b.pings.push(ping); b.pingedAt.set(p.phone, now); L.pinged++;
  tallyPhone(p.phone, 'pings');
  pushPings(b, now);
  return { code: 200, body: { ok: true, id: ping.id } };
}
function pushPings(b, now) {
  const json = JSON.stringify({ b: b.code, ...pingView(b, now, false) });
  for (const res of watchers) res.write(`event: pings\ndata: ${json}\n\n`);
}
function postPing(req, res) {
  if (liveLimited(`ping ${clientIp(req)}`, PINGS_IP_MAX_PER_S)) return send(res, 429, { error: 'slow down' });
  readBody(req, body => {
    const p = parsePing(body);
    if (!p) return send(res, 400, { error: 'bad ping' });
    const { code, body: answer } = takePing(p, Date.now());
    send(res, code, answer);
  }, MAX_CALL_BYTES);
}
// GET ?game=<src> (the game: its own booth's pings while it is the game followed) or ?b=<code> (a phone, /board)
function getPings(q, res) {
  const now = Date.now();
  if (q.has('game')) {
    const src = q.get('game'), b = boothNamed(BOOTH_CODE ?? codeOfGame.get(src));
    return send(res, 200, b && src && src === b.followed.src ? pingView(b, now, false) : NO_PING_VIEW);
  }
  const b = boothNamed(q.get('b'));
  if (!b) return send(res, 404, { error: 'code' });
  send(res, 200, pingView(b, now, true));
}

// ---------- the staff counts (Task 39.4, web/src/tally.ts): /staff, api/staff and api/staff.csv ----------
// One Tally a day, kept as tally-<day>.json next to the day's board: written with each new score, every SAVE_TALLY_MS
// when it changed, and when the server stops. A run is counted from the live messages its game already posts (the
// booth's followed game: its level-0 intro to its last message); a phone joins with its first look at /call (a valid
// phone id asking for a booth's calls), a call or a ping. Phone ids stay in memory (heard), never on disk.
const tallyFile = day => path.join(DATA, `tally-${day}.json`);
let tally = null;
let heard = newHeard();
let tallyChanged = false;
function readTally(day) {
  if (!DATA) return null;
  try { return asTally(JSON.parse(fs.readFileSync(tallyFile(day), 'utf8')), day); } catch { return null; }
}
// today's tally (a new day saves the old one and starts its own; the phones heard start again)
function tallyNow() {
  const day = today();
  if (tally?.day === day) return tally;
  saveTally();
  tally = readTally(day) ?? newTally(day);
  heard = newHeard();
  return tally;
}
function saveTally() {
  if (!tally || !tallyChanged) return;
  writeData(tallyFile(tally.day), tally);
  tallyChanged = false;
}
setInterval(saveTally, SAVE_TALLY_MS).unref();
for (const signal of ['SIGTERM', 'SIGINT']) process.on(signal, () => { saveTally(); process.exit(0); });
// a live message of a counted run (null: the day keeps no more runs): how long it has run, and a level got out
function tallyHears(run, r, now) {
  if (!run) return;
  runHeard(run, now);
  if (r.phase === 'result' && r.outcome === 'reached') runnerOut(run, r.level);
  tallyChanged = true;
}
// a phone heard, and what it did (a call or a ping), if anything
function tallyPhone(phone, did) {
  const t = tallyNow(), now = Date.now();
  phoneHeard(t, heard, phone, now);
  if (did) count(t, did, now);
  tallyChanged = true;
}
const staffSummary = () => summary(tallyNow(), lineNow(heard, Date.now()));
// Task 41.4: the counts need the booth key, /staff?k=KEY: STAFF_KEY, else one made at start and printed in the log
const STAFF_KEY = process.env.STAFF_KEY?.trim() || crypto.randomBytes(9).toString('base64url');
const digest = s => crypto.createHash('sha256').update(s).digest();
const isStaffKey = k => k !== null && crypto.timingSafeEqual(digest(k), digest(STAFF_KEY));
const NO_KEY = 'Staff key needed: open /staff?k=KEY with the key printed in the server log at start (or set as STAFF_KEY).';
const STAFF_PATHS = new Set(['/staff', '/api/staff', '/api/staff.csv']);
function routeStaff(pathname, q, res) {
  const page = pathname === '/staff';
  if (!isStaffKey(q.get('k'))) return page ? send(res, 403, NO_KEY, 'text/plain; charset=utf-8') : send(res, 403, { error: 'staff key' });
  if (page) return send(res, 200, staffPage(staffSummary(), STAFF_KEY), 'text/html; charset=utf-8');
  if (pathname === '/api/staff') return send(res, 200, staffSummary());
  getStaffCsv(res);
}
function getStaffCsv(res) {
  const t = tallyNow();
  res.writeHead(200, {
    'content-type': 'text/csv; charset=utf-8', 'cache-control': 'no-store',
    'content-disposition': `attachment; filename="fog-runner-${t.day}.csv"`,
  });
  res.end(tallyCsv(t));
}

// ---------- rate limit: at most RATE_MAX_POSTS per IP in any RATE_WINDOW_MS ----------
const hits = new Map();
function limited(ip) {
  const now = Date.now();
  const recent = (hits.get(ip) || []).filter(t => now - t < RATE_WINDOW_MS);
  if (recent.length <= RATE_MAX_POSTS) recent.push(now);
  hits.set(ip, recent);
  return recent.length > RATE_MAX_POSTS;
}
function forgetIdleIps() {
  const now = Date.now();
  for (const [ip, h] of hits) if (h.every(t => now - t >= RATE_WINDOW_MS)) hits.delete(ip);
  for (const [key, h] of liveHits) if (now - h.sec * 1000 >= RATE_WINDOW_MS) liveHits.delete(key);
}
setInterval(forgetIdleIps, RATE_WINDOW_MS).unref();
const clientIp = req => (TRUST_FLY_IP && req.headers['fly-client-ip']) || req.socket.remoteAddress || '';

// ---------- http ----------
function send(res, code, body, type = 'application/json') {
  res.writeHead(code, { 'content-type': type, 'cache-control': 'no-store' }); res.end(typeof body === 'string' ? body : JSON.stringify(body));
}
// Reads the whole body; a body over max bytes is drained and reported as null so the client still gets an answer.
function readBody(req, done, max = MAX_BODY_BYTES) {
  const chunks = []; let size = 0;
  req.on('data', d => { size += d.length; if (size <= max) chunks.push(d); });
  req.on('end', () => done(size > max ? null : Buffer.concat(chunks).toString('utf8')));
  req.on('error', () => {});
}
function postScore(req, res) {
  if (limited(clientIp(req))) return send(res, 429, { error: 'slow down' });
  // the body arrives after route()'s try: a run that throws is answered here, never left without a reply
  readBody(req, body => {
    try { answerRun(res, body); } catch { if (res.headersSent) res.destroy(); else send(res, 400, { error: 'bad run' }); }
  });
}
function answerRun(res, body) {
  const run = body === null ? null : parseRun(body);
  if (!run) return send(res, 400, { error: 'bad run' });
  if (run.inputs.every(s => s === '')) return send(res, 400, { error: 'no input' });
  const day = today();
  try { todaysLevels(day); walkMask(); } catch (e) { console.error('levels', e.message); return send(res, 503, { error: 'no level data' }); }
  const played = replayed(run, day);
  if (!played) return send(res, 400, { error: "not today's levels" });
  if (played.score <= 0) return send(res, 400, { error: 'the run scores 0' });
  const stored = storeRun(day, run, played);
  if (!stored) return send(res, 400, { error: "the same inputs as a run on today's board" });
  send(res, 200, stored);
}
function serveStatic(pathname, req, res) {
  let p;
  try { p = decodeURIComponent(pathname); } catch { return send(res, 400, 'bad path', 'text/plain'); }
  if (p.includes('\0')) return send(res, 400, 'bad path', 'text/plain');
  if (p.endsWith('/')) p += 'index.html';
  const f = path.resolve(ROOT, '.' + p);
  if (!f.startsWith(ROOT_PREFIX)) return send(res, 403, 'no', 'text/plain');
  fs.stat(f, (err, st) => {
    if (err || !st.isFile()) return send(res, 404, 'not found', 'text/plain');
    const ext = path.extname(f);
    const fresh = ext === '.html' || path.basename(f) === 'sw.js';
    const head = { 'content-type': TYPES[ext] || 'application/octet-stream', 'cache-control': fresh ? 'no-cache' : 'public, max-age=3600' };
    const enc = COMPRESSIBLE.has(ext) ? encodingFor(req.headers['accept-encoding']) : null;
    if (enc) return sendPacked(res, f, st, enc, head);
    res.writeHead(200, head);
    fs.createReadStream(f).on('error', () => res.destroy()).pipe(res);
  });
}
// text, scripts and the walk grid shrink 3-10x; images and fonts are compressed already (Task 27.4: the cold load)
const COMPRESSIBLE = new Set(['.html', '.js', '.css', '.json', '.bin', '.svg']);
const packed = new Map();   // "<encoding> <file>" -> { mtimeMs, body }: each file is compressed once per change
function encodingFor(accept = '') {
  return /\bbr\b/.test(accept) ? 'br' : /\bgzip\b/.test(accept) ? 'gzip' : null;
}
function sendPacked(res, f, st, enc, head) {
  const key = `${enc} ${f}`, hit = packed.get(key);
  const reply = body => { res.writeHead(200, { ...head, 'content-encoding': enc, vary: 'accept-encoding' }); res.end(body); };
  if (hit && hit.mtimeMs === st.mtimeMs) return reply(hit.body);
  fs.readFile(f, (err, raw) => {
    if (err) return send(res, 404, 'not found', 'text/plain');
    const body = enc === 'br' ? zlib.brotliCompressSync(raw, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 9 } }) : zlib.gzipSync(raw, { level: 9 });
    packed.set(key, { mtimeMs: st.mtimeMs, body });
    reply(body);
  });
}
function route(req, res) {
  const { pathname, searchParams } = new URL(req.url, 'http://x');
  if (pathname === '/healthz') return send(res, 200, { ok: true });
  if (pathname === '/api/scores/stream') return req.method === 'GET' ? streamScores(req, res) : send(res, 405, { error: 'method' });
  if (pathname === '/api/where') return send(res, 200, where());
  if (pathname === '/api/live') return req.method === 'POST' ? postLive(req, res) : send(res, 405, { error: 'method' });
  if (pathname === '/api/calls') {
    if (req.method === 'GET') return getCalls(searchParams, res);
    if (req.method === 'POST') return postCall(req, res);
    return send(res, 405, { error: 'method' });
  }
  if (pathname === '/api/pings') {
    if (req.method === 'GET') return getPings(searchParams, res);
    if (req.method === 'POST') return postPing(req, res);
    return send(res, 405, { error: 'method' });
  }
  if (STAFF_PATHS.has(pathname)) return routeStaff(pathname, searchParams, res);
  if (pathname === '/api/scores') {
    if (req.method === 'GET') return send(res, 200, searchParams.has('have') ? { ...boardNow(), have: heldRuns(searchParams.get('have')) } : boardNow());
    if (req.method === 'POST') return postScore(req, res);
    return send(res, 405, { error: 'method' });
  }
  serveStatic(PAGES[pathname] ?? pathname, req, res);
}
// the second-monitor board and the line's phone page (Task 36.1), at addresses short enough to type or scan
const PAGES = { '/board': '/board.html', '/call': '/call.html' };
// where phones reach this server (Task 36.3): /board opened at localhost puts this address in its QR code. Asked each
// time, as the booth laptop may join the venue's Wi-Fi after the server started. code: a booth server's code (Task
// 39.2), which /board puts in the QR code before any game plays (null on the hosted server: one code a game).
// Task 61.5: it never names another game on the hosted server (Task 59.5's newest showed a fresh /board a stranger's
// chase): a board there shows a game only from its own browser or a code typed; a booth server's board follows its
// one code, whose game is the one playing there now
function where() {
  return { host: reachableHost(HOST, os.networkInterfaces()), port: server.address().port, code: BOOTH_CODE };
}
const server = http.createServer((req, res) => {
  try { route(req, res); } catch { if (res.headersSent) res.destroy(); else send(res, 400, { error: 'bad request' }); }
});
server.listen(PORT, HOST, () => console.log('fog-runner on', server.address().port, 'root', ROOT, 'data', DATA || '(memory)',
  'booth code', BOOTH_CODE ?? '(one a game)', 'staff', `/staff?k=${encodeURIComponent(STAFF_KEY)}`));
