// Where to go: the intro shows the runner and the goal together, then lands on the follow camera; the arrow sits on
// the screen's edge and points at an off-screen goal; the vignette is light at level start.
import { describe, it, expect } from 'vitest';
import { introCam, frameBoth, frameAll, introPoints, followCam, flatCam, blendCam, clearOfPanels, reachBox, Shown, HUD_GAP, HUD_ZOOM, HUD_ZOOMS, edgeArrow, arrowTarget, CAM_CENTRE, arrowRunBox, ARROW_CLEAR, clearOfSight, goalSide, boxInCircle, Arrow, Circle, vignetteStrength, warningsOn, CALM_WARN_S, FRAME_BOX, FRAME_S, EASE_S, CARD_FADE_S, cardAlpha, ARROW_BOX, FOLLOW_SPAN, INTRO_MIN_SPAN, introLayout, sideLayout, ontoMap, TOP_LAYOUT, IntroLayout } from '../web/src/guide';
import { toScreen, W, H, Box, RUNNER_HALO, LIGHT_REACH, GHOST_REACH } from '../web/src/render';
import { overlaps } from '../web/src/labels';
import { INTRO_S } from '../web/src/session';
import { GOALR, MAPN } from '../web/src/engine';
import { slabFrame, cameraPose, screenPoint, SLAB_FOV, FAIR_TILT_MIN, FILM_TILT, Pose } from '../web/src/slabgeo';
import { random } from '../scripts/bots';

const inside = ([x, y]: [number, number], [x0, y0, x1, y1]: Box, slack = 1e-6) =>
  x >= x0 - slack && x <= x1 + slack && y >= y0 - slack && y <= y1 + slack;

