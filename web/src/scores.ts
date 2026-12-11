// Today's board for the game and the second monitor: the server's when it answers, else this device's own copy.
// A signed run waits in localStorage until the server has answered for it, so a booth that loses Wi-Fi sends it later, once.
import { today } from './daily';

export type Entry = { initials: string; score: number; at?: number };
// what the server replays: today's three level ids and one record.ts input string per level
export type SignedRun = { id: string; initials: string; levels: string[]; inputs: string[] };

export const CHANNEL = 'fog-board';   // BroadcastChannel from the game window to a board on the same machine
const OUTBOX = 'fog-outbox';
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
export function localBoard(): Entry[] { return readList<Entry>(localKey()); }
function addLocal(e: Entry) {
  const list = [...localBoard(), e].sort(byScore).slice(0, LOCAL_KEPT);
  localStorage.setItem(localKey(), JSON.stringify(list));
  channel?.postMessage(list.slice(0, 10));
}

export async function loadBoard(): Promise<Entry[]> {
  try {
    const r = await fetch('api/scores', { cache: 'no-store' });
    if (!r.ok) throw new Error();
    return (await r.json()).scores;
  } catch {
    return localBoard();
  }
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
