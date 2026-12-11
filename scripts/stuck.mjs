// Where does a held arrow wedge? On every shipped level, from the level start and SAMPLES floor points around it, hold
// each of the 8 arrow headings for HOLD_S seconds through engine.ts slide() (with the memory Run keeps). A wedge is any
// WINDOW_S window in which the runner moves less than one walk cell while open floor lies ahead (within 90 degrees of
// the heading) that can be reached around the obstacle within REACH walk cells. At most one wedge per hold.
// A head-on stop at a long wall has nothing reachable ahead, so it is not a wedge.
// usage: node scripts/stuck.mjs [--json] [web/public/data]   (Node 22.18+, which strips the types of engine.ts)
import fs from 'node:fs';
import path from 'node:path';
import { slide, Walk, NWC, WC, FPS } from '../web/src/engine.ts';

const HOLD_S = 5, WINDOW_S = 0.5, REACH = 3;
const SAMPLES = 200;       // floor points per level, besides the start
const GRID = 200;          // map units between candidate points
const PAD = 1000;          // sample box around the level's start, goal and real path
const HEADINGS = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];

const args = process.argv.slice(2);
const json = args.includes('--json');
const dir = args.find(a => a !== '--json') ?? path.join('web', 'public', 'data');
if (!fs.existsSync(path.join(dir, 'index.json'))) {
  console.log(json ? JSON.stringify({ levels: {}, holds: 0, wedges: 0 }) : `no level data in ${dir}: nothing to measure`);
  process.exit(0);
}
const walk = new Walk(new Uint8Array(fs.readFileSync(path.join(dir, 'walk.bin'))));
const index = JSON.parse(fs.readFileSync(path.join(dir, 'index.json'), 'utf8'));

// the level start, then SAMPLES walkable points from the box around the start, goal and the real player's path, evenly thinned
function samples(L) {
  const pts = [L.start, L.goal, ...L.fan_path.map(p => [p[1], p[2]])];
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
  const out = [];
  for (let x = Math.min(...xs) - PAD; x <= Math.max(...xs) + PAD; x += GRID) {
    for (let y = Math.min(...ys) - PAD; y <= Math.max(...ys) + PAD; y += GRID) if (walk.ok(x, y)) out.push([x, y]);
  }
  const every = out.length / SAMPLES;
  const picked = out.length <= SAMPLES ? out : Array.from({ length: SAMPLES }, (_, k) => out[Math.floor(k * every)]);
  return [L.start, ...picked];
}

// open floor ahead: a walk cell at least one cell further along h, reached over open cells (4-connected) without
// leaving the REACH-cell box around the runner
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

// 1 if holding (dx, dy) from (x, y) wedges, else 0
function wedgesOnce(x, y, dx, dy) {
  const n = Math.hypot(dx, dy), h = [dx / n, dy / n], win = Math.round(WINDOW_S * FPS);
  const trail = [[x, y]];
  let was = [0, 0];
  for (let f = 1; f <= HOLD_S * FPS; f++) {
    [x, y, was] = slide(walk, x, y, dx, dy, was);
    trail.push([x, y]);
    if (f < win) continue;
    const [px, py] = trail[f - win];
    if (Math.hypot(x - px, y - py) < WC && floorAhead(x, y, h)) return 1;
  }
  return 0;
}

const levels = {};
let holds = 0, wedges = 0;
for (const { id } of index.levels) {
  const L = JSON.parse(fs.readFileSync(path.join(dir, 'levels', `${id}.json`), 'utf8'));
  const pts = samples(L);
  let w = 0;
  for (const [x, y] of pts) for (const [dx, dy] of HEADINGS) w += wedgesOnce(x, y, dx, dy);
  levels[id] = { points: pts.length, holds: pts.length * HEADINGS.length, wedges: w };
  holds += pts.length * HEADINGS.length; wedges += w;
  if (!json) console.log(`${id.padEnd(40)} points ${String(pts.length).padStart(4)}  holds ${String(pts.length * HEADINGS.length).padStart(5)}  wedges ${w}`);
}
console.log(json ? JSON.stringify({ levels, holds, wedges }) : `${'total'.padEnd(40)} holds ${String(holds).padStart(6)}  wedges ${wedges}`);