describe('the intro camera', () => {
  const runner: [number, number] = [2000, 2500], goal: [number, number] = [6500, 5000];

  it('first frames the runner and the goal together, below the intro text', () => {
    for (const t of [0, 1, FRAME_S]) {
      const c = introCam(runner, goal, t);
      expect(inside(toScreen(c, ...runner), FRAME_BOX), `runner at ${t} s`).toBe(true);
      expect(inside(toScreen(c, ...goal), FRAME_BOX), `goal at ${t} s`).toBe(true);
    }
  });

  it('frames both even from opposite corners of the map', () => {
    const a: [number, number] = [600, 600], b: [number, number] = [14400, 14400];
    const c = frameBoth(a, b);
    expect(inside(toScreen(c, ...a), FRAME_BOX, 1e-3)).toBe(true);
    expect(inside(toScreen(c, ...b), FRAME_BOX, 1e-3)).toBe(true);
  });

  // Task 46.1: play is closer now; the intro still frames the pair at the old play span or wider
  it('never zooms in closer than INTRO_MIN_SPAN, even when the goal is next to the runner', () => {
    expect(frameBoth(runner, [2100, 2600]).span).toBe(INTRO_MIN_SPAN);
    expect(INTRO_MIN_SPAN).toBeGreaterThan(FOLLOW_SPAN);
  });

  it('then lands on the follow camera before the level starts, and eases there without jumps', () => {
    expect(FRAME_S + EASE_S).toBeLessThan(INTRO_S);
    const end = introCam(runner, goal, FRAME_S + EASE_S), follow = followCam(...runner);
    expect(end.cx).toBeCloseTo(follow.cx, 6); expect(end.cy).toBeCloseTo(follow.cy, 6); expect(end.span).toBeCloseTo(follow.span, 6);
    let last = introCam(runner, goal, FRAME_S);
    for (let t = FRAME_S; t <= FRAME_S + EASE_S; t += 1 / 60) {
      const c = introCam(runner, goal, t);
      expect(Math.hypot(c.cx - last.cx, c.cy - last.cy)).toBeLessThan(200);
      expect(Math.abs(Math.log(c.span / last.span))).toBeLessThan(0.05);
      last = c;
    }
  });

  // Task 35.3: the card's band covered the runner's light once the camera moved. The card is drawn whole for 1.6 s,
  // fades out, and is gone before the camera leaves the frame; the camera holds the frame until then.
  it('draws the card while the camera frames the pair, and has it gone before the camera moves', () => {
    expect(FRAME_S - CARD_FADE_S).toBeGreaterThanOrEqual(1.6 - 1e-9);   // 1.9 - 0.3 is 1.5999999999999999 in floats
    for (const t of [0, 1, 1.5]) expect(cardAlpha(t)).toBe(1);
    expect(cardAlpha(FRAME_S - CARD_FADE_S)).toBeCloseTo(1, 9);
    expect(cardAlpha(FRAME_S - CARD_FADE_S / 2)).toBeGreaterThan(0);
    expect(cardAlpha(FRAME_S - CARD_FADE_S / 2)).toBeLessThan(1);
    for (const t of [FRAME_S, FRAME_S + 0.01, FRAME_S + EASE_S, INTRO_S]) expect(cardAlpha(t)).toBe(0);
    const framed = introCam(runner, goal, 0);
    for (let t = 0; t <= INTRO_S; t += 1 / 60) {
      if (cardAlpha(t) > 0) expect(introCam(runner, goal, t), `camera at ${t.toFixed(2)} s`).toEqual(framed);
    }
  });

  it('keeps the follow camera inside the map near its edges', () => {
    const c = followCam(100, 14900);
    expect(c.cx).toBeGreaterThan(100); expect(c.cy).toBeLessThan(14900);
  });

  // Task 26.4: no black strip. The screen's corners, in map units, stay on the map wherever the runner is.
  it('never shows past the map: the view stops at its edges, and a span wider than the map is narrowed', () => {
    const corners = (c: { cx: number; cy: number; span: number }) => {
      const hw = c.span / 2 * (W / H), hh = c.span / 2;
      return [c.cx - hw, c.cy - hh, c.cx + hw, c.cy + hh];
    };
    for (const span of [FOLLOW_SPAN, 7600, 9000, 20000]) {
      for (const x of [0, 300, 4000, 7500, 11000, 14700, MAPN]) for (const y of [0, 300, 7500, 14700, MAPN]) {
        const [x0, y0, x1, y1] = corners(followCam(x, y, span));
        expect(x0 >= -1e-6 && y0 >= -1e-6 && x1 <= MAPN + 1e-6 && y1 <= MAPN + 1e-6, `span ${span} at ${x},${y}`).toBe(true);
      }
    }
    expect(followCam(7500, 7500).span).toBe(FOLLOW_SPAN);                           // the play camera fits: unchanged
    expect(followCam(7500, 7500, 20000).span).toBeCloseTo(MAPN * H / W, 6);          // wider than the map: narrowed to it
    expect(followCam(7500, 7500)).toEqual({ cx: 7500, cy: 7500, span: FOLLOW_SPAN });  // mid-map: on the runner
  });

  // Task 46.1: read from 3 m. The play camera shows a third of the map's width at 1920x1080, mid-map
  it("shows a third of the map's width in play", () => {
    const c = followCam(7500, 7500);
    const [x0] = toScreen(c, 7500 - MAPN / 6, 7500), [x1] = toScreen(c, 7500 + MAPN / 6, 7500);
    expect(x0).toBeCloseTo(0, 6); expect(x1).toBeCloseTo(W, 6);
  });

  // Task 26.1: the whole goal ring, and room for its name, clear of the intro's text band (to y 460) and prompt
  it("frames the goal's whole ring, with room for its name between the card's text and its prompt", () => {
    expect(FRAME_BOX[1] - 460).toBeGreaterThanOrEqual(48);
    expect(930 - FRAME_BOX[3]).toBeGreaterThanOrEqual(48);
    // Task 35.3: and the runner's light (its halo) framed anywhere in the box keeps off the band and the prompt
    expect(FRAME_BOX[1] - RUNNER_HALO).toBeGreaterThan(TOP_LAYOUT.band[3]);
    expect(FRAME_BOX[3] + RUNNER_HALO).toBeLessThan(TOP_LAYOUT.prompt[1]);
    for (const side of ['left', 'right'] as const) {
      const lay = sideLayout(side);
      expect(Math.min(Math.abs(lay.frame[0] - lay.band[2]), Math.abs(lay.band[0] - lay.frame[2]))).toBeGreaterThan(RUNNER_HALO);
    }
    const pairs: [number, number][][] = [[runner, goal], [[600, 600], [14400, 14400]], [[7000, 2000], [7400, 13800]], [[1000, 7500], [14000, 7400]]];
    for (const [a, b] of pairs) {
      const c = introCam(a, b, 0);
      for (const p of introPoints(a, b)) expect(inside(toScreen(c, ...p), FRAME_BOX, 1e-3), `${a} to ${b}: ${p}`).toBe(true);
    }
    expect(introPoints(runner, goal).slice(1).every(([x, y]) => Math.abs(Math.hypot(x - goal[0], y - goal[1]) - GOALR) < 1e-6)).toBe(true);
  });

  it('in the slab view, frames every point inside FRAME_BOX as the tilted intro camera draws it', () => {
    const pairs: [number, number][][] = [[runner, goal], [[600, 600], [14400, 14400]], [[7000, 13000], [7200, 1500]]];
    for (const [a, b] of pairs) {
      const pts = introPoints(a, b);
      const c = slabFrame(frameAll(pts), pts, FRAME_BOX, FAIR_TILT_MIN, 60);
      const pose = cameraPose(c.cx, c.cy, c.span, FAIR_TILT_MIN, 0, SLAB_FOV);
      for (const p of pts) {
        const s = screenPoint(pose, SLAB_FOV, p[0], p[1], 60);
        expect(!!s && inside(s, FRAME_BOX, 1e-3), `${a} to ${b}: ${p} at ${s}`).toBe(true);
      }
    }
  });

  it('holds the frame it is given until the countdown runs', () => {
    const frame = { cx: 1, cy: 2, span: 9000 };
    expect(introCam(runner, goal, 0, FOLLOW_SPAN, frame)).toEqual(frame);
    expect(introCam(runner, goal, FRAME_S, FOLLOW_SPAN, frame)).toEqual(frame);
  });

  it('blends cameras from one end to the other', () => {
    const a = { cx: 0, cy: 0, span: 4000 }, b = { cx: 100, cy: 200, span: 16000 };
    expect(blendCam(a, b, 0)).toEqual(a);
    expect(blendCam(a, b, 1).span).toBeCloseTo(16000);
    expect(blendCam(a, b, 0.5).span).toBeCloseTo(8000);
  });
});

