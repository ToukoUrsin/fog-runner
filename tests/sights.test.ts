// Task 34: no catch from off the screen. engine.ts closingSights() lists every sight that can reach the light within
// MARK_AHEAD s; guide.ts puts a chevron on the screen's edge for one whose dot is off the screen, and (Task 61.1) the
// booth camera frames every sight near the runner. Made-up levels, no GRID data.
import { describe, it, expect } from 'vitest';
import { closingSights, Run, Walk, RC, RT, SPEED, FPS, NWC, MAPN, MARK_AHEAD, LevelData, PlayerData, TowerData } from '../web/src/engine';
import { sightMark, boothFrame, easeCam, towardGoal, layMarks, markBox, closingWord, clearOfHud, markGap, SightMark, SightCircle, ARROW_BOX, MARK_MIN, MARK_MAX, SPAN_MIN, SPAN_MAX, FRAME_REACH, FRAME_PAD, GOAL_LEAD, RUNNER_KEEP, STILL, flatCam, followCam, framedSights, keepRunner } from '../web/src/guide';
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

// Task 61.1: "Enemies are mostly off-screen and shown only as edge arrows". The booth camera frames the runner, the
// goal's direction and every live enemy sight within FRAME_REACH, between a third and two thirds of the map's width.
describe('the booth play camera', () => {
  const runner: [number, number] = [7000, 7000], goal: [number, number] = [7000, 7000 + 5000];
  const onScreen = (c: { cx: number; cy: number; span: number }, p: [number, number], pad = 0) => {
    const [x, y] = toScreen(c, ...p), k = H / c.span * pad;
    return x >= k && x <= W - k && y >= k && y <= H - k;
  };

  it('stays at a third of the map with nothing near, the goal\'s direction in frame', () => {
    const c = boothFrame(runner, goal, []);
    expect(c.span).toBeCloseTo(SPAN_MIN, 6);
    expect(onScreen(c, runner)).toBe(true);
    expect(onScreen(c, towardGoal(runner, goal))).toBe(true);
    expect(towardGoal(runner, goal)).toEqual([7000, 7000 + GOAL_LEAD]);
    expect(towardGoal(runner, [7000, 7200])).toEqual([7000, 7200]);
  });

  it('zooms out to show every sight within FRAME_REACH, dot and padding inside the screen', () => {
    const sights: SightCircle[] = [[7000 + RC + 2000, 7000, RC], [7000, 7000 - RC - 1500, RC], [7000 - RT - 800, 7400, RT]];
    const c = boothFrame(runner, goal, sights);
    expect(c.span).toBeGreaterThan(SPAN_MIN);
    expect(c.span).toBeLessThanOrEqual(SPAN_MAX);
    for (const [x, y] of sights) expect(onScreen(c, [x, y], FRAME_PAD - 1), `${x},${y}`).toBe(true);
    expect(onScreen(c, runner)).toBe(true);
  });

  it('leaves out sights farther than FRAME_REACH', () => {
    const far: SightCircle = [7000 + RC + FRAME_REACH + 100, 7000, RC];
    expect(boothFrame(runner, goal, [far])).toEqual(boothFrame(runner, goal, []));
  });

  it('never passes two thirds of the map, and keeps the runner well inside the screen then', () => {
    const rand = random(61);
    for (let n = 0; n < 300; n++) {
      const r: [number, number] = [1000 + rand() * 13000, 1000 + rand() * 13000];
      const sights: SightCircle[] = Array.from({ length: Math.floor(rand() * 7) }, () => {
        const a = rand() * 2 * Math.PI, d = RC + rand() * (FRAME_REACH + 500);
        return [r[0] + d * Math.cos(a), r[1] + d * Math.sin(a), RC];
      });
      const c = boothFrame(r, [rand() * 15000, rand() * 15000], sights);
      expect(c.span).toBeGreaterThanOrEqual(SPAN_MIN - 1e-6); expect(c.span).toBeLessThanOrEqual(SPAN_MAX + 1e-6);
      const [x, y] = toScreen(c, ...r);
      expect(Math.abs(y - H / 2)).toBeLessThanOrEqual(H / 2 * RUNNER_KEEP + 1e-6);
      expect(Math.abs(x - W / 2)).toBeLessThanOrEqual(W / 2 * RUNNER_KEEP + 1e-6);
    }
  });

  it('eases to the frame without jumping or overshooting, at any frame rate', () => {
    const from = { cx: 7000, cy: 7000, span: SPAN_MIN }, to = { cx: 9000, cy: 6000, span: SPAN_MAX };
    for (const fps of [30, 60, 144]) {
      let m = { cam: from, vel: STILL }, last = from;
      for (let i = 0; i < fps * 3; i++) {
        m = easeCam(m, to, 1 / fps);
        // a critically damped spring peaks at CAM_SPRING / e of the distance a second: under twice the distance
        expect(Math.abs(m.cam.cx - last.cx), `${fps} fps`).toBeLessThan(2 * 2000 / fps);
        expect(m.cam.cx).toBeLessThanOrEqual(to.cx + 1e-6); expect(m.cam.cy).toBeGreaterThanOrEqual(to.cy - 1e-6);
        expect(m.cam.span).toBeLessThanOrEqual(to.span + 1e-6);
        last = m.cam;
      }
      expect(m.cam.cx).toBeCloseTo(to.cx, 0); expect(m.cam.span).toBeCloseTo(to.span, 0);
    }
  });

  // Task 63: "0 s into play: all-black columns" at 1280x720. Task 65.2: "At 1280x720 the play camera is very tight":
  // the camera as drawn (flatCam) stays on the map by moving its centre, never by zooming in, so it keeps the frame.
  const inMap = (c: { cx: number; cy: number; span: number }) => {
    const halfW = c.span / 2 * W / H, halfH = c.span / 2;
    return c.cx - halfW >= -1e-6 && c.cx + halfW <= MAPN + 1e-6 && c.cy - halfH >= -1e-6 && c.cy + halfH <= MAPN + 1e-6;
  };
  it('keeps the eased camera on the map at its own span, the runner on the screen', () => {
    const mid = { cx: 7500, cy: 7500, span: SPAN_MAX };
    expect(flatCam(mid, [7500, 7500], 0)).toEqual(mid);   // on the map already: unchanged
    const rand = random(63);
    for (let n = 0; n < 500; n++) {
      const c = { cx: rand() * MAPN, cy: rand() * MAPN, span: SPAN_MIN * (0.8 + rand() * 1.4) };
      const a = rand() * 2 * Math.PI, k = rand() * RUNNER_KEEP;
      const onMap = (v: number) => Math.max(0, Math.min(MAPN, v));   // the runner is always on the map
      const runner: [number, number] = [onMap(c.cx + Math.cos(a) * k * c.span / 2 * W / H), onMap(c.cy + Math.sin(a) * k * c.span / 2)];
      const f = flatCam(c, runner, 0);
      expect(inMap(f), `case ${n}`).toBe(true);
      const [x, y] = toScreen(f, ...runner);
      expect(x >= 0 && x <= W && y >= 0 && y <= H, `case ${n}: the runner on the screen`).toBe(true);
      expect(f.span, `case ${n}: never zoomed in`).toBeCloseTo(c.span, 6);
      if (inMap(c)) expect(f).toEqual(c);
    }
    // past the left edge at two thirds of the map: the same span, the centre moved in until the map's edge is the screen's
    const edge = flatCam({ cx: 4000, cy: 7500, span: SPAN_MAX }, [4000, 7500], 0);
    expect(edge.span).toBeCloseTo(SPAN_MAX, 6);
    expect(edge.cx).toBeCloseTo(SPAN_MAX / 2 * W / H, 6);
  });

  // Task 65.2: level 1 runs about 60 s up the right edge, sights coming into FRAME_REACH and leaving it. As main.ts
  // plays it at 1280x720 (hudK 1): the frame kept on the map (followCam) is the ease's target, the ease goes on from
  // its own aim, and flatCam draws it. The drawn camera never zooms in past the eased frame, and once the runner stops
  // it shows the frame: the runner and every framed sight.
  it('keeps the booth framing up the map\'s right edge, sights coming and going', () => {
    const x = MAPN - 600, sights = (y: number, t: number): SightCircle[] => [
      [x - 1800, y + 2600, RC], [x - 3000, y - 1500, RC], ...(Math.floor(t * 1.5) % 2 ? [[x - 3900, y + 900, RC] as SightCircle] : []),
    ];
    const target = (r: [number, number], t: number) => {
      const f = boothFrame(r, [x, MAPN - 900], sights(r[1], t));
      return followCam(f.cx, f.cy, f.span);
    };
    const fps = 60, STOP = 9000;   // every sight stays on the map
    let m = { cam: target([x, 2000], 0), vel: STILL };
    for (let i = 0; i < 60 * fps; i++) {
      const t = i / fps, r: [number, number] = [x, Math.min(STOP, 2000 + SPEED * t)];
      m = easeCam(m, target(r, t), 1 / fps);
      const drawn = flatCam(m.cam, r, 0);
      expect(inMap(drawn), `${t.toFixed(2)} s: on the map`).toBe(true);
      expect(drawn.span, `${t.toFixed(2)} s: never zoomed in`).toBeGreaterThanOrEqual(Math.min(m.cam.span, SPAN_MIN) - 1e-6);
      const [sx, sy] = toScreen(drawn, ...r);
      expect(sx >= 0 && sx <= W && sy >= 0 && sy <= H, `${t.toFixed(2)} s: the runner on the screen`).toBe(true);
    }
    const r: [number, number] = [x, STOP], to = target(r, 1);
    for (let i = 0; i < 3 * fps; i++) m = easeCam(m, to, 1 / fps);
    const drawn = flatCam(m.cam, r, 0);
    expect(drawn.span).toBeCloseTo(to.span, 0);
    expect(drawn.span).toBeGreaterThan(SPAN_MIN);
    for (const [cx, cy] of [r, ...framedSights(r, sights(r[1], 1))]) {
      const [sx, sy] = toScreen(drawn, cx, cy);
      expect(sx >= 0 && sx <= W && sy >= 0 && sy <= H, `${cx},${cy} on the screen`).toBe(true);
    }
  });

  // Task 63: "YOU drawn" failed at 844x390, the runner drawn below the screen under the phone's grown top HUD
  it('keeps the runner within RUNNER_KEEP of the free screen under the top HUD, moving no more than needed', () => {
    const rand = random(631);
    for (let n = 0; n < 500; n++) {
      const top = rand() < 0.5 ? 0 : rand() * 450;
      const c = { cx: 3000 + rand() * 9000, cy: 3000 + rand() * 9000, span: SPAN_MIN * (0.7 + rand() * 1.5) };
      const runner: [number, number] = [c.cx + (rand() - 0.5) * 2 * c.span, c.cy + (rand() - 0.5) * 2 * c.span];
      const k = keepRunner(c, runner, top);
      expect(k.span).toBe(c.span);
      const [x, y] = toScreen(k, ...runner), mid = (top + H) / 2;
      expect(Math.abs(x - W / 2), `case ${n}`).toBeLessThanOrEqual(RUNNER_KEEP * W / 2 + 1e-6);
      expect(Math.abs(y - mid), `case ${n}`).toBeLessThanOrEqual(RUNNER_KEEP * (H - top) / 2 + 1e-6);
      const [x0, y0] = toScreen(c, ...runner);
      if (Math.abs(x0 - W / 2) <= RUNNER_KEEP * W / 2 && Math.abs(y0 - mid) <= RUNNER_KEEP * (H - top) / 2) expect(k).toEqual(c);
    }
  });
});
