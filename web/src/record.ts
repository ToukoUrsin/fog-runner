// A session's input, kept so the server can replay each level through the same engine and trust only its own score.
// One of 9 directions per engine frame, run-length encoded: "45e120f3i" is 45 frames still, 120 right, 3 up-right.
// server/server.mjs imports this file as it is (Node type stripping): no TypeScript-only syntax, type imports
// marked "import type", and imports name the .ts file.
import { Run } from './engine.ts';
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

export function* moves(input: string): Generator<Move> {
  for (const [, n, c] of input.matchAll(/(\d+)([a-i])/g)) {
    const m = dirMove(c);
    for (let k = 0; k < +n; k++) yield m;
  }
}

// Task 50.2: the rewinds the session's level i (0 is level 1) gets, in the game and in the server's replay alike: one
// on level 1, so once a session
export function rewindsFor(i: number): number { return i === 0 ? 1 : 0; }

// The level played again on the recorded input, with the rewinds it had. Input after the level ended is ignored;
// once the input runs out the light stands still until the level ends.
export function replay(L: LevelData, walk: Walk, input: string, rewinds = 0): Run {
  const r = new Run(L, walk, rewinds);
  for (const [dx, dy] of moves(input)) {
    if (r.outcome) break;
    r.step(dx, dy);
  }
  while (!r.outcome) r.step(0, 0);
  return r;
}
