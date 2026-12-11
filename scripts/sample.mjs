// Writes web/public/sample/: one hand-made level for a clone without GRID data (the game loads it when
// /data/index.json is missing). Every position, name and time is invented; nothing comes from a match.
// The route is checked through web/src/engine.ts: the script fails if it does not reach the goal unseen.
// usage: node scripts/sample.mjs     (Node 22+, type stripping)
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { Run, Walk, NWC, WC, FPS } from '../web/src/engine.ts';

const ORACLE_STEP = 7;   // web/src/route.ts ORACLE_STEP (route.ts imports without an extension, so Node cannot load it)

const OUT = path.join(import.meta.dirname, '..', 'web', 'public', 'sample');
const ID = 'sample';
const TITLE = 'Sample level, not real match data';   // shown on screen (the play HUD's event line, the index title)
const T0 = 12 * 60;   // the invented game clock starts at 12:00

// walk cells: open floor from 1,000 to 14,000 on both axes, with stone blocks (cells, inclusive)
const BLOCKS = [
  [70, 90, 40, 44],     // a long block east of the route
  [100, 104, 20, 60],   // a wall east of the start
  [85, 120, 110, 114],  // a wall north of the goal
  [30, 31, 70, 71], [60, 61, 25, 26], [75, 76, 60, 61], [110, 111, 85, 86],   // small pillars
];
function walkMask() {
  const m = new Uint8Array(NWC * NWC);
  for (let i = 10; i < 140; i++) for (let j = 10; j < 140; j++) m[i * NWC + j] = 1;
  for (const [i0, i1, j0, j1] of BLOCKS) for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) m[i * NWC + j] = 0;
  return m;
}

// [t, x, y] samples going back and forth between two points, one leg every `leg` seconds, from -1 s to 70 s
function patrol(a, b, leg) {
  const out = [];
  for (let t = -1, k = 0; t <= 70; t += leg, k++) out.push([t, ...(k % 2 ? b : a)]);
  return out;
}
const enemy = (name, samples) => ({ name, team: 'enemy', fan: false, samples, alive: [] });

// the route walks the diagonal from (2500, 2500) to the goal at (7000, 7000); Birch walks beside it, 1,450 units
// away, so the route passes about 300 units outside his sight: a near miss by design
function level() {
  const fanPath = [[0, 2500, 2500], [6, 4300, 3900], [12, 5600, 4700], [15, 6100, 4900]];
  return {
    id: ID, series: 'sample', game: 1, event: TITLE, stage: 'Sample', date: 'not real match data',
    teams: 'Sample Blue vs Sample Red', fan_team: 'Sample Blue', opponent: 'Sample Red', fan_side: 'blue',
    winner: 'Sample Red', game_end: '31:00', clock_start: '12:00', t0: T0, dur: 60, kind: 'catch', goal_kind: 'pit',
    fan: 'Rook', start: [2500, 2500], goal: [7000, 7000], moment: { t: 15, clock: '12:15' },
    players: [
      { name: 'Rook', team: 'ally', fan: true, samples: fanPath, alive: [[15, false]] },
      { name: 'Moss', team: 'ally', fan: false, samples: patrol([2000, 5000], [2500, 6500], 8), alive: [] },
      enemy('Ash', patrol([2000, 9500], [6000, 9500], 10)),
      enemy('Birch', patrol([4000, 1950], [6500, 4450], 12)),
      enemy('Cedar', patrol([11200, 12500], [11200, 9300], 8)),
    ],
    towers: [{ x: 13000, y: 13000, team: 'enemy', falls: null }, { x: 2000, y: 2000, team: 'ally', falls: null }],
    events: [{ t: 15, clock: '12:15', kind: 'death', text: 'Rook caught by Birch', x: 6100, y: 4900 }],
    fan_path: fanPath, stats: {}, oracle_path: null,
  };
}

// the route: the diagonal toward the goal, one oracle move (ORACLE_STEP frames) at a time
function route(L, walk) {
  const r = new Run(L, walk);
  const moves = [];
  while (!r.outcome) {
    moves.push([1, 1]);
    for (let k = 0; k < ORACLE_STEP && !r.outcome; k++) r.step(1, 1);
  }
  if (r.outcome.kind !== 'reached') throw new Error(`the sample route did not reach the goal unseen: ${JSON.stringify(r.outcome)}`);
  return { moves, arrival: r.outcome.t };
}

// the map art: a dark teal floor, a lighter worn band along the diagonal, the stone darker (PNG, 300x300, y up)
const ART = 300;
function mapPng(m) {
  const k = NWC / ART, rows = [];
  for (let py = 0; py < ART; py++) {
    const row = Buffer.alloc(1 + ART * 3);
    for (let px = 0; px < ART; px++) {
      const i = Math.floor(px * k), j = Math.floor((ART - 1 - py) * k);
      const worn = Math.max(0, 1 - Math.abs(i - j) / 12);
      const c = m[i * NWC + j] ? [18 + 14 * worn, 46 + 22 * worn, 54 + 22 * worn] : [8, 14, 18];
      c.forEach((v, n) => { row[1 + px * 3 + n] = Math.round(v); });
    }
    rows.push(row);
  }
  const chunk = (type, data) => {
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
    const td = Buffer.concat([Buffer.from(type), data]);
    const crc = Buffer.alloc(4); crc.writeUInt32BE(zlib.crc32(td));
    return Buffer.concat([len, td, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(ART, 0); ihdr.writeUInt32BE(ART, 4); ihdr[8] = 8; ihdr[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(Buffer.concat(rows))), chunk('IEND', Buffer.alloc(0))]);
}

const m = walkMask(), walk = new Walk(m), L = level();
const { moves, arrival } = route(L, walk);
L.oracle_path = moves;
L.stats = { oracle: { arrival_s: Math.round(arrival * 1000) / 1000 } };
const index = {
  sample: true, featured: null, attract: ID,
  levels: [{ id: ID, tier: 1, title: TITLE, kind: L.kind, series: L.series, arrival: L.stats.oracle.arrival_s }],
};
fs.mkdirSync(path.join(OUT, 'levels'), { recursive: true });
fs.writeFileSync(path.join(OUT, 'walk.bin'), m);
fs.writeFileSync(path.join(OUT, 'map.png'), mapPng(m));
fs.writeFileSync(path.join(OUT, 'levels', `${ID}.json`), JSON.stringify(L));
fs.writeFileSync(path.join(OUT, 'index.json'), JSON.stringify(index, null, 1));
console.log(`sample level: route ${moves.length} moves, arrives in ${arrival.toFixed(2)} s (${Math.round(arrival * FPS)} frames, cell ${WC})`);
