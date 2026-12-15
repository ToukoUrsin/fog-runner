// Every shipped level is winnable in the real game engine: the oracle's winning moves, found offline by
// pipeline/lib.py, are replayed here as arrow-key presses through web/src/engine.ts.
// The wall and scoring rules are checked on tiny made-up rooms, so they run without level data.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { Run, Walk, Track, RC, NWC, LevelData, PlayerData, goalField, fieldAt, downhill, wayPath, PROGRESS_POINTS, ROUTE_NEAR, NEAR, NEAR_POINTS, NEAR_MAX } from '../web/src/engine';

const DATA = path.join(__dirname, '..', 'web', 'public', 'data');
const hasData = fs.existsSync(path.join(DATA, 'index.json')) && fs.existsSync(path.join(DATA, 'walk.bin'));
const index = hasData ? JSON.parse(fs.readFileSync(path.join(DATA, 'index.json'), 'utf8')) : { levels: [] };
const walk = hasData ? new Walk(new Uint8Array(fs.readFileSync(path.join(DATA, 'walk.bin')))) : new Walk(new Uint8Array(NWC * NWC));
const load = (id: string): LevelData => JSON.parse(fs.readFileSync(path.join(DATA, 'levels', id + '.json'), 'utf8'));

describe('levels', () => {
  if (!hasData) it.skip('needs the GRID-derived level data in web/public/data (pipeline/run_data.sh)', () => {});
  it.skipIf(!hasData)('ships at least one level per tier', () => {
    for (const t of [1, 2, 3]) expect(index.levels.filter((l: any) => l.tier === t).length).toBeGreaterThan(0);
  });
  const all = [...index.levels, ...(index.featured ? [{ id: index.featured, tier: 0 }] : [])];
  for (const l of all) {
    it(`${l.id} (tier ${l.tier}) is beaten by replaying the oracle's moves`, () => {
      const L = load(l.id);
      expect(L.oracle_path, 'oracle path').toBeTruthy();
      const r = new Run(L, walk);
      for (const [dx, dy] of L.oracle_path as unknown as [number, number][]) {
        for (let k = 0; k < 7 && !r.outcome; k++) r.step(dx, dy);
        if (r.outcome) break;
      }
      // after the planned moves the light sits inside the goal ring
      if (!r.outcome) r.step(0, 0);
      expect(r.outcome?.kind).toBe('reached');
      expect(r.score()).toBeGreaterThanOrEqual(1000);
    });
    it(`${l.id}: standing still at the start is not a win`, () => {
      const r = new Run(load(l.id), walk);
      while (!r.outcome) r.step(0, 0);
      expect(r.outcome.kind).not.toBe('reached');
    });
  }
});

describe('engine rules', () => {
  const L = hasData ? load(index.levels[0].id) : null;
  it('a too-fast jump in the data blinks instead of gliding', () => {
    const tr = new Track({ name: 'x', team: 'enemy', fan: false, samples: [[0, 0, 0], [1, 5000, 0]], alive: [] });
    const [x] = tr.at(0.5);
    expect(x).toBe(0);
    expect(tr.at(1)[0]).toBe(5000);
  });
  it('a normal walk glides', () => {
    const tr = new Track({ name: 'x', team: 'enemy', fan: false, samples: [[0, 0, 0], [2, 600, 0]], alive: [] });
    expect(tr.at(1)[0]).toBeCloseTo(300);
  });
  it.skipIf(!hasData)('an enemy sees the light inside its sight radius only', () => {
    const r = new Run(L!, walk);
    const e = r.enemies.find(e => e.tr.isAlive(0) && !Number.isNaN(e.tr.at(0)[0]))!;
    const [ex, ey] = e.tr.at(0);
    expect(r.seenBy(ex + RC - 5, ey, 0)).not.toBeNull();
    const far = r.seenBy(ex + RC + 5, ey, 0);
    if (far) expect(far).not.toBe(e.name);
  });
  it.skipIf(!hasData)('the light cannot leave the walkable map', () => {
    const r = new Run(L!, walk);
    for (let i = 0; i < 30 * 60 && !r.outcome; i++) r.step(-1, -1);
    expect(walk.ok(r.x, r.y)).toBe(true);
  });
});

