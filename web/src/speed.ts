// The tier ladder: the slab view has two tiers, and the flat view is the third. full: shadows, focus blur, pixel
// ratio up to 2; lite: the same materials and domes, no shadows, no blur, pixel ratio 1; flat: the 2D view. The guard
// watches the last GUARD_S seconds of attract and play for as long as the booth runs: whenever their median frame is
// longer than SLOW_MS it steps down one tier, at most once every STEP_GAP_S, and never back up within a page load.
// A flat view that is still slow then draws at a lower resolution, one step of RES_STEPS at a time, by the same rule.
// Task 69.4: "The same build renders the flat 2D view on some loads and the 3D slab view on others." The view is
// decided once per device: the tier its frames were measured at is kept in localStorage (DEVICE_KEY), written when the
// first window of frames judges 'ok' and again only when a slow streak steps it down, and every load starts there, so
// a reload never flips the view. Only a load with no view chosen by hand measures the device. TIER_KEY in
// sessionStorage still says the tier of this load. localStorage (VIEW_KEY) is written for an explicit ?view= choice.
// ?view=slab keeps the slab (the guard may still step full -> lite) and forgets the device's measured tier, so the
// next plain load measures again; ?view=flat the flat view; ?film pins full. Pure: main.ts feeds it the wall-clock
// frame times.

export type Tier = 'full' | 'lite' | 'flat';
export const TIERS: Tier[] = ['full', 'lite', 'flat'];
export const GUARD_S = 3;          // seconds of frames judged
export const SLOW_MS = 1000 / 30;  // a median frame longer than this steps down
export const SPIKE_MS = 500;       // a single frame longer than this is a hitch (a context teardown), not the device
export const STEP_GAP_S = 3;       // at most one step in this many seconds
export const VIEW_KEY = 'fog-view';
export const TIER_KEY = 'fog-tier';
export const DEVICE_KEY = 'fog-device-tier';
// test build only: 'off' here keeps the guard from acting (the Playwright projects, whose software WebGL is slow on
// purpose); it still measures, so a test that turns it on (__fog.slow) gets a verdict at once
export const GUARD_OFF_KEY = 'fog-guard';

export interface Store { getItem(k: string): string | null; setItem(k: string, v: string): void; removeItem(k: string): void }

const forced = (view: string | null): view is 'slab' | 'flat' => view === 'slab' || view === 'flat';

// what an explicit ?view= choice leaves on this device: ?view=flat is remembered, ?view=slab forgets it and the
// device's measured tier; no ?view (or any other value) leaves localStorage alone
export function rememberView(query: string | null, local: Store) {
  if (query === 'flat') local.setItem(VIEW_KEY, 'flat');
  if (query === 'slab') { local.removeItem(VIEW_KEY); local.removeItem(DEVICE_KEY); }
}

// the tier this device was measured at, or null before it was
export function measuredTier(local: Store): Tier | null {
  const t = local.getItem(DEVICE_KEY);
  return TIERS.includes(t as Tier) ? (t as Tier) : null;
}

// the view chosen by hand: the URL's ?view, else one remembered from an earlier ?view=flat; null when none
export function chosenView(query: string | null, remembered: string | null): 'slab' | 'flat' | null {
  if (forced(query)) return query;
  return remembered === 'flat' ? 'flat' : null;
}

// the tier a load starts at, and the lowest the guard may step to; with no view chosen, the device's measured tier
export function ladderFor(chosen: 'slab' | 'flat' | null, film: boolean, measured: Tier | null = null): { start: Tier; floor: Tier } {
  if (film) return { start: 'full', floor: 'full' };
  if (chosen === 'flat') return { start: 'flat', floor: 'flat' };
  if (chosen === 'slab') return { start: 'full', floor: 'lite' };
  return { start: measured ?? 'full', floor: 'flat' };
}

// frame times (ms): null while they cover less than GUARD_S (keep watching), then 'slow' when their median is above
// SLOW_MS, else 'ok'
export function verdict(frameMs: number[]): 'slow' | 'ok' | null {
  if (!covers(frameMs.reduce((a, b) => a + b, 0))) return null;
  return median(frameMs) > SLOW_MS ? 'slow' : 'ok';
}

// whether frames adding up to sumMs fill the window, to the whole millisecond: 60 fps frames (1000/60 ms each) add
// up to a hair under the window in floating point, and they do cover it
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
  // after a step, judge only the frames drawn after it
  clear() { this.ms = []; this.sum = 0; }
}

// The ladder: measure every frame of attract and play (measure), step down when the window is slow (stepDown, which
// main.ts calls only while the guard may act). A frame over SPIKE_MS is held back: alone it is dropped, followed by
// another long one both count (a slow device, not a hitch). device, when given, keeps the device's measured tier
// (DEVICE_KEY): set by the first 'ok' window, then by each step to a lower tier.
export class TierLadder {
  tier: Tier;
  res = 0;                         // the flat view's resolution step (RES_STEPS)
  private frames = new FrameWindow();
  private held: number | null = null;
  private sinceStep = Infinity;    // ms of wall clock since the last step
  constructor(start: Tier, private floor: Tier, private session: Store, private device?: Store) {
    this.tier = start;
    session.setItem(TIER_KEY, start);
  }
  measure(ms: number): 'slow' | 'ok' | null {
    const v = this.judged(ms);
    if (v === 'ok' && this.device && measuredTier(this.device) === null) this.device.setItem(DEVICE_KEY, this.tier);
    return v;
  }
  private judged(ms: number): 'slow' | 'ok' | null {
    this.sinceStep += ms;
    if (ms <= SPIKE_MS) { this.held = null; return this.frames.push(ms); }
    if (this.held === null) { this.held = ms; return this.frames.judge(); }
    this.frames.push(this.held); this.held = null;
    return this.frames.push(ms);
  }
  slow() { return this.frames.judge() === 'slow'; }
  // one step down: the next tier, or the flat view's next lower resolution; false when it may not step (too soon after
  // the last one, or at the bottom)
  stepDown(): boolean {
    if (this.sinceStep < STEP_GAP_S * 1000) return false;
    const i = TIERS.indexOf(this.tier);
    if (i < TIERS.indexOf(this.floor)) this.tier = TIERS[i + 1];
    else if (this.tier === 'flat' && this.res < RES_STEPS.length - 1) this.res++;
    else return false;
    this.sinceStep = 0;
    this.frames.clear();
    this.session.setItem(TIER_KEY, this.tier);
    this.device?.setItem(DEVICE_KEY, this.tier);
    return true;
  }
}

// the slab's largest pixel ratio per tier
export function slabPixelRatio(tier: Tier, dpr: number) { return Math.min(dpr, tier === 'full' ? 2 : 1); }

// the flat canvas's backing pixels per CSS pixel at each step: the device's ratio, then 1, then down to 0.5
export const RES_STEPS = [Infinity, 1, 0.75, 0.5];
export function backingScale(step: number, dpr: number) {
  return Math.min(dpr, RES_STEPS[Math.min(step, RES_STEPS.length - 1)]);
}

export function median(xs: number[]) {
  const s = [...xs].sort((a, b) => a - b), k = s.length >> 1;
  return s.length % 2 ? s[k] : (s[k - 1] + s[k]) / 2;
}
