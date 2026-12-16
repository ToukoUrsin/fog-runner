// Task 34: no catch from off the screen. engine.ts closingSights() lists every sight that can reach the light within
// MARK_AHEAD s; guide.ts puts a chevron on the screen's edge for one whose dot is off the screen and widens the play
// camera to keep the nearest one in frame. Made-up levels, no GRID data.
import { describe, it, expect } from 'vitest';
import { closingSights, Run, Walk, RC, RT, SPEED, FPS, NWC, MARK_AHEAD, LevelData, PlayerData, TowerData } from '../web/src/engine';
import { sightMark, sightTarget, widenFor, followCam, layMarks, markBox, closingWord, clearOfHud, markGap, SightMark, ARROW_BOX, MARK_MIN, MARK_MAX, WIDEN_MAX, FOLLOW_SPAN } from '../web/src/guide';
import { overlaps } from '../web/src/labels';
import { toScreen, W, H } from '../web/src/render';
import { random } from '../scripts/bots';

function enemy(name: string, samples: [number, number, number][], alive: [number, boolean][] = []): PlayerData {
  return { name, team: 'enemy', fan: false, samples, alive };
}
function level(players: PlayerData[], towers: TowerData[] = []): LevelData {
  return { id: 'test', start: [7500, 7500], goal: [14000, 14000], dur: 20, players, towers, events: [], fan_path: [], oracle_path: null, stats: {} } as unknown as LevelData;
}
const still = (name: string, x: number, y: number) => enemy(name, [[0, x, y], [60, x, y]]);
const open = new Walk(new Uint8Array(NWC * NWC).fill(1));

describe('closingSights()', () => {
  it('lists a still sight the light could walk into within MARK_AHEAD s, and none farther', () => {
    const near = RC + SPEED * (MARK_AHEAD - 0.5), far = RC + SPEED * (MARK_AHEAD + 0.5);
    const [a] = closingSights(level([still('A', 5000, 5000)]), 0, 5000 + near, 5000);
    expect(a).toMatchObject({ name: 'A', at: [5000, 5000], r: RC });
    expect(a.reachIn).toBeCloseTo(MARK_AHEAD - 0.5, 1);
    expect(closingSights(level([still('A', 5000, 5000)]), 0, 5000 + far, 5000)).toEqual([]);
  });

  it('lists a sight that walks onto a light standing still, soonest first, towers included', () => {
    const walker = enemy('B', [[0, 2000, 5000], [10, 8000, 5000]]);   // 600 units a second toward the light
    const tower: TowerData = { x: 5000, y: 5000 - RT - 100, team: 'enemy', falls: null };
    const list = closingSights(level([walker], [tower]), 0, 5000, 5000);
    expect(list.map(c => c.name)).toEqual(['tower', 'B']);
    expect(list[0]).toMatchObject({ at: [tower.x, tower.y], r: RT });
    expect(list[0].reachIn).toBeCloseTo(100 / SPEED, 6);
  });

  it('leaves out dead enemies, allies and fallen towers', () => {
    const ally: PlayerData = { ...still('Ally', 5000, 5000), team: 'ally' };
    const dead = enemy('Dead', [[0, 5000, 5000], [60, 5000, 5000]], [[0, false]]);
    const towers: TowerData[] = [{ x: 5000, y: 5000, team: 'enemy', falls: 1 }];
    expect(closingSights(level([ally, dead], towers), 2, 5000, 5000)).toEqual([]);
  });

  it('lists an enemy dead now that is back on the light within MARK_AHEAD s, where it is back', () => {
    const back = enemy('Back', [[0, 5000, 5000], [60, 5000, 5000]], [[0, false], [1, true]]);
    const [a] = closingSights(level([back]), 0.5, 5000, 5000);
    expect(a).toMatchObject({ name: 'Back', at: [5000, 5000] });
    expect(a.reachIn).toBeCloseTo(0.5, 1);
  });

  it('names every catcher for the MARK_AHEAD s before the catch, however the light moves', () => {
    // enemies walking across the middle of an open map, the light walking a random path among them
    const L = level([
      enemy('A', [[0, 3000, 6000], [20, 12000, 9000]]), enemy('B', [[0, 12000, 6000], [20, 3000, 8000]]),
      enemy('C', [[0, 7500, 2000], [20, 7500, 13000]]),
    ], [{ x: 9500, y: 9500, team: 'enemy', falls: null }]);
    let catches = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const rand = random(seed), r = new Run(L, open), named: string[][] = [];
      let h = [0, 0];
      while (!r.outcome) {
        named.push(closingSights(L, r.t, r.x, r.y).map(c => c.name));
        if (r.frame % 10 === 0) h = [Math.round(rand() * 2 - 1), Math.round(rand() * 2 - 1)];
        r.step(h[0], h[1]);
      }
      if (r.outcome.kind !== 'caught') continue;
      catches++;
      const by = r.outcome.by;
      const before = named.slice(-Math.round(MARK_AHEAD * FPS));
      before.forEach((n, i) => expect(n, `seed ${seed}: ${by} listed ${before.length - i} frames before the catch`).toContain(by));
    }
    expect(catches).toBeGreaterThan(5);
  });
});