// a room of walk cells x, y 2000..8000 (cell i, j = 20..79), cut by `open`
function room(open: (i: number, j: number) => boolean = () => true): Walk {
  const m = new Uint8Array(NWC * NWC);
  for (let i = 20; i < 80; i++) for (let j = 20; j < 80; j++) if (open(i, j)) m[i * NWC + j] = 1;
  return new Walk(m);
}
function level(start: [number, number], goal: [number, number], dur: number): LevelData {
  return { id: 'test', start, goal, dur, players: [], towers: [], events: [], fan_path: [], oracle_path: null, stats: {} } as unknown as LevelData;
}
function hold(r: Run, dx: number, dy: number, frames: number) { for (let i = 0; i < frames && !r.outcome; i++) r.step(dx, dy); }

describe('walls', () => {
  const slanted = room((i, j) => j >= i - 30);       // the floor ends along a 45° staircase: y = x - 3000
  const flat = room(i => i < 61);                    // a straight wall at x = 6100

  it('one arrow into a 45° wall slides along it instead of stopping dead', () => {
    const r = new Run(level([5000, 3000], [7500, 7500], 60), slanted);
    hold(r, 1, 0, 120);                             // the wall is reached after about 96 frames
    expect(r.x).toBeGreaterThan(6100);
    expect(r.y).toBeGreaterThan(3100);              // turned up along the wall, the side with open floor
    expect(slanted.ok(r.x, r.y)).toBe(true);
    const at = [r.x, r.y];
    hold(r, 1, 0, 30);
    expect(Math.hypot(r.x - at[0], r.y - at[1])).toBeGreaterThan(150);   // and keeps going
  });

  it('turns toward the open side when the wall slants the other way', () => {
    const r = new Run(level([5000, 3000], [7500, 7500], 60), room((i, j) => i + j <= 90));
    hold(r, 1, 0, 120);
    expect(r.x).toBeGreaterThan(6100);
    expect(r.y).toBeLessThan(2950);                 // turned down this time
  });

  it('moves exactly as pipeline/lib.py move() does (same rule for the bots and the oracle)', () => {
    // reference positions printed by lib.move on the same room, start and arrow (pipeline/tests/test_move.py checks the same numbers)
    const r = new Run(level([5000, 3000], [7500, 7500], 60), slanted);
    hold(r, 1, 0, 120);
    expect(r.x).toBeCloseTo(6192.631727983645, 6); expect(r.y).toBeCloseTo(3192.1317279836453, 6);
    hold(r, 1, 0, 280);
    expect(r.x).toBeCloseTo(7883.371103705607, 6); expect(r.y).toBeCloseTo(4802.371103705612, 6);
  });

  it('a flat wall hit head on, pushing away from the goal, still stops the light', () => {
    const r = new Run(level([5000, 3000], [2500, 3000], 60), flat);   // neither side of the wall leads nearer the goal
    hold(r, 1, 0, 200);
    expect(r.x).toBeCloseTo(6092.5, 6);
    expect(r.y).toBe(3000);
  });
});

