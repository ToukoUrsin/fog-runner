// Booth pairing (Task 39.2): a short code ties the line's phones to one booth's game. A booth server makes its code when
// it starts (npm run booth prints it); on the hosted server each game page gets its own, so two visitors never share
// calls. /board prints the code under its QR code, the QR code opens /call?b=CODE, and the server keeps the calls per
// code. Four letters without I and O, so a code read off the screen is never taken for 1 or 0. Pure (no DOM).
export const CODE_LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
export const CODE_LENGTH = 4;
const CODE = new RegExp(`^[${CODE_LETTERS}]{${CODE_LENGTH}}$`);

export const isBoothCode = (v: unknown): v is string => typeof v === 'string' && CODE.test(v);

// a new code; pick(n) gives a whole number from 0 to n - 1 (crypto.randomInt on the server)
export function newBoothCode(pick: (n: number) => number): string {
  return Array.from({ length: CODE_LENGTH }, () => CODE_LETTERS[pick(CODE_LETTERS.length)]).join('');
}

// a code as a phone types it or a link carries it: any case, spaces around; null when it is not one
export function boothCodeFrom(typed: string | null | undefined): string | null {
  const code = (typed ?? '').trim().toUpperCase();
  return isBoothCode(code) ? code : null;
}

// what a phone's typed code is (Task 43.3): 'none' when nothing was typed (the phone is asked for the letters again,
// not told a code is wrong), 'stale' when it is no code, 'ok' when it is one (the server may still not have it)
export function typedCodeState(typed: string | null | undefined): 'ok' | 'none' | 'stale' {
  if (!(typed ?? '').trim()) return 'none';
  return boothCodeFrom(typed) ? 'ok' : 'stale';
}

// Task 50.4: one code per game window. The window keeps its code and a secret key in sessionStorage (across levels and
// reloads) and sends both to the server with its live messages (never relayed on); the server takes that code for the
// window's booth when no other game has it, and gives a reloaded window (a new live src) its booth back only for the
// right key. The window keeps whatever code the server answers with, so the intro card, /board's QR code and its text
// show the one code.
export const PAIR_KEY = 'fog-pair';
export interface Pair { b: string; key: string }
type Store = Pick<Storage, 'getItem' | 'setItem'>;
const SECRET = /^[a-z0-9]{16}$/;
const SECRET_LENGTH = 16;

export const isPair = (v: unknown): v is Pair =>
  !!v && typeof v === 'object' && isBoothCode((v as Pair).b) && typeof (v as Pair).key === 'string' && SECRET.test((v as Pair).key);

// this window's pair, made (and kept) the first time it is asked for; pick as for newBoothCode
export function keptPair(store: Store, pick: (n: number) => number): Pair {
  const kept = readPair(store);
  if (kept) return kept;
  const pair = { b: newBoothCode(pick), key: Array.from({ length: SECRET_LENGTH }, () => pick(36).toString(36)).join('') };
  store.setItem(PAIR_KEY, JSON.stringify(pair));
  return pair;
}
// the code the server answered with (another game may have had this window's), kept with the same key
export function keepCode(store: Store, code: string, pick: (n: number) => number) {
  const pair = keptPair(store, pick);
  if (isBoothCode(code) && code !== pair.b) store.setItem(PAIR_KEY, JSON.stringify({ ...pair, b: code }));
}
function readPair(store: Store): Pair | null {
  try {
    const v: unknown = JSON.parse(store.getItem(PAIR_KEY) ?? 'null');
    return isPair(v) ? v : null;
  } catch {
    return null;
  }
}
