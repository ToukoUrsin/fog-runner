// The hosted game keeps working when the Wi-Fi drops: web/sw.js keeps a copy of what this page loaded
// (the game, its fonts, today's level files) and answers from it when the network does not.
export function cacheForOffline(extra: string[] = []) {
  if (!('serviceWorker' in navigator)) return;
  navigator.serviceWorker.register('sw.js')
    .then(() => navigator.serviceWorker.ready)
    .then(reg => reg.active?.postMessage({ cache: loadedUrls(extra) }))
    .catch(() => { /* no worker: the game still runs online */ });
}
// the first visit loads before the worker runs, so tell it what was loaded; the page without its query string
// (?view=flat), which is how the worker keeps pages
function loadedUrls(extra: string[]): string[] {
  const page = location.origin + location.pathname;
  const loaded = performance.getEntriesByType('resource').map(e => e.name);
  return [page, ...loaded, ...extra.map(u => new URL(u, page).href)];
}