// pipeline/tests/test_move.py holds the same arrows into the same blobs, corner and wall through lib.move
describe('small blobs and corners never stick', () => {
  // blocked cells i0..i1 x j0..j1 (inclusive) inside the open room
  const blob = (i0: number, i1: number, j0: number, j1: number) => room((i, j) => !(i >= i0 && i <= i1 && j >= j0 && j <= j1));
  // frames until the light is past x (or -1), checking every frame that it is on open floor and moved at most one step
  function framesPast(w: Walk, start: [number, number], x: number, frames: number, [dx, dy] = [1, 0]) {
    const r = new Run(level(start, [7500, 7500], 60), w);
    for (let f = 1; f <= frames; f++) {
      const [px, py] = [r.x, r.y];
      r.step(dx, dy);
      expect(w.ok(r.x, r.y)).toBe(true);
      expect(Math.hypot(r.x - px, r.y - py)).toBeLessThanOrEqual(345 / 30 + 1e-9);
      if (r.x > x) return f;
    }
    return -1;
  }

  it('head on into a 1-cell blob: around it within 20 frames', () => {
    const w = blob(50, 50, 50, 50);                  // x, y 5000..5100
    const f = framesPast(w, [4995, 5050], 5000, 20); // dead centre: both sides equally open
    expect(f).toBeGreaterThan(0);
    expect(framesPast(w, [4995, 5050], 5100, 40)).toBeGreaterThan(0);
  });

  it('head on into a 2-cell blob: around it within 20 frames', () => {
    const w = blob(50, 51, 50, 51);                  // x, y 5000..5200
    expect(framesPast(w, [4995, 5100], 5000, 20)).toBeGreaterThan(0);
    expect(framesPast(w, [4995, 5100], 5200, 40)).toBeGreaterThan(0);
  });

  // frames an unblocked walk from x = a to past x = b takes; "past it within 30 frames" is 30 frames on top of that
  const straight = (a: number, b: number) => Math.floor((b - a) / (345 / 30)) + 1;

  it('head on into a 3-cell plus: around it within 30 extra frames', () => {
    const plus = room((i, j) => !((i >= 49 && i <= 51 && j === 50) || (i === 50 && j >= 49 && j <= 51)));   // x, y 4900..5200
    expect(framesPast(plus, [4895, 5050], 5200, straight(4895, 5200) + 30)).toBeGreaterThan(0);   // dead centre on the arm
    expect(framesPast(plus, [4895, 5080], 5200, straight(4895, 5200) + 30)).toBeGreaterThan(0);
  });

  // Task 22: a diagonal aimed at a plus's inner corner walked into it and back out (under one cell in 0.5 s, a fan sees
  // it stuck); now it bends along the axis part that gets past the block (pipeline/tests/test_move.py: the same case)
  it('up+right into the inner corner of a 3-cell plus: at least one cell further every 0.5 s', () => {
    const plus = room((i, j) => !((i >= 49 && i <= 51 && j === 50) || (i === 50 && j >= 49 && j <= 51)));
    for (const start of [[4700, 4740], [4800, 4840], [4850, 4900], [4600, 4650]] as [number, number][]) {
      const r = new Run(level(start, [7500, 7500], 60), plus), trail: [number, number][] = [start];
      for (let f = 0; f < 90; f++) { r.step(1, 1); expect(plus.ok(r.x, r.y)).toBe(true); trail.push([r.x, r.y]); }
      for (let f = 15; f < trail.length; f++) expect(Math.hypot(trail[f][0] - trail[f - 15][0], trail[f][1] - trail[f - 15][1]), `from ${start} at frame ${f}`).toBeGreaterThanOrEqual(100);
    }
    const r = new Run(level([4700, 4740], [7500, 7500], 60), plus);
    hold(r, 1, 1, 60);
    expect(r.x).toBeCloseTo(5258.637391362149, 6);
    expect(r.y).toBeCloseTo(5057.137391362149, 6);
  });

  it('head on into a 4-cell blob: around it within 30 extra frames, a tie never dithers', () => {
    const w = blob(50, 53, 48, 51);                  // x 5000..5400, y 4800..5200
    expect(framesPast(w, [4995, 5000], 5400, straight(4995, 5400) + 30)).toBeGreaterThan(0);
    expect(framesPast(w, [4995, 4850], 5400, straight(4995, 5400) + 30)).toBeGreaterThan(0);
  });

  it('up+right into a concave pocket slides out along the open axis', () => {
    // a pocket open to the south: inside x 4900..5200, y 5200..5500
    const pocket = room((i, j) => !((j === 55 && i >= 48 && i <= 52) || ((i === 48 || i === 52) && j >= 52 && j <= 55)));
    expect(framesPast(pocket, [5150, 5450], 5300, 80, [1, 1])).toBeGreaterThan(0);
  });

  it('right into a 3-cell-wide dead end backs out and goes over it, never dithering', () => {
    // a U open to the west: inside x 4800..5200, y 4900..5200
    const u = room((i, j) => !(((j === 48 || j === 52) && i >= 48 && i <= 52) || (i === 52 && j >= 48 && j <= 52)));
    expect(framesPast(u, [5150, 5050], 5300, 150)).toBeGreaterThan(0);
    expect(framesPast(u, [5150, 5150], 5300, 150)).toBeGreaterThan(0);
  });

  it('down+right into a concave corner moves along the open axis, then stops in the corner', () => {
    const w = room((i, j) => !(i === 50 && j >= 40 && j <= 60) && !(j === 40 && i >= 30 && i <= 50));   // inner corner at (5000, 4100)
    const r = new Run(level([4995, 4500], [2500, 7500], 60), w);
    hold(r, 1, -1, 20);
    expect(r.x).toBe(4995);
    expect(r.y).toBeCloseTo(4500 - 20 * 345 / 30, 6);
    hold(r, 1, -1, 60);
    expect(w.ok(r.x, r.y)).toBe(true);
    expect(r.x).toBe(4995);
    expect(r.y).toBeGreaterThanOrEqual(4100);
  });

  // The wall's cells 30..70 and the light's cell 50 are symmetric about y = 5050, so a goal ring centred on y = 5050
  // makes both ways round equally long (with the goal at y = 5000 the south way is a cell shorter, and the light rightly
  // goes down). The tie rule: last frame's side, else the left of the arrow (up for right).
  const equalWays = (across: [number, number]) => {
    const r = new Run(level([4995, 5000], [7500, 5050], 60), blob(50, 50, 30, 70));   // x 5000..5100, y 3000..7100
    r.arrows = [1, 0]; r.across = across;
    const dys: number[] = [];
    for (let f = 0; f < 150; f++) {
      const y = r.y;
      r.step(1, 0);
      expect(r.x).toBe(4995);                         // never through
      dys.push(r.y - y);
    }
    hold(r, 1, 0, 150);
    return { dys, r };
  };

  it('straight into a long wall at equal ways, no side yet: slides left of the arrow (up), never through, never back', () => {
    const { dys, r } = equalWays([0, 0]);
    for (const dy of dys) expect(dy).toBeCloseTo(345 / 30, 9);
    expect(r.x).toBeGreaterThan(5100); expect(r.y).toBeGreaterThan(7100);
  });

  it('straight into a long wall at equal ways, last frame down: keeps its side (down)', () => {
    const { dys, r } = equalWays([0, -1]);
    for (const dy of dys) expect(dy).toBeCloseTo(-345 / 30, 9);
    expect(r.x).toBeGreaterThan(5100); expect(r.y).toBeLessThan(3000);
  });
});

