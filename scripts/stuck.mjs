// Where does a held arrow wedge, and why? On every shipped level, from the level start and SAMPLES floor points around
// it, hold each of the 8 arrow headings for HOLD_S seconds through engine.ts slide() (with the memory Run keeps). A wedge
// is any WINDOW_S window in which the runner gets less than one walk cell from where it was, while open floor lies ahead
// (within 90 degrees of the heading) that can be reached around the obstacle within REACH walk cells, and from where it
// then gets no further than ESCAPE cells in the next ESCAPE_S seconds. A window it does get away from is a detour (a
// short way back out of a corner, say), counted apart and not a wedge. Holds with a wedge or a detour are what this
// script counted as wedges before it sorted them ("windows" in the totals). A runner standing still with no floor ahead
// within reach is a stop; one at a long wall is counted as class long wall, apart from the wedges. Since Task 18 an
// arrow pushed head on into a long wall slides along it toward the goal (slide() with the level's goalField()), so long
// wall stops are counted twice: before (slide() without the field, the Task 15 rule) and after (as Run moves the light);
// the stops left after are pushes away from the goal, where neither side of the wall leads nearer to it. At most one
// of each per hold. Since Task 22 a stop at a small block (getting nowhere for a WINDOW_S window, as Run moves the light,
// with the blocked cell ahead in a wall piece of at most BLOCK x BLOCK walk cells, 8-connected) is counted apart too,
// whether or not it gets away later ("small blocks" in the totals). The few left are holds that start beside a block
// and walk around it at full speed in their first window, back along its arm before passing it. A wedge is sorted
// into one class:
//   dither        it kept moving (at least one cell of motion in the window) but back and forth: net under half of it
//   slow          it kept moving the same way, but too slowly to make one cell (a turn at the reduced 45-degree parts)
//   long wall     (a stop, never a wedge) the blocked run across the heading is wider than SIDE cells on both sides
//                 (a diagonal: on both sides for both of its axis parts), so stopping is by design
//   small         it stands still although a way around exists within SIDE cells to a side
//                 (a diagonal: although one of its axis steps is open)
//   pocket        it stands still in a concave corner: a wall across closes a side, or a diagonal is blocked both ways
// usage: node scripts/stuck.mjs [--json] [--examples N] [web/public/data]   (Node 22.18+, which strips engine.ts types)
import fs from 'node:fs';
import path from 'node:path';
import { slide, goalField, Walk, NWC, WC, FPS, SPEED } from '../web/src/engine.ts';

const HOLD_S = 5, WINDOW_S = 0.5, REACH = 3, SIDE = 4, ESCAPE_S = 1, ESCAPE = 2, BLOCK = 3;
const SAMPLES = 200;       // floor points per level, besides the start
const GRID = 200;          // map units between candidate points
const PAD = 1000;          // sample box around the level's start, goal and real path
const VIEW = 7;            // cells on each side of the runner in an example's map (15 x 15)
const ST = SPEED / FPS;
const HEADINGS = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
const CLASSES = ['small', 'pocket', 'dither', 'slow'];

const { json, examples, dir } = parseArgs(process.argv.slice(2));
if (!fs.existsSync(path.join(dir, 'index.json'))) {
  console.log(json ? JSON.stringify({ levels: {}, holds: 0, windows: 0, wedges: 0, detours: 0, longWall: 0, longWallBefore: 0, smallBlocks: 0, classes: counts() }) : `no level data in ${dir}: nothing to measure`);
  process.exit(0);
}
const walk = new Walk(new Uint8Array(fs.readFileSync(path.join(dir, 'walk.bin'))));
const index = JSON.parse(fs.readFileSync(path.join(dir, 'index.json'), 'utf8'));

function parseArgs(args) {
  const out = { json: false, examples: 0, dir: path.join('web', 'public', 'data') };
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--json') out.json = true;
    else if (args[i] === '--examples') out.examples = Number(args[++i]);
    else out.dir = args[i];
  }
  return out;
}

function counts() {
  return Object.fromEntries(CLASSES.map(c => [c, 0]));
}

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

// one side of the blocked run across axis heading a, a cell at a time: 'gap' (open across, and the step along a open
// from there), 'closed' (a wall across first) or 'long' (still blocked after SIDE cells)
function side(x, y, a, d) {
  for (let k = 1; k <= SIDE; k++) {
    const qx = x + d[0] * WC * k, qy = y + d[1] * WC * k;
    if (!walk.ok(qx, qy)) return 'closed';
    if (walk.ok(qx + a[0] * ST, qy + a[1] * ST)) return 'gap';
  }
  return 'long';
}

// the two sides of the blocked run across axis heading a, or ['open'] when the step along a is not blocked at all
function sides(x, y, a) {
  if (walk.ok(x + a[0] * ST, y + a[1] * ST)) return ['open'];
  return [side(x, y, a, [-a[1], a[0]]), side(x, y, a, [a[1], -a[0]])];
}

