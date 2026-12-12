// Today's board rows, one per signed run: the server's /api/scores and the game's TODAY'S BOARD both list a board through
// this, so the two never disagree. server/server.mjs imports this file as it is (Node type stripping): types only, no
// TypeScript-only syntax and no imports.

export type Row = { initials: string; score: number; at?: number };

// a run signed on the game's clock and stored on the server's lists as the same run within this long
export const SAME_RUN_MS = 60000;

// every run its own row, high to low; on a tie the earlier run first (a row with no time yet last)
export function topRuns<T extends Row>(rows: T[]): T[] {
  return [...rows].sort((a, b) => b.score - a.score || (a.at ?? Infinity) - (b.at ?? Infinity));
}

// the same signed run: the same initials and score, signed within SAME_RUN_MS (a row with no time is the run itself)
export function sameRun(a: Row, b: Row): boolean {
  if (a.initials !== b.initials || a.score !== b.score) return false;
  return a.at === undefined || b.at === undefined || Math.abs(a.at - b.at) <= SAME_RUN_MS;
}
