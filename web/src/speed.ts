// The speed guard: the slab view needs a real GPU. If its median frame over the first GUARD_S seconds of attract or play
// is slower than SLOW_MS, the booth falls back to the flat view for the rest of the visit and remembers it on this
// device (VIEW_KEY in localStorage). ?view=slab and ?view=flat force a view and turn the guard off. Pure: main.ts feeds
// it the wall-clock frame times.

export type View = 'slab' | 'flat';
export const GUARD_S = 2;          // seconds of frames judged
export const SLOW_MS = 40;         // a median frame slower than this is too slow for the slab
export const VIEW_KEY = 'fog-view';

const forced = (query: string | null): query is View => query === 'slab' || query === 'flat';

// the view to start in: the URL's ?view wins, then what this device remembered, then the slab
export function startView(query: string | null, remembered: string | null): View {
  if (forced(query)) return query;
  return remembered === 'flat' ? 'flat' : 'slab';
}

// whether the guard watches the slab's frames: not when the URL chose the view
export function guarded(query: string | null) { return !forced(query); }

// frame times (ms) of the slab in attract or play: null while they cover less than GUARD_S (keep watching), then
// 'slow' when their median is above SLOW_MS, else 'ok'
export function verdict(frameMs: number[]): 'slow' | 'ok' | null {
  if (frameMs.reduce((a, b) => a + b, 0) < GUARD_S * 1000) return null;
  return median(frameMs) > SLOW_MS ? 'slow' : 'ok';
}

export function median(xs: number[]) {
  const s = [...xs].sort((a, b) => a - b), k = s.length >> 1;
  return s.length % 2 ? s[k] : (s[k - 1] + s[k]) / 2;
}