// the class of a runner standing still at (x, y) with arrows (dx, dy)
function standingClass(x, y, dx, dy) {
  if (dx && dy) {
    const sx = sides(x, y, [dx, 0]), sy = sides(x, y, [0, dy]);
    if (sx[0] === 'open' || sy[0] === 'open') return 'small';
    return [...sx, ...sy].every(s => s === 'long') ? 'long wall' : 'pocket';
  }
  const s = sides(x, y, [dx, dy]);
  if (s.includes('gap')) return 'small';
  if (s.includes('closed')) return 'pocket';
  return 'long wall';
}

// the wall piece (8-connected blocked walk cells, off the map counting as wall) holding cell (i, j) fits in BLOCK x BLOCK
function smallPiece(i, j) {
  const open = (a, b) => walk.ok((a + 0.5) * WC, (b + 0.5) * WC);
  const inMap = (a, b) => a >= 0 && a < NWC && b >= 0 && b < NWC;
  if (!inMap(i, j) || open(i, j)) return false;
  const seen = new Set([i * NWC + j]), queue = [[i, j]];
  let i0 = i, i1 = i, j0 = j, j1 = j;
  while (queue.length) {
    const [a, b] = queue.shift();
    for (let da = -1; da <= 1; da++) for (let db = -1; db <= 1; db++) {
      const na = a + da, nb = b + db;
      if (seen.has(na * NWC + nb) || (inMap(na, nb) && open(na, nb))) continue;
      if (!inMap(na, nb)) return false;
      i0 = Math.min(i0, na); i1 = Math.max(i1, na); j0 = Math.min(j0, nb); j1 = Math.max(j1, nb);
      if (i1 - i0 >= BLOCK || j1 - j0 >= BLOCK) return false;
      seen.add(na * NWC + nb); queue.push([na, nb]);
    }
  }
  return true;
}

// the light at (x, y) holding (dx, dy) is up against a small block: the blocked step ahead (or, for a diagonal, either
// blocked axis step) lands in a wall piece of at most BLOCK x BLOCK cells
function atSmallBlock(x, y, dx, dy) {
  const n = Math.hypot(dx, dy);
  const steps = dx && dy ? [[dx / n, dy / n], [dx, 0], [0, dy]] : [[dx, dy]];
  return steps.some(([ux, uy]) => {
    const px = x + ux * ST, py = y + uy * ST;
    return !walk.ok(px, py) && smallPiece(Math.floor(px / WC), Math.floor(py / WC));
  });
}

// the first WINDOW_S window of the hold in which the light got nowhere (under one walk cell from where it was: standing,
// or stepping into a corner and back out on the spot, which a fan sees as stuck) against a small block, as
// { cls, x, y, trail }, or null
function smallStop(trail, dx, dy) {
  const win = Math.round(WINDOW_S * FPS);
  for (let f = win; f <= HOLD_S * FPS; f++) {
    const [x, y] = trail[f], [ox, oy] = trail[f - win];
    if (Math.hypot(x - ox, y - oy) >= WC) continue;
    if (atSmallBlock(x, y, dx, dy)) return { cls: 'small block', x, y, trail: trail.slice(f - win, f + 1) };
  }
  return null;
}

// 'dither' or 'slow' for a window with at least one cell of motion in it, else null (the runner stood still)
function motionClass(net, motion) {
  if (motion < WC) return null;
  return net < motion / 2 ? 'dither' : 'slow';
}

// where the runner is on each frame of holding (dx, dy) from (x, y) for HOLD_S + ESCAPE_S seconds, and how far it has
// moved in all by then; field: the level's goalField() (null: the rule before Task 18)
function hold(x, y, dx, dy, field) {
  const trail = [[x, y]], moved = [0];
  let was = [0, 0];
  for (let f = 1; f <= (HOLD_S + ESCAPE_S) * FPS; f++) {
    const [px, py] = [x, y];
    [x, y, was] = slide(walk, x, y, dx, dy, was, field);
    trail.push([x, y]); moved.push(moved[f - 1] + Math.hypot(x - px, y - py));
  }
  return { trail, moved };
}

// whether the runner gets ESCAPE cells away from where it is on frame f within ESCAPE_S seconds
function escapes(trail, f) {
  const [x, y] = trail[f];
  return trail.slice(f + 1, f + 1 + ESCAPE_S * FPS).some(([px, py]) => Math.hypot(px - x, py - y) >= ESCAPE * WC);
}

