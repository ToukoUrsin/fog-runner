// Static files plus a daily leaderboard. Scores live in DATA_DIR (a Fly volume) or in memory.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(process.env.WEB_ROOT || path.join(HERE, '..', 'web', 'dist'));
const DATA = process.env.DATA_DIR || '';
const PORT = +(process.env.PORT || 8080);
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png',
  '.ttf': 'font/ttf', '.bin': 'application/octet-stream', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.webp': 'image/webp', '.mp4': 'video/mp4' };
const mem = new Map();
const today = () => new Date().toISOString().slice(0, 10);
function load(day) {
  if (mem.has(day)) return mem.get(day);
  let s = [];
  if (DATA) { try { s = JSON.parse(fs.readFileSync(path.join(DATA, `scores-${day}.json`), 'utf8')); } catch { s = []; } }
  mem.set(day, s); return s;
}
function save(day, s) {
  mem.set(day, s);
  if (DATA) { try { fs.mkdirSync(DATA, { recursive: true }); fs.writeFileSync(path.join(DATA, `scores-${day}.json`), JSON.stringify(s)); } catch (e) { console.error('save', e.message); } }
}
const hits = new Map();
function limited(ip) {
  const now = Date.now(); const h = (hits.get(ip) || []).filter(t => now - t < 60000); h.push(now); hits.set(ip, h); return h.length > 30;
}
function send(res, code, body, type = 'application/json') {
  res.writeHead(code, { 'content-type': type, 'cache-control': 'no-store' }); res.end(typeof body === 'string' ? body : JSON.stringify(body));
}
const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  if (url.pathname === '/healthz') return send(res, 200, { ok: true });
  if (url.pathname === '/api/scores') {
    const day = today();
    if (req.method === 'GET') return send(res, 200, { day, scores: load(day).slice(0, 10) });
    if (req.method === 'POST') {
      const ip = req.headers['fly-client-ip'] || req.socket.remoteAddress;
      if (limited(ip)) return send(res, 429, { error: 'slow down' });
      let b = '';
      req.on('data', d => { b += d; if (b.length > 1000) req.destroy(); });
      req.on('end', () => {
        try {
          const { initials, score } = JSON.parse(b);
          const ini = String(initials).toUpperCase().replace(/[^A-Z0-9?]/g, '').slice(0, 3);
          const sc = Math.round(Number(score));
          if (ini.length !== 3 || !(sc >= 0 && sc <= 6000)) return send(res, 400, { error: 'bad score' });
          const s = load(day); s.push({ initials: ini, score: sc, at: Date.now() }); s.sort((a, c) => c.score - a.score); save(day, s.slice(0, 200));
          return send(res, 200, { ok: true, rank: s.findIndex(x => x.initials === ini && x.score === sc) + 1 });
        } catch { return send(res, 400, { error: 'bad json' }); }
      });
      return;
    }
    return send(res, 405, { error: 'method' });
  }
  let p = decodeURIComponent(url.pathname);
  if (p.endsWith('/')) p += 'index.html';
  const f = path.join(ROOT, path.normalize(p).replace(/^(\.\.[/\\])+/, ''));
  if (!f.startsWith(ROOT)) return send(res, 403, 'no', 'text/plain');
  fs.stat(f, (err, st) => {
    if (err || !st.isFile()) return send(res, 404, 'not found', 'text/plain');
    const ext = path.extname(f);
    res.writeHead(200, { 'content-type': TYPES[ext] || 'application/octet-stream', 'cache-control': ext === '.html' ? 'no-cache' : 'public, max-age=3600' });
    fs.createReadStream(f).pipe(res);
  });
});
server.listen(PORT, () => console.log('fog-runner on', PORT, 'root', ROOT, 'data', DATA || '(memory)'));
