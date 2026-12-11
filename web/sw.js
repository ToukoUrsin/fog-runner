// Fog Runner's service worker: the network first, this copy when the Wi-Fi drops or stalls.
// It keeps every game file it sees (the page, scripts, fonts, map, today's levels); the page also sends the list of
// what it loaded before the worker ran (web/src/offline.ts). The scoreboard API is never cached.
const CACHE = 'fog-runner-v1';
const SLOW_MS = 4000;

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(dropOldCaches().then(() => self.clients.claim())));
self.addEventListener('message', e => {
  const urls = Array.isArray(e.data?.cache) ? e.data.cache.filter(u => typeof u === 'string' && isGameFile(new URL(u))) : [];
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(urls.map(u => c.add(u).catch(() => {})))));
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !isGameFile(new URL(e.request.url))) return;
  e.respondWith(networkFirst(e.request));
});

function isGameFile(url) {
  return url.origin === self.location.origin && !url.pathname.includes('/api/');
}
async function dropOldCaches() {
  for (const name of await caches.keys()) if (name !== CACHE) await caches.delete(name);
}
function keep(req, res) {
  if (res.ok && res.type === 'basic') caches.open(CACHE).then(c => c.put(req, res)).catch(() => {});
}
// a slow network gets SLOW_MS before the copy answers; with no copy, keep waiting for the network
function networkFirst(req) {
  const net = fetch(req).then(res => { keep(req, res.clone()); return res; });
  const slow = new Promise(r => setTimeout(r, SLOW_MS)).then(() => caches.match(req)).then(hit => hit || net);
  return Promise.race([net, slow]).catch(() => caches.match(req).then(hit => hit || Response.error()));
}
