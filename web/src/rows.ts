// Today's board rows, one per signed run: the server's /api/scores and the game's TODAY'S BOARD both list a board through
// this, so the two never disagree. server/server.mjs imports this file as it is (Node type stripping): types only, no
// TypeScript-only syntax and no imports.

// run: the id the device gave the run when it was signed (scores.ts signRun), on every row that has one
export type Row = { initials: string; score: number; at?: number; run?: string };

// a run signed on the game's clock and stored on the server's lists as the same run within this long
export const SAME_RUN_MS = 60000;

// every run its own row, high to low; on a tie the earlier run first (a row with no time yet last)
export function topRuns<T extends Row>(rows: T[]): T[] {
  return [...rows].sort((a, b) => b.score - a.score || (a.at ?? Infinity) - (b.at ?? Infinity));
}

// the run signed last, while it is under keepMs old on the clock that stamped the rows (now): the row a board
// highlights, as the game's TODAY'S BOARD does the run just signed; null when none is that new (Task 35.2)
export function justSigned<T extends Row>(rows: T[], now: number, keepMs: number): T | null {
  const timed = rows.filter(r => r.at !== undefined && now - r.at < keepMs);
  return timed.reduce((a: T | null, b) => (!a || (b.at ?? 0) > (a.at ?? 0) ? b : a), null);
}

// the row a board highlights (Task 37): the run this device signed last (`mine`, its own runs stamped on its own clock
// ownNow), found on the board as the same run, so a run another booth signed after it does not take its place; when
// this device signed none that new, the run signed last on the board's clock (now)
export function freshRow<T extends Row>(rows: T[], mine: Row[], now: number, ownNow: number, keepMs: number): T | null {
  const own = justSigned(mine, ownNow, keepMs);
  if (own) return rows.find(r => sameRun(r, own)) ?? null;
  return justSigned(rows, now, keepMs);
}

// the same signed run: the same run id when both rows have one (Task 59.4: the booth's and the server's clocks may
// differ by more than SAME_RUN_MS); else the same initials and score, signed within SAME_RUN_MS (a row with no time
// is the run itself)
export function sameRun(a: Row, b: Row): boolean {
  if (a.run !== undefined && b.run !== undefined) return a.run === b.run;
  if (a.initials !== b.initials || a.score !== b.score) return false;
  return a.at === undefined || b.at === undefined || Math.abs(a.at - b.at) <= SAME_RUN_MS;
}
