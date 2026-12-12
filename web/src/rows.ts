// Today's board rows, one per initials: the server's /api/scores and the game's TODAY'S BOARD both list a board through
// this, so the two never disagree. server/server.mjs imports this file as it is (Node type stripping): types only, no
// TypeScript-only syntax and no imports.

export type Row = { initials: string; score: number };

// each initials once, with its best score (on a tie the row listed first), high to low
export function bestPerInitials<T extends Row>(rows: T[]): T[] {
  const best = new Map<string, T>();
  for (const r of rows) {
    const kept = best.get(r.initials);
    if (!kept || r.score > kept.score) best.set(r.initials, r);
  }
  return [...best.values()].sort((a, b) => b.score - a.score);
}