// the wedge, the detour, the long-wall stop and the small-block stop (each { cls, x, y, trail } where it was found, or
// null) of holding (dx, dy) from (x, y) with the level's goalField() (or null)
function wedgeOf(x0, y0, dx, dy, field) {
  const n = Math.hypot(dx, dy), h = [dx / n, dy / n], win = Math.round(WINDOW_S * FPS);
  const { trail, moved } = hold(x0, y0, dx, dy, field);
  const small = smallStop(trail, dx, dy);
  let detour = null, wall = null;
  for (let f = win; f <= HOLD_S * FPS; f++) {
    const [x, y] = trail[f], [ox, oy] = trail[f - win];
    const net = Math.hypot(x - ox, y - oy), motion = moved[f] - moved[f - win];
    if (net >= WC) continue;
    const at = { x, y, trail: trail.slice(f - win, f + 1) };
    if (!floorAhead(x, y, h)) {
      if (!wall && motion < WC && !escapes(trail, f) && standingClass(x, y, dx, dy) === 'long wall') wall = { cls: 'long wall', ...at };
      continue;
    }
    const found = { cls: motionClass(net, motion) ?? standingClass(x, y, dx, dy), ...at };
    if (!escapes(trail, f)) return { wedge: found, detour, wall, small };
    detour ??= { ...found, cls: 'detour' };
  }
  return { wedge: null, detour, wall, small };
}

// a (2 VIEW + 1)-cell square of walk.bin around the runner, north up: # wall, . floor, + the window's trail, @ the runner
function ascii(w) {
  const i0 = Math.floor(w.x / WC), j0 = Math.floor(w.y / WC);
  const trail = new Set(w.trail.map(([x, y]) => Math.floor(x / WC) * NWC + Math.floor(y / WC)));
  const rows = [];
  for (let j = j0 + VIEW; j >= j0 - VIEW; j--) {
    let row = '';
    for (let i = i0 - VIEW; i <= i0 + VIEW; i++) {
      if (i === i0 && j === j0) row += '@';
      else if (!walk.ok((i + 0.5) * WC, (j + 0.5) * WC)) row += '#';
      else row += trail.has(i * NWC + j) ? '+' : '.';
    }
    rows.push('    ' + row);
  }
  return rows.join('\n');
}

const ARROW = { '1,0': 'right', '1,1': 'up+right', '0,1': 'up', '-1,1': 'up+left', '-1,0': 'left', '-1,-1': 'down+left', '0,-1': 'down', '1,-1': 'down+right' };
const SHOWN = ['small block', 'long wall', ...CLASSES, 'detour'];
const levels = {}, total = counts(), shown = Object.fromEntries(SHOWN.map(c => [c, []]));
let holds = 0, windows = 0, wedges = 0, detours = 0, longWall = 0, longWallBefore = 0, smallBlocks = 0;
for (const { id } of index.levels) {
  const L = JSON.parse(fs.readFileSync(path.join(dir, 'levels', `${id}.json`), 'utf8'));
  const pts = samples(L), c = counts(), field = goalField(walk, L.goal);
  let d = 0, win = 0, lw = 0, lwBefore = 0, sb = 0;
  for (const [x, y] of pts) {
    for (const [dx, dy] of HEADINGS) {
      if (wedgeOf(x, y, dx, dy, null).wall) lwBefore++;
      const { wedge, detour, wall, small } = wedgeOf(x, y, dx, dy, field);
      for (const w of [wedge, detour, wall, small]) {
        if (w && shown[w.cls].length < examples) shown[w.cls].push({ id, from: [x, y], heading: ARROW[`${dx},${dy}`], ...w });
      }
      if (wedge || detour) win++;
      if (detour) d++;
      if (wall) lw++;
      if (small) sb++;
      if (wedge) c[wedge.cls]++;
    }
  }
  const n = pts.length * HEADINGS.length, sum = CLASSES.reduce((s, k) => s + c[k], 0);
  levels[id] = { points: pts.length, holds: n, windows: win, wedges: sum, detours: d, longWall: lw, longWallBefore: lwBefore, smallBlocks: sb, classes: c };
  for (const k of CLASSES) total[k] += c[k];
  holds += n; windows += win; wedges += sum; detours += d; longWall += lw; longWallBefore += lwBefore; smallBlocks += sb;
  if (!json) console.log(`${id.padEnd(40)} ${line(n, win, sum, lwBefore, lw, sb, c, d)}`);
}

function line(n, win, sum, lwBefore, lw, sb, c, d) {
  return `holds ${String(n).padStart(6)}  windows ${String(win).padStart(5)}  long wall ${String(lwBefore).padStart(5)} -> ${String(lw).padStart(5)}  small blocks ${String(sb).padStart(4)}  wedges ${String(sum).padStart(4)}: ` +
    `${CLASSES.map(k => `${k} ${c[k]}`).join('  ')}  (detours ${d})`;
}
if (json) {
  console.log(JSON.stringify({ levels, holds, windows, wedges, detours, longWall, longWallBefore, smallBlocks, classes: total }));
} else {
  console.log(`${'total'.padEnd(40)} ${line(holds, windows, wedges, longWallBefore, longWall, smallBlocks, total, detours)}`);
  for (const k of SHOWN) {
    for (const e of shown[k]) {
      console.log(`\n[${k}] ${e.id}  at (${e.x.toFixed(1)}, ${e.y.toFixed(1)})  holding ${e.heading} from (${e.from[0]}, ${e.from[1]})`);
      console.log(ascii(e));
    }
  }
}
