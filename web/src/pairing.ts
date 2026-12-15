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
