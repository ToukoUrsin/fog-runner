// Static files plus a daily leaderboard. Scores live in DATA_DIR (a Fly volume, ./booth-data at a booth) or in memory.
// A score is never taken from the client: the server replays each run's recorded input through the game's own
// engine (web/src/*.ts, loaded by Node's type stripping, so plain "node server/server.mjs" on Node 22.18+).
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { Walk } from '../web/src/engine.ts';
import { replay, isInput } from '../web/src/record.ts';
import { LEVELS_PER_RUN, pickLevels, today } from '../web/src/daily.ts';
import { topRuns } from '../web/src/rows.ts';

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
const MAX_BODY_BYTES = 20 * 1024;   // three recorded levels (record.ts MAX_INPUT_CHARS each) and the rest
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
  if (!DATA) return;
  try {
    fs.mkdirSync(DATA, { recursive: true });
    const tmp = scoreFile(day) + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(s));
    fs.renameSync(tmp, scoreFile(day));
  } catch (e) { console.error('save', e.message); }
}
// every run is its own row, ties by the earlier run (rows.ts, as the game lists them); two runs with the same initials
// are two rows
function boardNow() {
  const day = today();
  return { day, scores: load(day).slice(0, BOARD_SIZE).map(({ initials, score, at }) => ({ initials, score, at })) };
}
const rankOf = (rows, row) => rows.indexOf(row) + 1;
// which of the asked run ids (?have=id,id) are stored today: a device re-posts its signed runs that are not, as after a
// restart that lost them (scores.ts resendLost)
function heldRuns(asked) {
  const ids = (asked || '').split(',').filter(id => RUN_ID.test(id)).slice(0, MAX_ASKED);
  const kept = new Set(load(today()).map(e => e.run));
  return ids.filter(id => kept.has(id));
}

// ---------- runs: { initials, levels: today's three ids, inputs: one record.ts string per level, id? } ----------
const isList = (v, ok) => Array.isArray(v) && v.length === LEVELS_PER_RUN && v.every(ok);
function parseRun(body) {
  let v;
  try { v = JSON.parse(body); } catch { return null; }
  if (!v || typeof v !== 'object') return null;
  const { initials, levels, inputs, id } = v;
  if (typeof initials !== 'string' || !/^[A-Za-z]{3}$/.test(initials)) return null;
  if (!isList(levels, l => typeof l === 'string') || !isList(inputs, isInput)) return null;
  if (id !== undefined && !(typeof id === 'string' && RUN_ID.test(id))) return null;
  return { initials: initials.toUpperCase(), levels, inputs, id };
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
// the run's score as the engine replays it, or null when the run is not on today's three levels
function replayedScore(run, day) {
  const { ids, levels } = todaysLevels(day);
  if (run.levels.some((id, i) => id !== ids[i])) return null;
  const w = walkMask();
  return levels.reduce((sum, L, i) => sum + replay(L, w, run.inputs[i]).score(), 0);
}
// a run sent twice (an offline booth retrying) is stored once
function storeRun(day, run, score) {
  const kept = load(day);
  const seen = run.id && kept.find(e => e.run === run.id);
  if (seen) return { ok: true, rank: rankOf(kept, seen), score: seen.score };
  const row = { initials: run.initials, score, at: Date.now(), ...(run.id ? { run: run.id } : {}) };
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
    pushLive(JSON.stringify(m));
    res.writeHead(204, { 'cache-control': 'no-store' }); res.end();
  }, MAX_LIVE_BYTES);
}
const liveHits = new Map();   // "ip" or "ip src" -> { sec, n }: live messages in the current second
function liveLimited(key, max) {
  const sec = Math.floor(Date.now() / 1000), h = liveHits.get(key);
  if (!h || h.sec !== sec) { liveHits.set(key, { sec, n: 1 }); return false; }
  return ++h.n > max;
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
  readBody(req, body => {
    const run = body === null ? null : parseRun(body);
    if (!run) return send(res, 400, { error: 'bad run' });
    const day = today();
    let score;
    try { score = replayedScore(run, day); } catch (e) { console.error('levels', e.message); return send(res, 503, { error: 'no level data' }); }
    if (score === null) return send(res, 400, { error: "not today's levels" });
    send(res, 200, storeRun(day, run, score));
  });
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
  if (pathname === '/api/live') return req.method === 'POST' ? postLive(req, res) : send(res, 405, { error: 'method' });
  if (pathname === '/api/scores') {
    if (req.method === 'GET') return send(res, 200, searchParams.has('have') ? { ...boardNow(), have: heldRuns(searchParams.get('have')) } : boardNow());
    if (req.method === 'POST') return postScore(req, res);
    return send(res, 405, { error: 'method' });
  }
  serveStatic(pathname === '/board' ? '/board.html' : pathname, req, res);
}
const server = http.createServer((req, res) => {
  try { route(req, res); } catch { if (res.headersSent) res.destroy(); else send(res, 400, { error: 'bad request' }); }
});
server.listen(PORT, HOST, () => console.log('fog-runner on', server.address().port, 'root', ROOT, 'data', DATA || '(memory)'));