// Task 18: an arrow pushed head on into a wall too long to walk around slides along it toward the side whose walking
// distance to the goal falls (pipeline/tests/test_move.py holds the same arrows through lib.move with goal_field)
describe('a long wall slides toward the goal', () => {
  const blob = (i0: number, i1: number, j0: number, j1: number) => room((i, j) => !(i >= i0 && i <= i1 && j >= j0 && j <= j1));
  const ST = 345 / 30, TURN = ST * Math.SQRT1_2;

  it('with the goal to one side: slides toward it, gets round the wall and reaches the goal', () => {
    const w = blob(50, 50, 30, 70);                  // x 5000..5100, y 3000..7100
    const r = new Run(level([4995, 5000], [6000, 7300], 60), w);
    for (let f = 0; f < 300 && !r.outcome; f++) {
      const [px, py] = [r.x, r.y];
      r.step(1, 0);
      expect(w.ok(r.x, r.y)).toBe(true);
      expect(Math.hypot(r.x - px, r.y - py)).toBeLessThanOrEqual(ST + 1e-9);
      if (r.y < 7100) expect(r.x).toBe(4995);         // never through the wall
    }
    expect(r.outcome?.kind).toBe('reached');
  });

  it('with the goal straight behind: picks the shorter side, at the positions lib.move gives', () => {
    const w = blob(50, 50, 30, 60);                  // x 5000..5100, y 3000..6100: the north end is nearer
    const r = new Run(level([4995, 5000], [7000, 5000], 60), w);
    hold(r, 1, 0, 95);
    expect(r.x).toBe(4995); expect(r.y).toBeCloseTo(5000 + 95 * ST, 9);
    hold(r, 1, 0, 1);                                // round the wall's end by the 45° turn
    expect(r.x).toBeCloseTo(4995 + TURN, 9); expect(r.y).toBeCloseTo(6092.5 + TURN, 9);
    hold(r, 1, 0, 104);
    expect(r.x).toBeCloseTo(4995 + TURN + 104 * ST, 9); expect(r.y).toBeCloseTo(6092.5 + TURN, 9);
  });

  it('the other way round when the south end is nearer', () => {
    const r = new Run(level([4995, 4000], [7000, 4000], 60), blob(50, 50, 30, 60));
    hold(r, 1, 0, 60);
    expect(r.x).toBe(4995); expect(r.y).toBeLessThan(4000);
    hold(r, 1, 0, 90);
    expect(r.x).toBeGreaterThan(5100); expect(r.y).toBeLessThan(3000);
  });
});