describe('the edge chevron', () => {
  it('is there only while the dot is off the screen, on ARROW_BOX\'s edge, pointing at it', () => {
    expect(sightMark([W / 2, H / 2], 'A', 1)).toBeNull();
    const m = sightMark([W + 400, H / 2], 'QUAD', 1)!;
    expect(m.name).toBe('QUAD');
    expect(m.x).toBeCloseTo(ARROW_BOX[2], 6);
    expect(m.angle).toBeCloseTo(Math.atan2(H / 2 - (ARROW_BOX[1] + ARROW_BOX[3]) / 2, W + 400 - (ARROW_BOX[0] + ARROW_BOX[2]) / 2), 6);
  });

  // Task 59.1: "Quid's red dot covered the TIME digits": the HUD draws over the map, and a dot under it is marked
  it('marks a dot on the screen hidden under a HUD part, on the box\'s edge, pointing at the dot', () => {
    const box = clearOfHud(ARROW_BOX, [[W - 330, 26, W - 28, 184]], markGap(1));
    expect(sightMark([W - 200, 100], 'QUID', 1, box)).toBeNull();
    const m = sightMark([W - 200, 100], 'QUID', 1, box, true)!;
    const [x0, y0, x1, y1] = box, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    expect(m.x === x0 || m.x === x1 || Math.abs(m.y - y0) < 1e-6 || Math.abs(m.y - y1) < 1e-6).toBe(true);
    expect(m.angle).toBeCloseTo(Math.atan2(100 - cy, W - 200 - cx), 6);
  });

  it('runs on a box kept markGap clear of every HUD part, at every HUD scale', () => {
    const overlaps = (a: number[], b: number[]) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];
    for (const k of [1, 1.5, 2.2]) {
      const hud: [number, number, number, number][] = [[28, 26, 28 + 640 * k, 26 + 150 * k], [W - 330 * k, 26, W - 28, 26 + 158 * k],
        [W / 2 - 380 * k, H - 66 * k, W / 2 + 380 * k, H - 16], [40, H - 420 * k, 40 + 266 * k, H - 20]];
      const box = clearOfHud(ARROW_BOX, hud, markGap(k)), g = markGap(k);
      for (const h of hud) expect(overlaps(box, [h[0] - g, h[1] - g, h[2] + g, h[3] + g]), `k ${k}: ${h}`).toBe(false);
      expect(box[0] < W / 2 && box[2] > W / 2 && box[1] < H / 2 && box[3] > H / 2, `k ${k}: the screen's centre inside`).toBe(true);
    }
  });

  it('keeps the box as it is with no HUD part near it', () => {
    expect(clearOfHud(ARROW_BOX, [], 50)).toEqual(ARROW_BOX);
    expect(clearOfHud(ARROW_BOX, [[0, 0, 10, 10]], 50)).toEqual(ARROW_BOX);
  });

  it('grows from MARK_MIN to MARK_MAX as the sight closes in', () => {
    const size = (s: number) => sightMark([-300, H / 2], 'A', s)!.size;
    expect(size(MARK_AHEAD)).toBeCloseTo(MARK_MIN, 6);
    expect(size(0)).toBeCloseTo(MARK_MAX, 6);
    expect(size(1)).toBeGreaterThan(size(2));
  });
});

