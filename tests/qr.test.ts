// Task 36: /board's QR code for /call comes from our own small encoder (web/src/qr.ts). These tests check it against
// the standard's published numbers, and read every code back with a reader written here from the standard's layout.
import { describe, it, expect } from 'vitest';
import { qrCode, rsDivisor, rsRemainder, formatBits, dataCodewords, penalty, QR } from '../web/src/qr';

const ECC_M = [0, 10, 16, 26, 18, 24, 16];
const BLOCKS_M = [0, 1, 1, 1, 2, 2, 4];
const versionOf = (q: QR) => (q.length - 17) / 4;
const bitsOf = (n: number, len: number) => Array.from({ length: len }, (_, i) => (n >>> (len - 1 - i)) & 1);

// the modules no data bit may use: finders with separators, timing lines, the alignment pattern, the format bits
function reserved(size: number, v: number) {
  const r = Array.from({ length: size }, () => new Array<boolean>(size).fill(false));
  const box = (x0: number, y0: number, w: number) => {
    for (let y = y0; y < y0 + w; y++) for (let x = x0; x < x0 + w; x++) if (x >= 0 && y >= 0 && x < size && y < size) r[y][x] = true;
  };
  box(0, 0, 9); box(size - 8, 0, 8); box(0, size - 8, 8);
  for (let i = 0; i < size; i++) { r[6][i] = true; r[i][6] = true; r[8][i] ||= i >= size - 8; r[i][8] ||= i >= size - 8; }
  if (v >= 2) box(size - 9, size - 9, 5);
  return r;
}
// the format bits' first copy (bit 14 first) around the top-left finder, and the second copy split over the others
function formatCopies(q: QR) {
  const s = q.length, b = (x: number, y: number) => (q[y][x] ? 1 : 0);
  const first: number[] = [], second: number[] = [];
  for (let i = 14; i >= 9; i--) first.push(b(14 - i, 8));
  first.push(b(7, 8), b(8, 8), b(8, 7));
  for (let i = 5; i >= 0; i--) first.push(b(8, i));
  for (let i = 14; i >= 8; i--) second.push(b(8, s - 15 + i));
  for (let i = 7; i >= 0; i--) second.push(b(s - 1 - i, 8));
  return [first, second].map(bits => bits.reduce((a, c) => (a << 1) | c, 0));
}
const MASK_AT: ((x: number, y: number) => boolean)[] = [
  (x, y) => (x + y) % 2 === 0, (_x, y) => y % 2 === 0, x => x % 3 === 0, (x, y) => (x + y) % 3 === 0,
  (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0, (x, y) => (x * y) % 2 + (x * y) % 3 === 0,
  (x, y) => ((x * y) % 2 + (x * y) % 3) % 2 === 0, (x, y) => ((x + y) % 2 + (x * y) % 3) % 2 === 0,
];
// the codewords in placement order: two-column strips from the right, bottom-up first, skipping the timing column
function readCodewords(q: QR, mask: number) {
  const s = q.length, res = reserved(s, versionOf(q)), bits: number[] = [];
  let upward = true;
  for (let right = s - 1; right > 0; right -= 2) {
    if (right === 6) right--;
    for (let k = 0; k < s; k++) {
      const y = upward ? s - 1 - k : k;
      for (const x of [right, right - 1]) if (!res[y][x]) bits.push(Number(q[y][x] !== MASK_AT[mask](x, y)));
    }
    upward = !upward;
  }
  const words: number[] = [];
  for (let i = 0; i + 8 <= bits.length; i += 8) words.push(bits.slice(i, i + 8).reduce((a, c) => (a << 1) | c, 0));
  return words;
}
// the blocks back from the interleaved codewords (level M's versions 1 to 6 have blocks of one length)
function blocksOf(words: number[], v: number) {
  const n = BLOCKS_M[v], ecc = ECC_M[v], total = words.length - words.length % n, dataLen = total / n - ecc;
  return Array.from({ length: n }, (_, j) => ({
    data: Array.from({ length: dataLen }, (_, i) => words[i * n + j]),
    ecc: Array.from({ length: ecc }, (_, i) => words[dataLen * n + i * n + j]),
  }));
}
// mode, count and bytes from the data codewords
function decodeBytes(data: number[]) {
  const bits = data.flatMap(w => bitsOf(w, 8));
  const num = (from: number, len: number) => bits.slice(from, from + len).reduce((a, c) => (a << 1) | c, 0);
  const n = num(4, 8);
  return { mode: num(0, 4), text: new TextDecoder().decode(new Uint8Array(Array.from({ length: n }, (_, i) => num(12 + 8 * i, 8)))) };
}
function readBack(q: QR) {
  const [first, second] = formatCopies(q);
  expect(second).toBe(first);
  const mask = [0, 1, 2, 3, 4, 5, 6, 7].find(m => formatBits(m) === first);
  expect(mask).toBeDefined();
  const v = versionOf(q), blocks = blocksOf(readCodewords(q, mask!), v);
  for (const b of blocks) expect(b.ecc).toEqual(rsRemainder(b.data, rsDivisor(ECC_M[v])));
  return decodeBytes(blocks.flatMap(b => b.data));
}

describe('the pieces against the standard', () => {
  it('Reed-Solomon gives the published error correction for HELLO WORLD at 1-M', () => {
    const data = [32, 91, 11, 120, 209, 114, 220, 77, 67, 64, 236, 17, 236, 17, 236, 17];
    expect(rsRemainder(data, rsDivisor(10))).toEqual([196, 35, 39, 119, 235, 215, 231, 226, 93, 23]);
  });
  it('the format bits for level M are a BCH code word, mask 0 as published', () => {
    expect(formatBits(0)).toBe(0b101010000010010);
    for (let m = 0; m < 8; m++) {
      let rem = formatBits(m) ^ 0x5412;
      for (let i = 14; i >= 10; i--) if ((rem >>> i) & 1) rem ^= 0x537 << (i - 10);
      expect(rem).toBe(0);
      expect(formatBits(m) ^ 0x5412).toBe(m << 10 | (formatBits(m) ^ 0x5412) & 0x3ff);
    }
  });
  it('byte mode: mode, count, the bytes, the terminator, then the pad bytes', () => {
    const words = dataCodewords(new TextEncoder().encode('a'), 1);
    expect(words).toEqual([0x40, 0x16, 0x10, 0xec, 0x11, 0xec, 0x11, 0xec, 0x11, 0xec, 0x11, 0xec, 0x11, 0xec, 0x11, 0xec]);
  });
});

describe('the codes /board draws', () => {
  const urls = ['http://192.168.1.20:8080/call', 'https://hk-cloud9.fly.dev/call', 'http://10.0.0.5:8080/call', 'a'];
  it('takes the smallest version that holds the text, and gives up past 106 bytes', () => {
    expect(qrCode('a')!.length).toBe(21);
    expect(qrCode('x'.repeat(26))!.length).toBe(25);
    expect(qrCode('https://hk-cloud9.fly.dev/call')!.length).toBe(29);
    expect(qrCode('x'.repeat(106))!.length).toBe(41);
    expect(qrCode('x'.repeat(107))).toBeNull();
  });
  it('has the three finders with light separators, the timing lines and the dark module', () => {
    for (const u of urls) {
      const q = qrCode(u)!, s = q.length;
      for (const [x0, y0] of [[0, 0], [s - 7, 0], [0, s - 7]]) {
        for (let dy = 0; dy < 7; dy++) {
          for (let dx = 0; dx < 7; dx++) {
            const ring = Math.max(Math.abs(dx - 3), Math.abs(dy - 3));
            expect(q[y0 + dy][x0 + dx]).toBe(ring !== 2);
          }
        }
      }
      for (let i = 0; i < 8; i++) expect([q[7][i], q[i][7], q[7][s - 1 - i], q[s - 8][i]]).toEqual([false, false, false, false]);
      for (let i = 8; i < s - 8; i++) expect([q[6][i], q[i][6]]).toEqual([i % 2 === 0, i % 2 === 0]);
      expect(q[s - 8][8]).toBe(true);
    }
  });
  it('reads back as the text it was made from, every block correct', () => {
    for (const u of [...urls, 'x'.repeat(60), 'y'.repeat(80), 'z'.repeat(106)]) expect(readBack(qrCode(u)!)).toEqual({ mode: 0b0100, text: u });
  });
  it('picks the mask with the least penalty', () => {
    const q = qrCode('http://192.168.1.20:8080/call')!;
    const [bits] = formatCopies(q);
    const mask = [0, 1, 2, 3, 4, 5, 6, 7].find(m => formatBits(m) === bits)!;
    expect(penalty(q)).toBeGreaterThan(0);
    for (let m = 0; m < 8; m++) {
      if (m === mask) continue;
      const other = remasked(q, mask, m);
      expect(penalty(other)).toBeGreaterThanOrEqual(penalty(q));
      expect(readBack(other).text).toBe('http://192.168.1.20:8080/call');
    }
  });
});

// the same code under another mask, its format bits rewritten
function remasked(q: QR, from: number, to: number): QR {
  const s = q.length, res = reserved(s, versionOf(q));
  const out = q.map((row, y) => row.map((d, x) => (res[y][x] ? d : d !== MASK_AT[from](x, y) !== MASK_AT[to](x, y))));
  const bits = formatBits(to), bit = (i: number) => ((bits >>> i) & 1) !== 0;
  for (let i = 0; i <= 5; i++) out[i][8] = bit(i);
  out[7][8] = bit(6); out[8][8] = bit(7); out[8][7] = bit(8);
  for (let i = 9; i < 15; i++) out[8][14 - i] = bit(i);
  for (let i = 0; i < 8; i++) out[8][s - 1 - i] = bit(i);
  for (let i = 8; i < 15; i++) out[s - 15 + i][8] = bit(i);
  return out;
}