// Task 43.1: an arrow pressed into the long flat top of a block, where the walking distance to the goal falls on neither
// side, slides toward the top's end nearer the goal instead of freezing (pipeline/tests/test_move.py checks the same
// rooms and positions through lib.move)
describe('a flat top slides toward its end nearer the goal', () => {
  const flatTop = () => room((i, j) => !(i >= 40 && i <= 60 && j <= 49));   // x 4000..6100, from the south wall up to y 5000

  it('Down off centre: west, the nearer end, round it and on down, at the positions lib.move gives', () => {
    const r = new Run(level([4700, 5300], [4500, 7000], 60), flatTop());
    hold(r, 0, -1, 30); expect([r.x, r.y]).toEqual([4654, 5001]);
    hold(r, 0, -1, 30); expect([r.x, r.y]).toEqual([4309, 5001]);
    hold(r, 0, -1, 30); expect(r.x).toBeCloseTo(3998.5, 9); expect(r.y).toBeCloseTo(4966.5, 9);
    hold(r, 0, -1, 150); expect(r.x).toBeCloseTo(3998.5, 9); expect(r.y).toBeCloseTo(3241.5, 9);
  });

  it('Down in the middle, both ends equally far: left of the arrow (east)', () => {
    const r = new Run(level([5050, 5300], [5050, 7000], 60), flatTop());
    hold(r, 0, -1, 60); expect([r.x, r.y]).toEqual([5441, 5001]);
    hold(r, 0, -1, 60); expect(r.x).toBeCloseTo(6104.631727983645, 9); expect(r.y).toBeCloseTo(4969.868272016355, 9);
    hold(r, 0, -1, 120); expect(r.x).toBeCloseTo(6104.631727983645, 9); expect(r.y).toBeCloseTo(3589.868272016355, 9);
  });
});

// Task 21: a diagonal held into a small block slides along it the way a single arrow does, by the axis part that gains
// more along the diagonal (pipeline/lib.py parts_by_gain is the same rule)
describe('diagonals slide', () => {
  it('down+left onto the corner of a block 2 cells wide goes over its short end, not down its long side', () => {
    const w = room((i, j) => !(i >= 51 && i <= 52 && j >= 40 && j <= 60));   // x 5100..5300, y 4000..6100
    const r = new Run(level([5305, 6105], [2500, 2500], 60), w);
    for (let f = 0; f < 60; f++) {
      const [px, py] = [r.x, r.y];
      r.step(-1, -1);
      expect(w.ok(r.x, r.y)).toBe(true);
      expect(Math.hypot(r.x - px, r.y - py)).toBeLessThanOrEqual(345 / 30 + 1e-9);
    }
    expect(r.x).toBeLessThan(5100);                  // past the block's west side
    expect(r.y).toBeLessThan(6000);                  // and on down the diagonal
  });

  // the chase gate (Task 23) no longer ships this level, so its file is read directly, from the game's data or the pipeline's
  const reported = '2825047-g5-2604-thanatos-pit';
  const reportedFile = [path.join(DATA, 'levels'), path.join(__dirname, '..', 'pipeline', 'out', 'levels')]
    .map(dir => path.join(dir, reported + '.json')).find(f => fs.existsSync(f));
  if (!hasData || !reportedFile) it.skip(`the reported case needs walk.bin and ${reported}.json in web/public/data or pipeline/out (pipeline/run_data.sh)`, () => {});
  else it('the reported case: Thanatos at 26:04, Down+Left held from the start moves at least 300 units in 3 s', () => {
    const r = new Run(JSON.parse(fs.readFileSync(reportedFile, 'utf8')), walk);
    let moved = 0;
    for (let f = 0; f < 90 && !r.outcome; f++) {
      const [px, py] = [r.x, r.y];
      r.step(-1, -1);
      moved += Math.hypot(r.x - px, r.y - py);
    }
    expect(moved).toBeGreaterThanOrEqual(300);
  });
});