// Task 28.4: no third of the screen left empty on the intro card. How much of each 640-unit third of the screen's width
// is outside both the map as the flat intro draws it and a side card's column.
function emptyThirds(lay: IntroLayout, a: [number, number], b: [number, number]) {
  const pts = introPoints(a, b);
  const c = ontoMap(frameAll(pts, lay.frame), pts, lay.frame, lay.view);
  const [mx0] = toScreen(c, 0, 0), [mx1] = toScreen(c, MAPN, 0);
  const covers = [[mx0, mx1], ...(lay.side === 'top' ? [] : [[lay.band[0], lay.band[2]]])];
  return [0, 1, 2].map(k => {
    let empty = 0;
    for (let x = k * 640 + 0.5; x < (k + 1) * 640; x++) if (!covers.some(([x0, x1]) => x >= x0 && x <= x1)) empty++;
    return empty;
  });
}

describe('the intro card layout', () => {
  const pairs: [number, number][][] = [
    [[2000, 2500], [6500, 5000]], [[7000, 2000], [7400, 13800]], [[13000, 2500], [12500, 12000]], [[1200, 12000], [2500, 2500]],
    [[600, 600], [14400, 14400]], [[1000, 7500], [14000, 7400]], [[7500, 7500], [7900, 7700]], [[300, 300], [900, 700]],
    [[7000, 2000], [7400, 11500]], [[12500, 2000], [12400, 13800]],
  ];

  // Task 37: Task 35.3 made FRAME_BOX 10 px shorter (510 to 520), so [2000, 2500] to [6500, 5000], 2,800 units north
  // to south with the ring, now frames at a span of 8,640 (8,400 before), wider than the map's 8,437.5: by the rule it
  // takes a side column, which frames it closer. A goal 200 units nearer still fills the screen framed across the top.
  it('keeps the card across the top when the pair, framed there, fills the screen', () => {
    const near = introPoints([2000, 2500], [6500, 4800]);
    expect(frameAll(near, TOP_LAYOUT.frame).span).toBeLessThanOrEqual(MAPN * H / W);
    expect(introLayout(near)).toBe(TOP_LAYOUT);
    expect(introLayout(introPoints([1000, 7500], [14000, 7400]))).toBe(TOP_LAYOUT);
    expect(introLayout(introPoints([2000, 2500], [6500, 5000])).side).toBe('left');
  });

  it('puts the card in a side column for a pair far apart north to south, on the side the map leaves dark', () => {
    expect(introLayout(introPoints([7000, 2000], [7400, 13800])).side).not.toBe('top');
    expect(introLayout(introPoints([2500, 2000], [2400, 13800])).side).toBe('left');     // near the map's west edge
    expect(introLayout(introPoints([12500, 2000], [12400, 13800])).side).toBe('right');
  });

  it('leaves no third of the screen empty: each is at most a quarter outside the map and the card', () => {
    for (const [a, b] of pairs) {
      const lay = introLayout(introPoints(a, b));
      for (const [k, empty] of emptyThirds(lay, a, b).entries()) expect(empty, `${a} to ${b}, ${lay.side} card, third ${k + 1}`).toBeLessThanOrEqual(160);
    }
  });

  it('moving onto the map keeps every point inside the frame, and the card text in its band', () => {
    for (const [a, b] of pairs) {
      const pts = introPoints(a, b), lay = introLayout(pts);
      const c = ontoMap(frameAll(pts, lay.frame), pts, lay.frame, lay.view);
      for (const p of pts) expect(inside(toScreen(c, ...p), lay.frame, 1e-3), `${a} to ${b}: ${p}`).toBe(true);
      expect(inside([lay.text[0], lay.text[1]], lay.band) && inside([lay.text[2], lay.text[3]], lay.band)).toBe(true);
      expect(inside([lay.prompt[0], lay.prompt[1]], lay.band) || lay.side === 'top').toBe(true);
    }
  });

  it('frames in a side layout clear of the column, with room for the goal name above and below', () => {
    for (const side of ['left', 'right'] as const) {
      const lay = sideLayout(side);
      expect(lay.frame[0] >= lay.band[2] || lay.frame[2] <= lay.band[0]).toBe(true);
      expect(lay.frame[1]).toBeGreaterThanOrEqual(48);
      expect(H - lay.frame[3]).toBeGreaterThanOrEqual(48);
      expect(lay.frame[0]).toBeGreaterThanOrEqual(0); expect(lay.frame[2]).toBeLessThanOrEqual(W);
    }
  });

  it('leaves a camera alone when the map already covers the screen', () => {
    const pts = introPoints([7000, 7000], [8000, 7600]);
    const c = frameAll(pts);
    expect(ontoMap(c, pts, FRAME_BOX, TOP_LAYOUT.view)).toEqual(c);
  });
});

