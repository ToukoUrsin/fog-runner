// Presses from every device (keys, pad, finger), in the order they came, each counted once however short.
// Events only queue a press; main.ts acts on the queue once a frame. Pure (no DOM).
import { Dir, PadInput } from './pad';

export type Press = Dir | 'a';   // 'a': the pad's A button, a tap, or any key where a screen just needs a press
const MAX_QUEUED = 32;           // a stuck key or a runaway pad never grows the queue without end

export class PressQueue {
  private q: Press[] = [];
  push(p: Press) { if (this.q.length < MAX_QUEUED) this.q.push(p); }
  // every press since the last take, oldest first; the queue is empty after
  take(): Press[] { const out = this.q; this.q = []; return out; }
}

// what went down between two pad readings: each direction that was not held before, then A
export function padPresses(before: PadInput, now: PadInput): Press[] {
  const out: Press[] = [...now.dirs].filter(d => !before.dirs.has(d));
  if (now.a && !before.a) out.push('a');
  return out;
}