describe('the walking distance to the goal', () => {
  it('is 10 a cell straight and 14 diagonally from the goal ring, 0 in it, Infinity in walls (pipeline/tests checks the same values)', () => {
    const w = room(), f = goalField(w, [5050, 5050]);
    expect(fieldAt(f, 5050, 5050)).toBe(0);
    expect(fieldAt(f, 5250, 5050)).toBe(0);        // cell 52: inside the ring
    expect(fieldAt(f, 5550, 5050)).toBe(30);       // cell 55: three cells out from cell 52
    expect(fieldAt(f, 5550, 5550)).toBe(42);       // three diagonals from cell (52, 52)
    expect(fieldAt(f, 1000, 1000)).toBe(Infinity);
    expect(goalField(w, [5050, 5050])).toBe(f);      // cached per walk mask and goal
  });

  it('goes round walls, never across a corner', () => {
    const w = room((i, j) => !(i === 50 && j <= 60)), f = goalField(w, [6050, 5050]);   // a wall from the south edge to y 6100
    expect(fieldAt(f, 4950, 5050)).toBeGreaterThan(fieldAt(f, 4950, 5150));   // north is nearer by walking
    expect(fieldAt(f, 4950, 6050)).toBe(fieldAt(f, 4950, 6150) + 10);       // round the end at (50, 61), not across its corner
  });

  // Task 47.7: the best of 5 builds for each goal, so one slow build on a loaded machine (51.8 ms) does not fail it
  it('is built in under 50 ms on a whole open map', () => {
    const open = () => new Walk(new Uint8Array(NWC * NWC).fill(1));
    goalField(open(), [7500, 7500]);                // warm up
    const buildMs = (goal: [number, number]) => {
      const t0 = performance.now();
      goalField(open(), goal);
      return performance.now() - t0;
    };
    for (const goal of [[300, 300], [7500, 7500], [14700, 14700]] as [number, number][]) {
      const best = Math.min(...Array.from({ length: 5 }, () => buildMs(goal)));
      expect(best, `best of 5 builds to ${goal}`).toBeLessThan(50);
    }
  });
});

describe('the way the ground goes', () => {
  it('runs straight at the goal over open floor', () => {
    const f = goalField(room(), [6000, 5000]);
    expect(downhill(f, 3000, 5000)).toEqual([3550, 5050]);   // five cells east, cell centre
  });

  it('turns round a wall between the runner and the goal, along the shorter side', () => {
    const w = room((i, j) => !(i === 50 && j >= 30 && j <= 60)), f = goalField(w, [6000, 5000]);
    const [x, y] = downhill(f, 4550, 5050)!;
    expect(x).toBeLessThan(5000); expect(y).toBeGreaterThan(5300);   // north, the nearer end, not east into the wall
    const way = wayPath(f, 4550, 5050);
    for (const [px, py] of way) expect(w.ok(px, py)).toBe(true);
    const [ex, ey] = way[way.length - 1];
    expect(Math.hypot(ex - 6000, ey - 5000)).toBeLessThan(300);       // and ends in the goal ring
  });

  it('is empty in the goal ring and where the goal cannot be walked to', () => {
    const f = goalField(room(), [6000, 5000]);
    expect(downhill(f, 6000, 5000)).toBeNull();
    expect(downhill(f, 1000, 1000)).toBeNull();
  });
});

