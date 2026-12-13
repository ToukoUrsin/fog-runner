// A small QR code encoder for /board's link to /call (Task 36): byte mode, error correction level M, versions 1 to 6
// (up to 106 bytes, enough for a URL), following the steps of ISO/IEC 18004 as Project Nayuki's public-domain
// reference lays them out. Pure (no DOM). The caller draws a quiet zone of QR_QUIET light modules around it.
export type QR = boolean[][];   // [row][column], true: dark

export const QR_QUIET = 4;
const MAX_VERSION = 6;
const ECC_PER_BLOCK = [0, 10, 16, 26, 18, 24, 16];   // level M, by version
const BLOCKS = [0, 1, 1, 1, 2, 2, 4];
const LEVEL_M = 0;                                   // level M's two format bits
const PAD = [0xec, 0x11];

interface Grid { size: number; dark: boolean[][]; fixed: boolean[][] }

// the text's QR code, or null when it is too long for version 6
export function qrCode(text: string): QR | null {
  const data = new TextEncoder().encode(text);
  const version = versionFor(data.length);
  if (!version) return null;
  const q = newGrid(version);
  drawFunctions(q, version);
  drawCodewords(q, withEcc(dataCodewords(data, version), version));
  return withBestMask(q);
}

// ---------- codewords ----------
const totalCodewords = (v: number) => Math.floor(((16 * v + 128) * v + 64 - (v >= 2 ? 25 : 0)) / 8);
const dataCapacity = (v: number) => totalCodewords(v) - ECC_PER_BLOCK[v] * BLOCKS[v];
// the smallest version whose data codewords hold the mode (4 bits), the count (8 bits) and the bytes
function versionFor(bytes: number): number | null {
  for (let v = 1; v <= MAX_VERSION; v++) if (bytes <= dataCapacity(v) - 2) return v;
  return null;
}
export function dataCodewords(data: Uint8Array, v: number): number[] {
  const bits: number[] = [];
  const put = (value: number, n: number) => { for (let i = n - 1; i >= 0; i--) bits.push((value >>> i) & 1); };
  const cap = dataCapacity(v) * 8;
  put(0b0100, 4); put(data.length, 8);
  data.forEach(b => put(b, 8));
  put(0, Math.min(4, cap - bits.length));
  put(0, (8 - bits.length % 8) % 8);
  const out: number[] = [];
  for (let i = 0; i < bits.length; i += 8) out.push(bits.slice(i, i + 8).reduce((a, b) => (a << 1) | b, 0));
  for (let i = 0; out.length < cap / 8; i++) out.push(PAD[i % 2]);
  return out;
}
// split into blocks (the short ones first), add each block's error correction and interleave
function withEcc(data: number[], v: number): number[] {
  const nBlocks = BLOCKS[v], eccLen = ECC_PER_BLOCK[v], raw = totalCodewords(v);
  const nShort = nBlocks - raw % nBlocks, shortLen = Math.floor(raw / nBlocks);
  const divisor = rsDivisor(eccLen);
  const blocks: number[][] = [];
  for (let i = 0, k = 0; i < nBlocks; i++) {
    const dat = data.slice(k, k + shortLen - eccLen + (i < nShort ? 0 : 1));
    k += dat.length;
    const ecc = rsRemainder(dat, divisor);
    if (i < nShort) dat.push(0);
    blocks.push(dat.concat(ecc));
  }
  const out: number[] = [];
  for (let i = 0; i < blocks[0].length; i++) {
    blocks.forEach((b, j) => { if (i !== shortLen - eccLen || j >= nShort) out.push(b[i]); });
  }
  return out;
}

// ---------- Reed-Solomon over GF(256), polynomial 0x11d ----------
function gfMul(x: number, y: number): number {
  let z = 0;
  for (let i = 7; i >= 0; i--) {
    z = (z << 1) ^ ((z >>> 7) * 0x11d);
    z ^= ((y >>> i) & 1) * x;
  }
  return z;
}
export function rsDivisor(degree: number): number[] {
  const out = new Array<number>(degree - 1).fill(0).concat([1]);
  let root = 1;
  for (let i = 0; i < degree; i++) {
    for (let j = 0; j < out.length; j++) {
      out[j] = gfMul(out[j], root);
      if (j + 1 < out.length) out[j] ^= out[j + 1];
    }
    root = gfMul(root, 0x02);
  }
  return out;
}
export function rsRemainder(data: number[], divisor: number[]): number[] {
  const out = divisor.map(() => 0);
  for (const b of data) {
    const factor = b ^ (out.shift() as number);
    out.push(0);
    divisor.forEach((coef, i) => { out[i] ^= gfMul(coef, factor); });
  }
  return out;
}

