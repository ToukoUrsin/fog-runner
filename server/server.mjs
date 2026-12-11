// Static files plus a daily leaderboard. Scores live in DATA_DIR (a Fly volume) or in memory.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(process.env.WEB_ROOT || path.join(HERE, '..', 'web', 'dist'));
const ROOT_PREFIX = ROOT.endsWith(path.sep) ? ROOT : ROOT + path.sep;
const DATA = process.env.DATA_DIR || '';
const PORT = +(process.env.PORT || 8080);
// Fly's proxy sets fly-client-ip; anywhere else that header is just the client's own claim.
const TRUST_FLY_IP = !!process.env.FLY_APP_NAME;
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png',
  '.ttf': 'font/ttf', '.bin': 'application/octet-stream', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.webp': 'image/webp', '.mp4': 'video/mp4' };
const MAX_BODY_BYTES = 1024;
const MAX_SCORE = 6000;
const BOARD_SIZE = 10;
const KEPT_PER_DAY = 200;
const RATE_WINDOW_MS = 60000;
const RATE_MAX_POSTS = 30;

// ---------- scores ----------
const mem = new Map();
const today = () => new Date().toISOString().slice(0, 10);
const scoreFile = day => path.join(DATA, `scores-${day}.json`);
const isEntry = e => !!e && typeof e.initials === 'string' && Number.isInteger(e.score);
const byScore = (a, b) => b.score - a.score;

function readDay(day) {
  if (!DATA) return [];
  try {
    const s = JSON.parse(fs.readFileSync(scoreFile(day), 'utf8'));
    return Array.isArray(s) ? s.filter(isEntry).sort(byScore) : [];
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
function parseEntry(body) {
  let v;
  try { v = JSON.parse(body); } catch { return null; }
  if (!v || typeof v !== 'object') return null;
  const { initials, score } = v;
  if (typeof initials !== 'string' || !/^[A-Za-z]{3}$/.test(initials)) return null;
  if (!Number.isInteger(score) || score < 0 || score > MAX_SCORE) return null;
  return { initials: initials.toUpperCase(), score };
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
}
setInterval(forgetIdleIps, RATE_WINDOW_MS).unref();
const clientIp = req => (TRUST_FLY_IP && req.headers['fly-client-ip']) || req.socket.remoteAddress || '';

// ---------- http ----------
function send(res, code, body, type = 'application/json') {
  res.writeHead(code, { 'content-type': type, 'cache-control': 'no-store' }); res.end(typeof body === 'string' ? body : JSON.stringify(body));
}
// Reads the whole body; a body over MAX_BODY_BYTES is drained and reported as null so the client still gets an answer.
function readBody(req, done) {
  const chunks = []; let size = 0;
  req.on('data', d => { size += d.length; if (size <= MAX_BODY_BYTES) chunks.push(d); });
  req.on('end', () => done(size > MAX_BODY_BYTES ? null : Buffer.concat(chunks).toString('utf8')));
  req.on('error', () => {});
}
function getScores(res) {
  const day = today();
  send(res, 200, { day, scores: load(day).slice(0, BOARD_SIZE) });
}
function postScore(req, res) {
  if (limited(clientIp(req))) return send(res, 429, { error: 'slow down' });
  readBody(req, body => {
    const entry = body === null ? null : parseEntry(body);
    if (!entry) return send(res, 400, { error: 'bad score' });
    const day = today();
    const row = { ...entry, at: Date.now() };
    const s = [...load(day), row].sort(byScore);
    save(day, s.slice(0, KEPT_PER_DAY));
    send(res, 200, { ok: true, rank: s.indexOf(row) + 1 });
  });
}
function serveStatic(pathname, res) {
  let p;
  try { p = decodeURIComponent(pathname); } catch { return send(res, 400, 'bad path', 'text/plain'); }
  if (p.includes('\0')) return send(res, 400, 'bad path', 'text/plain');
  if (p.endsWith('/')) p += 'index.html';
  const f = path.resolve(ROOT, '.' + p);
  if (!f.startsWith(ROOT_PREFIX)) return send(res, 403, 'no', 'text/plain');
  fs.stat(f, (err, st) => {
    if (err || !st.isFile()) return send(res, 404, 'not found', 'text/plain');
    const ext = path.extname(f);
    res.writeHead(200, { 'content-type': TYPES[ext] || 'application/octet-stream', 'cache-control': ext === '.html' ? 'no-cache' : 'public, max-age=3600' });
    fs.createReadStream(f).on('error', () => res.destroy()).pipe(res);
  });
}
function route(req, res) {
  const { pathname } = new URL(req.url, 'http://x');
  if (pathname === '/healthz') return send(res, 200, { ok: true });
  if (pathname === '/api/scores') {
    if (req.method === 'GET') return getScores(res);
    if (req.method === 'POST') return postScore(req, res);
    return send(res, 405, { error: 'method' });
  }
  serveStatic(pathname, res);
}
const server = http.createServer((req, res) => {
  try { route(req, res); } catch { if (res.headersSent) res.destroy(); else send(res, 400, { error: 'bad request' }); }
});
server.listen(PORT, () => console.log('fog-runner on', server.address().port, 'root', ROOT, 'data', DATA || '(memory)'));