describe('scoring', () => {
  const open = room();

  it('a level where the player never moved scores 0', () => {
    const still = new Run(level([3000, 5000], [7000, 5000], 4), open);
    hold(still, 0, 0, 1000);
    expect(still.outcome?.kind).toBe('time');
    expect(still.score()).toBe(0);
    const cornered = new Run(level([2005, 2005], [7000, 5000], 4), open);   // pressing into the corner moves nothing
    hold(cornered, -1, -1, 1000);
    expect([cornered.x, cornered.y]).toEqual([2005, 2005]);
    expect(cornered.score()).toBe(0);
  });

  it('time running out never scores more than the closest the player got', () => {
    const goal: [number, number] = [7000, 5000], d0 = 4000;
    const r = new Run(level([3000, 5000], goal, 6), open);
    let closest = d0;
    const track = () => { closest = Math.min(closest, Math.hypot(r.x - goal[0], r.y - goal[1])); };
    for (let i = 0; i < 90; i++) { r.step(1, 0); track(); }        // halfway in
    while (!r.outcome) { r.step(-1, 0); track(); }                  // then back out until the time is up
    expect(r.outcome.kind).toBe('time');
    expect(r.score()).toBeGreaterThan(0);
    expect(r.score()).toBeLessThanOrEqual(Math.round(PROGRESS_POINTS * (1 - closest / d0)));
    // walking away again earns nothing more than stopping at the closest point
    const stay = new Run(level([3000, 5000], goal, 6), open);
    hold(stay, 1, 0, 90); hold(stay, 0, 0, 1000);
    expect(r.score()).toBeLessThanOrEqual(stay.score());
    expect(stay.score()).toBeLessThan(1000);
  });

  // an enemy standing at (6500, 5000) sees the light from x > 6500 - RC
  const watched = (dur: number) => {
    const L = level([3000, 5000], [7000, 5000], dur);
    L.players = [{ name: 'Eye', team: 'enemy', fan: false, samples: [[0, 6500, 5000]], alive: [] }];
    return L;
  };

  it('a caught run scores its progress points', () => {
    const r = new Run(watched(60), open);
    hold(r, 1, 0, 1000);
    expect(r.outcome?.kind).toBe('caught');
    expect(r.progress()).toBeCloseTo((6500 - RC - 3000) / 4000, 2);
    expect(r.score()).toBe(Math.round(PROGRESS_POINTS * r.progress()));
  });

  it('unseen at the time limit pays its progress points and nothing for the time survived', () => {
    const r = new Run(level([3000, 5000], [7000, 5000], 6), open);
    hold(r, 1, 0, 80); hold(r, 0, 0, 1000);
    expect(r.outcome?.kind).toBe('time');
    expect(r.score()).toBe(Math.round(PROGRESS_POINTS * 920 / 4000));   // 80 frames of 11.5 units
  });

  // Task 41.2: "TIME'S UP after mostly standing still paid +316; being caught while going for the goal paid +7 to +197"
  it("TIME'S UP never scores more than being caught at the same spot", () => {
    const caught = new Run(watched(60), open);
    hold(caught, 1, 0, 1000);
    // the same moves with nobody watching, stopped where it was seen, then still until the time is up
    const stopped = new Run(level([3000, 5000], [7000, 5000], 60), open);
    hold(stopped, 1, 0, caught.frame); hold(stopped, 0, 0, 30 * 60);
    expect(stopped.outcome?.kind).toBe('time');
    expect([stopped.x, stopped.y]).toEqual([caught.x, caught.y]);
    expect(stopped.score()).toBeLessThanOrEqual(caught.score());
    // and hiding short of it pays less than going on until seen
    const short = new Run(level([3000, 5000], [7000, 5000], 60), open);
    hold(short, 1, 0, 60); hold(short, 0, 0, 30 * 60);
    expect(short.score()).toBeLessThan(caught.score());
  });

  // a route that goes the long way: 2012.5 units up, 4025 right, then 1725 down into the goal ring (7762.5 in all;
  // each oracle move is 7 frames of 11.5 units)
  const ROUTE_LEN = 7762.5;
  const detour = () => {
    const L = level([3000, 6000], [7000, 6000], 60);
    const moves = (n: number, d: [number, number]) => Array.from({ length: n }, () => d);
    L.oracle_path = [...moves(25, [0, -1]), ...moves(50, [1, 0]), ...moves(25, [0, 1])];
    return L;
  };

  it('progress is measured along the route the level shipped with', () => {
    const up = new Run(detour(), open);
    hold(up, 0, -1, 175); hold(up, 0, 0, 30 * 60);               // the route's first leg
    expect(up.progress()).toBeCloseTo(2012.5 / ROUTE_LEN, 3);
    const straight = new Run(detour(), open);
    hold(straight, 1, 0, 175); hold(straight, 0, 0, 30 * 60);   // as far straight at the goal, 2000 units off the route
    expect(straight.progress()).toBe(0);
    expect(straight.score()).toBeLessThan(up.score());
  });

  it('near the route counts, less the way back to it; farther than ROUTE_NEAR from it counts nothing', () => {
    const r = new Run(detour(), open);
    hold(r, 0, -1, 175); hold(r, 1, 0, 30); hold(r, 0, 1, 30);   // up the route, along it, then 345 units off it
    const along = (2012.5 + 345) / ROUTE_LEN;
    expect(r.progress()).toBeCloseTo(along, 3);                    // the best was on the route, before leaving it
    hold(r, 1, 0, 120);                                            // on, 345 off the route: within ROUTE_NEAR of it
    expect(r.progress()).toBeGreaterThan(along + 0.1);
    const off = new Run(detour(), open);
    hold(off, 1, 0, Math.ceil((ROUTE_NEAR + 50) / 11.5));
    expect(off.progress()).toBe(0);
  });
});