// Task 56.2: "BVOY, CONTRACTZ and FUDGE stacked into an unreadable blob" (1280x720). Marks that would overlap merge
// into one, "3 CLOSING", where the closest is. A name about 0.6 of its height wide a letter, as the UI font draws it.
describe('the edge chevrons laid out', () => {
  const width = (k: number) => (s: string) => s.length * 18 * k;
  const mark = (x: number, y: number, name: string, reachIn: number) => sightMark([x, y], name, reachIn)!;
  const apart = (laid: SightMark[], k: number) => laid.every((a, i) => laid.every((b, j) => j <= i
    || !overlaps(markBox(a, k, width(k)(a.name)), markBox(b, k, width(k)(b.name)))));

  it('merges three stacked on one edge into one "3 CLOSING" where the closest is, at every HUD scale', () => {
    for (const k of [1, 1.5, 2.2]) {
      const marks = [mark(-500, 560, 'BVOY', 2), mark(-600, 600, 'CONTRACTZ', 0.5), mark(-450, 520, 'FUDGE', 1.5)];
      const laid = layMarks(marks, k, width(k));
      expect(laid, `k ${k}`).toHaveLength(1);
      expect(laid[0].name).toBe(closingWord(3));
      expect(laid[0].name).toBe('3 CLOSING');
      expect([...laid[0].names].sort()).toEqual(['BVOY', 'CONTRACTZ', 'FUDGE']);
      expect([laid[0].x, laid[0].y, laid[0].size]).toEqual([marks[1].x, marks[1].y, marks[1].size]);
    }
  });

  it('keeps marks that do not touch as they are', () => {
    const marks = [mark(-500, H / 2, 'A', 1), mark(W + 500, H / 2, 'B', 1), mark(W / 2, -500, 'C', 2)];
    const laid = layMarks(marks, 1, width(1));
    expect(laid.map(m => m.name).sort()).toEqual(['A', 'B', 'C']);
    expect(laid.every(m => m.names.length === 1)).toBe(true);
  });

  it('never leaves two overlapping, and loses no player, for any marks around the screen', () => {
    const rand = random(56);
    const names = ['BVOY', 'CONTRACTZ', 'FUDGE', 'LOKI', 'PALAFOX', 'TOWER', 'TOWER'];
    for (let n = 0; n < 300; n++) {
      const k = 1 + rand() * 1.5;
      const marks = names.slice(0, 1 + Math.floor(rand() * names.length)).map(s => {
        const a = rand() * 2 * Math.PI, d = 1200 + rand() * 600;
        return mark(W / 2 + d * Math.cos(a), H / 2 + d * Math.sin(a), s, rand() * MARK_AHEAD);
      });
      const laid = layMarks(marks, k, width(k));
      expect(apart(laid, k), `case ${n}`).toBe(true);
      expect(laid.flatMap(m => m.names).sort()).toEqual(marks.map(m => m.name).sort());
      for (const m of laid) expect(m.name).toBe(m.names.length > 1 ? closingWord(m.names.length) : m.names[0]);
    }
  });
});

describe('the widening play camera', () => {
  const runner: [number, number] = [7000, 7000];

  it('aims SIGHT_DEPTH into the dome on the runner\'s side, and at nothing once the runner is inside', () => {
    const p = sightTarget(runner, [7000 + RC + 1000, 7000])!;
    expect(p[0]).toBeCloseTo(7000 + 1500, 6); expect(p[1]).toBeCloseTo(7000, 6);
    expect(sightTarget(runner, [7000 + RC - 10, 7000])).toBeNull();
    expect(sightTarget(runner, [7000, 7000 + RT + 200], RT)![1]).toBeCloseTo(7700, 6);
  });

  it('keeps the span when the point shows, widens to show it, and never past WIDEN_MAX', () => {
    expect(widenFor(runner, null, FOLLOW_SPAN)).toBe(FOLLOW_SPAN);
    expect(widenFor(runner, [7100, 7100], FOLLOW_SPAN)).toBe(FOLLOW_SPAN);
    const p: [number, number] = [7000, 7000 + FOLLOW_SPAN * 0.55];
    const span = widenFor(runner, p, FOLLOW_SPAN);
    expect(span).toBeGreaterThan(FOLLOW_SPAN);
    const [, sy] = toScreen(followCam(runner[0], runner[1], span), ...p);
    expect(sy).toBeGreaterThanOrEqual(0); expect(sy).toBeLessThanOrEqual(H);
    expect(widenFor(runner, [7000, 7000 + 10 * FOLLOW_SPAN], FOLLOW_SPAN)).toBeCloseTo(FOLLOW_SPAN * WIDEN_MAX, 6);
  });
});
