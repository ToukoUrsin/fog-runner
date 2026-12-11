# Junie log, task-16

Junie (the CLI build, connected to JetBrains Air through Air's agent protocol) with Claude Opus 5.5, run as a task in JetBrains Air on this repo. Transcript as Air's session stores it, local paths shortened.

# Session transcript

## User

Do Task 16 in docs/junie-tasks.md (the last section). Follow .junie/AGENTS.md. node_modules and web/public/data (level files, not in git; never commit them) are present. Do not run npm install, pip, builds or tests on this machine; list the commands to run at the end. Commit after each working step and when done.

### Searched ^#

```text
docs/junie-tasks.md [1—3]
docs/junie-tasks.md [1—5]
docs/junie-tasks.md [11—15]
docs/junie-tasks.md [14—18]
docs/junie-tasks.md [20—24]
docs/junie-tasks.md [27—31]
docs/junie-tasks.md [41—45]
docs/junie-tasks.md [49—53]
docs/junie-tasks.md [56—60]
docs/junie-tasks.md [59—63]
docs/junie-tasks.md [67—71]
docs/junie-tasks.md [78—82]
docs/junie-tasks.md [89—93]
docs/junie-tasks.md [98—102]
docs/junie-tasks.md [107—111]
docs/junie-tasks.md [114—118]
docs/junie-tasks.md [123—127]
```

### Read docs/junie-tasks.md

### Ran cat .junie/AGENTS.md 2>/dev/null | head -50; git log --oneline | head -15; git status --short | head; wc -l web/src/*.ts tests/*.ts tests/e2e/*.ts; ls docs

```text
# Fog Runner — guidelines for Junie

Project: an arcade game for a Cloud9 fan booth. The player is one small light on a top-down map of a five-a-side arena game and must reach a goal while the real players of a real Cloud9 Kia game move around them, replayed from GRID position data. Enemy players and towers see a fixed radius; being seen ends the run. Three levels per session, then initials and today's top 10. Arrow keys or a gamepad.

Layout
- pipeline/ (Python 3, numpy/scipy): turns GRID series files into levels. Runs on a remote machine, never needs to run locally.
- web/src/engine.ts: the rules (pure, no DOM). render.ts draws on one 1920x1080 canvas. audio.ts is WebAudio synthesis only. main.ts is the booth state machine.
- server/server.mjs: plain Node http server (no dependencies) that serves web/dist and the daily scoreboard at /api/scores.
- tests/: vitest unit tests (tests/*.test.ts), Playwright booth tests (tests/e2e).

Rules
- TypeScript strict, no framework, no runtime dependencies. Node 20+ built-ins only on the server.
- GRID data and anything derived from it (pipeline/out, web/public/data) are never committed (licence). Tests that need level data skip cleanly when it is absent.
- Original art only: no Riot names, champion art, icons or logos anywhere in the game.
- Booth first: arrow keys or a gamepad only, readable from two metres, every screen leads back to the attract loop without a key press.
- Do not run npm install, builds or tests on this machine. Write the code and the tests; say which commands to run (they run on a remote sandbox).
- Keep functions small and named plainly. No dead code, no console debugging left behind.
53fb164 Tasks 15 and 16 for Junie: a held arrow never wedges; labels, runner size, phone HUD, walk-away
25410f7 session.ts: drop a duplicated tail from the last commit
ecc0e1b Attract line to the nearest half minute (about 2½ minutes); numbers.json in the Docker build so the line shows
6cd9e5f README, AI showcase, numbers and Junie logs for Tasks 12-14 (Task 14 in JetBrains Air)
f0bae1d Merge Task 14 part 2 (Junie in JetBrains Air): 3 s intro a press skips, 2 s final
7dc208b Task 14: tests for the shorter screens (32 s outside play, an intro press starts and moves); intro camera fits the 3 s card
ed2a4f7 Task 14: intro 3 s and any press starts the level at once (an arrow also moves the light); final screen 2 s
f8e7d09 Merge Task 14 (Junie in JetBrains Air): measured run length, attract line
06951c8 Task 14: attract line from the measured median session (numbers.json at build time); screen times shared from session.ts
439b4e8 Merge Task 12 (Junie): slab readability, no wedging, goal arrow, speed guard
16ff182 Task 14: measure whole booth sessions headless (runlength.mjs, ported pipeline bots, run_length_s in numbers)
0c08df0 Where to go: the intro frames the runner and the goal together, then eases into the follow camera; a gold edge arrow with the goal's name while it is off-screen; a lighter vignette at level start. Fix the typecheck: the speed guard's verdict is imported as speedVerdict (it clashed with the result screen's verdict)
67dcd02 Task 14 for Junie in JetBrains Air: a whole run under three minutes
11a208b Merge Task 13 (Junie): input queue, labels, phone HUD, service worker
ea68bd2 Speed guard: if the slab's median frame over the first 2 s of attract or play is above 40 ms, switch to the flat view and remember it (fog-view in localStorage); ?view=slab / ?view=flat force a view. Unit tests for the decision
?? node_modules
    77 web/src/audio.ts
   102 web/src/board.ts
    23 web/src/bump.ts
    26 web/src/daily.ts
   214 web/src/engine.ts
    68 web/src/guide.ts
    23 web/src/hud.ts
    55 web/src/labels.ts
    98 web/src/lesson.ts
   833 web/src/main.ts
    16 web/src/offline.ts
    35 web/src/pad.ts
    20 web/src/presses.ts
    51 web/src/record.ts
   401 web/src/render.ts
    21 web/src/route.ts
    98 web/src/scores.ts
    26 web/src/session.ts
   192 web/src/slabgeo.ts
   354 web/src/slab.ts
    32 web/src/speed.ts
    29 web/src/touch.ts
     4 web/src/vite-env.d.ts
    75 web/src/walls.ts
    60 tests/bump.test.ts
   200 tests/engine.test.ts
    96 tests/gaps.ts
    91 tests/guide.test.ts
    91 tests/labels.test.ts
   100 tests/lesson.test.ts
    65 tests/pad.test.ts
    36 tests/parity.test.ts
    49 tests/presses.test.ts
    80 tests/record.test.ts
    93 tests/route.test.ts
    75 tests/scores.test.ts
   616 tests/server.test.ts
    58 tests/session.test.ts
   187 tests/slab.test.ts
    45 tests/speed.test.ts
    53 tests/text.test.ts
    68 tests/touch.test.ts
   181 tests/walls.test.ts
    71 tests/e2e/board.spec.ts
   656 tests/e2e/booth.spec.ts
    39 tests/e2e/offline.spec.ts
   159 tests/e2e/slab.spec.ts
    79 tests/e2e/walls.spec.ts
    53 tests/e2e/wedge.spec.ts
  6174 total
ci-t11d-failures.txt
ci-t11-failures.txt
ci-t12-failures.txt
ci-t13b-failures.txt
ci-t13-failures.txt
junie-logs
junie-tasks.md
```

```text
The command completed successfully and returned the project guidelines, recent commit history, working tree status, line counts for source and test files, and a list of the docs directory.
```

### Read web/src/main.ts

### Read web/src/render.ts

### Ran cat web/src/labels.ts web/src/hud.ts tests/labels.test.ts; cat web/src/guide.ts | head -70

```text
// Where words go on the 1920x1080 screen, in this order: "YOU" (always where it belongs), the goal's name, then the
// name tags. None sits on another or on the boxes to avoid (HUD panels, the minimap), and all stay inside the screen
// by a margin. A tag with no free side hides. Pure (no DOM): render.ts measures the text and draws what comes back.
export type Box = [number, number, number, number];   // screen x0, y0, x1, y1
export interface Screen { w: number; h: number; margin: number }
export interface Tag { s: string; x: number; y: number; w: number }   // the actor on screen and the text's width
export interface Placed { s: string; x: number; y: number; box: Box }  // x, y: the left end of the text's baseline

export const overlaps = (a: Box, b: Box) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];
const onScreen = (x: number, y: number, sc: Screen) => x >= 0 && x <= sc.w && y >= 0 && y <= sc.h;
function inside(b: Box, sc: Screen) {
  return b[0] >= sc.margin && b[1] >= sc.margin && b[2] <= sc.w - sc.margin && b[3] <= sc.h - sc.margin;
}
// one line of text h px tall, w px wide, its baseline starting at (x, y)
function placed(s: string, x: number, y: number, w: number, h: number): Placed {
  return { s, x, y, box: [x - 2, y - h, x + w + 2, y + 4] };
}
// moved the least way that brings the whole line inside the screen's margin
function keptInside(s: string, x: number, y: number, w: number, h: number, sc: Screen): Placed {
  const cx = Math.min(Math.max(x, sc.margin + 2), sc.w - sc.margin - 2 - w);
  const cy = Math.min(Math.max(y, sc.margin + h), sc.h - sc.margin - 4);
  return placed(s, cx, cy, w, h);
}

// "YOU", centred under the light with its baseline at y, kept inside the screen; nothing when the light is off it
export function placeYou(lightX: number, lightY: number, y: number, w: number, h: number, sc: Screen): Placed | null {
  if (!onScreen(lightX, lightY, sc)) return null;
  return keptInside('YOU', lightX - w / 2, y, w, h, sc);
}

// the goal's name above its ring (top: the ring's top on screen), else below it (bottom), each moved inside the screen
// if it must; nothing when the goal is off the screen or both spots are taken
export function placeGoal(s: string, x: number, y: number, top: number, bottom: number, w: number, h: number, taken: Box[], sc: Screen): Placed | null {
  if (!onScreen(x, y, sc)) return null;
  const spots = [placed(s, x - w / 2, top - 14, w, h), placed(s, x - w / 2, bottom + 14 + h, w, h)];
  const free = (p: Placed) => !taken.some(o => overlaps(p.box, o));
  return spots.find(p => inside(p.box, sc) && free(p))
    ?? spots.map(p => keptInside(s, p.x, p.y, w, h, sc)).find(free)
    ?? null;
}

// name tags (r: the actor's radius on screen, h: the text's height): above the actor, below, right, left; the first
// spot that is free and inside the screen wins
export function placeTags(tags: Tag[], r: number, h: number, taken: Box[], sc: Screen): Placed[] {
  const boxes = [...taken];
  const out: Placed[] = [];
  for (const t of tags) {
    const spots: [number, number][] = [[t.x - t.w / 2, t.y - r - 10], [t.x - t.w / 2, t.y + r + 8 + h], [t.x + r + 8, t.y + h / 3], [t.x - r - 8 - t.w, t.y + h / 3]];
    const p = spots.map(([x, y]) => placed(t.s, x, y, t.w, h)).find(c => inside(c.box, sc) && !boxes.some(o => overlaps(c.box, o)));
    if (!p) continue;
    boxes.push(p.box);
    out.push(p);
  }
  return out;
}
// The play HUD on short screens (a phone held sideways): the panels and the minimap shrink toward their corners so
// they cover less of the map, and words keep a margin from the edge that reads on a small screen. Pure (no DOM).
import { Box } from './labels';

const FULL_CSS_H = 720;   // this tall (CSS px) or taller: the HUD at full size
const SHORT_CSS_H = 390;  // this short or shorter: the HUD at HUD_MIN
export const HUD_MIN = 0.7;
const MARGIN = 12;        // canvas units at full size
const MARGIN_CSS = 8;     // at least this many CSS px on a small screen

// the HUD's scale for a canvas shown cssH CSS px tall
export function hudScale(cssH: number) {
  const k = (cssH - SHORT_CSS_H) / (FULL_CSS_H - SHORT_CSS_H);
  return HUD_MIN + (1 - HUD_MIN) * Math.max(0, Math.min(1, k));
}
// a box scaled by k toward its anchor (the screen corner or edge it sits on)
export function scaleBox(b: Box, ax: number, ay: number, k: number): Box {
  return [ax + (b[0] - ax) * k, ay + (b[1] - ay) * k, ax + (b[2] - ax) * k, ay + (b[3] - ay) * k];
}
// how far words stay inside the edge, in canvas units, for a canvas canvasW units wide shown cssW CSS px wide
export function edgeMargin(cssW: number, canvasW: number) {
  return Math.max(MARGIN, MARGIN_CSS * canvasW / cssW);
}
// Words over the map never sit on each other: YOU keeps its spot, the goal's name and the name tags move or hide,
// and everything stays inside the screen by a margin.
import { describe, it, expect } from 'vitest';
import { Box, Screen, overlaps, placeYou, placeGoal, placeTags } from '../web/src/labels';
import { hudScale, scaleBox, edgeMargin, HUD_MIN } from '../web/src/hud';

const SC: Screen = { w: 1920, h: 1080, margin: 12 };
const H = 22, R = 10;   // text height, actor radius on screen
const insideScreen = (b: Box, sc = SC) => b[0] >= sc.margin && b[1] >= sc.margin && b[2] <= sc.w - sc.margin && b[3] <= sc.h - sc.margin;
const noTwoOverlap = (bs: Box[]) => bs.every((a, i) => bs.every((b, j) => i === j || !overlaps(a, b)));

describe('YOU and the name tags', () => {
  it('YOU keeps its spot under the light; a teammate on top of it moves to a free side', () => {
    const you = placeYou(960, 540, 600, 60, H, SC)!;
    expect(you.x).toBe(930);
    expect(you.y).toBe(600);
    // the teammate stands right under the light: its tag below it would read "YOUnatos"
    const tags = placeTags([{ s: 'Fudge', x: 960, y: 560, w: 70 }], R, H, [you.box], SC);
    expect(tags).toHaveLength(1);
    expect(overlaps(tags[0].box, you.box)).toBe(false);
  });

  it('five actors on one spot: no two words overlap, and the ones with no free side hide', () => {
    const you = placeYou(960, 540, 580, 60, H, SC)!;
    const five = ['Blaber', 'Fudge', 'Jojopyun', 'Berserker', 'Vulcan'].map(s => ({ s, x: 960, y: 540, w: 110 }));
    const tags = placeTags(five, R, H, [you.box], SC);
    expect(tags.length).toBeGreaterThan(0);
    expect(tags.length).toBeLessThan(5);
    expect(noTwoOverlap([you.box, ...tags.map(t => t.box)])).toBe(true);
  });

  it('a tag never sits on a box to avoid (a HUD panel)', () => {
    const panel: Box = [28, 26, 668, 176];
    const tags = placeTags([{ s: 'Blaber', x: 300, y: 190, w: 90 }], R, H, [panel], SC);
    expect(tags).toHaveLength(1);
    expect(overlaps(tags[0].box, panel)).toBe(false);
  });

  it('a tag at the top edge moves below its actor instead of leaving the screen', () => {
    const [t] = placeTags([{ s: 'Blaber', x: 900, y: 20, w: 90 }], R, H, [], SC);
    expect(insideScreen(t.box)).toBe(true);
    expect(t.y).toBeGreaterThan(20);
  });

  it('YOU stays inside the screen when the light is at an edge, and is not drawn off the screen', () => {
    expect(insideScreen(placeYou(5, 1070, 1110, 60, H, SC)!.box)).toBe(true);
    expect(placeYou(-50, 500, 560, 60, H, SC)).toBeNull();
  });
});

describe("the goal's name", () => {
  it('above its ring when that is free', () => {
    const p = placeGoal('HOME TOWER', 960, 500, 460, 540, 200, H, [], SC)!;
    expect(p.box[3]).toBeLessThanOrEqual(460);
  });
  it('below its ring when YOU holds the spot above', () => {
    const you = placeYou(960, 420, 440, 60, H, SC)!;
    const p = placeGoal('HOME TOWER', 960, 500, 460, 540, 200, H, [you.box], SC)!;
    expect(overlaps(p.box, you.box)).toBe(false);
    expect(p.box[1]).toBeGreaterThanOrEqual(540);
  });
  it('a goal at the top of a phone screen keeps its name inside the screen (not clipped off the top)', () => {
    const phone: Screen = { w: 1920, h: 1080, margin: 20 };
    const p = placeGoal('HOME TOWER', 960, 15, -40, 70, 200, H, [], phone)!;
    expect(insideScreen(p.box, phone)).toBe(true);
  });
  it('off the screen: no name', () => {
    expect(placeGoal('HOME TOWER', 960, -300, -340, -260, 200, H, [], SC)).toBeNull();
  });
});

describe('the HUD on short screens', () => {
  it('full size on the booth screen, smaller on a phone held sideways, never below the floor', () => {
    expect(hudScale(1080)).toBe(1);
    expect(hudScale(720)).toBe(1);
    expect(hudScale(390)).toBe(HUD_MIN);
    expect(hudScale(200)).toBe(HUD_MIN);
    expect(hudScale(500)).toBeGreaterThan(HUD_MIN);
    expect(hudScale(500)).toBeLessThan(1);
  });
  it('a panel shrinks toward its corner and covers less of the map', () => {
    const b = scaleBox([28, 26, 668, 176], 0, 0, 0.7);
    expect(b[0]).toBeCloseTo(19.6); expect(b[2]).toBeCloseTo(467.6);
    const m = scaleBox([40, 680, 300, 1060], 0, 1080, 0.5);
    expect(m[3]).toBeCloseTo(1070); expect(m[1]).toBeCloseTo(880);
  });
  it('the edge margin is at least 8 CSS px on a small screen', () => {
    expect(edgeMargin(1920, 1920)).toBe(12);
    expect(edgeMargin(693, 1920) * 693 / 1920).toBeCloseTo(8);
  });
});
// Where to go. The intro card first frames the runner and the goal together, in the screen area between the intro's
// text band and its prompt, then eases into the follow camera before the level starts. In play, while the goal is off
// the screen, a gold arrow at the screen's edge points to it. At level start the red vignette is light, so the first
// frame reads: you, the goal's direction, the walls. Pure: main.ts and render.ts draw what these return.
import { W, H, Cam, Box } from './render';
import { MAPN } from './engine';

type Pt = [number, number];
export const FOLLOW_SPAN = 7600;           // the play camera: map units across the screen height
export const FRAME_BOX: Box = [140, 480, W - 140, 900];   // screen area the intro frames both in (below its text band)
export const FRAME_S = 1.6;                // intro seconds with both in frame
export const EASE_S = 1.3;                 // then this long to ease into the follow camera (both within the 3 s intro)
export const ARROW_BOX: Box = [300, 230, W - 90, H - 110];   // the arrow runs on this box's edge, clear of the HUD
const CALM_S = 3;                          // seconds of play over which the vignette comes up to full strength
const CALM_MIN = 0.35;                     // its strength at the very start

// the play camera on the runner, kept from showing much past the map's edges
export function followCam(x: number, y: number, span = FOLLOW_SPAN): Cam {
  const half = span / 2 * (W / H);
  return {
    cx: Math.max(half * 0.55, Math.min(MAPN - half * 0.55, x)),
    cy: Math.max(span * 0.3, Math.min(MAPN - span * 0.3, y)),
    span,
  };
}

// a camera that puts both points inside `box` on the screen, with their midpoint at its centre, never closer than play
export function frameBoth(a: Pt, b: Pt, box: Box = FRAME_BOX): Cam {
  const [x0, y0, x1, y1] = box;
  const span = Math.max(FOLLOW_SPAN, Math.abs(a[1] - b[1]) * H / (y1 - y0), Math.abs(a[0] - b[0]) * H / (x1 - x0));
  const s = H / span;
  return {
    cx: (a[0] + b[0]) / 2 - ((x0 + x1) / 2 - W / 2) / s,
    cy: (a[1] + b[1]) / 2 + ((y0 + y1) / 2 - H / 2) / s,
    span,
  };
}

// the intro camera at t seconds into the card: both in frame, then eased into the follow camera
export function introCam(runner: Pt, goal: Pt, t: number): Cam {
  const k = smooth((t - FRAME_S) / EASE_S);
  return blendCam(frameBoth(runner, goal), followCam(runner[0], runner[1]), k);
}

// k = 0: a, k = 1: b; the span blends geometrically, so the zoom reads steady
export function blendCam(a: Cam, b: Cam, k: number): Cam {
  return { cx: a.cx + (b.cx - a.cx) * k, cy: a.cy + (b.cy - a.cy) * k, span: a.span * Math.pow(b.span / a.span, k) };
}

export interface Arrow { x: number; y: number; angle: number }   // screen point, and the direction it points (radians)
// the arrow to a goal drawn at screen point p: null while p is on the screen, else where the line from the box's
// centre to p leaves `box`
export function edgeArrow(p: Pt, box: Box = ARROW_BOX): Arrow | null {
  if (p[0] >= 0 && p[0] <= W && p[1] >= 0 && p[1] <= H) return null;
  const [x0, y0, x1, y1] = box;
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, dx = p[0] - cx, dy = p[1] - cy;
  const tx = dx ? ((dx > 0 ? x1 : x0) - cx) / dx : Infinity, ty = dy ? ((dy > 0 ? y1 : y0) - cy) / dy : Infinity;
  const t = Math.min(tx, ty);
  return { x: cx + dx * t, y: cy + dy * t, angle: Math.atan2(dy, dx) };
}

// the vignette's strength t seconds into play: light at the start, full after CALM_S
export function vignetteStrength(t: number) { return 1 - (1 - CALM_MIN) * (1 - smooth(t / CALM_S)); }

function smooth(x: number) {
  const k = Math.max(0, Math.min(1, x));
  return k * k * (3 - 2 * k);
}
```

```text
The command displayed the contents of several web source and test files, and it finished successfully with exit code 0.
```

### Read web/src/labels.ts

### Ran cat web/src/guide.ts web/src/hud.ts; grep -n "label\|runner\|light\|you\|YOU" web/src/slab.ts | head -60

```text
// Where to go. The intro card first frames the runner and the goal together, in the screen area between the intro's
// text band and its prompt, then eases into the follow camera before the level starts. In play, while the goal is off
// the screen, a gold arrow at the screen's edge points to it. At level start the red vignette is light, so the first
// frame reads: you, the goal's direction, the walls. Pure: main.ts and render.ts draw what these return.
import { W, H, Cam, Box } from './render';
import { MAPN } from './engine';

type Pt = [number, number];
export const FOLLOW_SPAN = 7600;           // the play camera: map units across the screen height
export const FRAME_BOX: Box = [140, 480, W - 140, 900];   // screen area the intro frames both in (below its text band)
export const FRAME_S = 1.6;                // intro seconds with both in frame
export const EASE_S = 1.3;                 // then this long to ease into the follow camera (both within the 3 s intro)
export const ARROW_BOX: Box = [300, 230, W - 90, H - 110];   // the arrow runs on this box's edge, clear of the HUD
const CALM_S = 3;                          // seconds of play over which the vignette comes up to full strength
const CALM_MIN = 0.35;                     // its strength at the very start

// the play camera on the runner, kept from showing much past the map's edges
export function followCam(x: number, y: number, span = FOLLOW_SPAN): Cam {
  const half = span / 2 * (W / H);
  return {
    cx: Math.max(half * 0.55, Math.min(MAPN - half * 0.55, x)),
    cy: Math.max(span * 0.3, Math.min(MAPN - span * 0.3, y)),
    span,
  };
}

// a camera that puts both points inside `box` on the screen, with their midpoint at its centre, never closer than play
export function frameBoth(a: Pt, b: Pt, box: Box = FRAME_BOX): Cam {
  const [x0, y0, x1, y1] = box;
  const span = Math.max(FOLLOW_SPAN, Math.abs(a[1] - b[1]) * H / (y1 - y0), Math.abs(a[0] - b[0]) * H / (x1 - x0));
  const s = H / span;
  return {
    cx: (a[0] + b[0]) / 2 - ((x0 + x1) / 2 - W / 2) / s,
    cy: (a[1] + b[1]) / 2 + ((y0 + y1) / 2 - H / 2) / s,
    span,
  };
}

// the intro camera at t seconds into the card: both in frame, then eased into the follow camera
export function introCam(runner: Pt, goal: Pt, t: number): Cam {
  const k = smooth((t - FRAME_S) / EASE_S);
  return blendCam(frameBoth(runner, goal), followCam(runner[0], runner[1]), k);
}

// k = 0: a, k = 1: b; the span blends geometrically, so the zoom reads steady
export function blendCam(a: Cam, b: Cam, k: number): Cam {
  return { cx: a.cx + (b.cx - a.cx) * k, cy: a.cy + (b.cy - a.cy) * k, span: a.span * Math.pow(b.span / a.span, k) };
}

export interface Arrow { x: number; y: number; angle: number }   // screen point, and the direction it points (radians)
// the arrow to a goal drawn at screen point p: null while p is on the screen, else where the line from the box's
// centre to p leaves `box`
export function edgeArrow(p: Pt, box: Box = ARROW_BOX): Arrow | null {
  if (p[0] >= 0 && p[0] <= W && p[1] >= 0 && p[1] <= H) return null;
  const [x0, y0, x1, y1] = box;
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, dx = p[0] - cx, dy = p[1] - cy;
  const tx = dx ? ((dx > 0 ? x1 : x0) - cx) / dx : Infinity, ty = dy ? ((dy > 0 ? y1 : y0) - cy) / dy : Infinity;
  const t = Math.min(tx, ty);
  return { x: cx + dx * t, y: cy + dy * t, angle: Math.atan2(dy, dx) };
}

// the vignette's strength t seconds into play: light at the start, full after CALM_S
export function vignetteStrength(t: number) { return 1 - (1 - CALM_MIN) * (1 - smooth(t / CALM_S)); }

function smooth(x: number) {
  const k = Math.max(0, Math.min(1, x));
  return k * k * (3 - 2 * k);
}
// The play HUD on short screens (a phone held sideways): the panels and the minimap shrink toward their corners so
// they cover less of the map, and words keep a margin from the edge that reads on a small screen. Pure (no DOM).
import { Box } from './labels';

const FULL_CSS_H = 720;   // this tall (CSS px) or taller: the HUD at full size
const SHORT_CSS_H = 390;  // this short or shorter: the HUD at HUD_MIN
export const HUD_MIN = 0.7;
const MARGIN = 12;        // canvas units at full size
const MARGIN_CSS = 8;     // at least this many CSS px on a small screen

// the HUD's scale for a canvas shown cssH CSS px tall
export function hudScale(cssH: number) {
  const k = (cssH - SHORT_CSS_H) / (FULL_CSS_H - SHORT_CSS_H);
  return HUD_MIN + (1 - HUD_MIN) * Math.max(0, Math.min(1, k));
}
// a box scaled by k toward its anchor (the screen corner or edge it sits on)
export function scaleBox(b: Box, ax: number, ay: number, k: number): Box {
  return [ax + (b[0] - ax) * k, ay + (b[1] - ay) * k, ax + (b[2] - ax) * k, ay + (b[3] - ay) * k];
}
// how far words stay inside the edge, in canvas units, for a canvas canvasW units wide shown cssW CSS px wide
export function edgeMargin(cssW: number, canvasW: number) {
  return Math.max(MARGIN, MARGIN_CSS * canvasW / cssW);
}
2:// are untouched: main.ts draws the HUD, labels and cards on the 2D canvas on top, transparent where the slab shows.
3:// Budget: one draw call for the board, instanced pucks and domes, one point light (the runner) plus one key light,
26:// the runner: gold, with a small light pool and halo, so a red dome beside it still reads red
33:  runner: [number, number] | null;       // the fan's light, if it is on the board
34:  pulse: number;                         // seconds, for the goal ring's pulse and the light's flicker
56:  private runner: Mesh;
58:  private light: PointLight;
79:    this.runner = new Mesh(new SphereGeometry(55, 20, 12), new MeshBasicMaterial({ color: COL.gold }));
83:    this.light = new PointLight(0xffd27a, LIGHT_I, LIGHT_RANGE, 2);
92:    this.rest = [board, this.pucks, this.runner, this.halo, this.goal, ...this.paths];
93:    this.scene.add(board, this.pucks, this.domes, this.runner, this.halo, this.light, this.goal, ...this.paths);
111:    this.placeDomes(f.run, f.t, f.circles, f.runner);
112:    this.placeRunner(f.runner, f.pulse);
176:  private placeDomes(run: Run, t: number, circles: boolean, runner: [number, number] | null) {
186:    (this.domeLook.uniforms.uRunner.value as Vector2).set(runner?.[0] ?? NOWHERE, runner?.[1] ?? NOWHERE);
189:  // the runner: a small bright gold light that lights the stone around it (kept in the scene so the lights never change)
191:    this.runner.visible = this.halo.visible = !!at;
192:    this.light.intensity = at ? LIGHT_I : 0;
195:    this.runner.position.set(at[0], at[1], RUNNER_Z);
198:    this.light.position.set(at[0], at[1], LIGHT_Z);
219:// The texture is render.ts slabLayerCanvas (a light floor with faint worn paths, dark stone tops with a lighter rim, no
221:// side takes its colour from that swatch. The layer itself also lights the board (emissive), so the floor reads even
222:// where no light falls.
276:// Red light from inside: the floor disc brightens toward its edge, a bright band marks the ground circle (the edge of
277:// sight, readable by shape as well as colour; it widens on the side facing a runner within 1.5x the radius, as in 2D),
278:// and the shell glows at its rim. Additive, so it only ever adds light.
```

```text
The command printed the contents of two web source files and matched lines in a third, finishing successfully with exit code 0, though part of the output was truncated.
```

### Ran cat tests/labels.test.ts tests/text.test.ts; grep -rn "hudScale\|HUD_MIN\|edgeArrow\|ARROW_BOX\|drawnLabels\|labels()\|placeYou\|placeTags\|placeGoal" tests web/src scripts --include=*.ts --include=*.mjs | grep -v "^web/src/labels.ts"

```text
// Words over the map never sit on each other: YOU keeps its spot, the goal's name and the name tags move or hide,
// and everything stays inside the screen by a margin.
import { describe, it, expect } from 'vitest';
import { Box, Screen, overlaps, placeYou, placeGoal, placeTags } from '../web/src/labels';
import { hudScale, scaleBox, edgeMargin, HUD_MIN } from '../web/src/hud';

const SC: Screen = { w: 1920, h: 1080, margin: 12 };
const H = 22, R = 10;   // text height, actor radius on screen
const insideScreen = (b: Box, sc = SC) => b[0] >= sc.margin && b[1] >= sc.margin && b[2] <= sc.w - sc.margin && b[3] <= sc.h - sc.margin;
const noTwoOverlap = (bs: Box[]) => bs.every((a, i) => bs.every((b, j) => i === j || !overlaps(a, b)));

describe('YOU and the name tags', () => {
  it('YOU keeps its spot under the light; a teammate on top of it moves to a free side', () => {
    const you = placeYou(960, 540, 600, 60, H, SC)!;
    expect(you.x).toBe(930);
    expect(you.y).toBe(600);
    // the teammate stands right under the light: its tag below it would read "YOUnatos"
    const tags = placeTags([{ s: 'Fudge', x: 960, y: 560, w: 70 }], R, H, [you.box], SC);
    expect(tags).toHaveLength(1);
    expect(overlaps(tags[0].box, you.box)).toBe(false);
  });

  it('five actors on one spot: no two words overlap, and the ones with no free side hide', () => {
    const you = placeYou(960, 540, 580, 60, H, SC)!;
    const five = ['Blaber', 'Fudge', 'Jojopyun', 'Berserker', 'Vulcan'].map(s => ({ s, x: 960, y: 540, w: 110 }));
    const tags = placeTags(five, R, H, [you.box], SC);
    expect(tags.length).toBeGreaterThan(0);
    expect(tags.length).toBeLessThan(5);
    expect(noTwoOverlap([you.box, ...tags.map(t => t.box)])).toBe(true);
  });

  it('a tag never sits on a box to avoid (a HUD panel)', () => {
    const panel: Box = [28, 26, 668, 176];
    const tags = placeTags([{ s: 'Blaber', x: 300, y: 190, w: 90 }], R, H, [panel], SC);
    expect(tags).toHaveLength(1);
    expect(overlaps(tags[0].box, panel)).toBe(false);
  });

  it('a tag at the top edge moves below its actor instead of leaving the screen', () => {
    const [t] = placeTags([{ s: 'Blaber', x: 900, y: 20, w: 90 }], R, H, [], SC);
    expect(insideScreen(t.box)).toBe(true);
    expect(t.y).toBeGreaterThan(20);
  });

  it('YOU stays inside the screen when the light is at an edge, and is not drawn off the screen', () => {
    expect(insideScreen(placeYou(5, 1070, 1110, 60, H, SC)!.box)).toBe(true);
    expect(placeYou(-50, 500, 560, 60, H, SC)).toBeNull();
  });
});

describe("the goal's name", () => {
  it('above its ring when that is free', () => {
    const p = placeGoal('HOME TOWER', 960, 500, 460, 540, 200, H, [], SC)!;
    expect(p.box[3]).toBeLessThanOrEqual(460);
  });
  it('below its ring when YOU holds the spot above', () => {
    const you = placeYou(960, 420, 440, 60, H, SC)!;
    const p = placeGoal('HOME TOWER', 960, 500, 460, 540, 200, H, [you.box], SC)!;
    expect(overlaps(p.box, you.box)).toBe(false);
    expect(p.box[1]).toBeGreaterThanOrEqual(540);
  });
  it('a goal at the top of a phone screen keeps its name inside the screen (not clipped off the top)', () => {
    const phone: Screen = { w: 1920, h: 1080, margin: 20 };
    const p = placeGoal('HOME TOWER', 960, 15, -40, 70, 200, H, [], phone)!;
    expect(insideScreen(p.box, phone)).toBe(true);
  });
  it('off the screen: no name', () => {
    expect(placeGoal('HOME TOWER', 960, -300, -340, -260, 200, H, [], SC)).toBeNull();
  });
});

describe('the HUD on short screens', () => {
  it('full size on the booth screen, smaller on a phone held sideways, never below the floor', () => {
    expect(hudScale(1080)).toBe(1);
    expect(hudScale(720)).toBe(1);
    expect(hudScale(390)).toBe(HUD_MIN);
    expect(hudScale(200)).toBe(HUD_MIN);
    expect(hudScale(500)).toBeGreaterThan(HUD_MIN);
    expect(hudScale(500)).toBeLessThan(1);
  });
  it('a panel shrinks toward its corner and covers less of the map', () => {
    const b = scaleBox([28, 26, 668, 176], 0, 0, 0.7);
    expect(b[0]).toBeCloseTo(19.6); expect(b[2]).toBeCloseTo(467.6);
    const m = scaleBox([40, 680, 300, 1060], 0, 1080, 0.5);
    expect(m[3]).toBeCloseTo(1070); expect(m[1]).toBeCloseTo(880);
  });
  it('the edge margin is at least 8 CSS px on a small screen', () => {
    expect(edgeMargin(1920, 1920)).toBe(12);
    expect(edgeMargin(693, 1920) * 693 / 1920).toBeCloseTo(8);
  });
});
// Result-screen text wraps to the panel and is never cut with an ellipsis; one-liners shrink to fit.
// A fake 2D context measures every character as half the font size wide.
import { describe, it, expect } from 'vitest';
import { wrapText, fitSize } from '../web/src/render';

function fakeCtx() {
  const g = {
    font: '',
    measureText: (s: string) => ({ width: s.length * +(g.font.match(/(\d+)px/)?.[1] ?? 0) / 2 }),
  };
  return g as unknown as CanvasRenderingContext2D;
}

describe('wrapText', () => {
  const g = fakeCtx();   // size 20: 10 px a character

  it('breaks between words at the width and keeps every character', () => {
    const lines = wrapText(g, 'aa bb cc dd', 50, 20);
    expect(lines).toEqual(['aa bb', 'cc dd']);
    expect(lines.join(' ')).toBe('aa bb cc dd');
    expect(lines.some(l => l.includes('\u2026'))).toBe(false);
  });

  it('a short text stays on one line', () => {
    expect(wrapText(g, 'aa bb', 500, 20)).toEqual(['aa bb']);
  });

  it('later lines take their own width, and a run of spaces inside a line is kept', () => {
    expect(wrapText(g, '00:10  aa bb cc', 120, 20, 600, 60)).toEqual(['00:10  aa bb', 'cc']);
  });

  it('a word longer than the width gets a line of its own, whole', () => {
    expect(wrapText(g, 'aa abcdefghij bb', 50, 20)).toEqual(['aa', 'abcdefghij', 'bb']);
  });

  it('sets the font it measured with', () => {
    wrapText(g, 'aa', 50, 28, 800);
    expect(g.font).toMatch(/^800 28px /);
  });
});

describe('fitSize', () => {
  const g = fakeCtx();
  it('keeps the size when the line fits', () => {
    expect(fitSize(g, 'abcde', 100, 40)).toBe(40);    // 100 px at 40
  });
  it('shrinks to the size at which the line fits', () => {
    const size = fitSize(g, 'abcdefghij', 100, 40);  // 200 px at 40
    expect(size).toBe(20);
    g.font = `700 ${size}px x`;
    expect(g.measureText('abcdefghij').width).toBeLessThanOrEqual(100);
  });
});
tests/e2e/booth.spec.ts:616:    const { words, hud } = await page.evaluate(() => (window as any).__fog.labels());
tests/labels.test.ts:4:import { Box, Screen, overlaps, placeYou, placeGoal, placeTags } from '../web/src/labels';
tests/labels.test.ts:5:import { hudScale, scaleBox, edgeMargin, HUD_MIN } from '../web/src/hud';
tests/labels.test.ts:14:    const you = placeYou(960, 540, 600, 60, H, SC)!;
tests/labels.test.ts:18:    const tags = placeTags([{ s: 'Fudge', x: 960, y: 560, w: 70 }], R, H, [you.box], SC);
tests/labels.test.ts:24:    const you = placeYou(960, 540, 580, 60, H, SC)!;
tests/labels.test.ts:26:    const tags = placeTags(five, R, H, [you.box], SC);
tests/labels.test.ts:34:    const tags = placeTags([{ s: 'Blaber', x: 300, y: 190, w: 90 }], R, H, [panel], SC);
tests/labels.test.ts:40:    const [t] = placeTags([{ s: 'Blaber', x: 900, y: 20, w: 90 }], R, H, [], SC);
tests/labels.test.ts:46:    expect(insideScreen(placeYou(5, 1070, 1110, 60, H, SC)!.box)).toBe(true);
tests/labels.test.ts:47:    expect(placeYou(-50, 500, 560, 60, H, SC)).toBeNull();
tests/labels.test.ts:53:    const p = placeGoal('HOME TOWER', 960, 500, 460, 540, 200, H, [], SC)!;
tests/labels.test.ts:57:    const you = placeYou(960, 420, 440, 60, H, SC)!;
tests/labels.test.ts:58:    const p = placeGoal('HOME TOWER', 960, 500, 460, 540, 200, H, [you.box], SC)!;
tests/labels.test.ts:64:    const p = placeGoal('HOME TOWER', 960, 15, -40, 70, 200, H, [], phone)!;
tests/labels.test.ts:68:    expect(placeGoal('HOME TOWER', 960, -300, -340, -260, 200, H, [], SC)).toBeNull();
tests/labels.test.ts:74:    expect(hudScale(1080)).toBe(1);
tests/labels.test.ts:75:    expect(hudScale(720)).toBe(1);
tests/labels.test.ts:76:    expect(hudScale(390)).toBe(HUD_MIN);
tests/labels.test.ts:77:    expect(hudScale(200)).toBe(HUD_MIN);
tests/labels.test.ts:78:    expect(hudScale(500)).toBeGreaterThan(HUD_MIN);
tests/labels.test.ts:79:    expect(hudScale(500)).toBeLessThan(1);
tests/guide.test.ts:4:import { introCam, frameBoth, followCam, blendCam, edgeArrow, vignetteStrength, FRAME_BOX, FRAME_S, EASE_S, ARROW_BOX, FOLLOW_SPAN } from '../web/src/guide';
tests/guide.test.ts:61:    expect(edgeArrow([W / 2, H / 2])).toBeNull();
tests/guide.test.ts:62:    expect(edgeArrow([5, H - 5])).toBeNull();
tests/guide.test.ts:67:      const a = edgeArrow(p)!;
tests/guide.test.ts:69:      const [x0, y0, x1, y1] = ARROW_BOX;
tests/guide.test.ts:70:      expect(inside([a.x, a.y], ARROW_BOX)).toBe(true);
tests/guide.test.ts:79:    expect(edgeArrow([W + 500, (ARROW_BOX[1] + ARROW_BOX[3]) / 2])!.angle).toBeCloseTo(0);
tests/guide.test.ts:80:    expect(edgeArrow([(ARROW_BOX[0] + ARROW_BOX[2]) / 2, -500])!.angle).toBeCloseTo(-Math.PI / 2);
web/src/hud.ts:6:const SHORT_CSS_H = 390;  // this short or shorter: the HUD at HUD_MIN
web/src/hud.ts:7:export const HUD_MIN = 0.7;
web/src/hud.ts:12:export function hudScale(cssH: number) {
web/src/hud.ts:14:  return HUD_MIN + (1 - HUD_MIN) * Math.max(0, Math.min(1, k));
web/src/main.ts:2:import { W, H, COL, FONT, Cam, Box, Project, drawMap, drawWorld, drawFan, drawBump, drawSlabLabels, drawSlabYou, drawGoalArrow, vignette, minimap, minimapBox, text, panel, setMap, setWalls, slabLayerCanvas, goalLabel, toScreen, wrapText, fitSize, setEdgeMargin, drawnLabels } from './render';
web/src/main.ts:3:import { hudScale, scaleBox, edgeMargin } from './hud';
web/src/main.ts:17:import { introCam, followCam, blendCam, edgeArrow, vignetteStrength } from './guide';
web/src/main.ts:677:  const a = edgeArrow(at);
web/src/main.ts:797:  hudK = hudScale(H * sc);
web/src/main.ts:826:    labels: () => ({ words: drawnLabels(), hud: playHud() }),
web/src/guide.ts:13:export const ARROW_BOX: Box = [300, 230, W - 90, H - 110];   // the arrow runs on this box's edge, clear of the HUD
web/src/guide.ts:53:export function edgeArrow(p: Pt, box: Box = ARROW_BOX): Arrow | null {
web/src/slab.ts:113:    this.placeGoal(f.run, f.pulse);
web/src/slab.ts:201:  private placeGoal(run: Run, pulse: number) {
web/src/render.ts:4:import { Box, Placed, Screen, placeYou, placeGoal, placeTags } from './labels';
web/src/render.ts:21:export function drawnLabels() { return drawnWords.map(p => ({ s: p.s, box: p.box })); }
web/src/render.ts:257:  const gp = placeGoal(name, goal.x, goal.y, goal.top, goal.bottom, g.measureText(name).width, gs, taken, screen);
web/src/render.ts:261:  const placed = placeTags(tags.map(t => ({ ...t, w: g.measureText(t.s).width })), Math.max(7, 120 * s), fs, taken, screen);
web/src/render.ts:275:  return placeYou(sx, sy, sy + Math.max(10, 150 * s) * 2.6 + 14, g.measureText('YOU').width, fs, screen);
```

```text
The command printed the contents of two test files and returned grep matches from the web source and scripts, with the output partly truncated.
```

### Read tests/e2e/booth.spec.ts

### Ran cat web/src/session.ts; sed -n 1,120p tests/e2e/slab.spec.ts; sed -n 1,130p web/src/slab.ts; sed -n 180,215p web/src/slab.ts; cat playwright.config.ts; ls docs/junie-logs; cat package.json

```text
// How long a booth session takes, screen by screen. main.ts runs the screens with these times; scripts/runlength.mjs
// adds them to the play time of headless bot sessions. scripts/runlength.mjs imports this file as it is (Node type
// stripping): types only, no TypeScript-only syntax and no imports.

export const INTRO_S = 3;         // the intro counts down and starts the level by itself; a press starts it at once
                                  // (a bot never presses: it waits the whole intro)
export const RESULT_PRESS_S = 3;  // a fan presses for the next level about 3 s into the result screen
export const FINAL_S = 2;         // the final score, then the initials screen by itself
export const INITIALS_S = 12;     // a fan picks three letters

// one session: each level's intro, play (seconds until it ended, the wait before the first move included) and
// result screen, then the final screen and the initials
export function sessionSeconds(playSeconds: number[]): number {
  const levels = playSeconds.reduce((sum, t) => sum + INTRO_S + t + RESULT_PRESS_S, 0);
  return levels + FINAL_S + INITIALS_S;
}

const COUNT = ['Zero', 'One', 'Two', 'Three', 'Four', 'Five'];

// the attract screen's line from the measured median session, e.g. "Three levels · about 2½ minutes"
export function runLine(levels: number, medianSeconds: number): string {
  const halves = Math.round(medianSeconds / 30);   // to the nearest half minute
  const min = Math.floor(halves / 2), half = halves % 2 === 1;
  const about = halves <= 2 ? 'about a minute' : `about ${min}${half ? '½' : ''} minutes`;
  return `${COUNT[levels] ?? String(levels)} levels · ${about}`;
}
// The slab view on the screen: the 3D board renders, the runner is a light, a sight dome's ground circle sits at the
// engine's radius (checked by projecting the engine's own position), and ?view=flat keeps the 2D drawing.
// Runs in the "slab" Playwright project against the test build (npm run build:test); skips without level data.
import { test, expect, Page } from '@playwright/test';
import { existsSync } from 'node:fs';

test.skip(!existsSync('web/dist-test/data/index.json'), 'no level data in the test build');

// attract -> intro -> play on the film-capture clock, a second into the level
async function playOnFilmClock(page: Page, url = '/') {
  await page.goto(url);
  await page.waitForFunction(() => (window as any).__fog?.state().state === 'attract', null, { timeout: 30000 });
  await page.evaluate(() => {
    const f = (window as any).__fog;
    f.manual(true);
    f.press('ArrowRight'); f.release('ArrowRight');
  });
  await page.waitForFunction(() => (window as any).__fog.state().state === 'intro');
  await page.evaluate(() => {
    const f = (window as any).__fog;
    f.tick(60);
    f.press('ArrowUp'); f.release('ArrowUp');
    f.tick(60);
  });
  expect(await page.evaluate(() => (window as any).__fog.state().state)).toBe('play');
}

test('the slab view renders: a lit board, and the runner brighter than the stone around it', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(String(e)));
  await playOnFilmClock(page);
  expect(await page.evaluate(() => (window as any).__fog.slab())).toBe(true);
  const look = await page.evaluate(() => {
    const f = (window as any).__fog, r = f.run();
    f.tick(1);
    const c = document.getElementById('slab') as HTMLCanvasElement;
    const copy = document.createElement('canvas'); copy.width = c.width; copy.height = c.height;
    const g = copy.getContext('2d')!; g.drawImage(c, 0, 0);
    const k = c.width / 1920;
    const lum = (x: number, y: number) => {
      const p = g.getImageData(Math.round(x * k), Math.round(y * k), 1, 1).data;
      return 0.2126 * p[0] + 0.7152 * p[1] + 0.0722 * p[2];
    };
    const all: number[] = [];
    for (let x = 40; x < 1920; x += 80) for (let y = 40; y < 1080; y += 80) all.push(lum(x, y));
    const [sx, sy] = f.project(r.x, r.y, 60);
    const ring: number[] = [];
    for (let a = 0; a < 16; a++) ring.push(lum(sx + 260 * Math.cos(a * Math.PI / 8), sy + 260 * Math.sin(a * Math.PI / 8)));
    return { mean: all.reduce((a, b) => a + b, 0) / all.length, runner: lum(sx, sy), ring: ring.sort((a, b) => a - b)[8] };
  });
  await page.screenshot({ path: test.info().outputPath('slab-play.png') });
  expect(look.mean, 'not a black frame').toBeGreaterThan(8);
  expect(look.runner, 'the runner is a light').toBeGreaterThan(look.ring + 40);
  expect(errors).toEqual([]);
});

test("the slab view draws a dome's ground circle within one cell of the engine radius", async ({ page }) => {
  await playOnFilmClock(page);
  const found = await page.evaluate(() => {
    const f = (window as any).__fog, r = f.run();
    const RC = 1150, WC = 100;
    const e = r.enemies.map((x: any) => x.tr).find((tr: any) => tr.isAlive(r.t) && !Number.isNaN(tr.at(r.t)[0]));
    if (!e) return null;
    const [ex, ey] = e.at(r.t);
    f.view(ex, ey, 7600);   // camera on the enemy, the play view's span and tilt
    // one frame with nothing on the slab canvas but this enemy's ground circle (no board, pieces, shell or other
    // domes; the 2D overlay is a separate canvas), so the only red edge is the one the player reads as "seen"
    f.ring(ex, ey);
    const c = document.getElementById('slab') as HTMLCanvasElement;
    const copy = document.createElement('canvas'); copy.width = c.width; copy.height = c.height;
    const g = copy.getContext('2d')!; g.drawImage(c, 0, 0);
    const k = c.width / 1920;
    // how much redder than green a map point (z = 0) is drawn; null off screen
    const red = (x: number, y: number) => {
      const [sx, sy] = f.project(x, y, 0);
      if (sx < 0 || sx >= 1920 || sy < 0 || sy >= 1080) return null;
      const p = g.getImageData(Math.round(sx * k), Math.round(sy * k), 1, 1).data;
      return p[0] - p[1];
    };
    // along each way out from the enemy: the farthest distance still drawn red (the outer edge of the ground band)
    const edges: number[] = [];
    for (let a = 0; a < 16; a++) {
      const ux = Math.cos(a * Math.PI / 8), uy = Math.sin(a * Math.PI / 8);
      let at = -1, seen = false;
      for (let d = RC - 300; d <= RC + 300; d += 5) {
        const v = red(ex + ux * d, ey + uy * d);
        if (v === null) continue;
        seen = true;
        if (v > 60) at = d;
      }
      if (seen) edges.push(at);
    }
    return { edges, RC, WC };
  });
  test.skip(!found, 'no enemy alive at the start of this level');
  await page.screenshot({ path: test.info().outputPath('slab-dome.png') });
  const { edges, RC, WC } = found!;
  expect(edges.length, 'the ground circle is on screen around the enemy').toBeGreaterThan(8);
  for (const d of edges) expect(Math.abs(d - RC)).toBeLessThanOrEqual(WC);
});

// Only raised stone may look like a wall: every sampled floor cell is drawn clearly brighter than every sampled stone
// top. Cells come from walk.bin: floor with open floor two cells all round (no stone in front of it from the tilted
// camera), stone tops with stone two cells all round (off the lighter rim). Samples near a sight dome, a puck, the
// runner's light or the goal ring are left out: those add light on purpose.
const FLOOR_OVER_STONE = 25;   // luminance, 0-255
test('the slab view draws every floor cell clearly brighter than every stone top', async ({ page }) => {
  await playOnFilmClock(page);
  const looks = await page.evaluate(() => {
    const f = (window as any).__fog, r = f.run();
    const N = 150, WC = 100, WALL_H = 220, RC = 1150, RT = 1100;
    const m: Uint8Array = r.walk.m;
    const same = (i: number, j: number, want: number) => {
      for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) {
        const p = i + a, q = j + b;
        if ((p >= 0 && p < N && q >= 0 && q < N ? m[p * N + q] : 0) !== want) return false;
      }
      return true;
    };
    const lit: [number, number, number][] = [[r.x, r.y, 900], [r.L.goal[0], r.L.goal[1], 500]];
// The slab view: the play view drawn in 3D as a lit stone table (three.js, WebGL2). The rules, the input and the HUD
// are untouched: main.ts draws the HUD, labels and cards on the 2D canvas on top, transparent where the slab shows.
// Budget: one draw call for the board, instanced pucks and domes, one point light (the runner) plus one key light,
// no shadows. Everything drawn depends only on what render() is given, so the host-stepped film clock draws the same
// frame every time.
import {
  WebGLRenderer, Scene, PerspectiveCamera, Mesh, InstancedMesh, BufferGeometry, BufferAttribute, CanvasTexture,
  SRGBColorSpace, MeshStandardMaterial, MeshBasicMaterial, ShaderMaterial, SpriteMaterial, Sprite, DirectionalLight,
  PointLight, CylinderGeometry, SphereGeometry, CircleGeometry, RingGeometry, Matrix4, Color, Vector2, Vector3,
  AdditiveBlending, DoubleSide, Object3D,
} from 'three';
import { Run, Track, NWC, GOALR } from './engine';
import { W, H, COL, Cam } from './render';
import { Pt } from './walls';
import { boardGeometry, ribbon, cameraPose, sightRadius, Geo, DOME_SEGMENTS } from './slabgeo';

export const MAX_DPR = 1.5;
export const PUCK_H = 70;            // map units; name tags sit on top of the puck
export const PATH_Z = 12;            // the result paths, just above the floor (drawn over the walls)
const FOV = 30;                      // vertical, degrees
const PUCK_R = 120, TOWER_R = 80, TOWER_H = 240;
const MAX_PIECES = 48, MAX_DOMES = 32;
const STONE_SIDE = '#081419';        // the stone's sides: matte dark teal, darker than its tops (render.ts STONE_TOP)
const SWATCH = 16;                   // texture pixels of side colour in the texture's top-left corner (a walled corner)
const PATH_CORE_PX = 8, PATH_PX = 36;   // path on screen (1080p): the solid core, and the whole width with its glow
// the runner: gold, with a small light pool and halo, so a red dome beside it still reads red
const RUNNER_Z = 60, LIGHT_Z = 170, LIGHT_RANGE = 650, LIGHT_I = 3e4, HALO = 520;
const NOWHERE = -1e7;

export interface SlabFrame {
  cam: Cam; tilt: number; yaw: number;   // tilt from straight down and turn around the vertical, radians
  run: Run; t: number; circles: boolean;
  runner: [number, number] | null;       // the fan's light, if it is on the board
  pulse: number;                         // seconds, for the goal ring's pulse and the light's flicker
}
export interface SlabPaths { gold: Pt[]; white: Pt[]; green: Pt[] | null; span: number }

// null when there is no WebGL2 (the 2D view stays); keepFrames keeps each frame readable for film capture and tests
export function createSlab(canvas: HTMLCanvasElement, walkMask: Uint8Array, layer: HTMLCanvasElement, keepFrames: boolean): Slab | null {
  if (!hasWebGL2()) return null;
  try { return new Slab(canvas, walkMask, layer, keepFrames); } catch { return null; }
}
function hasWebGL2() {
  const gl = document.createElement('canvas').getContext('webgl2');
  gl?.getExtension('WEBGL_lose_context')?.loseContext();
  return !!gl;
}

export class Slab {
  private renderer: WebGLRenderer;
  private scene = new Scene();
  private camera = new PerspectiveCamera(FOV, W / H, 500, 200000);
  private pucks: InstancedMesh;
  private domes: InstancedMesh;
  private domeLook: ShaderMaterial;
  private runner: Mesh;
  private halo: Sprite;
  private light: PointLight;
  private goal: Mesh;
  private goalLook: MeshBasicMaterial;
  private paths: Mesh[];               // green (under), white, gold
  private rest: Object3D[];            // everything but the domes, hidden while a ring is probed
  private probe: [number, number] | null = null;
  private m4 = new Matrix4();
  private v3 = new Vector3();
  private ally = new Color(COL.ally);
  private enemy = new Color(COL.enemy);

  constructor(canvas: HTMLCanvasElement, walkMask: Uint8Array, layer: HTMLCanvasElement, keepFrames: boolean) {
    this.renderer = new WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: keepFrames, powerPreference: 'high-performance' });
    this.renderer.setClearColor(COL.bg);
    const key = new DirectionalLight(0xdfe9ff, 1.6);
    key.position.set(-5000, 9000, 16000);
    this.scene.add(key);
    this.pucks = pieces();
    this.domeLook = domeMaterial();
    this.domes = new InstancedMesh(domeGeometry(), this.domeLook, MAX_DOMES);
    this.domes.renderOrder = 2;
    this.runner = new Mesh(new SphereGeometry(55, 20, 12), new MeshBasicMaterial({ color: COL.gold }));
    // blended, not added: added over the gold core it would burn to white, and over a dome it would wash out the red
    this.halo = new Sprite(new SpriteMaterial({ map: glowTexture(), depthWrite: false, depthTest: false, transparent: true }));
    this.halo.renderOrder = 3;
    this.light = new PointLight(0xffd27a, LIGHT_I, LIGHT_RANGE, 2);
    this.goalLook = new MeshBasicMaterial({ color: COL.gold, transparent: true, blending: AdditiveBlending, depthWrite: false });
    this.goal = new Mesh(new RingGeometry(GOALR - 45, GOALR, 96), this.goalLook);
    this.paths = [COL.goal, '#ffffff', COL.gold].map((c, i) => {
      const p = new Mesh(new BufferGeometry(), ribbonMaterial(c, PATH_CORE_PX / PATH_PX));
      p.renderOrder = 10 + i; p.visible = false; p.frustumCulled = false;
      return p;
    });
    const board = boardMesh(walkMask, layer);
    this.rest = [board, this.pucks, this.runner, this.halo, this.goal, ...this.paths];
    this.scene.add(board, this.pucks, this.domes, this.runner, this.halo, this.light, this.goal, ...this.paths);
    this.renderer.compile(this.scene, this.camera);
  }

  // the speed guard gave up on the slab: free the GPU for the flat view
  dispose() {
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }

  resize(cssW: number, cssH: number, dpr: number) {
    this.renderer.setPixelRatio(Math.min(dpr, MAX_DPR));
    this.renderer.setSize(cssW, cssH);
  }

  render(f: SlabFrame) {
    this.aim(f.cam, f.tilt, f.yaw);
    this.placePieces(f.run, f.t);
    this.placeDomes(f.run, f.t, f.circles, f.runner);
    this.placeRunner(f.runner, f.pulse);
    this.placeGoal(f.run, f.pulse);
    if (this.probe) this.renderProbe(); else this.renderer.render(this.scene, this.camera);
  }

  // Look checks (test build): while set, frames show only the ground circle of the sight dome centred nearest to `at`
  // (map units) on the bare background: no board, pieces, shell or paths, so the circle is the only edge in the frame.
  probeRing(at: [number, number] | null) { this.probe = at; }
  private renderProbe() {
    const shown = this.rest.map(o => o.visible);
    this.rest.forEach(o => { o.visible = false; });
    this.domeLook.uniforms.uRingOnly.value = 1;
    this.renderer.render(this.scene, this.camera);
    this.domeLook.uniforms.uRingOnly.value = 0;
    this.rest.forEach((o, i) => { o.visible = shown[i]; });
  }

  // a map point (z up, map units) on the 1920x1080 screen, as the last frame drew it
  project(x: number, y: number, z = 0): [number, number] {
      for (const w of run.enemyTowersAt(t)) all.push([w.x, w.y, sightRadius(true)]);
    }
    const shown = this.probe ? nearest(all, this.probe) : all.slice(0, MAX_DOMES);
    shown.forEach(([x, y, R], i) => this.domes.setMatrixAt(i, this.m4.makeScale(R, R, R).setPosition(x, y, 0)));
    this.domes.count = shown.length;
    this.domes.instanceMatrix.needsUpdate = true;
    (this.domeLook.uniforms.uRunner.value as Vector2).set(runner?.[0] ?? NOWHERE, runner?.[1] ?? NOWHERE);
  }

  // the runner: a small bright gold light that lights the stone around it (kept in the scene so the lights never change)
  private placeRunner(at: [number, number] | null, pulse: number) {
    this.runner.visible = this.halo.visible = !!at;
    this.light.intensity = at ? LIGHT_I : 0;
    if (!at) return;
    const flick = 1 + 0.08 * Math.sin(pulse * 23) + 0.05 * Math.sin(pulse * 37);
    this.runner.position.set(at[0], at[1], RUNNER_Z);
    this.halo.position.set(at[0], at[1], RUNNER_Z);
    this.halo.scale.setScalar(HALO * flick);
    this.light.position.set(at[0], at[1], LIGHT_Z);
  }

  private placeGoal(run: Run, pulse: number) {
    this.goal.position.set(run.L.goal[0], run.L.goal[1], 4);
    this.goalLook.opacity = 0.6 + 0.4 * (0.5 + 0.5 * Math.sin(pulse * 4));
  }
}

function alive(tr: Track, t: number): [number, number] | null {
  if (!tr.isAlive(t)) return null;
  const p = tr.at(t);
  return Number.isNaN(p[0]) ? null : p;
}
// the one dome (x, y, R) centred nearest to `at`, or none
function nearest(domes: [number, number, number][], at: [number, number]) {
  const d = (q: [number, number, number]) => Math.hypot(q[0] - at[0], q[1] - at[1]);
  return domes.length ? [domes.reduce((a, b) => (d(b) < d(a) ? b : a))] : [];
import { defineConfig } from '@playwright/test';
const BASE = 'http://127.0.0.1:8090';
// Two views of the same booth. "flat" runs every booth test in the 2D view (the test build reads fog-view from
// localStorage, as ?view=flat). "slab" runs the 3D checks and the booth soak in the slab view, on software WebGL2.
// The slab project runs after the flat one, not beside it: software WebGL takes whole CPU cores, and the flat booth
// tests run the game clock at 20-30x, where a starved page misses its frames and its timed presses.
export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 120000,
  use: { baseURL: BASE, viewport: { width: 1920, height: 1080 } },
  projects: [
    {
      name: 'flat',
      testIgnore: 'slab.spec.ts',
      use: { storageState: { cookies: [], origins: [{ origin: BASE, localStorage: [{ name: 'fog-view', value: 'flat' }] }] } },
    },
    {
      name: 'slab',
      dependencies: ['flat'],
      testMatch: ['slab.spec.ts', 'booth.spec.ts'],
      grep: /slab view|booth loop/,
      use: { launchOptions: { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] } },
    },
  ],
  webServer: { command: 'WEB_ROOT=web/dist-test PORT=8090 node server/server.mjs', url: `${BASE}/healthz`, reuseExistingServer: false },
});
task-10b.md
task-10c.md
task-10.md
task-11b.md
task-11c.md
task-11d.md
task-11e.md
task-11.md
task-12b.md
task-12.md
task-13b.md
task-13c.md
task-13.md
task-14b.md
task-14.md
task-1.md
task-2.md
task-3.md
task-4.md
task-5.md
task-6b.md
task-6c.md
task-6.md
task-7.md
task-8.md
task-9.md
{
  "name": "fog-runner",
  "private": true,
  "version": "0.1.0",
  "type": "module",
  "license": "MIT",
  "engines": {
    "node": ">=22.18"
  },
  "scripts": {
    "dev": "vite web",
    "build": "vite build web",
    "build:test": "VITE_TEST=1 vite build web --outDir dist-test",
    "start": "node server/server.mjs",
    "booth": "npm run build && node scripts/booth.mjs",
    "test": "vitest run",
    "typecheck": "tsc -p web/tsconfig.json",
    "e2e": "playwright test"
  },
  "devDependencies": {
    "@playwright/test": "^1.48.0",
    "@types/node": "^22.9.0",
    "typescript": "^5.6.0",
    "vite": "^5.4.0",
    "vitest": "^2.1.0"
  },
  "dependencies": {
    "@types/three": "^0.171.0",
    "three": "^0.171.0"
  }
}
```

```text
The command finished successfully and displayed several source, test, and configuration files, but most of the output was truncated.
```

### Read tests/e2e/slab.spec.ts

### Ran cat web/src/session.ts | tail -20; cat playwright.config.ts; ls docs/junie-logs; grep -n '"scripts"' -A 22 package.json

```text
export const RESULT_PRESS_S = 3;  // a fan presses for the next level about 3 s into the result screen
export const FINAL_S = 2;         // the final score, then the initials screen by itself
export const INITIALS_S = 12;     // a fan picks three letters

// one session: each level's intro, play (seconds until it ended, the wait before the first move included) and
// result screen, then the final screen and the initials
export function sessionSeconds(playSeconds: number[]): number {
  const levels = playSeconds.reduce((sum, t) => sum + INTRO_S + t + RESULT_PRESS_S, 0);
  return levels + FINAL_S + INITIALS_S;
}

const COUNT = ['Zero', 'One', 'Two', 'Three', 'Four', 'Five'];

// the attract screen's line from the measured median session, e.g. "Three levels · about 2½ minutes"
export function runLine(levels: number, medianSeconds: number): string {
  const halves = Math.round(medianSeconds / 30);   // to the nearest half minute
  const min = Math.floor(halves / 2), half = halves % 2 === 1;
  const about = halves <= 2 ? 'about a minute' : `about ${min}${half ? '½' : ''} minutes`;
  return `${COUNT[levels] ?? String(levels)} levels · ${about}`;
}
import { defineConfig } from '@playwright/test';
const BASE = 'http://127.0.0.1:8090';
// Two views of the same booth. "flat" runs every booth test in the 2D view (the test build reads fog-view from
// localStorage, as ?view=flat). "slab" runs the 3D checks and the booth soak in the slab view, on software WebGL2.
// The slab project runs after the flat one, not beside it: software WebGL takes whole CPU cores, and the flat booth
// tests run the game clock at 20-30x, where a starved page misses its frames and its timed presses.
export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 120000,
  use: { baseURL: BASE, viewport: { width: 1920, height: 1080 } },
  projects: [
    {
      name: 'flat',
      testIgnore: 'slab.spec.ts',
      use: { storageState: { cookies: [], origins: [{ origin: BASE, localStorage: [{ name: 'fog-view', value: 'flat' }] }] } },
    },
    {
      name: 'slab',
      dependencies: ['flat'],
      testMatch: ['slab.spec.ts', 'booth.spec.ts'],
      grep: /slab view|booth loop/,
      use: { launchOptions: { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] } },
    },
  ],
  webServer: { command: 'WEB_ROOT=web/dist-test PORT=8090 node server/server.mjs', url: `${BASE}/healthz`, reuseExistingServer: false },
});
task-10b.md
task-10c.md
task-10.md
task-11b.md
task-11c.md
task-11d.md
task-11e.md
task-11.md
task-12b.md
task-12.md
task-13b.md
task-13c.md
task-13.md
task-14b.md
task-14.md
task-1.md
task-2.md
task-3.md
task-4.md
task-5.md
task-6b.md
task-6c.md
task-6.md
task-7.md
task-8.md
task-9.md
10:  "scripts": {
11-    "dev": "vite web",
12-    "build": "vite build web",
13-    "build:test": "VITE_TEST=1 vite build web --outDir dist-test",
14-    "start": "node server/server.mjs",
15-    "booth": "npm run build && node scripts/booth.mjs",
16-    "test": "vitest run",
17-    "typecheck": "tsc -p web/tsconfig.json",
18-    "e2e": "playwright test"
19-  },
20-  "devDependencies": {
21-    "@playwright/test": "^1.48.0",
22-    "@types/node": "^22.9.0",
23-    "typescript": "^5.6.0",
24-    "vite": "^5.4.0",
25-    "vitest": "^2.1.0"
26-  },
27-  "dependencies": {
28-    "@types/three": "^0.171.0",
29-    "three": "^0.171.0"
30-  }
31-}
```

```text
The command displayed the end of a session timing file, the Playwright config, the list of Junie logs, and the package.json scripts section, and it completed successfully.
```

### Ran head -c 2500 docs/junie-logs/task-14b.md; echo ----; sed -n 20,30p web/src/slab.ts; sed -n 50,100p web/src/slab.ts; sed -n 186,205p web/src/slab.ts

````text
# Junie log, task-14b

Junie (the CLI build, connected to JetBrains Air through Air's agent protocol) with Claude Opus 5.5, run as a task in JetBrains Air on this repo. Transcript as Air's session stores it, local paths shortened.

# Session transcript

## User

Task 14, part 2 (docs/junie-tasks.md, last section). Follow .junie/AGENTS.md. scripts/runlength.mjs ran on the sandbox on this commit: casual median 157.1 s, p90 193.9 s; sharp 167.7 / 197.5; random 140.6 / 178.7 (600 sessions each). Casual p90 is over 180 s. Shorten only what is not play, as the task says: no change to level timers, levels, bots or scoring. 1. Intro card: 4.5 s to 3 s, and any arrow, pad or tap press during the intro starts the level at once (that press also moves the light). In runlength, bots still wait the whole intro. 2. Final screen 3 s to 2 s. Keep "ARROW KEY FOR NEXT" within 1 s of the result. 3. Update web/src/session.ts, tests/session.test.ts and any e2e test that waits on these times; add a vitest or e2e check that a press during the intro starts play. 4. Say in the result the new non-play seconds per session. node_modules and web/public/data are present (never commit the data). Do not run npm install, builds or tests here; list the commands to run. Commit after each working step and when done.

### Ran cat .junie/AGENTS.md; git log --oneline | head -5; git status --short; ls web/src tests tests/e2e scripts; cat web/src/session.ts

```text
# Fog Runner — guidelines for Junie

Project: an arcade game for a Cloud9 fan booth. The player is one small light on a top-down map of a five-a-side arena game and must reach a goal while the real players of a real Cloud9 Kia game move around them, replayed from GRID position data. Enemy players and towers see a fixed radius; being seen ends the run. Three levels per session, then initials and today's top 10. Arrow keys or a gamepad.

Layout
- pipeline/ (Python 3, numpy/scipy): turns GRID series files into levels. Runs on a remote machine, never needs to run locally.
- web/src/engine.ts: the rules (pure, no DOM). render.ts draws on one 1920x1080 canvas. audio.ts is WebAudio synthesis only. main.ts is the booth state machine.
- server/server.mjs: plain Node http server (no dependencies) that serves web/dist and the daily scoreboard at /api/scores.
- tests/: vitest unit tests (tests/*.test.ts), Playwright booth tests (tests/e2e).

Rules
- TypeScript strict, no framework, no runtime dependencies. Node 20+ built-ins only on the server.
----
const FOV = 30;                      // vertical, degrees
const PUCK_R = 120, TOWER_R = 80, TOWER_H = 240;
const MAX_PIECES = 48, MAX_DOMES = 32;
const STONE_SIDE = '#081419';        // the stone's sides: matte dark teal, darker than its tops (render.ts STONE_TOP)
const SWATCH = 16;                   // texture pixels of side colour in the texture's top-left corner (a walled corner)
const PATH_CORE_PX = 8, PATH_PX = 36;   // path on screen (1080p): the solid core, and the whole width with its glow
// the runner: gold, with a small light pool and halo, so a red dome beside it still reads red
const RUNNER_Z = 60, LIGHT_Z = 170, LIGHT_RANGE = 650, LIGHT_I = 3e4, HALO = 520;
const NOWHERE = -1e7;

export interface SlabFrame {
  private renderer: WebGLRenderer;
  private scene = new Scene();
  private camera = new PerspectiveCamera(FOV, W / H, 500, 200000);
  private pucks: InstancedMesh;
  private domes: InstancedMesh;
  private domeLook: ShaderMaterial;
  private runner: Mesh;
  private halo: Sprite;
  private light: PointLight;
  private goal: Mesh;
  private goalLook: MeshBasicMaterial;
  private paths: Mesh[];               // green (under), white, gold
  private rest: Object3D[];            // everything but the domes, hidden while a ring is probed
  private probe: [number, number] | null = null;
  private m4 = new Matrix4();
  private v3 = new Vector3();
  private ally = new Color(COL.ally);
  private enemy = new Color(COL.enemy);

  constructor(canvas: HTMLCanvasElement, walkMask: Uint8Array, layer: HTMLCanvasElement, keepFrames: boolean) {
    this.renderer = new WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: keepFrames, powerPreference: 'high-performance' });
    this.renderer.setClearColor(COL.bg);
    const key = new DirectionalLight(0xdfe9ff, 1.6);
    key.position.set(-5000, 9000, 16000);
    this.scene.add(key);
    this.pucks = pieces();
    this.domeLook = domeMaterial();
    this.domes = new InstancedMesh(domeGeometry(), this.domeLook, MAX_DOMES);
    this.domes.renderOrder = 2;
    this.runner = new Mesh(new SphereGeometry(55, 20, 12), new MeshBasicMaterial({ color: COL.gold }));
    // blended, not added: added over the gold core it would burn to white, and over a dome it would wash out the red
    this.halo = new Sprite(new SpriteMaterial({ map: glowTexture(), depthWrite: false, depthTest: false, transparent: true }));
    this.halo.renderOrder = 3;
    this.light = new PointLight(0xffd27a, LIGHT_I, LIGHT_RANGE, 2);
    this.goalLook = new MeshBasicMaterial({ color: COL.gold, transparent: true, blending: AdditiveBlending, depthWrite: false });
    this.goal = new Mesh(new RingGeometry(GOALR - 45, GOALR, 96), this.goalLook);
    this.paths = [COL.goal, '#ffffff', COL.gold].map((c, i) => {
      const p = new Mesh(new BufferGeometry(), ribbonMaterial(c, PATH_CORE_PX / PATH_PX));
      p.renderOrder = 10 + i; p.visible = false; p.frustumCulled = false;
      return p;
    });
    const board = boardMesh(walkMask, layer);
    this.rest = [board, this.pucks, this.runner, this.halo, this.goal, ...this.paths];
    this.scene.add(board, this.pucks, this.domes, this.runner, this.halo, this.light, this.goal, ...this.paths);
    this.renderer.compile(this.scene, this.camera);
  }

  // the speed guard gave up on the slab: free the GPU for the flat view
  dispose() {
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    (this.domeLook.uniforms.uRunner.value as Vector2).set(runner?.[0] ?? NOWHERE, runner?.[1] ?? NOWHERE);
  }

  // the runner: a small bright gold light that lights the stone around it (kept in the scene so the lights never change)
  private placeRunner(at: [number, number] | null, pulse: number) {
    this.runner.visible = this.halo.visible = !!at;
    this.light.intensity = at ? LIGHT_I : 0;
    if (!at) return;
    const flick = 1 + 0.08 * Math.sin(pulse * 23) + 0.05 * Math.sin(pulse * 37);
    this.runner.position.set(at[0], at[1], RUNNER_Z);
    this.halo.position.set(at[0], at[1], RUNNER_Z);
    this.halo.scale.setScalar(HALO * flick);
    this.light.position.set(at[0], at[1], LIGHT_Z);
  }

  private placeGoal(run: Run, pulse: number) {
    this.goal.position.set(run.L.goal[0], run.L.goal[1], 4);
    this.goalLook.opacity = 0.6 + 0.4 * (0.5 + 0.5 * Math.sin(pulse * 4));
  }
}
````

```text
The command completed successfully, printing the beginning of a session log and selected lines of a source file, though part of the output was truncated.
```

### Edited web/src/labels.ts +38 -13

#### web/src/labels.ts

```diff
--- a/web/src/labels.ts
+++ b/web/src/labels.ts
@@ -1,9 +1,11 @@
-// Where words go on the 1920x1080 screen, in this order: "YOU" (always where it belongs), the goal's name, then the
-// name tags. None sits on another or on the boxes to avoid (HUD panels, the minimap), and all stay inside the screen
-// by a margin. A tag with no free side hides. Pure (no DOM): render.ts measures the text and draws what comes back.
+// Where words go on the 1920x1080 screen, in this order: "YOU" (always shown, above the light or else below it), the
+// goal's name (over its ring, or beside the edge arrow while the goal is off the screen), the nearest enemy's tag, then
+// the other tags nearest the light first. None sits on another or on the boxes to avoid (HUD panels, the minimap, the
+// intro card's text), and all stay inside the screen by a margin. A word with no free spot hides (its dot stays).
+// Pure (no DOM): render.ts measures the text and draws what comes back.
 export type Box = [number, number, number, number];   // screen x0, y0, x1, y1
 export interface Screen { w: number; h: number; margin: number }
-export interface Tag { s: string; x: number; y: number; w: number }   // the actor on screen and the text's width
+export interface Tag { s: string; x: number; y: number; w: number; enemy?: boolean }   // the actor on screen, the text's width
 export interface Placed { s: string; x: number; y: number; box: Box }  // x, y: the left end of the text's baseline
 
 export const overlaps = (a: Box, b: Box) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];

@@ -11,10 +13,13 @@
 function inside(b: Box, sc: Screen) {
   return b[0] >= sc.margin && b[1] >= sc.margin && b[2] <= sc.w - sc.margin && b[3] <= sc.h - sc.margin;
 }
-// one line of text h px tall, w px wide, its baseline starting at (x, y)
+// one line of text h px tall, w px wide, its baseline starting at (x, y); the box takes in the dark outline the words
+// are drawn with and the descenders below the baseline ("Blaber (real)")
+const EDGE = 4;
 function placed(s: string, x: number, y: number, w: number, h: number): Placed {
-  return { s, x, y, box: [x - 2, y - h, x + w + 2, y + 4] };
+  return { s, x, y, box: [x - EDGE, y - h, x + w + EDGE, y + 0.25 * h + EDGE] };
 }
+const free = (p: Placed, taken: Box[]) => !taken.some(o => overlaps(p.box, o));
 // moved the least way that brings the whole line inside the screen's margin
 function keptInside(s: string, x: number, y: number, w: number, h: number, sc: Screen): Placed {
   const cx = Math.min(Math.max(x, sc.margin + 2), sc.w - sc.margin - 2 - w);

@@ -22,10 +27,12 @@
   return placed(s, cx, cy, w, h);
 }
 
-// "YOU", centred under the light with its baseline at y, kept inside the screen; nothing when the light is off it
-export function placeYou(lightX: number, lightY: number, y: number, w: number, h: number, sc: Screen): Placed | null {
+// "YOU", centred on the light with its baseline at y, kept inside the screen; nothing when the light is off it.
+// below: a second baseline (under the light), used when the first spot sits on a box to avoid
+export function placeYou(lightX: number, lightY: number, y: number, w: number, h: number, sc: Screen, taken: Box[] = [], below = y): Placed | null {
   if (!onScreen(lightX, lightY, sc)) return null;
-  return keptInside('YOU', lightX - w / 2, y, w, h, sc);
+  const spots = [y, below].map(b => keptInside('YOU', lightX - w / 2, b, w, h, sc));
+  return spots.find(p => free(p, taken)) ?? spots[0];
 }
 
 // the goal's name above its ring (top: the ring's top on screen), else below it (bottom), each moved inside the screen

@@ -33,12 +40,30 @@
 export function placeGoal(s: string, x: number, y: number, top: number, bottom: number, w: number, h: number, taken: Box[], sc: Screen): Placed | null {
   if (!onScreen(x, y, sc)) return null;
   const spots = [placed(s, x - w / 2, top - 14, w, h), placed(s, x - w / 2, bottom + 14 + h, w, h)];
-  const free = (p: Placed) => !taken.some(o => overlaps(p.box, o));
-  return spots.find(p => inside(p.box, sc) && free(p))
-    ?? spots.map(p => keptInside(s, p.x, p.y, w, h, sc)).find(free)
+  return spots.find(p => inside(p.box, sc) && free(p, taken))
+    ?? spots.map(p => keptInside(s, p.x, p.y, w, h, sc)).find(p => free(p, taken))
     ?? null;
 }
 
+// the goal's name beside its edge arrow (at x, y, pointing along angle): inward from the arrow, `reach` from its centre
+// plus enough that the whole name clears it; nothing when that spot is taken
+export function placeArrowLabel(s: string, x: number, y: number, angle: number, reach: number, w: number, h: number, taken: Box[], sc: Screen): Placed | null {
+  const ux = Math.cos(angle), uy = Math.sin(angle);
+  const back = reach + Math.abs(ux) * w / 2 + Math.abs(uy) * h / 2;
+  const p = keptInside(s, x - ux * back - w / 2, y - uy * back + h / 3, w, h, sc);
+  return free(p, taken) ? p : null;
+}
+
+// the order tags claim their spots: the enemy nearest the light first, then the rest nearest the light first;
+// without a light (the result screen) as they came
+export function byPriority(tags: Tag[], light: [number, number] | null): Tag[] {
+  if (!light) return tags;
+  const d = (t: Tag) => Math.hypot(t.x - light[0], t.y - light[1]);
+  const rest = [...tags].sort((a, b) => d(a) - d(b));
+  const enemy = rest.find(t => t.enemy);
+  return enemy ? [enemy, ...rest.filter(t => t !== enemy)] : rest;
+}
+
 // name tags (r: the actor's radius on screen, h: the text's height): above the actor, below, right, left; the first
 // spot that is free and inside the screen wins
 export function placeTags(tags: Tag[], r: number, h: number, taken: Box[], sc: Screen): Placed[] {

@@ -46,7 +71,7 @@
   const out: Placed[] = [];
   for (const t of tags) {
     const spots: [number, number][] = [[t.x - t.w / 2, t.y - r - 10], [t.x - t.w / 2, t.y + r + 8 + h], [t.x + r + 8, t.y + h / 3], [t.x - r - 8 - t.w, t.y + h / 3]];
-    const p = spots.map(([x, y]) => placed(t.s, x, y, t.w, h)).find(c => inside(c.box, sc) && !boxes.some(o => overlaps(c.box, o)));
+    const p = spots.map(([x, y]) => placed(t.s, x, y, t.w, h)).find(c => inside(c.box, sc) && free(c, boxes));
     if (!p) continue;
     boxes.push(p.box);
     out.push(p);
```

### Edited web/src/render.ts +81 -53

#### web/src/render.ts

```diff
--- a/web/src/render.ts
+++ b/web/src/render.ts
@@ -1,7 +1,7 @@
 import { LevelData, Run, RC, RT, MAPN, GOALR, NWC } from './engine';
 import { wallContours, Loop } from './walls';
 import { Bump, bumpAge } from './bump';
-import { Box, Placed, Screen, placeYou, placeGoal, placeTags } from './labels';
+import { Box, Placed, Screen, Tag, placeYou, placeGoal, placeArrowLabel, placeTags, byPriority } from './labels';
 export type { Box };
 
 export const W = 1920, H = 1080;

@@ -148,8 +148,10 @@
 // 0 at 1.5x the radius or further, 1 at the edge
 function nearness(d: number, R: number) { return Math.max(0, Math.min(1, (1.5 * R - d) / (0.5 * R))); }
 
-// opts.avoid: screen boxes (HUD panels, minimap) that name tags must stay off
-export function drawWorld(g: CanvasRenderingContext2D, c: Cam, run: Run, t: number, opts: { circles?: boolean; labels?: boolean; fan?: boolean; pulse?: number; runner?: [number, number]; avoid?: Box[] } = {}) {
+// opts.runner: the fan's light (map units), drawn with "YOU"; opts.avoid: screen boxes (HUD panels, the minimap, the
+// intro card's text) that words must stay off; opts.arrow: the goal's edge arrow, when the goal is off the screen
+export interface WorldOpts { circles?: boolean; labels?: boolean; fan?: boolean; pulse?: number; runner?: [number, number]; avoid?: Box[]; arrow?: EdgeArrow | null }
+export function drawWorld(g: CanvasRenderingContext2D, c: Cam, run: Run, t: number, opts: WorldOpts = {}) {
   const s = H / c.span;
   const L = run.L;
   const circles = opts.circles !== false, labels = opts.labels !== false;

@@ -202,7 +204,7 @@
   }
   // players
   const r = Math.max(7, 120 * s);
-  const tags: { s: string; x: number; y: number }[] = [];
+  const tags: Omit<Tag, 'w'>[] = [];
   for (const p of [...run.allies.map(a => ({ ...a, team: 'ally' })), ...run.enemies.map(e => ({ ...e, fan: false, team: 'enemy' }))]) {
     if (!p.tr.isAlive(t)) continue;
     const [px, py] = p.tr.at(t); if (Number.isNaN(px)) continue;

@@ -214,71 +216,98 @@
       g.beginPath(); g.arc(x, y, r * 1.5, 0, Math.PI * 2); g.stroke(); g.setLineDash([]);
     }
     glowDot(g, x, y, r, col, 2.2);
-    if (labels) tags.push({ s: p.name + (p.fan ? ' (real)' : ''), x, y });
+    if (labels) tags.push({ s: p.name + (p.fan ? ' (real)' : ''), x, y, enemy: p.team === 'enemy' });
   }
+  const light = opts.runner ? toScreen(c, opts.runner[0], opts.runner[1]) : null;
+  if (opts.runner) drawFan(g, c, run, opts.runner[0], opts.runner[1], opts.pulse ?? t);
+  if (!labels && !light) { drawnWords = []; arrowWord = null; return; }
   const goal = { x: gx, y: gy, top: gy - GOALR * s, bottom: gy + GOALR * s };
-  drawLabels(g, s, L, goal, opts.runner ? toScreen(c, opts.runner[0], opts.runner[1]) : null, tags, opts.avoid ?? []);
+  drawLabels(g, s, L, goal, light, labels ? tags : [], opts.avoid ?? [], opts.arrow ?? null);
 }
 
-// The slab view's labels on the 2D canvas over it: the goal's name and the name tags, each at its point on the slab
-// (project: map point and height to 1920x1080 screen; s: screen pixels per map unit at the camera's target).
+// The slab view's overlay on the 2D canvas over it: the runner's core with "YOU", the goal's name and the name tags,
+// each at its point on the slab (project: map point and height to 1920x1080 screen; s: screen pixels per map unit at
+// the camera's target). runner: the light (map units), or null when there is none; arrow: as in drawWorld.
 export type Project = (x: number, y: number, z?: number) => [number, number];
-// runner: the light (map units) whose "YOU" drawSlabYou draws, or null when there is none
-export function drawSlabLabels(g: CanvasRenderingContext2D, project: Project, s: number, run: Run, t: number, tagZ: number, avoid: Box[], runner: [number, number] | null) {
+export function drawSlabOverlay(g: CanvasRenderingContext2D, project: Project, s: number, run: Run, t: number, tagZ: number, avoid: Box[], runner: [number, number] | null, pulse: number, arrow: EdgeArrow | null = null) {
   const L = run.L;
   const [gx, gy] = project(L.goal[0], L.goal[1]);
   const goal = { x: gx, y: gy, top: project(L.goal[0], L.goal[1] + GOALR)[1], bottom: project(L.goal[0], L.goal[1] - GOALR)[1] };
-  const tags: { s: string; x: number; y: number }[] = [];
-  for (const p of [...run.allies, ...run.enemies.map(e => ({ ...e, fan: false }))]) {
+  const tags: Omit<Tag, 'w'>[] = [];
+  for (const p of [...run.allies.map(a => ({ ...a, enemy: false })), ...run.enemies.map(e => ({ ...e, fan: false, enemy: true }))]) {
     if (!p.tr.isAlive(t)) continue;
     const [px, py] = p.tr.at(t); if (Number.isNaN(px)) continue;
     const [x, y] = project(px, py, tagZ);
-    tags.push({ s: p.name + (p.fan ? ' (real)' : ''), x, y });
+    tags.push({ s: p.name + (p.fan ? ' (real)' : ''), x, y, enemy: p.enemy });
   }
-  drawLabels(g, s, L, goal, runner ? project(runner[0], runner[1]) : null, tags, avoid);
+  const light = runner ? project(runner[0], runner[1], RUNNER_Z) : null;
+  if (light) runnerCore(g, light[0], light[1], flicker(pulse));
+  drawLabels(g, s, L, goal, light, tags, avoid, arrow);
 }
-// "YOU" under the runner's light on the slab
-export function drawSlabYou(g: CanvasRenderingContext2D, project: Project, s: number, x: number, y: number) {
-  const [sx, sy] = project(x, y);
-  drawYou(g, sx, sy, s);
-}
 
-// The words over the actors, both views (labels.ts places them). "YOU" keeps its spot under the light (light: the
-// runner on screen; drawFan or drawSlabYou draws it), then the goal's name (goal: its centre and the top and bottom
-// of its ring on screen), then the name tags on free sides, never on `avoid` (HUD panels, the minimap).
+// The words over the actors, both views (labels.ts places them), in priority order: "YOU" above the light (light: the
+// runner's core on screen), then the goal's name (goal: its centre and the top and bottom of its ring on screen; or
+// beside its edge arrow), then the nearest enemy's tag and the others on free sides, never on `avoid` (HUD panels, the
+// minimap, the intro card's text). The arrow's name is kept for drawGoalArrow, which draws over the vignette.
 type GoalOnScreen = { x: number; y: number; top: number; bottom: number };
-function drawLabels(g: CanvasRenderingContext2D, s: number, L: LevelData, goal: GoalOnScreen, light: [number, number] | null, tags: { s: string; x: number; y: number }[], avoid: Box[]) {
+export interface EdgeArrow { x: number; y: number; angle: number }
+let arrowWord: Placed | null = null;
+function drawLabels(g: CanvasRenderingContext2D, s: number, L: LevelData, goal: GoalOnScreen, light: [number, number] | null, tags: Omit<Tag, 'w'>[], avoid: Box[], arrow: EdgeArrow | null) {
   const taken = [...avoid];
-  const you = light ? youSpot(g, light[0], light[1], s) : null;
-  if (you) taken.push(you.box);
-  const gs = goalFont(s);
-  g.font = `700 ${gs}px ${FONT.ui}`;
+  if (arrow) taken.push(arrowBox(arrow));
+  const you = light ? youSpot(g, light[0], light[1], taken) : null;
+  if (you) { taken.push(you.box); drawYou(g, you); }
   const name = goalLabel(L);
-  const gp = placeGoal(name, goal.x, goal.y, goal.top, goal.bottom, g.measureText(name).width, gs, taken, screen);
-  if (gp) { taken.push(gp.box); g.fillStyle = COL.goal; g.textAlign = 'left'; g.fillText(gp.s, gp.x, gp.y); }
+  const gp = placeGoalName(g, s, name, goal, arrow, taken);
+  if (gp) taken.push(gp.box);
+  if (gp && !arrow) { g.fillStyle = COL.goal; g.textAlign = 'left'; g.fillText(gp.s, gp.x, gp.y); }
+  arrowWord = arrow ? gp : null;
   const fs = Math.max(15, 22 * s / 0.135);
   g.font = `600 ${fs}px ${FONT.ui}`;
-  const placed = placeTags(tags.map(t => ({ ...t, w: g.measureText(t.s).width })), Math.max(7, 120 * s), fs, taken, screen);
+  const ordered = byPriority(tags.map(t => ({ ...t, w: g.measureText(t.s).width })), light);
+  const placed = placeTags(ordered, Math.max(7, 120 * s), fs, taken, screen);
   placed.forEach(p => nameTag(g, p));
   g.textAlign = 'center';
   drawnWords = [...(you ? [you] : []), ...(gp ? [gp] : []), ...placed];
 }
+// over its ring when the goal is on the screen, else beside its edge arrow; its font is left set
+function placeGoalName(g: CanvasRenderingContext2D, s: number, name: string, goal: GoalOnScreen, arrow: EdgeArrow | null, taken: Box[]) {
+  const gs = arrow ? ARROW_LABEL : goalFont(s);
+  g.font = `${arrow ? 800 : 700} ${gs}px ${FONT.ui}`;
+  const w = g.measureText(name).width;
+  if (arrow) return placeArrowLabel(name, arrow.x, arrow.y, arrow.angle, ARROW_LEN / 2 + 14, w, gs, taken, screen);
+  return placeGoal(name, goal.x, goal.y, goal.top, goal.bottom, w, gs, taken, screen);
+}
 const goalFont = (s: number) => Math.max(18, 26 * s / 0.135);
 function nameTag(g: CanvasRenderingContext2D, p: Placed) {
   g.lineJoin = 'round'; g.lineWidth = 4; g.strokeStyle = 'rgba(3,6,12,0.85)'; g.textAlign = 'left';
   g.strokeText(p.s, p.x, p.y); g.fillStyle = 'rgba(240,246,255,0.92)'; g.fillText(p.s, p.x, p.y);
 }
-// "YOU" under the light at (sx, sy) on screen: its font is set, its spot is kept inside the screen
-function youSpot(g: CanvasRenderingContext2D, sx: number, sy: number, s: number) {
-  const fs = Math.max(16, 24 * s / 0.135);
-  g.font = `800 ${fs}px ${FONT.ui}`;
-  return placeYou(sx, sy, sy + Math.max(10, 150 * s) * 2.6 + 14, g.measureText('YOU').width, fs, screen);
+
+// The runner reads from two metres in both views: a bright gold core RUNNER_R across-radius on the 1080p screen
+// whatever the zoom, white at its heart, in a soft gold halo, and "YOU" in bold above it.
+const RUNNER_R = 17;          // 34 px across at 1080p
+const RUNNER_Z = 60;          // the slab's runner stands this high (slab.ts)
+const YOU_FONT = 36;
+const flicker = (t: number) => 1 + 0.08 * Math.sin(t * 23) + 0.05 * Math.sin(t * 37);
+function runnerCore(g: CanvasRenderingContext2D, x: number, y: number, flick: number) {
+  const R = RUNNER_R * 2.8 * flick;
+  const halo = g.createRadialGradient(x, y, RUNNER_R * 0.8, x, y, R);
+  halo.addColorStop(0, 'rgba(255,214,102,0.6)'); halo.addColorStop(1, 'rgba(255,214,102,0)');
+  g.fillStyle = halo; g.beginPath(); g.arc(x, y, R, 0, Math.PI * 2); g.fill();
+  g.fillStyle = COL.gold; g.beginPath(); g.arc(x, y, RUNNER_R, 0, Math.PI * 2); g.fill();
+  g.fillStyle = '#fffbea'; g.beginPath(); g.arc(x, y, RUNNER_R * 0.55, 0, Math.PI * 2); g.fill();
 }
-function drawYou(g: CanvasRenderingContext2D, sx: number, sy: number, s: number) {
-  const p = youSpot(g, sx, sy, s);
-  if (!p) return;
-  g.fillStyle = COL.gold; g.textAlign = 'left';
-  g.fillText(p.s, p.x, p.y);
+// "YOU" above the light at (sx, sy) on screen, else under it if the spot above is taken; its font is set
+function youSpot(g: CanvasRenderingContext2D, sx: number, sy: number, taken: Box[]) {
+  g.font = `800 ${YOU_FONT}px ${FONT.ui}`;
+  const gap = RUNNER_R + 12;
+  return placeYou(sx, sy, sy - gap - 0.25 * YOU_FONT, g.measureText('YOU').width, YOU_FONT, screen, taken, sy + gap + YOU_FONT);
+}
+function drawYou(g: CanvasRenderingContext2D, p: Placed) {
+  g.lineJoin = 'round'; g.lineWidth = 7; g.strokeStyle = 'rgba(3,6,12,0.9)'; g.textAlign = 'left';
+  g.strokeText(p.s, p.x, p.y);
+  g.fillStyle = COL.gold; g.fillText(p.s, p.x, p.y);
   g.textAlign = 'center';
 }
 

@@ -292,7 +321,7 @@
   g.beginPath(); g.arc(x, y, Math.max(14, 90 * s) + Math.max(26, 260 * s) * k, 0, Math.PI * 2); g.stroke();
 }
 
-export function drawFan(g: CanvasRenderingContext2D, c: Cam, run: Run, x: number, y: number, t: number) {
+function drawFan(g: CanvasRenderingContext2D, c: Cam, run: Run, x: number, y: number, t: number) {
   const s = H / c.span;
   // trail
   const P = run.path; const n = P.length;

@@ -304,14 +333,13 @@
   }
   const [sx, sy] = toScreen(c, x, y);
   const rr = Math.max(10, 150 * s);
-  const flick = 1 + 0.08 * Math.sin(t * 23) + 0.05 * Math.sin(t * 37);
+  const flick = flicker(t);
   g.globalCompositeOperation = 'lighter';
   const gr = g.createRadialGradient(sx, sy, 0, sx, sy, rr * 4.5 * flick);
   gr.addColorStop(0, 'rgba(255,244,194,0.95)'); gr.addColorStop(0.18, 'rgba(255,214,102,0.55)'); gr.addColorStop(1, 'rgba(255,170,40,0)');
   g.fillStyle = gr; g.beginPath(); g.arc(sx, sy, rr * 4.5 * flick, 0, Math.PI * 2); g.fill();
   g.globalCompositeOperation = 'source-over';
-  g.fillStyle = '#ffffff'; g.beginPath(); g.arc(sx, sy, rr * 0.55, 0, Math.PI * 2); g.fill();
-  drawYou(g, sx, sy, s);
+  runnerCore(g, sx, sy, flick);
 }
 
 export function vignette(g: CanvasRenderingContext2D, danger: number, strength = 1) {

@@ -321,9 +349,11 @@
   g.fillStyle = gr; g.fillRect(0, 0, W, H);
 }
 
-// the goal off the screen: a gold arrow at (x, y) pointing along angle, its name just inside it
+// the goal off the screen: a gold arrow at (x, y) pointing along angle, and its name just inside it where drawLabels
+// found room for it this frame
 const ARROW_LEN = 46, ARROW_W = 30, ARROW_LABEL = 30;
-export function drawGoalArrow(g: CanvasRenderingContext2D, x: number, y: number, angle: number, label: string) {
+const arrowBox = (a: EdgeArrow): Box => [a.x - ARROW_LEN / 2 - 6, a.y - ARROW_LEN / 2 - 6, a.x + ARROW_LEN / 2 + 6, a.y + ARROW_LEN / 2 + 6];
+export function drawGoalArrow(g: CanvasRenderingContext2D, { x, y, angle }: EdgeArrow) {
   const ux = Math.cos(angle), uy = Math.sin(angle);
   g.beginPath();
   g.moveTo(x + ux * ARROW_LEN / 2, y + uy * ARROW_LEN / 2);

@@ -333,14 +363,12 @@
   g.closePath();
   g.lineJoin = 'round'; g.lineWidth = 6; g.strokeStyle = 'rgba(3,6,12,0.85)'; g.stroke();
   g.fillStyle = COL.gold; g.fill();
+  if (!arrowWord) return;
   g.font = `800 ${ARROW_LABEL}px ${FONT.ui}`;
-  const w = g.measureText(label).width;
-  // inward from the arrow, far enough along the way back that the whole name clears it
-  const back = ARROW_LEN / 2 + 14 + Math.abs(ux) * w / 2 + Math.abs(uy) * ARROW_LABEL / 2;
-  const lx = x - ux * back, ly = y - uy * back + ARROW_LABEL / 3;
-  g.textAlign = 'center'; g.textBaseline = 'alphabetic';
-  g.lineWidth = 5; g.strokeText(label, lx, ly);
-  g.fillText(label, lx, ly);
+  g.textAlign = 'left'; g.textBaseline = 'alphabetic';
+  g.lineWidth = 5; g.strokeText(arrowWord.s, arrowWord.x, arrowWord.y);
+  g.fillText(arrowWord.s, arrowWord.x, arrowWord.y);
+  g.textAlign = 'center';
 }
 
 // the minimap's panel: the map, and under it the legend for the red
```

### Edited web/src/render.ts +10 -9

#### web/src/render.ts

```diff
--- a/web/src/render.ts
+++ b/web/src/render.ts
@@ -284,8 +284,8 @@
   g.strokeText(p.s, p.x, p.y); g.fillStyle = 'rgba(240,246,255,0.92)'; g.fillText(p.s, p.x, p.y);
 }
 
-// The runner reads from two metres in both views: a bright gold core RUNNER_R across-radius on the 1080p screen
-// whatever the zoom, white at its heart, in a soft gold halo, and "YOU" in bold above it.
+// The runner reads from two metres in both views: a bright gold core of radius RUNNER_R on the 1080p screen whatever
+// the zoom, white at its heart, in a soft gold halo, and "YOU" in bold above it.
 const RUNNER_R = 17;          // 34 px across at 1080p
 const RUNNER_Z = 60;          // the slab's runner stands this high (slab.ts)
 const YOU_FONT = 36;

@@ -371,16 +371,17 @@
   g.textAlign = 'center';
 }
 
-// the minimap's panel: the map, and under it the legend for the red
-const LEGEND_H = 104;
-export function minimapBox(x0: number, y0: number, size: number): Box { return [x0 - 6, y0 - 6, x0 + size + 6, y0 + size + LEGEND_H]; }
-export function minimap(g: CanvasRenderingContext2D, run: Run, t: number, fx: number, fy: number, x0: number, y0: number, size: number) {
-  const [bx0, by0, bx1, by1] = minimapBox(x0, y0, size);
+// the minimap's panel: the map, and under it the legend for the red (left out on a short screen, where it would be
+// too small to read)
+export const LEGEND_H = 104, LEGEND_FONT = 20;
+export function minimapBox(x0: number, y0: number, size: number, withLegend = true): Box { return [x0 - 6, y0 - 6, x0 + size + 6, y0 + size + (withLegend ? LEGEND_H : 6)]; }
+export function minimap(g: CanvasRenderingContext2D, run: Run, t: number, fx: number, fy: number, x0: number, y0: number, size: number, withLegend = true) {
+  const [bx0, by0, bx1, by1] = minimapBox(x0, y0, size, withLegend);
   g.fillStyle = 'rgba(3,6,12,0.86)'; g.fillRect(bx0, by0, bx1 - bx0, by1 - by0);
   g.strokeStyle = 'rgba(160,190,255,0.35)'; g.lineWidth = 1.5; g.strokeRect(bx0, by0, bx1 - bx0, by1 - by0);
   const art = mapArt();
   if (art) { g.globalAlpha = 0.85; g.drawImage(art, x0, y0, size, size); g.globalAlpha = 1; }
-  legend(g, x0, y0 + size, size);
+  if (withLegend) legend(g, x0, y0 + size, size);
   const m = (x: number, y: number): [number, number] => [x0 + x / MAPN * size, y0 + (1 - y / MAPN) * size];
   const [gx, gy] = m(run.L.goal[0], run.L.goal[1]);
   g.strokeStyle = COL.goal; g.lineWidth = 3; g.beginPath(); g.arc(gx, gy, 9, 0, Math.PI * 2); g.stroke();

@@ -393,7 +394,7 @@
   g.fillStyle = COL.enemy; g.beginPath(); g.arc(x + 10, y + 28, 9, 0, Math.PI * 2); g.fill();
   g.textAlign = 'left'; g.textBaseline = 'alphabetic';
   g.font = `800 24px ${FONT.ui}`; g.fillStyle = COL.text; g.fillText('Red = in sight', x + 28, y + 37, w - 28);
-  g.font = `600 20px ${FONT.ui}`; g.fillStyle = 'rgba(225,235,255,0.82)';
+  g.font = `600 ${LEGEND_FONT}px ${FONT.ui}`; g.fillStyle = 'rgba(225,235,255,0.82)';
   g.fillText(`Sight: ${RC.toLocaleString('en-US')} units`, x, y + 68, w);
   g.fillText('The data has no wards', x, y + 94, w);
 }
```

### Searched ^## Task 1[56]

```text
docs/junie-tasks.md [114—118]
docs/junie-tasks.md [123—127]
```

### Ran sed -n 125,133p docs/junie-tasks.md

```text
## Task 16: what a stranger sees in the first ten seconds (run in JetBrains Air)
From two judges who played the live build:
1. Labels still overlap: "Blaber (real)" over "NORTH PIT", "Loki (real)" over "YOU", Berserker/Isles/Inspired/Dhokla stacked, "Inspired" under the top-left HUD panel. Rule: no drawn label ever overlaps another label, the goal name or a HUD panel. Priority: YOU, the goal name, the nearest enemy, then the rest; a label with no free spot is hidden (its dot stays). Applies on the intro card, in play and on the result screen, in both views and at every screen size. Playwright test: sample drawnLabels() and the HUD boxes every 0.5 s through the intro and the first 5 s of play of all three daily levels at 1920x1080 and 844x390; no two boxes intersect.
2. The runner reads from two metres. In the slab view it is a 12 px dot on a 1600 px screen and "YOU" is faint. Make the runner at least 28 px across at 1080p (bright gold core, soft halo) and "YOU" bold above it, in both views. Screenshot check on the slab and flat views: the runner's bright blob is at least 28 px across.
3. Phone landscape (844x390): HUD text and the minimap are about 6 px. Scale the play HUD up on short screens so no HUD text is under 12 CSS px; drop the minimap's legend there and keep the minimap at least 110 CSS px or hide it; the attract screen always shows the start prompt for the device ("TAP TO PLAY" on touch). Playwright check of the smallest HUD font at 844x390.
4. A fan who walks away mid-run: level 1 timed out, level 2 started by itself, and the booth stood dead for about 100 s. If a level ends with no input during it, show "Still playing?" instead of the next level; no answer in 10 s goes back to attract; any key continues. Playwright test.
5. The initials screen with no letter picked gives up at 24 s and drops the score: keep that, but say it on screen: "Pick a letter to keep your score".
Keep the engine, level data and scoring as they are.
```

```text
Lines 125–133 of the task doc list five fixes for the first ten seconds: label overlap, runner visibility, small HUD text on phone landscape, a "Still playing?" prompt, and an on-screen initials message.
```

### Searched hudK|drawSlabLabels|drawSlabYou|drawFan|drawGoalArrow|drawWorld\(|minimap|Pick a letter|TAP TO PLAY|labels:|avoid|setEdgeMargin|function frameDraw|function drawPlay|function drawIntro|function hud

```text
web/src/main.ts [1—4]
web/src/main.ts [544—548]
web/src/main.ts [563—567]
web/src/main.ts [569—573]
web/src/main.ts [580—584]
web/src/main.ts [584—588]
web/src/main.ts [585—589]
web/src/main.ts [588—592]
web/src/main.ts [589—593]
web/src/main.ts [604—608]
web/src/main.ts [610—614]
web/src/main.ts [614—618]
web/src/main.ts [615—619]
web/src/main.ts [616—620]
web/src/main.ts [617—621]
web/src/main.ts [618—622]
web/src/main.ts [622—626]
web/src/main.ts [628—632]
web/src/main.ts [629—633]
web/src/main.ts [633—637]
web/src/main.ts [634—638]
web/src/main.ts [644—648]
web/src/main.ts [647—651]
web/src/main.ts [676—680]
web/src/main.ts [685—689]
web/src/main.ts [688—692]
web/src/main.ts [795—799]
web/src/main.ts [796—800]
web/src/main.ts [824—828]
```

### Read web/src/main.ts [590-710]

### Ran sed -n 546,560p web/src/main.ts; sed -n 785,834p web/src/main.ts; grep -n "INITIALS\|GIVE_UP\|24\b\|drawInitials" web/src/main.ts | head -30

```text
function hudLevel(L: LevelData, gameClock: string) {
  panel(g, 28, 26, 640, 150);
  text(g, `${L.event?.replace(' - ', ' · ') ?? ''}`, 52, 66, 24, COL.dim, 600);
  text(g, `${L.teams} · Game ${L.game}`, 52, 104, 30, COL.text, 700);
  text(g, gameClock, 52, 156, 40, COL.gold, 500, 'left', FONT.mono);
  text(g, L.date, 260, 154, 24, COL.faint, 500, 'left', FONT.mono);
}
// the slab under the 2D canvas, which is cleared so the slab shows; the HUD is drawn on top as before
function drawSlab(c: Cam, tilt: number, yaw: number, r: Run, t: number, circles: boolean, runner: [number, number] | null, pulse: number) {
  g.clearRect(0, 0, W, H);
  slab!.render({ cam: c, tilt, yaw, run: r, t, circles, runner, pulse });
}
const onSlab: Project = (x, y, z) => slab!.project(x, y, z);
// how long a session takes, from the median measured by scripts/runlength.mjs (numbers.json, read at build time)
const RUN_LINE = __RUN_MEDIAN_S__ === null ? '' : runLine(LEVELS_PER_RUN, __RUN_MEDIAN_S__);
}

// ---------- size ----------
// at most 3840 backing pixels across (a 1920 booth screen at 2x); a small phone gets its full pixel ratio
const MAX_BACKING = 3840;
function fit() {
  const sw = window.innerWidth, sh = window.innerHeight;
  const sc = Math.min(sw / W, sh / H);
  const dpr = Math.min(window.devicePixelRatio || 1, MAX_BACKING / (W * sc));
  cv.style.width = `${W * sc}px`; cv.style.height = `${H * sc}px`;
  cv.width = Math.round(W * sc * dpr); cv.height = Math.round(cv.width * H / W);
  slab?.resize(W * sc, H * sc, window.devicePixelRatio || 1);
  hudK = hudScale(H * sc);
  setEdgeMargin(edgeMargin(W * sc, W));
}
window.addEventListener('resize', fit); fit();

// ---------- test hooks (only in the test build) ----------
if (TEST) {
  (window as any).__fog = {
    state: () => ({ state, stateT, level: session?.i ?? -1, sessions, outcome: run?.outcome ?? null, score: total(), board: board.length, cache: cache.size, notice: noticeText(), words, route: shownRoute?.label ?? '', asking, offline: boardOffline, initials: initials.join('') }),
    // the result panel's box and lines, and the gold path on screen (1920x1080 canvas units)
    result: () => resultView && run?.outcome ? { box: resultView.box, lines: resultView.lines.map(l => l.s), gold: goldPath(run).map(([x, y]) => toScreen(cam, x, y)) } : null,
    // a key press from a test acts at once, as if a frame had passed
    press: (code: string) => { press(code); actOnPresses(); }, release: (code: string) => release(code),
    setSpeed: (s: number) => { speed = s; },
    // film capture: freeze the wall clock, then advance n frames of 1/fps seconds and draw once
    manual: (on: boolean) => { manual = on; },
    tick: (n = 1, fps = 60) => { actOnPresses(); for (let i = 0; i < n; i++) update(1 / fps); draw(); return state; },
    // look checks: point the camera at a map spot (map units) and draw once, with the clock frozen (manual)
    view: (cx: number, cy: number, span: number) => { cam = { cx, cy, span }; draw(); },
    // the slab view: whether it is on, and a map point (map units, z up) on the 1920x1080 screen as last drawn
    slab: () => !!slab,
    project: (x: number, y: number, z = 0) => (slab ? slab.project(x, y, z) : toScreen(cam, x, y)),
    // the slab view: draw once with only the ground circle of the sight dome centred at (x, y) on the slab canvas
    ring: (x: number, y: number) => { slab?.probeRing([x, y]); draw(); slab?.probeRing(null); },
    levels: () => pickLevels(),
    // start a session whose first level is this one (the day's others after it), as a fan pressing on the attract loop
    playFirst: (id: string) => newSession([id, ...pickLevels().filter(x => x !== id)].slice(0, LEVELS_PER_RUN)),
    run: () => run,
    // the words drawn over the map in the last frame (YOU, the goal's name, name tags) and the play HUD's boxes
    labels: () => ({ words: drawnLabels(), hud: playHud() }),
    // start the service worker as the public build does after loading (the other tests run without it)
    offline: () => keepForOffline(),
  };
}

boot().catch(e => { console.error(e); g.fillStyle = '#300'; g.fillRect(0, 0, W, H); text(g, 'Could not load the game data: ' + e, 40, 80, 30); });
requestAnimationFrame(frame);
422:const LESSON_MIN = 24;
423:const EVENT_SIZE = 24, EVENT_LEAD = 32, EVENT_GAP = 6;
458:  add('WHAT REALLY HAPPENED', 24, COL.goal, 800, 40);
532:  panel(g, W / 2 - 440, 24, 880, 80, 0.9);
542:  if (state === 'initials') return drawInitials();
548:  text(g, `${L.event?.replace(' - ', ' · ') ?? ''}`, 52, 66, 24, COL.dim, 600);
551:  text(g, L.date, 260, 154, 24, COL.faint, 500, 'left', FONT.mono);
572:  text(g, `Replaying: ${r.L.teams}, game ${r.L.game}, ${clockAt(r.L, r.t)}`, W / 2, 1040, 24, COL.faint, 500, 'center', FONT.mono);
576:    if (boardOffline) text(g, 'offline', W - 70, 685, 24, COL.dim, 700, 'right', FONT.mono);
652:  text(g, 'TIME', W - 302, 66, 24, COL.dim, 700);
756:function drawInitials() {
759:  text(g, 'YOUR INITIALS', W / 2, 260, 52, COL.goal, 800, 'center');
```

```text
The command printed sections of the web main.ts file and grep matches for initials-related terms, finishing with exit code 0.
```

### Edited web/src/hud.ts +16 -10

#### web/src/hud.ts

```diff
--- a/web/src/hud.ts
+++ b/web/src/hud.ts
@@ -1,18 +1,24 @@
-// The play HUD on short screens (a phone held sideways): the panels and the minimap shrink toward their corners so
-// they cover less of the map, and words keep a margin from the edge that reads on a small screen. Pure (no DOM).
+// The play HUD on short screens (a phone held sideways): the panels and the minimap grow from their corners so no HUD
+// text is drawn under MIN_TEXT_CSS CSS px; the minimap drops its legend there, and hides if it would still be smaller
+// than MINI_MIN_CSS. Words keep a margin from the edge that reads on a small screen. Pure (no DOM).
 import { Box } from './labels';
 
-const FULL_CSS_H = 720;   // this tall (CSS px) or taller: the HUD at full size
-const SHORT_CSS_H = 390;  // this short or shorter: the HUD at HUD_MIN
-export const HUD_MIN = 0.7;
-const MARGIN = 12;        // canvas units at full size
-const MARGIN_CSS = 8;     // at least this many CSS px on a small screen
+const CANVAS_H = 1080;
+export const MIN_TEXT_CSS = 12;    // no HUD text smaller than this many CSS px
+export const HUD_SMALLEST = 24;    // the smallest HUD font, canvas units at full size (the minimap's legend aside)
+const SHORT_CSS_H = 720;           // shorter than this (CSS px): the minimap's legend is left out
+export const MINI_MIN_CSS = 110;   // the minimap is at least this many CSS px across, or hidden
+const MARGIN = 12;                 // canvas units at full size
+const MARGIN_CSS = 8;              // at least this many CSS px on a small screen
 
-// the HUD's scale for a canvas shown cssH CSS px tall
+// the HUD's scale for a canvas shown cssH CSS px tall: 1 on the booth screen, larger where its text would be too small
 export function hudScale(cssH: number) {
-  const k = (cssH - SHORT_CSS_H) / (FULL_CSS_H - SHORT_CSS_H);
-  return HUD_MIN + (1 - HUD_MIN) * Math.max(0, Math.min(1, k));
+  return Math.max(1, MIN_TEXT_CSS * CANVAS_H / (cssH * HUD_SMALLEST));
 }
+// the minimap's legend is drawn only on a screen tall enough to read it
+export function legendShown(cssH: number) { return cssH >= SHORT_CSS_H; }
+// the minimap (size canvas units across at full size, scaled by k) is drawn only when it is at least MINI_MIN_CSS
+export function minimapShown(cssH: number, size: number, k: number) { return size * k * cssH / CANVAS_H >= MINI_MIN_CSS - 0.5; }
 // a box scaled by k toward its anchor (the screen corner or edge it sits on)
 export function scaleBox(b: Box, ax: number, ay: number, k: number): Box {
   return [ax + (b[0] - ax) * k, ay + (b[1] - ay) * k, ax + (b[2] - ax) * k, ay + (b[3] - ay) * k];
```

### Edited web/src/main.ts +48 -33

#### web/src/main.ts

```diff
--- a/web/src/main.ts
+++ b/web/src/main.ts
@@ -1,6 +1,6 @@
 import { LevelData, EventData, Run, Walk, FPS, RC, MAPN } from './engine';
-import { W, H, COL, FONT, Cam, Box, Project, drawMap, drawWorld, drawFan, drawBump, drawSlabLabels, drawSlabYou, drawGoalArrow, vignette, minimap, minimapBox, text, panel, setMap, setWalls, slabLayerCanvas, goalLabel, toScreen, wrapText, fitSize, setEdgeMargin, drawnLabels } from './render';
-import { hudScale, scaleBox, edgeMargin } from './hud';
+import { W, H, COL, FONT, Cam, Box, Project, EdgeArrow, drawMap, drawWorld, drawBump, drawSlabOverlay, drawGoalArrow, vignette, minimap, minimapBox, text, panel, setMap, setWalls, slabLayerCanvas, goalLabel, toScreen, wrapText, fitSize, setEdgeMargin, drawnLabels } from './render';
+import { hudScale, scaleBox, edgeMargin, legendShown, minimapShown } from './hud';
 import { Slab, createSlab, PUCK_H } from './slab';
 import { sfx, unlock, startDrone, stopDrone } from './audio';
 import { Dir, PadInput, readPads } from './pad';

@@ -568,7 +568,9 @@
   text(g, 'FOG RUNNER', W / 2, 330, 150, COL.text, 800, 'center');
   text(g, 'Real Cloud9 games. Ten real pros. Stay unseen.', W / 2, 410, 40, COL.dim, 600, 'center');
   if (RUN_LINE) text(g, RUN_LINE, W / 2, 470, 32, COL.goal, 700, 'center');
-  if (Math.floor(stateT * 1.6) % 2 === 0) text(g, cue('PRESS ANY ARROW KEY', 'PRESS A OR ANY DIRECTION', 'TAP TO PLAY'), W / 2, 560, 46, COL.gold, 800, 'center');
+  g.globalAlpha = 0.75 + 0.25 * Math.sin(stateT * 5);   // always shown: it breathes, it never blinks off
+  text(g, cue('PRESS ANY ARROW KEY', 'PRESS A OR ANY DIRECTION', 'TAP TO PLAY'), W / 2, 560, 46, COL.gold, 800, 'center');
+  g.globalAlpha = 1;
   text(g, `Replaying: ${r.L.teams}, game ${r.L.game}, ${clockAt(r.L, r.t)}`, W / 2, 1040, 24, COL.faint, 500, 'center', FONT.mono);
   if (board.length) {
     panel(g, W - 420, 640, 380, 330);

@@ -583,12 +585,10 @@
   const r = run!; const L = r.L;
   if (slab) {
     drawSlab(cam, SLAB_TILT, 0, r, 0, stateT > 1.5, [r.x, r.y], stateT);
-    drawSlabLabels(g, onSlab, H / cam.span, r, 0, PUCK_H, [INTRO_BAND, INTRO_PROMPT], [r.x, r.y]);
-    drawSlabYou(g, onSlab, H / cam.span, r.x, r.y);
+    drawSlabOverlay(g, onSlab, H / cam.span, r, 0, PUCK_H, [INTRO_BAND, INTRO_PROMPT], [r.x, r.y], stateT);
   } else {
     drawMap(g, cam);
-    drawWorld(g, cam, r, 0, { circles: stateT > 1.5, runner: [r.x, r.y], avoid: [INTRO_BAND, INTRO_PROMPT] });
-    drawFan(g, cam, r, r.x, r.y, stateT);
+    drawWorld(g, cam, r, 0, { circles: stateT > 1.5, runner: [r.x, r.y], pulse: stateT, avoid: [INTRO_BAND, INTRO_PROMPT] });
   }
   vignette(g, 0, vignetteStrength(0));
   g.fillStyle = `rgba(3,5,10,${Math.max(0, 0.45 - stateT * 0.3).toFixed(3)})`; g.fillRect(0, 0, W, H);

@@ -603,21 +603,31 @@
   const n = Math.max(1, Math.min(3, Math.ceil(INTRO_S - stateT)));
   text(g, `GO IN ${n} · ${cue('or press an arrow key', 'or press A', 'or tap')}`, W / 2, 980, 40, COL.gold, 800, 'center');
 }
-// HUD panels, the minimap with its legend, and the bottom lines, each with the screen corner or edge it shrinks
-// toward on a short screen (hud.ts); name tags stay off them
+// HUD panels, the minimap (with its legend on a tall screen), and the bottom lines, each with the screen corner or
+// edge it grows from on a short screen (hud.ts); words over the map stay off them. Grown, the goal line at the bottom
+// would meet the score line, so it is lifted above it.
 const MINI = { x: 40, y: H - 400, size: 220 };
-const HUD_PARTS: { box: Box; at: [number, number] }[] = [
-  { box: [28, 26, 668, 176], at: [0, 0] },
-  { box: [W - 330, 26, W - 28, 184], at: [W, 0] },
-  { box: minimapBox(MINI.x, MINI.y, MINI.size), at: [0, H] },
-  { box: [W / 2 - 380, 1014, W / 2 + 380, 1064], at: [W / 2, H] },
-  { box: [W - 600, 1020, W - 30, 1062], at: [W, H] },
-];
-let hudK = 1;   // the play HUD's scale, from the canvas's height on screen (fit)
-function playHud(): Box[] { return HUD_PARTS.map(p => scaleBox(p.box, p.at[0], p.at[1], hudK)); }
-// draw one HUD part scaled by hudK toward its corner or edge (ax, ay)
-function hudAt(ax: number, ay: number, drawPart: () => void) {
-  g.save(); g.translate(ax, ay); g.scale(hudK, hudK); g.translate(-ax, -ay);
+const SCORE_LINE: Box = [W - 600, 1020, W - 30, 1062];
+let hudK = 1;          // the play HUD's scale, from the canvas's height on screen (fit)
+let hudLegend = true;  // the minimap's legend is drawn (fit)
+let hudMini = true;    // the minimap is drawn (fit)
+const goalLift = () => (hudK > 1 ? (H - SCORE_LINE[1]) * hudK + 8 : 0);
+function playHud(): Box[] {
+  const parts: { box: Box; at: [number, number]; lift?: number }[] = [
+    { box: [28, 26, 668, 176], at: [0, 0] },
+    { box: [W - 330, 26, W - 28, 184], at: [W, 0] },
+    { box: [W / 2 - 380, 1014, W / 2 + 380, 1064], at: [W / 2, H], lift: goalLift() },
+    { box: SCORE_LINE, at: [W, H] },
+  ];
+  if (hudMini) parts.push({ box: minimapBox(MINI.x, MINI.y, MINI.size, hudLegend), at: [0, H] });
+  return parts.map(p => {
+    const [x0, y0, x1, y1] = scaleBox(p.box, p.at[0], p.at[1], hudK);
+    return [x0, y0 - (p.lift ?? 0), x1, y1 - (p.lift ?? 0)];
+  });
+}
+// draw one HUD part scaled by hudK toward its corner or edge (ax, ay), lifted `lift` canvas units
+function hudAt(ax: number, ay: number, drawPart: () => void, lift = 0) {
+  g.save(); g.translate(ax, ay - lift); g.scale(hudK, hudK); g.translate(-ax, -ay);
   drawPart();
   g.restore();
 }

@@ -625,25 +635,24 @@
   const r = run!; const L = r.L;
   const t = r.t + Math.min(acc, 1 / FPS);
   const hud = playHud();
+  const arrow = goalArrow(L);
   if (slab) {
     drawSlab(cam, SLAB_TILT, 0, r, t, true, [r.x, r.y], t);
-    drawSlabLabels(g, onSlab, H / cam.span, r, t, PUCK_H, hud, [r.x, r.y]);
-    drawSlabYou(g, onSlab, H / cam.span, r.x, r.y);
+    drawSlabOverlay(g, onSlab, H / cam.span, r, t, PUCK_H, hud, [r.x, r.y], t, arrow);
     drawBump(g, cam, bump, t, onSlab);
   } else {
     drawMap(g, cam);
-    drawWorld(g, cam, r, t, { runner: [r.x, r.y], avoid: hud });
-    drawFan(g, cam, r, r.x, r.y, t);
+    drawWorld(g, cam, r, t, { runner: [r.x, r.y], avoid: hud, arrow });
     drawBump(g, cam, bump, t);
   }
   const m = nearestMargin(r);
   vignette(g, Math.max(0, Math.min(1, 1 - m / 900)), vignetteStrength(r.t));
-  goalArrow(L);
+  if (arrow) drawGoalArrow(g, arrow);
   hudAt(0, 0, () => hudLevel(L, clockAt(L, r.t)));
   hudAt(W, 0, () => hudTime(L.dur - r.t, L.dur));
-  hudAt(W / 2, H, () => text(g, `Reach the ${goalLabel(L)} unseen`, W / 2, 1052, 34, COL.goal, 800, 'center'));
+  hudAt(W / 2, H, () => text(g, `Reach the ${goalLabel(L)} unseen`, W / 2, 1052, 34, COL.goal, 800, 'center'), goalLift());
   hudAt(W, H, () => text(g, `LEVEL ${session!.i + 1}/${LEVELS_PER_RUN}   SCORE ${total()}`, W - 40, 1052, 26, COL.dim, 700, 'right', FONT.mono));
-  hudAt(0, H, () => minimap(g, r, t, r.x, r.y, MINI.x, MINI.y, MINI.size));
+  if (hudMini) hudAt(0, H, () => minimap(g, r, t, r.x, r.y, MINI.x, MINI.y, MINI.size, hudLegend));
   if (finger) drawStick(finger);
 }
 function hudTime(timeLeft: number, dur: number) {

@@ -671,11 +680,10 @@
   const b = cv.getBoundingClientRect();
   return [(px - b.left) * W / b.width, (py - b.top) * H / b.height];
 }
-// the goal off the screen: a gold arrow at the edge pointing to it, with its name
-function goalArrow(L: LevelData) {
+// the goal off the screen: where the gold arrow at the edge points to it (its name is placed with the other words)
+function goalArrow(L: LevelData): EdgeArrow | null {
   const at = slab ? onSlab(L.goal[0], L.goal[1], 0) : toScreen(cam, L.goal[0], L.goal[1]);
-  const a = edgeArrow(at);
-  if (a) drawGoalArrow(g, a.x, a.y, a.angle, goalLabel(L));
+  return edgeArrow(at);
 }
 // frozen at the end of the level: every actor where it stood, the paths up to that moment
 function drawResult() {

@@ -684,7 +692,7 @@
     // straight down, so the fitted camera keeps the paths beside the panel; the paths glow on the slab
     slab.grow(stateT / ROUTE_GROW_S);
     drawSlab(cam, 0, 0, r, o.t, false, null, stateT);
-    drawSlabLabels(g, onSlab, H / cam.span, r, o.t, PUCK_H, [view.box], null);
+    drawSlabOverlay(g, onSlab, H / cam.span, r, o.t, PUCK_H, [view.box], null, stateT);
   } else {
     drawMap(g, cam);
     drawWorld(g, cam, r, o.t, { circles: false, labels: true, avoid: [view.box] });

@@ -795,6 +803,8 @@
   cv.width = Math.round(W * sc * dpr); cv.height = Math.round(cv.width * H / W);
   slab?.resize(W * sc, H * sc, window.devicePixelRatio || 1);
   hudK = hudScale(H * sc);
+  hudLegend = legendShown(H * sc);
+  hudMini = minimapShown(H * sc, MINI.size, hudK);
   setEdgeMargin(edgeMargin(W * sc, W));
 }
 window.addEventListener('resize', fit); fit();

@@ -824,6 +834,11 @@
     run: () => run,
     // the words drawn over the map in the last frame (YOU, the goal's name, name tags) and the play HUD's boxes
     labels: () => ({ words: drawnLabels(), hud: playHud() }),
+    // the play HUD's smallest text in CSS px, and the minimap's size in CSS px (0 when hidden)
+    hudSizes: () => {
+      const css = cv.getBoundingClientRect().height / H;
+      return { text: HUD_SMALLEST * hudK * css, minimap: hudMini ? MINI.size * hudK * css : 0, legend: hudMini && hudLegend };
+    },
     // start the service worker as the public build does after loading (the other tests run without it)
     offline: () => keepForOffline(),
   };
```

### Edited web/src/main.ts +1 -1

#### web/src/main.ts

```diff
--- a/web/src/main.ts
+++ b/web/src/main.ts
@@ -1,6 +1,6 @@
 import { LevelData, EventData, Run, Walk, FPS, RC, MAPN } from './engine';
 import { W, H, COL, FONT, Cam, Box, Project, EdgeArrow, drawMap, drawWorld, drawBump, drawSlabOverlay, drawGoalArrow, vignette, minimap, minimapBox, text, panel, setMap, setWalls, slabLayerCanvas, goalLabel, toScreen, wrapText, fitSize, setEdgeMargin, drawnLabels } from './render';
-import { hudScale, scaleBox, edgeMargin, legendShown, minimapShown } from './hud';
+import { hudScale, scaleBox, edgeMargin, legendShown, minimapShown, HUD_SMALLEST } from './hud';
 import { Slab, createSlab, PUCK_H } from './slab';
 import { sfx, unlock, startDrone, stopDrone } from './audio';
 import { Dir, PadInput, readPads } from './pad';
```

### Searched drawFan|drawSlabLabels|drawSlabYou|drawGoalArrow|HUD_MIN|hudScale

```text
tests/labels.test.ts [3—7]
tests/labels.test.ts [72—81]
web/src/hud.ts [13—17]
web/src/main.ts [1—5]
web/src/main.ts [648—652]
web/src/main.ts [803—807]
web/src/render.ts [220—224]
web/src/render.ts [249—253]
web/src/render.ts [322—326]
web/src/render.ts [354—358]
```

### Read web/src/main.ts [745-849]

### Edited web/src/main.ts +5 -1

#### web/src/main.ts

```diff
--- a/web/src/main.ts
+++ b/web/src/main.ts
@@ -774,7 +774,11 @@
   text(g, String(total()), W / 2, 820, 64, COL.gold, 600, 'center', FONT.mono);
   const left = Math.max(0, Math.ceil(SIGN_S - idleT));
   text(g, `${initChanged ? 'Signs itself' : 'Gives up'} in ${left} s`, W / 2, 940, 36, left <= 10 ? COL.enemy : COL.dim, 700, 'center', FONT.mono);
+  const hint = initialsHint();
+  if (hint) text(g, hint, W / 2, 1015, 44, COL.gold, 800, 'center');
 }
+// with no letter picked the run is not signed when the countdown ends: say so
+function initialsHint() { return state === 'initials' && !initChanged ? 'Pick a letter to keep your score' : ''; }
 function drawUnsigned() {
   drawMap(g, { cx: 7500, cy: 7500, span: 15600 }, 0.4);
   g.fillStyle = 'rgba(3,5,10,0.7)'; g.fillRect(0, 0, W, H);

@@ -812,7 +816,7 @@
 // ---------- test hooks (only in the test build) ----------
 if (TEST) {
   (window as any).__fog = {
-    state: () => ({ state, stateT, level: session?.i ?? -1, sessions, outcome: run?.outcome ?? null, score: total(), board: board.length, cache: cache.size, notice: noticeText(), words, route: shownRoute?.label ?? '', asking, offline: boardOffline, initials: initials.join('') }),
+    state: () => ({ state, stateT, level: session?.i ?? -1, sessions, outcome: run?.outcome ?? null, score: total(), board: board.length, cache: cache.size, notice: noticeText(), words, route: shownRoute?.label ?? '', asking, offline: boardOffline, initials: initials.join(''), hint: initialsHint() }),
     // the result panel's box and lines, and the gold path on screen (1920x1080 canvas units)
     result: () => resultView && run?.outcome ? { box: resultView.box, lines: resultView.lines.map(l => l.s), gold: goldPath(run).map(([x, y]) => toScreen(cam, x, y)) } : null,
     // a key press from a test acts at once, as if a frame had passed
```

### Edited tests/labels.test.ts +68 -10

#### tests/labels.test.ts

```diff
--- a/tests/labels.test.ts
+++ b/tests/labels.test.ts
@@ -1,8 +1,8 @@
 // Words over the map never sit on each other: YOU keeps its spot, the goal's name and the name tags move or hide,
 // and everything stays inside the screen by a margin.
 import { describe, it, expect } from 'vitest';
-import { Box, Screen, overlaps, placeYou, placeGoal, placeTags } from '../web/src/labels';
-import { hudScale, scaleBox, edgeMargin, HUD_MIN } from '../web/src/hud';
+import { Box, Screen, overlaps, placeYou, placeGoal, placeTags, placeArrowLabel, byPriority } from '../web/src/labels';
+import { hudScale, scaleBox, edgeMargin, legendShown, minimapShown, MIN_TEXT_CSS, HUD_SMALLEST, MINI_MIN_CSS } from '../web/src/hud';
 
 const SC: Screen = { w: 1920, h: 1080, margin: 12 };
 const H = 22, R = 10;   // text height, actor radius on screen

@@ -42,6 +42,20 @@
     expect(t.y).toBeGreaterThan(20);
   });
 
+  it('YOU goes under the light when the spot above it is on a HUD panel', () => {
+    const panel: Box = [28, 26, 668, 176];
+    const you = placeYou(300, 200, 160, 60, H, SC, [panel], 250)!;
+    expect(you.y).toBe(250);
+    expect(overlaps(you.box, panel)).toBe(false);
+    expect(placeYou(300, 600, 560, 60, H, SC, [panel], 650)!.y).toBe(560);
+  });
+
+  it("a tag's box takes in its outline and the descenders under the baseline", () => {
+    const [t] = placeTags([{ s: 'Blaber (real)', x: 900, y: 500, w: 120 }], R, H, [], SC);
+    expect(t.box[3]).toBeGreaterThanOrEqual(t.y + 0.25 * H);
+    expect(t.box[0]).toBeLessThan(t.x);
+  });
+
   it('YOU stays inside the screen when the light is at an edge, and is not drawn off the screen', () => {
     expect(insideScreen(placeYou(5, 1070, 1110, 60, H, SC)!.box)).toBe(true);
     expect(placeYou(-50, 500, 560, 60, H, SC)).toBeNull();

@@ -69,18 +83,62 @@
   });
 });
 
+describe('who gets a label first', () => {
+  const tags = [
+    { s: 'FarAlly', x: 100, y: 100, w: 80 },
+    { s: 'NearAlly', x: 960, y: 560, w: 80 },
+    { s: 'FarEnemy', x: 1800, y: 900, w: 80, enemy: true },
+    { s: 'NearEnemy', x: 1100, y: 600, w: 80, enemy: true },
+  ];
+  it('the nearest enemy, then the rest nearest the light first', () => {
+    expect(byPriority(tags, [960, 540]).map(t => t.s)).toEqual(['NearEnemy', 'NearAlly', 'FarEnemy', 'FarAlly']);
+  });
+  it('with no light (the result screen) in the order they came', () => {
+    expect(byPriority(tags, null)).toEqual(tags);
+  });
+  it('the nearest enemy keeps its tag where an ally on the same spot loses it', () => {
+    const you = placeYou(960, 540, 500, 60, H, SC)!;
+    const crowd = byPriority([
+      { s: 'Ally1', x: 1300, y: 540, w: 400 }, { s: 'Ally2', x: 1300, y: 540, w: 400 },
+      { s: 'Ally3', x: 1300, y: 540, w: 400 }, { s: 'Ally4', x: 1300, y: 540, w: 400 },
+      { s: 'Enemy', x: 1300, y: 540, w: 400, enemy: true },
+    ], [960, 540]);
+    const placed = placeTags(crowd, R, H, [you.box], SC);
+    expect(placed[0].s).toBe('Enemy');
+    expect(placed.length).toBeLessThan(5);
+  });
+});
+
+describe("the goal's name beside its edge arrow", () => {
+  it('inward from the arrow and clear of it, inside the screen', () => {
+    const p = placeArrowLabel('HOME TOWER', 1830, 540, 0, 37, 200, 30, [], SC)!;
+    expect(p.box[2]).toBeLessThanOrEqual(1830 - 37);
+    expect(p.box[2]).toBeLessThanOrEqual(1920 - SC.margin);
+  });
+  it('hidden when that spot is taken (by YOU or a HUD panel)', () => {
+    expect(placeArrowLabel('HOME TOWER', 1830, 540, 0, 37, 200, 30, [[1500, 500, 1800, 560]], SC)).toBeNull();
+  });
+});
+
 describe('the HUD on short screens', () => {
-  it('full size on the booth screen, smaller on a phone held sideways, never below the floor', () => {
+  const cssText = (cssH: number) => HUD_SMALLEST * hudScale(cssH) * cssH / 1080;
+  it('full size on the booth screen, larger on a phone held sideways so no text is under 12 CSS px', () => {
     expect(hudScale(1080)).toBe(1);
     expect(hudScale(720)).toBe(1);
-    expect(hudScale(390)).toBe(HUD_MIN);
-    expect(hudScale(200)).toBe(HUD_MIN);
-    expect(hudScale(500)).toBeGreaterThan(HUD_MIN);
-    expect(hudScale(500)).toBeLessThan(1);
+    expect(hudScale(390)).toBeGreaterThan(1);
+    for (const h of [200, 300, 390, 500, 540, 720, 1080]) expect(cssText(h)).toBeGreaterThanOrEqual(MIN_TEXT_CSS - 1e-9);
+    expect(cssText(390)).toBeCloseTo(MIN_TEXT_CSS);
   });
-  it('a panel shrinks toward its corner and covers less of the map', () => {
-    const b = scaleBox([28, 26, 668, 176], 0, 0, 0.7);
-    expect(b[0]).toBeCloseTo(19.6); expect(b[2]).toBeCloseTo(467.6);
+  it('the minimap drops its legend on a short screen and is at least 110 CSS px or hidden', () => {
+    expect(legendShown(1080)).toBe(true);
+    expect(legendShown(390)).toBe(false);
+    expect(minimapShown(390, 220, hudScale(390))).toBe(true);
+    expect(220 * hudScale(390) * 390 / 1080).toBeGreaterThanOrEqual(MINI_MIN_CSS - 0.5);
+    expect(minimapShown(390, 220, 1)).toBe(false);
+  });
+  it('a panel grows from its corner', () => {
+    const b = scaleBox([28, 26, 668, 176], 0, 0, 1.5);
+    expect(b[0]).toBeCloseTo(42); expect(b[2]).toBeCloseTo(1002);
     const m = scaleBox([40, 680, 300, 1060], 0, 1080, 0.5);
     expect(m[3]).toBeCloseTo(1070); expect(m[1]).toBeCloseTo(880);
   });
```

### Edited web/src/labels.ts +1 -1

#### web/src/labels.ts

```diff
--- a/web/src/labels.ts
+++ b/web/src/labels.ts
@@ -49,7 +49,7 @@
 // plus enough that the whole name clears it; nothing when that spot is taken
 export function placeArrowLabel(s: string, x: number, y: number, angle: number, reach: number, w: number, h: number, taken: Box[], sc: Screen): Placed | null {
   const ux = Math.cos(angle), uy = Math.sin(angle);
-  const back = reach + Math.abs(ux) * w / 2 + Math.abs(uy) * h / 2;
+  const back = reach + EDGE + Math.abs(ux) * w / 2 + Math.abs(uy) * h / 2;
   const p = keptInside(s, x - ux * back - w / 2, y - uy * back + h / 3, w, h, sc);
   return free(p, taken) ? p : null;
 }
```

### Ran git add web/src/labels.ts web/src/render.ts web/src/hud.ts web/src/main.ts tests/labels.test.ts && git commit -q -m "Labels by priority with no overlaps, a 34 px runner with bold YOU, a larger phone HUD, initials hint" --trailer "Co-authored-by: Junie <junie@jetbrains.com>" && git log --oneline -1 && git status --short

```text
ed34ac1 Labels by priority with no overlaps, a 34 px runner with bold YOU, a larger phone HUD, initials hint
?? node_modules
```

```text
The changes to the labels, render, HUD, main, and labels test files were committed as ed34ac1, leaving only an untracked node_modules directory.
```

### Searched function newSession|async function startLevel|function startLevel|function pickLevels|initChanged = |SIGN_S =

```text
web/src/main.ts [36—40]
web/src/main.ts [53—57]
web/src/main.ts [135—139]
web/src/main.ts [137—141]
web/src/main.ts [146—150]
web/src/main.ts [163—167]
web/src/main.ts [197—201]
```

### Edited tests/e2e/booth.spec.ts +118 -2

#### tests/e2e/booth.spec.ts

```diff
--- a/tests/e2e/booth.spec.ts
+++ b/tests/e2e/booth.spec.ts
@@ -484,6 +484,29 @@
   await setPad(page, {});
   await page.waitForTimeout(150);
 }
+// in the page: the composited screen's bright blob around the runner, px across at 1080p (the longest bright run
+// through its centre, across or down)
+export function runnerBlob() {
+  const f = (window as any).__fog, r = f.run();
+  const c = document.getElementById('c') as HTMLCanvasElement, slab = document.getElementById('slab') as HTMLCanvasElement | null;
+  const copy = document.createElement('canvas'); copy.width = c.width; copy.height = c.height;
+  const g = copy.getContext('2d')!;
+  if (f.slab() && slab) g.drawImage(slab, 0, 0, c.width, c.height);
+  g.drawImage(c, 0, 0);
+  const k = c.width / 1920;
+  const [sx, sy] = f.project(r.x, r.y, 60);
+  const cx = Math.round(sx * k), cy = Math.round(sy * k);
+  const bright = (x: number, y: number) => {
+    const p = g.getImageData(x, y, 1, 1).data;
+    return 0.2126 * p[0] + 0.7152 * p[1] + 0.0722 * p[2] > 180;
+  };
+  const run = (dx: number, dy: number) => {
+    let n = 0;
+    for (const s of [1, -1]) for (let i = s === 1 ? 0 : 1; i < 200 * k && bright(cx + s * dx * i, cy + s * dy * i); i++) n++;
+    return n;
+  };
+  return Math.max(run(1, 0), run(0, 1)) / k;
+}
 async function runnerAt(page: Page) {
   return page.evaluate(() => { const r = (window as any).__fog.run(); return [r.x, r.y] as [number, number]; });
 }

@@ -623,8 +646,8 @@
       if (i < j) expect(overlap(a.box, b.box), `${screen}: "${a.s}" and "${b.s}" overlap`).toBe(false);
     }));
     if (screen === 'play') {
-      for (const w of words.filter((w: any) => w.s !== 'YOU')) for (const b of hud) expect(overlap(w.box, b), `"${w.s}" on the HUD`).toBe(false);
-      expect(hud[0][2], 'the level panel is smaller than on the booth screen').toBeLessThan(668);
+      for (const w of words) for (const b of hud) expect(overlap(w.box, b), `"${w.s}" on the HUD`).toBe(false);
+      expect(hud[0][2], 'the level panel is larger than on the booth screen').toBeGreaterThan(668);
     }
   }
 

@@ -644,8 +667,101 @@
     await page.screenshot({ path: info.outputPath('play-844x390.png') });
     expect(errors).toEqual([]);
   });
+
+  test('no HUD text under 12 CSS px; the minimap has no legend and is at least 110 CSS px', async ({ page }) => {
+    await page.goto('/');
+    await waitState(page, 'attract', 30000);
+    expect((await st(page)).words, 'the attract screen says TAP TO PLAY').toBe('touch');
+    const sizes = await page.evaluate(() => (window as any).__fog.hudSizes());
+    expect(sizes.text).toBeGreaterThanOrEqual(12 - 0.01);
+    expect(sizes.legend).toBe(false);
+    expect(sizes.minimap === 0 || sizes.minimap >= 110 - 0.5, `minimap ${sizes.minimap} CSS px`).toBe(true);
+  });
 });
 
+// Words over the map in the first seconds of every daily level: sampled every 0.5 s through the intro card and the
+// first 5 s of play (nobody steering), on the booth screen and a phone held sideways. No two words' boxes intersect,
+// and in play none sits on a HUD panel or the minimap.
+for (const [width, height] of [[1920, 1080], [844, 390]]) {
+  test.describe(`labels in the first seconds at ${width}x${height}`, () => {
+    test.skip(!existsSync('web/dist-test/data/index.json'), 'no level data in the test build');
+    test.use({ viewport: { width, height } });
+    const overlap = (a: number[], b: number[]) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];
+
+    test('no two labels intersect, and none sits on the HUD, on all three daily levels', async ({ page }) => {
+      test.setTimeout(180000);
+      await page.goto('/');
+      await waitState(page, 'attract', 30000);
+      const ids: string[] = await page.evaluate(() => (window as any).__fog.levels());
+      expect(ids.length).toBe(3);
+      let samples = 0;
+      for (const id of ids) {
+        await page.evaluate(async id => {
+          const f = (window as any).__fog;
+          f.manual(true);
+          await f.playFirst(id);
+        }, id);
+        const frames = await page.evaluate(() => {
+          const f = (window as any).__fog, out: any[] = [];
+          let playS = 0;
+          while (playS <= 5) {
+            const state = f.state().state;
+            if (state !== 'intro' && state !== 'play') break;
+            out.push({ state, t: f.state().stateT, ...f.labels() });
+            f.tick(30);
+            if (state === 'play') playS += 0.5;
+          }
+          return out;
+        });
+        expect(frames.some(s => s.state === 'intro'), `${id}: intro sampled`).toBe(true);
+        expect(frames.some(s => s.state === 'play'), `${id}: play sampled`).toBe(true);
+        for (const s of frames) {
+          const at = `${id} ${s.state} ${s.t.toFixed(1)} s`;
+          expect(s.words.some((w: any) => w.s === 'YOU'), `${at}: YOU drawn`).toBe(true);
+          s.words.forEach((a: any, i: number) => s.words.forEach((b: any, j: number) => {
+            if (i < j) expect(overlap(a.box, b.box), `${at}: "${a.s}" and "${b.s}" overlap`).toBe(false);
+          }));
+          if (s.state === 'play') for (const w of s.words) for (const b of s.hud) expect(overlap(w.box, b), `${at}: "${w.s}" on the HUD`).toBe(false);
+        }
+        samples += frames.length;
+        await page.evaluate(() => { const f = (window as any).__fog; f.manual(false); });
+        await page.keyboard.down('Shift'); await page.keyboard.press('KeyR'); await page.keyboard.press('KeyR'); await page.keyboard.up('Shift');
+        await waitState(page, 'attract', 5000);
+      }
+      expect(samples).toBeGreaterThanOrEqual(3 * 12);
+    });
+  });
+}
+
+// the runner reads from two metres: its bright blob (the slab under the 2D canvas, both composited as on the screen)
+// is at least 28 px across at 1080p. The slab view's check is in slab.spec.ts.
+test.describe('the runner on the screen', () => {
+  test.skip(!existsSync('web/dist-test/data/index.json'), 'no level data in the test build');
+  test('the flat view draws the runner at least 28 px across', async ({ page }, info) => {
+    await page.goto('/');
+    await waitState(page, 'attract', 30000);
+    await page.evaluate(() => { const f = (window as any).__fog; f.manual(true); f.press('ArrowRight'); f.release('ArrowRight'); });
+    await waitState(page, 'intro');
+    await page.evaluate(() => { const f = (window as any).__fog; f.tick(60); f.press('ArrowUp'); f.release('ArrowUp'); f.tick(30); });
+    expect((await st(page)).state).toBe('play');
+    const across = await page.evaluate(runnerBlob);
+    await page.screenshot({ path: info.outputPath('runner-flat.png') });
+    expect(across, 'the runner\'s bright blob, px across at 1080p').toBeGreaterThanOrEqual(28);
+  });
+});
+
+// the initials screen with no letter picked says what giving up means
+test.describe('initials hint', () => {
+  test.skip(!existsSync('web/dist-test/data/index.json'), 'no level data in the test build');
+  test('"Pick a letter to keep your score" until a letter is picked', async ({ page }) => {
+    await toInitials(page);
+    expect((await st(page)).hint).toBe('Pick a letter to keep your score');
+    await tap(page, 'ArrowUp');
+    await page.waitForFunction(() => (window as any).__fog.state().initials === 'BAA', null, { timeout: 2000 });
+    expect((await st(page)).hint).toBe('');
+  });
+});
+
 test.describe('portrait phone', () => {
   test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
   test('asks to turn the phone sideways', async ({ page }) => {
```

### Edited tests/e2e/runner-blob.ts +25

#### tests/e2e/runner-blob.ts

```diff
--- a/tests/e2e/runner-blob.ts
+++ b/tests/e2e/runner-blob.ts
@@ -1,0 +1,25 @@
+// Run in the page (page.evaluate(runnerBlob)): the composited screen's bright blob around the runner, in px across at
+// 1080p: the slab canvas under the 2D canvas, as the screen shows them, and the longest bright run through the
+// runner's centre, across or down. Shared by booth.spec.ts (flat view) and slab.spec.ts (slab view).
+export function runnerBlob() {
+  const f = (window as any).__fog, r = f.run();
+  const c = document.getElementById('c') as HTMLCanvasElement, slab = document.getElementById('slab') as HTMLCanvasElement | null;
+  const copy = document.createElement('canvas'); copy.width = c.width; copy.height = c.height;
+  const g = copy.getContext('2d')!;
+  if (f.slab() && slab) g.drawImage(slab, 0, 0, c.width, c.height);
+  g.drawImage(c, 0, 0);
+  const k = c.width / 1920;
+  const [sx, sy] = f.project(r.x, r.y, 60);
+  const cx = Math.round(sx * k), cy = Math.round(sy * k);
+  const bright = (x: number, y: number) => {
+    const p = g.getImageData(x, y, 1, 1).data;
+    return 0.2126 * p[0] + 0.7152 * p[1] + 0.0722 * p[2] > 180;
+  };
+  const run = (dx: number, dy: number) => {
+    let n = 0;
+    for (const s of [1, -1]) for (let i = s === 1 ? 0 : 1; i < 200 * k && bright(cx + s * dx * i, cy + s * dy * i); i++) n++;
+    return n;
+  };
+  return Math.max(run(1, 0), run(0, 1)) / k;
+}
+
```

### Edited tests/e2e/booth.spec.ts +2 -24

#### tests/e2e/booth.spec.ts

```diff
--- a/tests/e2e/booth.spec.ts
+++ b/tests/e2e/booth.spec.ts
@@ -2,6 +2,7 @@
 // Runs against the test build (npm run build:test), whose clock can run faster; the public build has no hooks.
 import { test, expect, Page } from '@playwright/test';
 import { existsSync } from 'node:fs';
+import { runnerBlob } from './runner-blob';
 
 const SESSIONS = +(process.env.SOAK_SESSIONS || 3);
 const SPEED = +(process.env.SOAK_SPEED || 30);

@@ -484,29 +485,6 @@
   await setPad(page, {});
   await page.waitForTimeout(150);
 }
-// in the page: the composited screen's bright blob around the runner, px across at 1080p (the longest bright run
-// through its centre, across or down)
-export function runnerBlob() {
-  const f = (window as any).__fog, r = f.run();
-  const c = document.getElementById('c') as HTMLCanvasElement, slab = document.getElementById('slab') as HTMLCanvasElement | null;
-  const copy = document.createElement('canvas'); copy.width = c.width; copy.height = c.height;
-  const g = copy.getContext('2d')!;
-  if (f.slab() && slab) g.drawImage(slab, 0, 0, c.width, c.height);
-  g.drawImage(c, 0, 0);
-  const k = c.width / 1920;
-  const [sx, sy] = f.project(r.x, r.y, 60);
-  const cx = Math.round(sx * k), cy = Math.round(sy * k);
-  const bright = (x: number, y: number) => {
-    const p = g.getImageData(x, y, 1, 1).data;
-    return 0.2126 * p[0] + 0.7152 * p[1] + 0.0722 * p[2] > 180;
-  };
-  const run = (dx: number, dy: number) => {
-    let n = 0;
-    for (const s of [1, -1]) for (let i = s === 1 ? 0 : 1; i < 200 * k && bright(cx + s * dx * i, cy + s * dy * i); i++) n++;
-    return n;
-  };
-  return Math.max(run(1, 0), run(0, 1)) / k;
-}
 async function runnerAt(page: Page) {
   return page.evaluate(() => { const r = (window as any).__fog.run(); return [r.x, r.y] as [number, number]; });
 }

@@ -627,7 +605,7 @@
 });
 
 // a phone held sideways at 844x390: every word over the map stays inside the screen with a margin, no two overlap,
-// tags stay off the HUD, and the HUD is drawn smaller so it covers less of the map
+// no word sits on the HUD, and the HUD is drawn larger so its text reads
 test.describe('phone landscape', () => {
   test.skip(!existsSync('web/dist-test/data/index.json'), 'no level data in the test build');
   test.use({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true });
```

### Edited tests/e2e/slab.spec.ts +15

#### tests/e2e/slab.spec.ts

```diff
--- a/tests/e2e/slab.spec.ts
+++ b/tests/e2e/slab.spec.ts
@@ -3,6 +3,7 @@
 // Runs in the "slab" Playwright project against the test build (npm run build:test); skips without level data.
 import { test, expect, Page } from '@playwright/test';
 import { existsSync } from 'node:fs';
+import { runnerBlob } from './runner-blob';
 
 test.skip(!existsSync('web/dist-test/data/index.json'), 'no level data in the test build');
 

@@ -54,6 +55,20 @@
   expect(errors).toEqual([]);
 });
 
+test('the slab view draws the runner at least 28 px across at 1080p, with YOU above it', async ({ page }) => {
+  await playOnFilmClock(page);
+  const across = await page.evaluate(runnerBlob);
+  const you = await page.evaluate(() => {
+    const f = (window as any).__fog, r = f.run();
+    const w = f.labels().words.find((w: any) => w.s === 'YOU');
+    return w ? { bottom: w.box[3], light: f.project(r.x, r.y, 60)[1] } : null;
+  });
+  await page.screenshot({ path: test.info().outputPath('slab-runner.png') });
+  expect(across, "the runner's bright blob, px across at 1080p").toBeGreaterThanOrEqual(28);
+  expect(you, 'YOU drawn').not.toBeNull();
+  expect(you!.bottom, 'YOU above the light').toBeLessThan(you!.light);
+});
+
 test("the slab view draws a dome's ground circle within one cell of the engine radius", async ({ page }) => {
   await playOnFilmClock(page);
   const found = await page.evaluate(() => {
```

### Searched id=

```text
tests/e2e/booth.spec.ts [20—27]
tests/e2e/booth.spec.ts [148—152]
tests/e2e/booth.spec.ts [403—407]
tests/e2e/booth.spec.ts [704—708]
web/index.html [20—24]
web/src/main.ts [213—221]
web/src/render.ts [220—224]
web/src/render.ts [322—326]
web/src/slab.ts [68—72]
```

### Edited tests/e2e/booth.spec.ts +1 -1

#### tests/e2e/booth.spec.ts

```diff
--- a/tests/e2e/booth.spec.ts
+++ b/tests/e2e/booth.spec.ts
@@ -703,7 +703,7 @@
         }
         samples += frames.length;
         await page.evaluate(() => { const f = (window as any).__fog; f.manual(false); });
-        await page.keyboard.down('Shift'); await page.keyboard.press('KeyR'); await page.keyboard.press('KeyR'); await page.keyboard.up('Shift');
+        await operatorCombo(page);
         await waitState(page, 'attract', 5000);
       }
       expect(samples).toBeGreaterThanOrEqual(3 * 12);
```

### Ran git add tests/e2e/booth.spec.ts tests/e2e/slab.spec.ts tests/e2e/runner-blob.ts && git commit -q -m "Booth tests: no label overlaps in the first seconds of every daily level, runner size, phone HUD sizes, initials hint" --trailer "Co-authored-by: Junie <junie@jetbrains.com>" && git log --oneline -2 && git status --short

```text
d6089da Booth tests: no label overlaps in the first seconds of every daily level, runner size, phone HUD sizes, initials hint
ed34ac1 Labels by priority with no overlaps, a 34 px runner with bold YOU, a larger phone HUD, initials hint
?? node_modules
```

```text
The booth test changes were committed successfully, with the new commit listed above the prior one and only an untracked node_modules directory remaining.
```

### Searched ^## .*16

```text
docs/junie-tasks.md [123—127]
```

### Read docs/junie-tasks.md

### Searched asking|STILL_S|touched|anyInput|moved

```text
web/src/main.ts [58—62]
web/src/main.ts [64—68]
web/src/main.ts [149—153]
web/src/main.ts [158—162]
web/src/main.ts [189—193]
web/src/main.ts [215—219]
web/src/main.ts [235—239]
web/src/main.ts [282—286]
web/src/main.ts [369—373]
web/src/main.ts [382—386]
web/src/main.ts [383—387]
web/src/main.ts [384—388]
web/src/main.ts [418—422]
web/src/main.ts [431—435]
web/src/main.ts [434—438]
web/src/main.ts [471—475]
web/src/main.ts [712—716]
web/src/main.ts [714—718]
web/src/main.ts [817—821]
```

### Read web/src/main.ts [176-296]

### Edited web/src/main.ts +3 -1

#### web/src/main.ts

```diff
--- a/web/src/main.ts
+++ b/web/src/main.ts
@@ -188,7 +188,9 @@
 // one press from any device; 'a' is the pad's A button or a tap, which only counts where a screen just needs a press
 function act(k: Press) {
   idleT = 0;
-  if (state === 'intro' || state === 'play') touched = true;   // a fan who presses to start a level is there
+  // only input during play shows a fan is there: a press that just cuts the intro short is not enough (an arrow there
+  // also moves the light, which counts in update)
+  if (state === 'play') touched = true;
   if (state === 'attract') { sfx.blip(); newSession(); return; }
   if (state === 'intro') { startNow(k); return; }
   if (state === 'result') { resultPress(); return; }
```

### Searched asking|Still playing

```text
tests/e2e/booth.spec.ts [44—48]
tests/e2e/booth.spec.ts [295—299]
tests/e2e/booth.spec.ts [337—341]
tests/e2e/booth.spec.ts [351—355]
tests/e2e/booth.spec.ts [366—370]
tests/e2e/booth.spec.ts [369—373]
tests/e2e/booth.spec.ts [393—397]
```

### Read tests/e2e/booth.spec.ts [18-491]

### Edited tests/e2e/booth.spec.ts +28

#### tests/e2e/booth.spec.ts

```diff
--- a/tests/e2e/booth.spec.ts
+++ b/tests/e2e/booth.spec.ts
@@ -400,6 +400,34 @@
   });
 });
 
+// a fan who taps to start a level and walks off: the tap that cut the intro short is not play, so the booth asks
+// instead of starting the next level, and is back on attract 10 s later
+test.describe('still playing? after a tap that only started the level', () => {
+  test.skip(!existsSync('web/dist-test/data/index.json'), 'no level data in the test build');
+  test.use({ hasTouch: true });
+  test('asked, then back to attract, never the next level', async ({ page }) => {
+    await page.goto('/');
+    await waitState(page, 'attract', 30000);
+    await page.touchscreen.tap(400, 300);
+    await waitState(page, 'intro', 5000);
+    await page.evaluate(() => { const f = (window as any).__fog; f.manual(true); f.tick(60); });
+    await page.touchscreen.tap(400, 300);         // GO, then nobody in play
+    await waitState(page, 'play', 2000);
+    const s = await page.evaluate(() => {
+      const f = (window as any).__fog;
+      while (f.state().state === 'play') f.tick(30);
+      const atResult = f.state();
+      const seen = new Set<string>();
+      for (let i = 0; i < 11 * 2; i++) { f.tick(30); seen.add(f.state().state); }
+      return { atResult, seen: [...seen], end: f.state() };
+    });
+    expect(s.atResult.state).toBe('result');
+    expect(s.atResult.asking).toBe(true);
+    expect(s.seen).not.toContain('intro');
+    expect(s.end.state).toBe('attract');
+  });
+});
+
 // attract -> three levels -> initials on the film-capture clock, nobody steering; the clock stays frozen there, so the
 // 30 s signing countdown waits while the test presses (presses are still answered every animation frame)
 async function toInitials(page: Page) {
```

### Ran git add web/src/main.ts tests/e2e/booth.spec.ts && git commit -q -m "Still playing? counts only input during play, not the press that started the level" --trailer "Co-authored-by: Junie <junie@jetbrains.com>" && git log --oneline -3

```text
b2aecd4 Still playing? counts only input during play, not the press that started the level
d6089da Booth tests: no label overlaps in the first seconds of every daily level, runner size, phone HUD sizes, initials hint
ed34ac1 Labels by priority with no overlaps, a 34 px runner with bold YOU, a larger phone HUD, initials hint
```

```text
The commit "Still playing? counts only input during play, not the press that started the level" was created successfully, and the three most recent commits are listed.
```

## Task result

All five Task 16 items are written and committed in three steps (`ed34ac1`, `d6089da`, `b2aecd4`), but nothing was built or tested on this machine. The tests need a run on the sandbox before this is known to work.

### Changes
- **Labels never overlap:** in both views, labels claim their spots in priority order: "YOU" first, then the goal's name, the nearest enemy, then the rest by distance from the runner. "YOU" moves under the runner if the spot above is on a HUD panel. A label with no free spot is hidden and its dot stays. Each label's box now includes its dark outline and the letters that hang below the line. The goal's name beside the edge arrow follows the same rules. The intro card's text counts as a box to avoid. Most of this is in `labels.ts` and `render.ts`.
- **A runner you can read from two metres:** a bright gold core 34 px across at 1080p, white at its heart, in a soft halo, with a bold outlined "YOU" above it. It is drawn the same way in both views.
- **Phone HUD:** on short screens the play HUD now grows instead of shrinking, so no HUD text is under 12 CSS px (logic in the new `hud.ts`). On those screens the minimap drops its legend and stays at least 110 CSS px. The goal line at the bottom moves up so it clears the score line. The attract screen's start prompt now pulses gently and never blinks off.
- **Still playing?:** only input during play counts as the fan being there; the press that cuts the intro short no longer does. So a fan who taps to start and walks off is asked, and the booth is back on attract after 10 s instead of starting the next level. Arrow presses on the intro still count, because they move the light.
- **Initials screen:** "Pick a letter to keep your score" shows until a letter is picked.

### Verification
- Not run, per the guidelines. On the sandbox, run:
  - `npx vitest run`
  - `npm run build:test && npx playwright test tests/e2e/booth.spec.ts tests/e2e/slab.spec.ts`
  - `npm run build`
- New tests:
  - **Unit tests** cover the priority order, "YOU" under a panel, the arrow label, the label boxes, and the phone HUD sizes.
  - **Playwright, labels:** checks the words every 0.5 s through the intro and the first 5 s of play on all three daily levels, at 1920x1080 and 844x390.
  - **Playwright, other checks:**
    - the runner's bright spot is at least 28 px across in both views
    - the phone HUD sizes at 844x390
    - the tap-and-walk-away case
    - the initials hint

### Notes
- If the existing phone test still fails because the bottom goal line no longer fits, set the goal line's lift to 0 in `main.ts`.
- The 10-second "Still playing?" countdown and the 30-second initials countdown are unchanged.
