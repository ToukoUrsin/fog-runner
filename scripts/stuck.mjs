// Where does the light stick? For walkable points around every shipped level and all 8 arrow headings, hold the arrow
// for HOLD frames through engine.ts slide() and count stalls: STALL+ frames in a row without moving, at a spot where open
// floor lies ahead (within 90 degrees of the heading) and can be reached around the obstacle within REACH walk cells.
// A head-on stop at a long wall has nothing reachable ahead, so it is not a stall.
// usage: node scripts/stuck.mjs [web/public/data]   (Node 22.18+, which strips the types of engine.ts)
import fs from 'node:fs';
import path from 'node:path';
import { slide, Walk, NWC, WC } from '../web/src/engine.ts';

const HOLD = 60, STALL = 10, REACH = 3;
const GRID = 400;          // map units between sample points
const PAD = 1000;          // sample box around the level's start, goal and real path
const MAX_POINTS = 300;    // per level
const HEADINGS = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];

const dir = process.argv[2] ?? path.join('web', 'public', 'data');
if (!fs.existsSync(path.join(dir, 'index.json'))) {
  console.log(`no level data in ${dir}: nothing to measure`);
  process.exit(0);
}
const walk = new Walk(new Uint8Array(fs.readFileSync(path.join(dir, 'walk.bin'))));
const index = JSON.parse(fs.readFileSync(path.join(dir, 'index.json'), 'utf8'));

// walkable sample points in the box around the level's start, goal and the real player's path, evenly thinned
function samples(L) {
  const pts = [L.start, L.goal, ...L.fan_path.map(p => [p[1], p[2]])];
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
  const out = [];
  for (let x = Math.min(...xs) - PAD; x <= Math.max(...xs) + PAD; x += GRID) {
    for (let y = Math.min(...ys) - PAD; y <= Math.max(...ys) + PAD; y += GRID) if (walk.ok(x, y)) out.push([x, y]);
  }
  const every = Math.max(1, Math.ceil(out.length / MAX_POINTS));
  return out.filter((_, i) => i % every === 0);
}

// open floor ahead: a walk cell at least one cell further along h, reached over open cells (4-connected) without
// leaving the REACH-cell box around the light
function floorAhead(x, y, h) {
  const i0 = Math.floor(x / WC), j0 = Math.floor(y / WC);
  const seen = new Set([i0 * NWC + j0]), queue = [[i0, j0]];
  while (queue.length) {
    const [i, j] = queue.shift();
    if (((i + 0.5) * WC - x) * h[0] + ((j + 0.5) * WC - y) * h[1] >= WC) return true;
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const ni = i + a, nj = j + b;
      if (Math.abs(ni - i0) > REACH || Math.abs(nj - j0) > REACH || seen.has(ni * NWC + nj)) continue;
      if (!walk.ok((ni + 0.5) * WC, (nj + 0.5) * WC)) continue;
      seen.add(ni * NWC + nj); queue.push([ni, nj]);
    }
  }
  return false;
}

// 1 if holding (dx, dy) from (x, y) stalls where it should not, else 0
function stallsOnce(x, y, dx, dy) {
  const n = Math.hypot(dx, dy), h = [dx / n, dy / n];
  let still = 0;
  for (let f = 0; f < HOLD; f++) {
    const [nx, ny] = slide(walk, x, y, dx, dy);
    still = nx === x && ny === y ? still + 1 : 0;
    x = nx; y = ny;
    if (still >= STALL) return floorAhead(x, y, h) ? 1 : 0;
  }
  return 0;
}

let holds = 0, stalls = 0;
for (const { id } of index.levels) {
  const L = JSON.parse(fs.readFileSync(path.join(dir, 'levels', `${id}.json`), 'utf8'));
  const pts = samples(L);
  let s = 0;
  for (const [x, y] of pts) for (const [dx, dy] of HEADINGS) s += stallsOnce(x, y, dx, dy);
  holds += pts.length * HEADINGS.length; stalls += s;
  console.log(`${id.padEnd(40)} points ${String(pts.length).padStart(4)}  holds ${String(pts.length * HEADINGS.length).padStart(5)}  stalls ${s}`);
}
console.log(`${'total'.padEnd(40)} holds ${String(holds).padStart(5)}  stalls ${stalls}`);
