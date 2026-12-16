// What /board and the game's result screen say about the line's calls (Task 36), and the /call address /board's QR
// code takes. Pure (no DOM).
import { CALL_WORD, type Split } from './calls';
import { isBoothCode } from './pairing';

// GET api/where: the host a phone reaches the server at (null: it listens on this machine only), its port, and a booth
// server's code (null on the hosted server, where each game has its own); Task 59.5: the code of the game window live
// on the server most recently in the last 2 minutes (newest) and how many codes were live then (games)
export interface Where { host: string | null; port: number; code?: string | null; newest?: string | null; games?: number }

const LOOPBACK = /^(localhost|127(\.\d{1,3}){3}|\[::1\])$/;
export const isLoopbackHost = (hostname: string) => LOOPBACK.test(hostname);

// the /call page beside the page /board was opened at; at localhost (the booth laptop) the laptop's address on the
// venue's network instead, as a phone cannot reach localhost (null: no such address, or not known yet). With the
// booth code of the game the board shows (Task 39.2) it opens /call?b=CODE, so the phone calls that game's chase
export function callAddress(page: URL, where: Where | null, code: string | null = null): string | null {
  const url = new URL('call', page);
  if (code) url.search = `b=${encodeURIComponent(code)}`;
  if (!isLoopbackHost(page.hostname)) return url.href;
  if (typeof where?.host !== 'string' || !where.host || !Number.isInteger(where.port)) return null;
  url.host = `${where.host.includes(':') ? `[${where.host}]` : where.host}:${where.port}`;
  return url.href;
}
// the address as the board prints it under "CALL IT ON YOUR PHONE": no scheme, and no code (printed under the QR code;
// a phone that typed the address is asked for it)
export const shortAddress = (href: string) => href.replace(/^https?:\/\//, '').replace(/\?.*$/, '');

// the event stream's split (server.mjs split()), or null for anything else
export function asSplit(v: unknown): Split | null {
  if (!v || typeof v !== 'object') return null;
  const s = v as Split;
  const counts = [s.run, s.level, s.levels, s.made, s.caught].every(Number.isInteger);
  return counts && isBoothCode(s.b) && typeof s.id === 'string' && (s.right === null || Number.isInteger(s.right)) ? s : null;
}
// the booth code the server put on a relayed live message (its b: the booth that follows that game), or null
export function liveCode(m: unknown): string | null {
  const b = m && typeof m === 'object' ? (m as { b?: unknown }).b : null;
  return isBoothCode(b) ? b : null;
}
// the code /board shows: the one the server gave the game in the chase, else the code the board was given, else the
// booth server's own (a chase with no code yet, '' before any live message, falls back to them)
export function boardCode(chase: string | null, where: Where | null, asked: string | null = null): string | null {
  if (isBoothCode(chase)) return chase;
  return wantedCode(asked, where);
}
// Task 41.4: /board and its QR code belong to one game. The code a board was given (/board?b=CODE, or typed off the
// game's intro card), else the booth server's own (the booth laptop's server has one code), else (Task 59.5) the code
// of the game live on the server most recently
export function wantedCode(asked: string | null, where: Where | null): string | null {
  if (isBoothCode(asked)) return asked;
  const own = where?.code, newest = where?.newest;
  if (isBoothCode(own)) return own;
  return isBoothCode(newest) ? newest : null;
}
// Task 59.5: whether a board showing the most recent game still offers to type a code: no code was given and the
// server has several games live, so the newest may be someone else's
export const offersCode = (asked: string | null, where: Where | null) =>
  !isBoothCode(asked) && !isBoothCode(where?.code) && (where?.games ?? 0) > 1;
// whether /board shows a live message: from the game window in its own browser (src) when it has one, else from the
// game the server put the wanted code on; with neither it shows no chase (and asks for the code)
export function showsLive(m: unknown, src: string | null, code: string | null): boolean {
  if (src) return !!m && typeof m === 'object' && (m as { src?: unknown }).src === src;
  return code !== null && liveCode(m) === code;
}
// the split of the level the chase shows (a split left from another run or level is not shown)
export const splitFor = (s: Split | null, run: { id: string; level: number }) => (s && s.id === run.id && s.level === run.level ? s : null);

export const splitLine = (s: Split) => `Line says: ${s.made} ${CALL_WORD.made} · ${s.caught} ${CALL_WORD.caught}`;
// after the level: how many of the phones that called it called it right; null while it plays or when no phone called
export function calledLine(s: Split | null): string | null {
  if (!s?.outcome || s.right === null || s.made + s.caught === 0) return null;
  return `The line called it: ${s.right} of ${s.made + s.caught}`;
}
// /board's line under the address: the invitation (no split, or calls open and none in yet), the live split once a
// call came in or the calls closed, then how many called it
export function boardLine(s: Split | null): string {
  if (!s || (s.open && s.made + s.caught === 0)) return `Call ${CALL_WORD.made} or ${CALL_WORD.caught} before GO`;
  if (s.outcome) return calledLine(s) ?? 'No calls on this level';
  return splitLine(s);
}
