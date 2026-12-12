// Today's board for the game and the second monitor: the server's when it answers, else the last one it gave today
// with the runs this device signed since, marked offline.
// A signed run waits in localStorage until the server has answered for it, so a booth that loses Wi-Fi sends it later, once.
import { today } from './daily';
import { bestPerInitials } from './rows';

export type Entry = { initials: string; score: number; at?: number };
export type Board = { scores: Entry[]; offline: boolean };
// what the server replays: today's three level ids and one record.ts input string per level
export type SignedRun = { id: string; initials: string; levels: string[]; inputs: string[] };

export const CHANNEL = 'fog-board';   // BroadcastChannel from the game window to a board on the same machine
const OUTBOX = 'fog-outbox';
const LAST_SEEN = 'fog-last-board';   // { day, at, scores }: the server's board when it last answered
const RETRY_MS = 30000;
const SIGN_WAIT_MS = 3000;   // the fan sees the board after this at most; a slow server gets the run later
const LOCAL_KEPT = 50;

const localKey = () => 'fog-board-' + today();
const byScore = (a: Entry, b: Entry) => b.score - a.score;
const channel = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel(CHANNEL);

function readList<T>(key: string): T[] {
  try {
    const v = JSON.parse(localStorage.getItem(key) || '[]');
    return Array.isArray(v) ? v : [];
  } catch { return []; }
}
// this device's runs today, listed as the server lists a board: each initials once, at its best (rows.ts)
export function localBoard(): Entry[] { return bestPerInitials(readList<Entry>(localKey())); }
function addLocal(e: Entry) {
  const list = [...readList<Entry>(localKey()), e].sort(byScore).slice(0, LOCAL_KEPT);
  localStorage.setItem(localKey(), JSON.stringify(list));
  channel?.postMessage(bestPerInitials(list).slice(0, 10));
}

export async function loadBoard(): Promise<Board> {
  let scores: Entry[];
  try {
    const r = await fetch('api/scores', { cache: 'no-store' });
    if (!r.ok) throw new Error();
    scores = (await r.json()).scores;
  } catch {
    return { scores: offlineBoard(), offline: true };
  }
  remember(scores);
  return { scores, offline: false };
}
function remember(scores: Entry[]) {
  try { localStorage.setItem(LAST_SEEN, JSON.stringify({ day: today(), at: Date.now(), scores })); } catch { /* storage full or blocked: keep the older copy */ }
}
// the last board the server gave today, with the runs this device signed after it
function offlineBoard(): Entry[] {
  let seen: { day?: string; at?: number; scores?: Entry[] } = {};
  try { seen = JSON.parse(localStorage.getItem(LAST_SEEN) || '{}') ?? {}; } catch { /* unreadable: as if never seen */ }
  if (seen.day !== today() || !Array.isArray(seen.scores)) return localBoard();
  const since = readList<Entry>(localKey()).filter(e => (e.at ?? 0) > (seen.at ?? 0));
  return bestPerInitials([...seen.scores, ...since]).slice(0, 10);
}
// the board the moment a run is signed, merged as the server merges it: one row per initials, the best score kept
export function withRow(list: Entry[], row: Entry): Entry[] {
  return bestPerInitials([...list, row]);
}
// the server's board once it answers, with the signed row merged in the same way, so a run still in flight (or
// offline) shows at once and a run the server already lists never shows twice
export function mergeSigned(server: Entry[], row: Entry): Entry[] {
  const listed = server.some(e => e.initials === row.initials && e.score >= row.score);
  return listed ? server : withRow(server, row);
}

// the operator's clear: this device's copies only
export function clearDeviceBoard() {
  localStorage.removeItem(localKey());
  localStorage.removeItem(LAST_SEEN);
}

// the client's own score goes on this device's board only; the server keeps the score it replays
export async function signRun(run: Omit<SignedRun, 'id'>, score: number) {
  addLocal({ initials: run.initials, score, at: Date.now() });
  const outbox = readList<SignedRun>(OUTBOX);
  localStorage.setItem(OUTBOX, JSON.stringify([...outbox, { ...run, id: runId() }]));
  await Promise.race([flushOutbox(), new Promise(r => window.setTimeout(r, SIGN_WAIT_MS))]);
}
function runId() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 10); }

let sending: Promise<void> = Promise.resolve();
// one pass at a time, so a run is never in flight twice
export function flushOutbox(): Promise<void> {
  sending = sending.then(sendAll).catch(() => { /* storage full or blocked: the next pass tries again */ });
  return sending;
}
async function sendAll() {
  for (const run of readList<SignedRun>(OUTBOX)) {
    if (!(await answered(run))) return;
    localStorage.setItem(OUTBOX, JSON.stringify(readList<SignedRun>(OUTBOX).filter(r => r.id !== run.id)));
  }
}
// true once the server has decided: stored, or refused for good (a bad run, or a day that is over)
async function answered(run: SignedRun): Promise<boolean> {
  try {
    const r = await fetch('api/scores', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(run) });
    return r.ok || (r.status >= 400 && r.status < 500 && r.status !== 429);
  } catch {
    return false;
  }
}
export function keepSending() {
  flushOutbox();
  window.addEventListener('online', () => flushOutbox());
  window.setInterval(flushOutbox, RETRY_MS);
}
