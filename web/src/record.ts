// A session's input, kept so the server can replay each level through the same engine and trust only its own score.
// One of 9 directions per engine frame, run-length encoded: "45e120f3i" is 45 frames still, 120 right, 3 up-right.
// server/server.mjs imports this file as it is (Node type stripping): no TypeScript-only syntax, type imports
// marked "import type", and imports name the .ts file.
import { Run, MAPN } from './engine.ts';
import type { LevelData, Walk } from './engine.ts';

export type Move = [number, number];   // dx, dy in {-1, 0, 1}, as Run.step takes them

// (dy + 1) * 3 + (dx + 1): a b c = down-left, down, down-right; d e f = left, still, right; g h i = up-left, up, up-right
const DIRS = 'abcdefghi';
const MAX_RUN = 9999;
const INPUT = /^(?:[1-9]\d{0,3}[a-i])*$/;
// a 60 s level that changes direction on every frame needs 3,600 characters
export const MAX_INPUT_CHARS = 6000;

export function dirChar(dx: number, dy: number): string { return DIRS[(Math.sign(dy) + 1) * 3 + Math.sign(dx) + 1]; }
function dirMove(c: string): Move { const i = DIRS.indexOf(c); return [i % 3 - 1, Math.floor(i / 3) - 1]; }

export class Recorder {
  runs: [string, number][] = [];
  push(dx: number, dy: number) {
    const c = dirChar(dx, dy), last = this.runs[this.runs.length - 1];
    if (last && last[0] === c && last[1] < MAX_RUN) last[1]++;
    else this.runs.push([c, 1]);
  }
  text(): string { return this.runs.map(([c, n]) => n + c).join(''); }
}

export function isInput(s: unknown): s is string {
  return typeof s === 'string' && s.length <= MAX_INPUT_CHARS && INPUT.test(s);
}

// Task 61.2: the line's pings a level heard, kept with its input so the replay marks the same enemies at the same
// step: "120:5300:7200:2;400:..." is a ping heard before step 121 (after 120 steps) at (5300, 7200), from the level's
// phone number 2. Steps never go down.
export type HeardPing = [number, number, number, number];   // steps taken, x, y, phone number
export const MAX_LEVEL_PINGS = 100;
const PING_PART = /^(\d{1,6}):(\d{1,5}):(\d{1,5}):(\d{1,4})$/;
export function pingsText(pings: HeardPing[]): string { return pings.map(p => p.join(':')).join(';'); }
// the pings in a text, or null when it is not one
export function heardPings(s: unknown): HeardPing[] | null {
  if (s === '') return [];
  if (typeof s !== 'string') return null;
  const parts = s.split(';');
  if (parts.length > MAX_LEVEL_PINGS) return null;
  const out: HeardPing[] = [];
  for (const part of parts) {
    const m = PING_PART.exec(part);
    if (!m) return null;
    const p = m.slice(1).map(Number) as HeardPing;
    if (p[1] > MAPN || p[2] > MAPN || (out.length && p[0] < out[out.length - 1][0])) return null;
    out.push(p);
  }
  return out;
}
export const isPingsText = (s: unknown): s is string => heardPings(s) !== null;

export function* moves(input: string): Generator<Move> {
  for (const [, n, c] of input.matchAll(/(\d+)([a-i])/g)) {
    const m = dirMove(c);
    for (let k = 0; k < +n; k++) yield m;
  }
}

// Task 50.2: the rewinds the session's level i (0 is level 1) gets, in the game and in the server's replay alike: only
// level 1 has any, two of them since Task 61.3 (level 1 forgives twice)
export const LEVEL1_REWINDS = 2;
export function rewindsFor(i: number): number { return i === 0 ? LEVEL1_REWINDS : 0; }

// The level played again on the recorded input, with the rewinds it had and the line's pings it heard (pingsText).
// Input after the level ended is ignored; once the input runs out the light stands still until the level ends.
// played, when given, records the moves taken from the input (playedText).
export function replay(L: LevelData, walk: Walk, input: string, rewinds = 0, pings = '', played?: Recorder): Run {
  const r = new Run(L, walk, rewinds);
  const step = pingStepper(r, heardPings(pings) ?? []);
  for (const [dx, dy] of moves(input)) {
    if (r.outcome) break;
    step(dx, dy);
    played?.push(dx, dy);
  }
  while (!r.outcome) step(0, 0);
  return r;
}
// Task 69.2: the moves a replay took from an input, without the standing still it ends on (which the replay adds
// anyway): two inputs that play the same moves are the same run, whatever either sent after its level ended
export function playedText(played: Recorder): string { return played.text().replace(/(?:\d+e)+$/, ''); }
// a step of r that first hears the pings due by then
export function pingStepper(r: Run, pings: HeardPing[]): (dx: number, dy: number) => void {
  let i = 0;
  return (dx, dy) => {
    for (; i < pings.length && pings[i][0] <= r.steps; i++) r.ping(pings[i][1], pings[i][2], pings[i][3]);
    r.step(dx, dy);
  };
}
