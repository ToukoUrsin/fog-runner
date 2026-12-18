// The tier ladder: full -> lite -> flat when frames are slow, spikes ignored, never back up; the tier of a load in
// sessionStorage, the device's measured tier in localStorage (Task 69.4).
import { describe, it, expect } from 'vitest';
import {
  chosenView, ladderFor, measuredTier, rememberView, verdict, median, FrameWindow, TierLadder, backingScale, slabPixelRatio, Store,
  DEVICE_KEY, GUARD_S, SLOW_MS, STEP_GAP_S, TIER_KEY, VIEW_KEY,
} from '../web/src/speed';

const frames = (ms: number, seconds = GUARD_S) => Array.from({ length: Math.ceil(seconds * 1000 / ms) }, () => ms);
function store(): Store & { data: Map<string, string>; writes: number } {
  const data = new Map<string, string>();
  const s = {
    data, writes: 0,
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => { s.writes++; data.set(k, v); },
    removeItem: (k: string) => { s.writes++; data.delete(k); },
  };
  return s;
}
// feed frames to the ladder, stepping whenever the guard may act (as main.ts does); the tiers it stepped to
function play(l: TierLadder, ms: number[]) {
  const steps: string[] = [];
  for (const m of ms) if (l.measure(m) === 'slow' && l.stepDown()) steps.push(l.tier === 'flat' && l.res ? `res${l.res}` : l.tier);
  return steps;
}

describe('the view chosen by hand', () => {
  it('takes ?view first, then a remembered ?view=flat, else none', () => {
    expect(chosenView('slab', 'flat')).toBe('slab');
    expect(chosenView('flat', null)).toBe('flat');
    expect(chosenView(null, 'flat')).toBe('flat');
    expect(chosenView(null, null)).toBeNull();
    expect(chosenView('nonsense', 'slab')).toBeNull();
  });
  it('writes localStorage only for an explicit ?view', () => {
    const local = store();
    rememberView(null, local); rememberView('other', local);
    expect(local.writes).toBe(0);
    rememberView('flat', local);
    expect(local.getItem(VIEW_KEY)).toBe('flat');
    rememberView('slab', local);
    expect(local.getItem(VIEW_KEY)).toBeNull();
  });
  it('starts at full unless flat was chosen; ?view=slab stops at lite; ?film never leaves full', () => {
    expect(ladderFor(null, false)).toEqual({ start: 'full', floor: 'flat' });
    expect(ladderFor('slab', false)).toEqual({ start: 'full', floor: 'lite' });
    expect(ladderFor('flat', false)).toEqual({ start: 'flat', floor: 'flat' });
    expect(ladderFor('flat', true)).toEqual({ start: 'full', floor: 'full' });
  });
  it("starts at the device's measured tier when no view was chosen by hand, and only then", () => {
    expect(ladderFor(null, false, 'flat')).toEqual({ start: 'flat', floor: 'flat' });
    expect(ladderFor(null, false, 'lite')).toEqual({ start: 'lite', floor: 'flat' });
    expect(ladderFor('slab', false, 'flat')).toEqual({ start: 'full', floor: 'lite' });
    expect(ladderFor(null, true, 'flat')).toEqual({ start: 'full', floor: 'full' });
  });
  it('?view=slab forgets the measured tier, so the next plain load measures again', () => {
    const local = store();
    local.setItem(DEVICE_KEY, 'flat');
    rememberView('flat', local);
    expect(measuredTier(local)).toBe('flat');
    rememberView('slab', local);
    expect(measuredTier(local)).toBeNull();
  });
  it('reads only a tier as measured', () => {
    const local = store();
    expect(measuredTier(local)).toBeNull();
    local.setItem(DEVICE_KEY, 'fast');
    expect(measuredTier(local)).toBeNull();
    local.setItem(DEVICE_KEY, 'lite');
    expect(measuredTier(local)).toBe('lite');
  });
});

describe('the verdict on the last seconds', () => {
  it('waits until the frames cover the whole window', () => {
    expect(verdict([])).toBeNull();
    expect(verdict(frames(100, GUARD_S - 0.2))).toBeNull();
  });
  it('is ok at 60 fps and at exactly 30 fps, slow just under it', () => {
    expect(verdict(frames(1000 / 60))).toBe('ok');
    expect(verdict(frames(SLOW_MS))).toBe('ok');
    expect(verdict(frames(SLOW_MS + 2))).toBe('slow');
  });
  it('judges the median: a few long frames do not count, mostly slow frames do', () => {
    expect(verdict([...frames(16), 400, 400, 400])).toBe('ok');
    expect(verdict([...frames(60), 5, 5, 5])).toBe('slow');
  });
  it('judges only the frames after a clear', () => {
    const w = new FrameWindow();
    frames(150).forEach(m => w.push(m));
    w.clear();
    expect(w.push(16)).toBeNull();
    expect(frames(16).map(m => w.push(m)).pop()).toBe('ok');
  });
  it('takes the middle of an odd list and the mean of the middle two of an even one', () => {
    expect(median([3, 1, 2])).toBe(2);
    expect(median([4, 1, 3, 2])).toBe(2.5);
  });
});

