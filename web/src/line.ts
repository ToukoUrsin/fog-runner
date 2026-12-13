// What /board and the game's result screen say about the line's calls (Task 36), and the /call address /board's QR
// code takes. Pure (no DOM).
import { CALL_WORD, type Split } from './calls';

// GET api/where: the host a phone reaches the server at (null: it listens on this machine only) and its port
export interface Where { host: string | null; port: number }

const LOOPBACK = /^(localhost|127(\.\d{1,3}){3}|\[::1\])$/;
export const isLoopbackHost = (hostname: string) => LOOPBACK.test(hostname);

// the /call page beside the page /board was opened at; at localhost (the booth laptop) the laptop's address on the
// venue's network instead, as a phone cannot reach localhost (null: no such address, or not known yet)
export function callAddress(page: URL, where: Where | null): string | null {
  const url = new URL('call', page);
  if (!isLoopbackHost(page.hostname)) return url.href;
  if (typeof where?.host !== 'string' || !where.host || !Number.isInteger(where.port)) return null;
  url.host = `${where.host.includes(':') ? `[${where.host}]` : where.host}:${where.port}`;
  return url.href;
}
// the address as the board prints it under "CALL IT ON YOUR PHONE": no scheme
export const shortAddress = (href: string) => href.replace(/^https?:\/\//, '');

// the event stream's split (server.mjs split()), or null for anything else
export function asSplit(v: unknown): Split | null {
  if (!v || typeof v !== 'object') return null;
  const s = v as Split;
  const counts = [s.run, s.level, s.levels, s.made, s.caught].every(Number.isInteger);
  return counts && typeof s.id === 'string' && (s.right === null || Number.isInteger(s.right)) ? s : null;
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