// ---------- the matrix ----------
function newGrid(v: number): Grid {
  const size = 17 + 4 * v;
  const rows = () => Array.from({ length: size }, () => new Array<boolean>(size).fill(false));
  return { size, dark: rows(), fixed: rows() };
}
function set(q: Grid, x: number, y: number, dark: boolean) { q.dark[y][x] = dark; q.fixed[y][x] = true; }
// the timing lines, the three finders with their separators, the alignment pattern and room for the format bits
function drawFunctions(q: Grid, v: number) {
  const s = q.size;
  for (let i = 0; i < s; i++) { set(q, 6, i, i % 2 === 0); set(q, i, 6, i % 2 === 0); }
  for (const [cx, cy] of [[3, 3], [s - 4, 3], [3, s - 4]]) drawSquare(q, cx, cy, 4, d => d !== 2 && d !== 4);
  if (v >= 2) drawSquare(q, s - 7, s - 7, 2, d => d !== 1);
  drawFormat(q, 0);
}
function drawSquare(q: Grid, cx: number, cy: number, r: number, dark: (ring: number) => boolean) {
  for (let dy = -r; dy <= r; dy++) {
    for (let dx = -r; dx <= r; dx++) {
      const x = cx + dx, y = cy + dy;
      if (x >= 0 && x < q.size && y >= 0 && y < q.size) set(q, x, y, dark(Math.max(Math.abs(dx), Math.abs(dy))));
    }
  }
}
// level M and the mask, with their BCH error correction, masked by 0x5412
export function formatBits(mask: number): number {
  const data = (LEVEL_M << 3) | mask;
  let rem = data;
  for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
  return ((data << 10) | rem) ^ 0x5412;
}
function drawFormat(q: Grid, mask: number) {
  const bits = formatBits(mask), s = q.size;
  const bit = (i: number) => ((bits >>> i) & 1) !== 0;
  for (let i = 0; i <= 5; i++) set(q, 8, i, bit(i));
  set(q, 8, 7, bit(6)); set(q, 8, 8, bit(7)); set(q, 7, 8, bit(8));
  for (let i = 9; i < 15; i++) set(q, 14 - i, 8, bit(i));
  for (let i = 0; i < 8; i++) set(q, s - 1 - i, 8, bit(i));
  for (let i = 8; i < 15; i++) set(q, 8, s - 15 + i, bit(i));
  set(q, 8, s - 8, true);
}
// the codewords' bits in two-column strips from the bottom right, up and down in turn, around the fixed modules
function drawCodewords(q: Grid, words: number[]) {
  const s = q.size;
  let i = 0;
  for (let right = s - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    const upward = ((right + 1) & 2) === 0;
    for (let vert = 0; vert < s; vert++) {
      for (let j = 0; j < 2; j++) {
        const x = right - j, y = upward ? s - 1 - vert : vert;
        if (q.fixed[y][x] || i >= words.length * 8) continue;
        q.dark[y][x] = ((words[i >>> 3] >>> (7 - (i & 7))) & 1) !== 0;
        i++;
      }
    }
  }
}

// ---------- masks ----------
const MASKS: ((x: number, y: number) => boolean)[] = [
  (x, y) => (x + y) % 2 === 0,
  (_x, y) => y % 2 === 0,
  (x) => x % 3 === 0,
  (x, y) => (x + y) % 3 === 0,
  (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0,
  (x, y) => (x * y) % 2 + (x * y) % 3 === 0,
  (x, y) => ((x * y) % 2 + (x * y) % 3) % 2 === 0,
  (x, y) => ((x + y) % 2 + (x * y) % 3) % 2 === 0,
];
// flips the data modules the mask picks (twice undoes it)
function applyMask(q: Grid, mask: number) {
  for (let y = 0; y < q.size; y++) {
    for (let x = 0; x < q.size; x++) if (!q.fixed[y][x] && MASKS[mask](x, y)) q.dark[y][x] = !q.dark[y][x];
  }
}
function withBestMask(q: Grid): QR {
  let best = 0, least = Infinity;
  for (let m = 0; m < MASKS.length; m++) {
    applyMask(q, m); drawFormat(q, m);
    const p = penalty(q.dark);
    if (p < least) { least = p; best = m; }
    applyMask(q, m);
  }
  applyMask(q, best); drawFormat(q, best);
  return q.dark;
}
// the standard's four penalty rules: long runs, 2x2 blocks, finder look-alikes and the dark share
export function penalty(dark: QR): number {
  const s = dark.length;
  const rows = dark.map(r => r.map(d => (d ? '1' : '0')).join(''));
  const cols = rows.map((_, x) => rows.map(r => r[x]).join(''));
  let p = 0;
  for (const line of [...rows, ...cols]) {
    for (const m of line.matchAll(/0{5,}|1{5,}/g)) p += m[0].length - 2;
    p += 40 * [...`0000${line}0000`.matchAll(/(?=10111010000|00001011101)/g)].length;
  }
  for (let y = 0; y + 1 < s; y++) {
    for (let x = 0; x + 1 < s; x++) {
      const d = dark[y][x];
      if (dark[y][x + 1] === d && dark[y + 1][x] === d && dark[y + 1][x + 1] === d) p += 3;
    }
  }
  const darkCount = rows.reduce((n, r) => n + r.split('1').length - 1, 0);
  return p + 10 * Math.floor(Math.abs(darkCount * 100 / (s * s) - 50) / 5);
}