describe('the goal arrow', () => {
  it('is not drawn while the goal is on the screen', () => {
    expect(edgeArrow([W / 2, H / 2])).toBeNull();
    expect(edgeArrow([5, H - 5])).toBeNull();
  });

  it('sits on the edge of its box, on the goal side, and points at the goal', () => {
    for (const p of [[W + 900, H / 2], [-400, 100], [W / 2, -2000], [W / 2 + 300, H + 50], [-3000, H + 3000]] as [number, number][]) {
      const a = edgeArrow(p)!;
      expect(a, `goal at ${p}`).not.toBeNull();
      const [x0, y0, x1, y1] = ARROW_BOX;
      expect(inside([a.x, a.y], ARROW_BOX)).toBe(true);
      const onEdge = [Math.abs(a.x - x0), Math.abs(a.x - x1), Math.abs(a.y - y0), Math.abs(a.y - y1)].some(d => d < 1e-6);
      expect(onEdge, `arrow at ${a.x},${a.y}`).toBe(true);
      const toGoal = Math.atan2(p[1] - a.y, p[0] - a.x);
      expect(Math.abs(Math.atan2(Math.sin(toGoal - a.angle), Math.cos(toGoal - a.angle)))).toBeLessThan(1e-6);
    }
  });

  it('points right for a goal off the right edge and up for one above the screen', () => {
    expect(edgeArrow([W + 500, H / 2])!.angle).toBeCloseTo(0);
    expect(edgeArrow([W / 2, -500])!.angle).toBeCloseTo(-Math.PI / 2);
  });

  // Task 59.2: "the NORTH PIT arrow sat bottom-left pointing down while the pit was up-left on the minimap"
  it('sits on the line from the camera centre to the goal, on the goal side, pointing at it, in every direction', () => {
    for (let k = 0; k < 32; k++) {
      const t = k * Math.PI / 16, p: [number, number] = [W / 2 + 3000 * Math.cos(t), H / 2 + 3000 * Math.sin(t)];
      for (const box of [ARROW_BOX, arrowRunBox(H - 200)]) {
        const a = edgeArrow(p, box)!;
        expect(Math.cos(Math.atan2(a.y - CAM_CENTRE[1], a.x - CAM_CENTRE[0]) - t), `${k}: on the goal's line`).toBeCloseTo(1, 9);
        expect(Math.cos(a.angle - t), `${k}: points at the goal`).toBeCloseTo(1, 9);
      }
    }
  });

  it('up-left goal: on the top-left of the box, pointing up-left (never bottom-left pointing down)', () => {
    const a = edgeArrow([-800, -900])!;
    expect(a.x).toBeLessThan(W / 2); expect(a.y).toBeLessThan(H / 2);
    expect(Math.cos(a.angle)).toBeLessThan(0); expect(Math.sin(a.angle)).toBeLessThan(0);
  });

  it('hides while the goal is on the screen', () => {
    expect(edgeArrow([W / 2, H / 2])).toBeNull();
    expect(edgeArrow([W - 1, 1])).toBeNull();
  });
});