describe('the tier ladder', () => {
  it('steps full -> lite -> flat, one tier per slow window, then lowers the flat resolution', () => {
    const l = new TierLadder('full', 'flat', store());
    expect(play(l, frames(50, GUARD_S * 4 + 1))).toEqual(['lite', 'flat', 'res1', 'res2']);
  });
  it('stays at full on a fast device', () => {
    const l = new TierLadder('full', 'flat', store());
    expect(play(l, frames(16, 30))).toEqual([]);
    expect(l.tier).toBe('full');
  });
  it('ignores a single frame over 0.5 s: it neither fills the window nor makes it slow', () => {
    const l = new TierLadder('full', 'flat', store());
    expect(play(l, [...frames(20, GUARD_S - 0.4), 900, 20])).toEqual([]);
    expect(l.measure(20)).toBeNull();   // the window still lacks the 0.9 s the spike would have filled
    const spiky = new TierLadder('full', 'flat', store());
    const ms = frames(20, 12).flatMap((m, i) => (i % 40 === 0 ? [m, 2000] : [m]));
    expect(play(spiky, ms)).toEqual([]);
  });
  it('counts long frames that come in a row: a device at 1 fps steps down', () => {
    const l = new TierLadder('full', 'flat', store());
    expect(play(l, frames(900, 4))).toEqual(['lite']);
  });
  it('steps at most once per 3 s', () => {
    const l = new TierLadder('full', 'flat', store());
    expect(play(l, frames(50))).toEqual(['lite']);
    expect(play(l, frames(50, STEP_GAP_S - 0.2))).toEqual([]);
    expect(play(l, frames(50, 0.3))).toEqual(['flat']);
  });
  it('never steps back up within a page load', () => {
    const l = new TierLadder('full', 'flat', store());
    play(l, frames(50));
    expect(l.tier).toBe('lite');
    play(l, frames(5, 60));
    expect(l.tier).toBe('lite');
  });
  it('stops at its floor: lite for ?view=slab, full for ?film', () => {
    const slab = new TierLadder('full', 'lite', store());
    expect(play(slab, frames(50, 20))).toEqual(['lite']);
    const film = new TierLadder('full', 'full', store());
    expect(play(film, frames(50, 20))).toEqual([]);
  });
  it('keeps the tier in the session store it is given, and nowhere else', () => {
    const session = store();
    const l = new TierLadder('full', 'flat', session);
    expect(session.getItem(TIER_KEY)).toBe('full');
    play(l, frames(50, GUARD_S * 2 + 1));
    expect(session.getItem(TIER_KEY)).toBe('flat');
    expect([...session.data.keys()]).toEqual([TIER_KEY]);
  });
});

// Task 69.4: "The same build renders the flat 2D view on some loads and the 3D slab view on others."
describe("the device's view, the same on every load", () => {
  // a load as main.ts makes it with no view chosen: from the device's measured tier, measuring into the same store
  const load = (local: Store, session = store()) => {
    const { start, floor } = ladderFor(chosenView(null, null), false, measuredTier(local));
    return new TierLadder(start, floor, session, local);
  };

  it('measures a new device once: the first ok window keeps its tier', () => {
    const local = store();
    const l = load(local);
    expect(local.getItem(DEVICE_KEY)).toBeNull();
    play(l, frames(16, GUARD_S + 1));
    expect(local.getItem(DEVICE_KEY)).toBe('full');
    const writes = local.writes;
    play(l, frames(16, 30));
    expect(local.writes, 'measured once, not on every ok window').toBe(writes);
  });
  it('keeps the tier a slow streak stepped to, and every later load starts there: no flip on reload', () => {
    const local = store();
    play(load(local), frames(50, GUARD_S * 2 + 1));
    expect(local.getItem(DEVICE_KEY)).toBe('flat');
    for (let i = 0; i < 5; i++) {
      const again = load(local);
      expect(again.tier).toBe('flat');
      play(again, frames(16, GUARD_S + 1));   // a quick load does not step back up
      expect(local.getItem(DEVICE_KEY)).toBe('flat');
    }
  });
  it('a fast device stays on the slab on every load, whatever a load measures fast', () => {
    const local = store();
    play(load(local), frames(16, GUARD_S + 1));
    for (let i = 0; i < 5; i++) expect(load(local).tier).toBe('full');
  });
  it('re-measures only on a slow streak: a lone hitch on a later load changes nothing', () => {
    const local = store();
    play(load(local), frames(16, GUARD_S + 1));
    const later = load(local);
    play(later, [...frames(16, GUARD_S), 2000, ...frames(16, GUARD_S)]);
    expect([later.tier, local.getItem(DEVICE_KEY)]).toEqual(['full', 'full']);
    play(later, frames(50, GUARD_S + 1));
    expect([load(local).tier, local.getItem(DEVICE_KEY)]).toEqual(['lite', 'lite']);
  });
});

describe('pixels per tier', () => {
  it('draws the slab at up to 2x at full and 1x at lite', () => {
    expect(slabPixelRatio('full', 3)).toBe(2);
    expect(slabPixelRatio('full', 1.25)).toBe(1.25);
    expect(slabPixelRatio('lite', 2)).toBe(1);
  });
  it('steps the flat view from the device ratio to 1, then down to 0.5, and no further', () => {
    expect([0, 1, 2, 3, 4].map(s => backingScale(s, 2))).toEqual([2, 1, 0.75, 0.5, 0.5]);
  });
  it('never draws more pixels than the device has', () => {
    expect(backingScale(0, 1)).toBe(1);
    expect(backingScale(1, 0.8)).toBe(0.8);
  });
});
