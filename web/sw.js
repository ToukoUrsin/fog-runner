// Fog Runner's service worker: the network first, this copy when the Wi-Fi drops or stalls.
// It keeps every game file it sees (the page, scripts, fonts, map, today's levels); the page also sends the list of
// what it loaded before the worker ran (web/src/offline.ts). The scoreboard API is never cached.
// Pages are kept without their query string, so a navigation with any query (/?view=flat, /?x=1) finds its copy,
// and with no copy of that page, the game's own page (the cached index).
const CACHE = 'fog-runner-v2';   // v1 kept pages under their query strings
const SLOW_MS = 4000;

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(dropOldCaches().then(() => self.clients.claim())));
self.addEventListener('message', e => {
  const urls = Array.isArray(e.data?.cache) ? e.data.cache.filter(u => typeof u === 'string' && isGameFile(new URL(u))) : [];
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(urls.map(u => c.add(u).catch(() => {})))));
});
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || !isGameFile(url)) return;
  if (e.request.mode === 'navigate') e.respondWith(networkFirst(e.request, url.origin + url.pathname, cachedPage));
  else e.respondWith(networkFirst(e.request));
});

function isGameFile(url) {
  return url.origin === self.location.origin && !url.pathname.includes('/api/');
}
async function dropOldCaches() {
  for (const name of await caches.keys()) if (name !== CACHE) await caches.delete(name);
}
function keep(key, res) {
  if (res.ok && res.type === 'basic') caches.open(CACHE).then(c => c.put(key, res)).catch(() => {});
}
// a page's own copy (key: its address without the query string), else the game's page
async function cachedPage(key) {
  const home = self.registration.scope;
  return (await caches.match(key)) || (await caches.match(home)) || caches.match(home + 'index.html');
}
// a slow network gets SLOW_MS before the copy answers; with no copy, keep waiting for the network.
// key: where the response is kept; copy: how the kept copy is found
function networkFirst(req, key = req, copy = k => caches.match(k)) {
  const net = fetch(req).then(res => { keep(key, res.clone()); return res; });
  const slow = new Promise(r => setTimeout(r, SLOW_MS)).then(() => copy(key)).then(hit => hit || net);
  return Promise.race([net, slow]).catch(() => copy(key).then(hit => hit || Response.error()));
}
