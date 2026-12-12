// Presses from every device (keys, pad, finger), in the order they came, each counted once however short.
// Events only queue a press; main.ts acts on the queue once a frame. Pure (no DOM).
import { Dir, PadInput } from './pad';

export type Press = Dir | 'a';   // 'a': the pad's A button, a tap, or any key where a screen just needs a press
const MAX_QUEUED = 32;           // a stuck key or a runaway pad never grows the queue without end

export class PressQueue<T = Press> {
  private q: T[] = [];
  push(p: T) { if (this.q.length < MAX_QUEUED) this.q.push(p); }
  // every press since the last take, oldest first; the queue is empty after
  take(): T[] { const out = this.q; this.q = []; return out; }
}

// a press with the screen last drawn when it came (main.ts numbers each screen it opens)
export type SeenPress = { p: Press; screen: number };
// a press counts on a screen only if that screen had already been drawn when it came: a press made before the
// screen opened, or between its opening and its first frame, was meant for the screen before
export function pressedOn(press: SeenPress, screen: number): boolean {
  return press.screen === screen;
}

// Presses within CHORD_MS of a chord's first press are part of that chord (two arrows pressed together, a stick pushed
// on a diagonal): the chord is one press, on the screen that was on display when its first press came. Another key in
// it adds nothing. The same key again is a quick tap, a press of its own (fans tap fast on the initials screen), but
// still on the chord's screen, so it never lands on the screen the first press opened.
// On a screen where every arrow is its own action (the initials' letters), `apart` files each press on its own, at
// any spacing (Task 27): only a chord begun on the screen before still swallows it.
export const CHORD_MS = 150;
export class Chords {
  private first: { p: Press; at: number; screen: number } | null = null;
  // the press as it counts (on which screen), or null when it is part of the chord already counted
  file(p: Press, at: number, screen: number, apart = false): SeenPress | null {
    const c = this.first;
    if (!c || at - c.at >= CHORD_MS || (apart && c.screen === screen)) { this.first = { p, at, screen }; return { p, screen }; }
    return p === c.p ? { p, screen: c.screen } : null;
  }
}

// what went down between two pad readings: each direction that was not held before, then A
export function padPresses(before: PadInput, now: PadInput): Press[] {
  const out: Press[] = [...now.dirs].filter(d => !before.dirs.has(d));
  if (now.a && !before.a) out.push('a');
  return out;
}