// Task 65.3: "Level 2: at the start the off-screen goal marker 'SOUTH PIT' sits at the top edge pointing up; the pit is
// south." The slab projects as three.js does: a point behind the camera comes out mirrored through the centre.
function mirrored(pose: Pose): (x: number, y: number) => [number, number] {
  const [px, py, pz] = pose.position, [tx, ty, tz] = pose.target;
  const fl = Math.hypot(tx - px, ty - py, tz - pz), f = [(tx - px) / fl, (ty - py) / fl, (tz - pz) / fl];
  const up = pose.up, r0 = [f[1] * up[2] - f[2] * up[1], f[2] * up[0] - f[0] * up[2], f[0] * up[1] - f[1] * up[0]];
  const rl = Math.hypot(r0[0], r0[1], r0[2]), r = r0.map(v => v / rl);
  const u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
  const dot = (a: number[], b: number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  return (x, y) => {
    const v = [x - px, y - py, -pz], k = H / 2 / Math.tan(SLAB_FOV * Math.PI / 360) / dot(v, f);
    return [W / 2 + dot(v, r) * k, H / 2 - dot(v, u) * k];
  };
}
describe('the goal arrow points the goal\'s way from a tilted camera', () => {
  const aim: [number, number] = [7500, 9000], span = FOLLOW_SPAN;

  it('a goal far south, behind the slab camera: the arrow at the bottom edge pointing down (the bug: top, up)', () => {
    const project = mirrored(cameraPose(aim[0], aim[1], span, FILM_TILT, 0, SLAB_FOV));
    const goal: [number, number] = [7500, 1000];
    expect(project(...goal)[1], 'mirrored above the screen, as reported').toBeLessThan(0);
    const a = edgeArrow(arrowTarget(project, aim, goal, span))!;
    expect(a.y).toBeGreaterThan(H / 2);
    expect(Math.sin(a.angle)).toBeGreaterThan(0.99);
  });

  it('in every direction and distance, at every play tilt: the arrow on the goal\'s side, pointing its way', () => {
    for (const tilt of [FILM_TILT, FAIR_TILT_MIN]) {
      const project = mirrored(cameraPose(aim[0], aim[1], span, tilt, 0, SLAB_FOV));
      for (let n = 0; n < 32; n++) {
        for (const far of [1.2, 2, 4, 8]) {
          const t = n * Math.PI / 16, goal: [number, number] = [aim[0] + far * span * Math.cos(t), aim[1] + far * span * Math.sin(t)];
          const p = arrowTarget(project, aim, goal, span), at = `tilt ${tilt.toFixed(2)}, ${n}, ${far} spans`;
          const a = edgeArrow(p);
          const truth = screenPoint(cameraPose(aim[0], aim[1], span, tilt, 0, SLAB_FOV), SLAB_FOV, ...goal);
          if (!a) { expect(truth && inside(truth, [0, 0, W, H]), `${at}: no arrow only while the goal is on the screen`).toBeTruthy(); continue; }
          // yaw 0: a ground direction keeps the signs of its east and north parts on the screen (north is up)
          if (Math.abs(Math.cos(t)) > 0.05) expect(Math.sign(Math.cos(a.angle)), `${at}: east or west`).toBe(Math.sign(Math.cos(t)));
          if (Math.abs(Math.sin(t)) > 0.05) expect(Math.sign(Math.sin(a.angle)), `${at}: north or south`).toBe(-Math.sign(Math.sin(t)));
        }
      }
    }
  });

  it('leaves the flat view alone: the goal as drawn', () => {
    const c = { cx: aim[0], cy: aim[1], span }, goal: [number, number] = [1000, 2000];
    expect(arrowTarget((x, y) => toScreen(c, x, y), aim, goal, span)).toEqual(toScreen(c, ...goal));
  });
});

// Task 65.4: "The runner and the gold ghost pass under the top-right TIME panel near the end of level 1: YOU and THIS
// WAY are half hidden." The booth's play HUD at 1920x1080 (main.ts playHud): level panel, TIME panel, goal banner,
// score line, minimap with its legend.
describe('the play camera keeps the light and the ghost out from under the HUD', () => {
  const HUD: Box[] = [[28, 26, 418, 176], [W - 330, 26, W - 28, 184], [W / 2 - 380, 1014, W / 2 + 380, 1064], [W - 600, 1020, W - 30, 1062], [40, 630, 450, 1040]];
  const corner = followCam(MAPN, MAPN, FOLLOW_SPAN);   // the map's top-right corner, as level 1 ends
  const under = (c: { cx: number; cy: number; span: number }, s: Shown) => HUD.some(p => overlaps(reachBox(toScreen(c, ...s.at), s.reach), p));
  // within HUD_GAP of a panel: what Task 65.4 moves the camera for
  const GAPPED: Box[] = HUD.map(([x0, y0, x1, y1]) => [x0 - HUD_GAP, y0 - HUD_GAP, x1 + HUD_GAP, y1 + HUD_GAP]);
  const near = (c: { cx: number; cy: number; span: number }, s: Shown) => GAPPED.some(p => overlaps(reachBox(toScreen(c, ...s.at), s.reach), p));

  it('leaves a camera alone when nothing is under a panel', () => {
    const c = followCam(7500, 7500, FOLLOW_SPAN);
    expect(clearOfPanels(c, [{ at: [7500, 7500], reach: LIGHT_REACH }], HUD, toScreen)).toEqual(c);
  });

  it('the runner and the ghost under the TIME panel at the map\'s top-right: both clear, HUD_GAP below it, the camera moved up only', () => {
    const shown: Shown[] = [{ at: [MAPN - 600, MAPN - 500], reach: LIGHT_REACH }, { at: [MAPN - 550, MAPN - 250], reach: GHOST_REACH }];
    expect(shown.every(s => under(corner, s)), 'both under the TIME panel, as reported').toBe(true);
    const c = clearOfPanels(corner, shown, HUD, toScreen);
    for (const s of shown) expect(under(c, s), `${s.at} clear`).toBe(false);
    expect(c.cx).toBe(corner.cx);   // never a column past the map's side (Task 26.4)
    expect(c.span).toBe(corner.span);
    const ghostTop = reachBox(toScreen(c, ...shown[1].at), GHOST_REACH)[1];
    expect(ghostTop).toBeCloseTo(184 + HUD_GAP, 6);   // as little as takes it out
  });

  it('moves smoothly as the runner walks in under a panel and out again', () => {
    let last = corner;
    for (let y = MAPN - 1500; y <= MAPN - 100; y += 10) {
      const c = clearOfPanels(corner, [{ at: [MAPN - 600, y], reach: LIGHT_REACH }], HUD, toScreen);
      expect(Math.abs(c.cy - last.cy), `at ${y}`).toBeLessThanOrEqual(10 + 1e-6);
      expect(under(c, { at: [MAPN - 600, y], reach: LIGHT_REACH }), `at ${y}`).toBe(false);
      last = c;
    }
  });

  it('lifts the runner off the bottom panels', () => {
    const c0 = followCam(MAPN / 2, 0, FOLLOW_SPAN), s: Shown = { at: [MAPN / 2, 150], reach: LIGHT_REACH };
    expect(under(c0, s)).toBe(true);
    const c = clearOfPanels(c0, [s], HUD, toScreen);
    expect(under(c, s)).toBe(false);
    expect(c.cy).toBeLessThan(c0.cy);
  });

  // Task 67.2: the runner always on the screen and out from under the HUD: shifted, then zoomed out if both cannot hold
  const onScreen = (c: { cx: number; cy: number; span: number }, at: [number, number]) => {
    const [x, y] = toScreen(c, ...at);
    return x >= 0 && x <= W && y >= 0 && y <= H;
  };
  it('zooms out around the runner when no shift clears both it and the ghost', () => {
    const c0 = followCam(MAPN / 2, MAPN / 2, FOLLOW_SPAN);
    const top = c0.cy + (H / 2 - 120) * c0.span / H, bottom = c0.cy - (1040 - H / 2) * c0.span / H;
    const runner: Shown = { at: [c0.cx + 80 * c0.span / H, bottom], reach: LIGHT_REACH };   // over the goal banner
    const ghost: Shown = { at: [c0.cx + (W - 180 - W / 2) * c0.span / H, top], reach: GHOST_REACH };   // under TIME
    expect([runner, ghost].every(s => under(c0, s))).toBe(true);
    const c = clearOfPanels(c0, [runner, ghost], HUD, toScreen);
    expect(c.span).toBeGreaterThan(c0.span);
    expect(c.span).toBeLessThanOrEqual(c0.span * HUD_ZOOM ** HUD_ZOOMS + 1e-6);
    expect(onScreen(c, runner.at)).toBe(true);
    for (const s of [runner, ghost]) expect(under(c, s), `${s.at} clear`).toBe(false);
  });

  it('never pushes the runner off the screen, at any span, anywhere on the map', () => {
    const rand = random(672);
    for (let n = 0; n < 500; n++) {
      const span = FOLLOW_SPAN * (0.8 + rand() * 1.4), at: [number, number] = [rand() * MAPN, rand() * MAPN];
      const c0 = flatCam({ cx: at[0] + (rand() - 0.5) * span, cy: at[1] + (rand() - 0.5) * span, span }, at, 0);
      const ghostAt: [number, number] = [at[0] + (rand() - 0.5) * 2000, at[1] + (rand() - 0.5) * 2000];
      const shown: Shown[] = [{ at, reach: LIGHT_REACH }, ...(rand() < 0.5 ? [{ at: ghostAt, reach: GHOST_REACH }] : [])];
      const c = clearOfPanels(c0, shown, HUD, toScreen);
      expect(onScreen(c, at), `case ${n}: the runner on the screen`).toBe(true);
      expect(c.span, `case ${n}`).toBeGreaterThanOrEqual(c0.span);
      expect(c.span, `case ${n}`).toBeLessThanOrEqual(c0.span * HUD_ZOOM ** HUD_ZOOMS + 1e-6);
      if (!shown.some(s => near(c0, s))) expect(c, `case ${n}: nothing within HUD_GAP of a panel, left alone`).toEqual(c0);
    }
  });
});

// Task 26.2: the arrow and its name never sit in an enemy's sight. The footprint here stands for the arrow (a 60 px
// box) and its name (a 200 x 40 box just inside it, toward the screen's centre).
function footprint(a: Arrow): Box[] {
  const ux = Math.cos(a.angle), uy = Math.sin(a.angle);
  const nx = a.x - ux * 150, ny = a.y - uy * 60;
  return [[a.x - 30, a.y - 30, a.x + 30, a.y + 30], [nx - 100, ny - 20, nx + 100, ny + 20]];
}
const touches = (a: Arrow, circles: Circle[]) => footprint(a).some(f => circles.some(c => boxInCircle(f, c)));
const onBoxEdge = (a: Arrow) => {
  const [x0, y0, x1, y1] = ARROW_BOX;
  return inside([a.x, a.y], ARROW_BOX) && [a.x - x0, x1 - a.x, a.y - y0, y1 - a.y].some(d => Math.abs(d) < 1e-6);
};

describe('the goal arrow keeps out of sight', () => {
  const a = edgeArrow([W + 900, (ARROW_BOX[1] + ARROW_BOX[3]) / 2])!;   // on the right edge, pointing right

  it('stays where it is when no sight touches it or its name', () => {
    expect(clearOfSight(a, [[400, 500, 150]], footprint)).toEqual(a);
    expect(clearOfSight(a, [], footprint)).toEqual(a);
  });

  it('slides along the edge, keeping its direction, to the nearest spot clear of every sight', () => {
    const sight: Circle = [a.x - 40, a.y, 120];
    expect(touches(a, [sight])).toBe(true);
    const b = clearOfSight(a, [sight], footprint);
    expect(touches(b, [sight])).toBe(false);
    expect(onBoxEdge(b)).toBe(true);
    expect(b.angle).toBe(a.angle);
    expect(Math.abs(b.y - a.y)).toBeLessThan(300);   // the nearest clear spot, not the far side of the screen
  });

  // Task 59.2: a slid arrow still points at the goal
  it('given the goal, turns to point at it from where it slid', () => {
    const goal: [number, number] = [W + 900, (ARROW_BOX[1] + ARROW_BOX[3]) / 2];
    const b = clearOfSight(a, [[a.x - 40, a.y, 120]], footprint, ARROW_BOX, goal);
    expect(b.y).not.toBeCloseTo(a.y);
    expect(b.angle).toBeCloseTo(Math.atan2(goal[1] - b.y, goal[0] - b.x), 9);
  });

  // Task 67.3: "2825047-g2-2618-zven-pit camera at level start: on the goal's side: expected > 0, received -85753.99"
  it('given the goal, slides only along the goal\'s side of the screen\'s centre, else stays', () => {
    const goal: [number, number] = [W + 900, (ARROW_BOX[1] + ARROW_BOX[3]) / 2];
    const right: Circle = [ARROW_BOX[2], H / 2, 1000];   // the box's whole right half, the left half clear
    expect(goalSide([a.x, a.y], goal)).toBe(true);
    expect(clearOfSight(a, [right], footprint, ARROW_BOX, goal)).toEqual(a);
    expect(clearOfSight(a, [right], footprint).x).toBeLessThan(W / 2);   // without a goal it may go round
    const slid = clearOfSight(a, [[a.x - 40, a.y, 120]], footprint, ARROW_BOX, [W + 900, H + 400]);
    expect(goalSide([slid.x, slid.y], [W + 900, H + 400])).toBe(true);
    expect(goalSide([300, 540], goal)).toBe(false);
  });

  it('also clears a sight that covers only its name', () => {
    const sight: Circle = [a.x - 150, a.y, 50];
    expect(boxInCircle(footprint(a)[0], sight)).toBe(false);
    const b = clearOfSight(a, [sight], footprint);
    expect(touches(b, [sight])).toBe(false);
  });

  it('goes round a corner of the box when it must', () => {
    const [, y0, x1] = ARROW_BOX;
    const near = { x: x1, y: y0 + 40, angle: 0 };
    const sights: Circle[] = [[x1, y0 + 300, 340]];
    const b = clearOfSight(near, sights, footprint);
    expect(touches(b, sights)).toBe(false);
    expect(onBoxEdge(b)).toBe(true);
  });

  it('stays where it is when the sights cover the whole screen', () => {
    expect(clearOfSight(a, [[W / 2, H / 2, 3000]], footprint)).toEqual(a);
  });
});

describe('the vignette at level start', () => {
  it('starts light and comes up to full strength within a few seconds', () => {
    expect(vignetteStrength(0)).toBeLessThan(0.5);
    expect(vignetteStrength(1)).toBeGreaterThan(vignetteStrength(0));
    expect(vignetteStrength(3)).toBe(1);
    expect(vignetteStrength(60)).toBe(1);
  });
});

// Task 23: a level never opens inside an amber ring with a red edge
describe('a calm start', () => {
  it('keeps the warning off until the runner moves or 2 s of play', () => {
    expect(CALM_WARN_S).toBe(2);
    expect(warningsOn(0, false)).toBe(false);
    expect(warningsOn(1.9, false)).toBe(false);
    expect(warningsOn(2, false)).toBe(true);
  });
  it('shows the warning as soon as the runner has moved', () => {
    expect(warningsOn(0.1, true)).toBe(true);
  });
});

// Task 35.6: the goal arrow runs above the goal banner, however far the grown HUD lifts it
describe('the goal arrow keeps off the goal banner', () => {
  const half = 29;   // render.ts arrowBox: from the arrow's point to its box's edge
  it('keeps ARROW_BOX while the banner is under it (the booth screen)', () => {
    expect(arrowRunBox(1014)).toEqual(ARROW_BOX);
  });
  it('raises the bottom edge above a lifted banner, so an arrow pointing down clears it', () => {
    for (const top of [900, 757, 600]) {
      const box = arrowRunBox(top);
      expect(box[3]).toBe(top - ARROW_CLEAR);
      expect([box[0], box[1], box[2]]).toEqual([ARROW_BOX[0], ARROW_BOX[1], ARROW_BOX[2]]);
      for (const goal of [[W / 2, H + 4000], [200, H + 900], [W - 100, H + 300]] as [number, number][]) {
        const a = edgeArrow(goal, box)!;
        expect(a.y + half).toBeLessThan(top);
      }
    }
  });
});
