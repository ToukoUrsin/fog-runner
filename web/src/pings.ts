// The line's pings (Task 39.1): calls change the chase, as teammates' pings do. While a level plays, a phone on /call
// shows the live map (the live state /board gets) and a tap on it pings that spot; the fan's screen and /board draw the
// ping as a pulsing ring with LINE for PING_MS. The server (server.mjs, "the line's pings") takes one ping per phone
// every PING_EVERY_MS, at most MAX_PINGS on screen at once, only while a level plays, and keeps nothing on disk.
// GET api/pings?b=<booth code> (a phone) or ?game=<live src> (the game) answers with a PingView. Pure (no DOM).
// server/server.mjs imports this file as it is (Node type stripping): imports name the .ts file, as record.ts says.
import { MAPN } from './engine.ts';

export const PING_MS = 2000;
export const PING_EVERY_MS = 4000;
export const MAX_PINGS = 3;
export const PING_WORD = 'LINE';
export const PING_UNITS = 500;   // a ping ring's radius in map units
// Task 46.3: the line changes the run. A ping on an enemy's dot or sight dome marks that enemy for MARK_MS: the fan's
// screen and /board draw its real path MARK_S ahead (engine.ts headingTail), a brighter, longer tail, so the line can
// warn the fan of where it goes next.
export const MARK_MS = 3000;
export const MARK_S = 3;

// a ping as the server sends it: its id (unique on that server), the spot in map units, its age in ms and (Task 61.2)
// by, the number of the phone that made it on that level (from 1; left out by an older server)
export interface Ping { id: number; x: number; y: number; by?: number; age: number }
// run, level and id: the level that plays (null: none plays); pinged: the pings it took; live: the booth's live run
// while it plays, as the game sent it (null otherwise; /call checks it as /board does, through live.ts LiveView)
export interface PingView { run: number | null; level: number | null; id: string | null; pinged: number; live: unknown; pings: Ping[] }
// a ping as a screen keeps it: at is the local clock (ms) when it was made
export interface HeldPing { id: number; x: number; y: number; at: number }

export const isMapSpot = (x: unknown, y: unknown): boolean =>
  typeof x === 'number' && typeof y === 'number' && x >= 0 && x <= MAPN && y >= 0 && y <= MAPN;

const isPing = (p: unknown): p is Ping => {
  const q = p as Ping;
  return !!q && typeof q === 'object' && Number.isInteger(q.id) && isMapSpot(q.x, q.y) && typeof q.age === 'number' && q.age >= 0 && q.age < PING_MS
    && (q.by === undefined || isPhoneNumber(q.by));
};
export const isPhoneNumber = (n: unknown): n is number => Number.isInteger(n) && (n as number) >= 1 && (n as number) <= 9999;
// the server's answer, or the empty view for anything else
export function asPingView(v: unknown): PingView {
  const o = (v && typeof v === 'object' ? v : {}) as Partial<PingView>;
  const pings = Array.isArray(o.pings) ? o.pings.filter(isPing).slice(0, MAX_PINGS) : [];
  return {
    run: Number.isInteger(o.run) ? o.run! : null, level: Number.isInteger(o.level) ? o.level! : null,
    id: typeof o.id === 'string' ? o.id : null, pinged: Number.isInteger(o.pinged) ? o.pinged! : 0,
    live: o.live && typeof o.live === 'object' ? o.live : null, pings,
  };
}

// the pings to draw at local time now: those held, and those just heard (made `age` ms before now), each once, while
// younger than PING_MS, the newest MAX_PINGS
export function keepPings(held: HeldPing[], heard: Ping[], now: number): HeldPing[] {
  const known = new Set(held.map(p => p.id));
  const fresh = heard.filter(p => !known.has(p.id)).map(p => ({ id: p.id, x: p.x, y: p.y, at: now - p.age }));
  return [...held, ...fresh].filter(p => now - p.at < PING_MS).sort((a, b) => a.at - b.at).slice(-MAX_PINGS);
}

// an enemy marked by a ping until local time until (ms)
export interface Marked { name: string; until: number }
// the enemy a ping at (x, y) is on: the nearest whose dot or sight dome (radius sightR) holds the spot, or null
export function pingedEnemy(dots: { name: string; x: number; y: number }[], x: number, y: number, sightR: number): string | null {
  let best: string | null = null, bestD = sightR;
  for (const d of dots) {
    const k = Math.hypot(d.x - x, d.y - y);
    if (k <= bestD) { best = d.name; bestD = k; }
  }
  return best;
}
// the enemies marked at local time now: those still marked, and the one each new ping hit (name: pingedEnemy's answer,
// at: the local ms the ping was made), each until MARK_MS after its newest ping
export function markEnemies(marked: Marked[], hits: { name: string | null; at: number }[], now: number): Marked[] {
  const out = new Map(marked.map(m => [m.name, m.until]));
  for (const h of hits) if (h.name) out.set(h.name, Math.max(out.get(h.name) ?? 0, h.at + MARK_MS));
  return [...out].filter(([, until]) => until > now).map(([name, until]) => ({ name, until }));
}

// the ring at age ms: two pulses a second growing from 0.4 to 1 of its size, fading out over the last half second
export function pingPulse(age: number): { grow: number; alpha: number } {
  const beat = (age % 500) / 500;
  return { grow: 0.4 + 0.6 * beat, alpha: Math.max(0, Math.min(1, (PING_MS - age) / 500)) };
}

// the words under /call's map: tap, or how long until this phone pings again (nextAt: local ms), or the screen is full
export function pingNote(nextAt: number, now: number, full: boolean): string {
  const wait = Math.ceil((nextAt - now) / 1000);
  if (wait > 0) return `Pinged! Next ping in ${wait} s`;
  return full ? `${MAX_PINGS} pings up: tap again in a moment` : 'Tap the map to ping the danger';
}

// the result screen's line on the pings (null: none)
export const pingedLine = (n: number): string | null => (n > 0 ? `The line pinged ${n} ${n === 1 ? 'time' : 'times'}` : null);
