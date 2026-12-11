// A finger on the screen to arrow directions. Pure (no DOM): main.ts feeds it the offset (CSS px, y down)
// from where the finger first touched to where it is now.
import { Dir } from './pad';

export const TOUCH_DEAD_ZONE = 24;
const SECTORS: Dir[][] = [['r'], ['r', 'd'], ['d'], ['l', 'd'], ['l'], ['l', 'u'], ['u'], ['r', 'u']];

// a held finger steers in one of 8 directions: 45° sectors centred on the arrows and the diagonals
export function touchDirs(dx: number, dy: number, dead = TOUCH_DEAD_ZONE): Dir[] {
  if (!(Math.hypot(dx, dy) >= dead)) return [];   // also a broken (NaN) offset
  const sector = Math.round(Math.atan2(dy, dx) / (Math.PI / 4));
  return [...SECTORS[(sector + 8) % 8]];
}

// a finished touch with its final offset and the farthest it ever got from the start: a tap if it never left
// the dead zone, a swipe along the longer axis if it ends outside it, else nothing (it came back)
export function touchEnd(dx: number, dy: number, farthest: number, dead = TOUCH_DEAD_ZONE): Dir | 'tap' | null {
  if (farthest < dead) return 'tap';
  if (Math.hypot(dx, dy) < dead) return null;
  if (Math.abs(dx) >= Math.abs(dy)) return dx > 0 ? 'r' : 'l';
  return dy > 0 ? 'd' : 'u';
}

// the virtual stick's knob, offset from the ring's centre: under the finger, held on the ring when the finger goes past it
export function stickKnob(dx: number, dy: number, ring: number): [number, number] {
  const d = Math.hypot(dx, dy);
  if (!Number.isFinite(d)) return [0, 0];
  return d > ring ? [dx * ring / d, dy * ring / d] : [dx, dy];
}

// a point pushed out to at least `min` from `keep` (the runner), straight away from it; a point right on it goes
// toward `toward` (where the thumb first touched), else straight down, where thumbs are
export function keepClear(p: [number, number], keep: [number, number], min: number, toward: [number, number]): [number, number] {
  const d = Math.hypot(p[0] - keep[0], p[1] - keep[1]);
  if (!(d < min)) return p;
  const [ux, uy] = d > 1e-6 ? [(p[0] - keep[0]) / d, (p[1] - keep[1]) / d] : awayFrom(keep, toward);
  return [keep[0] + ux * min, keep[1] + uy * min];
}
function awayFrom(keep: [number, number], toward: [number, number]): [number, number] {
  const d = Math.hypot(toward[0] - keep[0], toward[1] - keep[1]);
  return d > 1e-6 ? [(toward[0] - keep[0]) / d, (toward[1] - keep[1]) / d] : [0, 1];
}
