// Today's board for the game and the second monitor: the server's when it answers, else the last one it gave today
// with the runs this device signed since, marked offline.
// A signed run waits in localStorage until the server has answered for it, so a booth that loses Wi-Fi sends it later, once.
// Each run signed today is also kept (with its inputs): when the game or /board loads and the server no longer holds
// one, as after a restart, it is sent again; the server replays it and stores it once by its run id.
import { today } from './daily';
import { topRuns, sameRun } from './rows';

export type Entry = { initials: string; score: number; at?: number; run?: string };   // run: the run id (rows.ts)
export type Board = { scores: Entry[]; offline: boolean };
// what the server replays: today's three level ids, one record.ts input string per level and (Task 61.2) one record.ts
// pingsText per level, the line's pings each level heard (left out by a run signed before it)
export type SignedRun = { id: string; initials: string; levels: string[]; inputs: string[]; pings?: string[] };

export const CHANNEL = 'fog-board';   // BroadcastChannel from the game window to a board on the same machine
const OUTBOX = 'fog-outbox';
const LAST_SEEN = 'fog-last-board';   // { day, at, scores }: the server's board when it last answered
const RETRY_MS = 30000;
const SIGN_WAIT_MS = 3000;   // the fan sees the board after this at most; a slow server gets the run later
const LOCAL_KEPT = 50;

const localKey = () => 'fog-board-' + today();
const signedKey = () => 'fog-signed-' + today();
const channel = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel(CHANNEL);

function readList<T>(key: string): T[] {
  try {
    const v = JSON.parse(localStorage.getItem(key) || '[]');
    return Array.isArray(v) ? v : [];
  } catch { return []; }
}
// this device's runs today, listed as the server lists a board: one row per run (rows.ts)
export function localBoard(): Entry[] { return topRuns(readList<Entry>(localKey())); }
function addLocal(e: Entry) {
  const list = topRuns([...readList<Entry>(localKey()), e]).slice(0, LOCAL_KEPT);
  localStorage.setItem(localKey(), JSON.stringify(list));
  channel?.postMessage(list.slice(0, 10));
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
  const listed = seen.scores;
  const since = readList<Entry>(localKey()).filter(e => (e.at ?? 0) > (seen.at ?? 0) && !listed.some(s => sameRun(s, e)));
  return topRuns([...listed, ...since]).slice(0, 10);
}
// the board the moment a run is signed, merged as the server merges it: the run is a row of its own
export function withRow(list: Entry[], row: Entry): Entry[] {
  return topRuns([...list, row]);
}
// the server's board once it answers, with the signed row merged in the same way, so a run still in flight (or
// offline) shows at once and a run the server already lists never shows twice: the server lists each run with the id
// it was signed with, and the signed row carries the same one (Task 59.4)
export function mergeSigned(server: Entry[], row: Entry): Entry[] {
  return server.some(e => sameRun(e, row)) ? server : withRow(server, row);
}
// the signed run's place on a board, 0 when it is not on it
export function rankOf(list: Entry[], row: Entry): number {
  return list.findIndex(e => e === row || sameRun(e, row)) + 1;
}
// Task 56.3: whether a run of this score signed now would make the board's top BOARD_SHOWN (after any run it ties)
export const BOARD_SHOWN = 10;
export function makesBoard(list: Entry[], score: number, now = Date.now()): boolean {
  const row: Entry = { initials: '', score, at: now };
  return withRow(list, row).indexOf(row) < BOARD_SHOWN;
}

// the operator's clear: this device's copies only
export function clearDeviceBoard() {
  localStorage.removeItem(localKey());
  localStorage.removeItem(LAST_SEEN);
  localStorage.removeItem(signedKey());
}

// the client's own score goes on this device's board only; the server keeps the score it replays. The run is sent with
// the row's run id (newRunId), and the server lists it with that id.
export async function signRun(run: Omit<SignedRun, 'id'>, row: Entry & { run: string }) {
  addLocal(row);
  const signed = { ...run, id: row.run };
  localStorage.setItem(signedKey(), JSON.stringify([...readList<SignedRun>(signedKey()), signed].slice(-LOCAL_KEPT)));
  localStorage.setItem(OUTBOX, JSON.stringify([...readList<SignedRun>(OUTBOX), signed]));
  await Promise.race([flushOutbox(), new Promise(r => window.setTimeout(r, SIGN_WAIT_MS))]);
}
export function newRunId() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 10); }

let sending: Promise<void> = Promise.resolve();
// one pass at a time, so a run is never in flight twice
export function flushOutbox(): Promise<void> {
  sending = sending.then(sendAll).catch(() => { /* storage full or blocked: the next pass tries again */ });
  return sending;
}
async function sendAll() {
  for (const run of readList<SignedRun>(OUTBOX)) {
    const answer = await answered(run);
    if (answer === 'later') return;
    localStorage.setItem(OUTBOX, JSON.stringify(readList<SignedRun>(OUTBOX).filter(r => r.id !== run.id)));
    if (answer === 'refused') forgetSigned(run.id);   // never stored, so never asked about again
  }
}
function forgetSigned(id: string) {
  localStorage.setItem(signedKey(), JSON.stringify(readList<SignedRun>(signedKey()).filter(r => r.id !== id)));
}
// stored; refused for good (a bad run, or a day that is over); or no answer yet, try later
async function answered(run: SignedRun): Promise<'stored' | 'refused' | 'later'> {
  try {
    const r = await fetch('api/scores', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(run) });
    if (r.ok) return 'stored';
    return r.status >= 400 && r.status < 500 && r.status !== 429 ? 'refused' : 'later';
  } catch {
    return 'later';
  }
}
// the runs signed here today that the server no longer holds (it restarted and lost them) go back in the outbox
export async function resendLost(): Promise<void> {
  const signed = readList<SignedRun>(signedKey());
  if (!signed.length) return;
  let held: string[];
  try {
    const r = await fetch(`api/scores?have=${signed.map(s => s.id).join(',')}`, { cache: 'no-store' });
    if (!r.ok) return;
    held = (await r.json()).have;
  } catch { return; }   // no server: the outbox's own retries cover it
  if (!Array.isArray(held)) return;
  const waiting = new Set(readList<SignedRun>(OUTBOX).map(r => r.id));
  const lost = signed.filter(s => !held.includes(s.id) && !waiting.has(s.id));
  if (!lost.length) return;
  localStorage.setItem(OUTBOX, JSON.stringify([...readList<SignedRun>(OUTBOX), ...lost]));
  await flushOutbox();
}
export function keepSending() {
  flushOutbox().then(resendLost);
  window.addEventListener('online', () => flushOutbox());
  window.setInterval(flushOutbox, RETRY_MS);
}
