// Everyone plays the same three levels on the same day, so today's board is a fair race:
// a rookie level and a pro level drawn from the date, then the real moment.
// The game picks them here and server/server.mjs imports this file as it is (Node type stripping) to refuse
// runs on other levels: types only, no TypeScript-only syntax and no imports.

export const LEVELS_PER_RUN = 3;

export type DailyEntry = { id: string; tier: number };

// the board's day: UTC, the same on the server and on every booth screen
export function today(): string { return new Date().toISOString().slice(0, 10); }

function daySeed(day: string) { let h = 2166136261; for (const c of day) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; }

export function pickLevels(levels: DailyEntry[], featured: string | null, day: string): string[] {
  const out: string[] = [];
  let s = daySeed(day);
  for (let tier = 1; tier <= LEVELS_PER_RUN; tier++) {
    if (tier === LEVELS_PER_RUN && featured) { out.push(featured); break; }
    const pool = levels.filter(l => l.tier === tier);
    const p = pool.length ? pool : levels;
    s = Math.imul(s ^ (s >>> 15), 2246822519) >>> 0;
    out.push(p[s % p.length].id);
  }
  return out;
}
