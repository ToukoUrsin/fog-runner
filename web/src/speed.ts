// The speed guard: the slab view needs a real GPU. It watches the last GUARD_S seconds of attract and play for as long
// as the booth runs: whenever their median frame is slower than SLOW_MS, the booth falls back to the flat view and
// remembers it on this device (VIEW_KEY in localStorage). A flat view that is slow too draws at a lower resolution, one
// step of RES_STEPS at a time. ?view=slab and ?view=flat force a view: then only the resolution steps apply. Pure:
// main.ts feeds it the wall-clock frame times.

export type View = 'slab' | 'flat';
// seconds of frames judged: one, so that on a device drawing a frame a second the flat view still takes over within
// about 2 s (the window, then the frame that switches); the median keeps a few hitches from counting
export const GUARD_S = 1;
export const SLOW_MS = 40;         // a median frame slower than this is too slow for the slab
export const VIEW_KEY = 'fog-view';
// test build only: 'off' here keeps the guard from acting (the Playwright projects and the film scripts, whose software
// WebGL is slow on purpose); it still measures, so a test that turns it on (__fog.slow) gets a verdict at once
export const GUARD_OFF_KEY = 'fog-guard';

const forced = (query: string | null): query is View => query === 'slab' || query === 'flat';

// the view to start in: the URL's ?view wins, then what this device remembered, then the slab
export function startView(query: string | null, remembered: string | null): View {
  if (forced(query)) return query;
  return remembered === 'flat' ? 'flat' : 'slab';
}

// whether the guard may switch the slab to the flat view: not when the URL chose the view
export function guarded(query: string | null) { return !forced(query); }

// frame times (ms) of the slab in attract or play: null while they cover less than GUARD_S (keep watching), then
// 'slow' when their median is above SLOW_MS, else 'ok'
export function verdict(frameMs: number[]): 'slow' | 'ok' | null {
  if (!covers(frameMs.reduce((a, b) => a + b, 0))) return null;
  return median(frameMs) > SLOW_MS ? 'slow' : 'ok';
}

// whether frames adding up to sumMs fill the window, to the whole millisecond: sixty 60 fps frames (1000/60 ms each)
// add up to a hair under 1000 in floating point, and they do cover a second
function covers(sumMs: number) { return Math.round(sumMs) >= GUARD_S * 1000; }

// the frames of the last GUARD_S seconds: push one, get the verdict on the window
export class FrameWindow {
  private ms: number[] = [];
  private sum = 0;
  push(ms: number): 'slow' | 'ok' | null {
    this.ms.push(ms); this.sum += ms;
    while (this.ms.length > 1 && covers(this.sum - this.ms[0])) this.sum -= this.ms.shift()!;
    return this.judge();
  }
  // the verdict on the frames held now, without a new one
  judge() { return verdict(this.ms); }
  // after a change of view or resolution, judge only the frames drawn after it
  clear() { this.ms = []; this.sum = 0; }
}

// the flat canvas's backing pixels per CSS pixel at each step: the device's ratio, then 1, then down to 0.5
export const RES_STEPS = [Infinity, 1, 0.75, 0.5];
export function backingScale(step: number, dpr: number) {
  return Math.min(dpr, RES_STEPS[Math.min(step, RES_STEPS.length - 1)]);
}

export function median(xs: number[]) {
  const s = [...xs].sort((a, b) => a - b), k = s.length >> 1;
  return s.length % 2 ? s[k] : (s[k - 1] + s[k]) / 2;
}