describe('near misses', () => {
  const open = room();
  // the light walks east along y = 5000 from x = 3000 (11.5 units a frame); an enemy standing at y = 5000 + RC + off
  // is passed off units outside its sight edge, closest at its x
  const stander = (name: string, x: number, off: number, alive: [number, boolean][] = []): PlayerData =>
    ({ name, team: 'enemy', fan: false, samples: [[0, x, 5000 + RC + off]], alive });
  const walkEast = (players: PlayerData[], goal: [number, number] = [7000, 5000], frames = 1000) => {
    const L = level([3000, 5000], goal, 60);
    L.players = players;
    const r = new Run(L, open);
    hold(r, 1, 0, frames);
    return r;
  };

  it('a pass within 60 units outside an enemy sight that stays unseen 0.5 s counts once and adds 25 points', () => {
    const r = walkEast([stander('Busio', 5000, 30)]);
    expect(r.outcome?.kind).toBe('reached');
    expect(r.nearMisses.map(n => n.name)).toEqual(['Busio']);
    const [n] = r.nearMisses;
    expect(n.t).toBeGreaterThan(4.5); expect(n.t).toBeLessThan(5.5);      // the pass, near x = 4730
    expect(r.score()).toBe(r.outcomePoints(r.outcome!) + NEAR_POINTS);
  });

  it('a pass farther out, or by a dead enemy, does not count', () => {
    expect(walkEast([stander('Far', 5000, NEAR + 10)]).nearMisses).toEqual([]);
    expect(walkEast([stander('Dead', 5000, 30, [[0, false]])]).nearMisses).toEqual([]);
  });

  it('a pass seen within the next 0.5 s does not count', () => {
    // Eye on the path sees the light from x 4850, eight frames after the pass by Busio begins (x 4732)
    const r = walkEast([stander('Busio', 5000, 30), { name: 'Eye', team: 'enemy', fan: false, samples: [[0, 6000, 5000]], alive: [] }]);
    expect(r.outcome?.kind).toBe('caught');
    expect(r.nearMisses).toEqual([]);
    expect(r.score()).toBe(Math.round(PROGRESS_POINTS * r.progress()));
  });

  it('a caught run keeps the near misses counted before it was seen', () => {
    const r = walkEast([stander('Busio', 4000, 30), { name: 'Eye', team: 'enemy', fan: false, samples: [[0, 7000, 5000]], alive: [] }]);
    expect(r.outcome?.kind).toBe('caught');
    expect(r.nearMisses.map(n => n.name)).toEqual(['Busio']);
    expect(r.score()).toBe(Math.round(PROGRESS_POINTS * r.progress()) + NEAR_POINTS);
  });

  it('each enemy counts once per level, however often it is passed', () => {
    const L = level([3000, 5000], [7500, 2500], 60);
    L.players = [stander('Busio', 4500, 30)];
    const r = new Run(L, open);
    for (const dx of [1, -1, 1]) hold(r, dx, 0, 200);       // past it, back, past it again
    expect(r.outcome).toBeNull();
    expect(r.nearMisses.length).toBe(1);
  });

  it('at most 5 per level', () => {
    const r = walkEast([3600, 4200, 4800, 5400, 6000, 6600, 7200].map((x, i) => stander(`E${i}`, x, 30)), [7800, 5000]);
    expect(r.outcome?.kind).toBe('reached');
    expect(r.nearMisses.map(n => n.name)).toEqual(['E0', 'E1', 'E2', 'E3', 'E4']);
    expect(r.score()).toBe(r.outcomePoints(r.outcome!) + NEAR_MAX * NEAR_POINTS);
  });

  it('a pass the level ends on, unseen, counts even before 0.5 s', () => {
    const r = walkEast([stander('Busio', 6900, 30)]);      // the goal ring is reached about 6 frames into the pass
    expect(r.outcome?.kind).toBe('reached');
    expect(r.nearMisses.map(n => n.name)).toEqual(['Busio']);
  });
});
