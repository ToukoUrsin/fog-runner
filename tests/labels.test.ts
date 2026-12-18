// Words over the map never sit on each other: YOU keeps its spot, the goal's name and the name tags move or hide,
// and everything stays inside the screen by a margin.
import { describe, it, expect } from 'vitest';
import { Box, Screen, Seg, overlaps, placeYou, outTo, placeGoal, placeTags, placeArrowLabel, byPriority, lineCover, dotBox, underHud, rimSegs } from '../web/src/labels';
import { hudScale, scaleBox, edgeMargin, legendShown, minimapShown, miniScale, tagMin, resultScale, MIN_TEXT_CSS, HUD_SMALLEST, MINI_MIN_CSS, RESULT_MIN_CSS, MINI_SIZE } from '../web/src/hud';
import { tagFont, TAG_MIN, TAG_MAX } from '../web/src/render';

const SC: Screen = { w: 1920, h: 1080, margin: 12 };
const H = 22, R = 10;   // text height, actor radius on screen
const insideScreen = (b: Box, sc = SC) => b[0] >= sc.margin && b[1] >= sc.margin && b[2] <= sc.w - sc.margin && b[3] <= sc.h - sc.margin;
const noTwoOverlap = (bs: Box[]) => bs.every((a, i) => bs.every((b, j) => i === j || !overlaps(a, b)));

// Task 23: "Result screen: enemy name labels sit on the route lines"
describe('name tags off the route lines', () => {
  it('measures how much of a line runs under a box', () => {
    expect(lineCover([0, 0, 100, 100], [[-50, 50, 150, 50]])).toBeCloseTo(100);
    expect(lineCover([0, 0, 100, 100], [[0, 200, 100, 300]])).toBe(0);
    expect(lineCover([0, 0, 100, 100], [[50, 50, 50, 50]])).toBe(0);
  });
  it('moves a tag off a line that runs over its first spot, to a free side', () => {
    const tag = { s: 'Quid', x: 960, y: 540, w: 60 };
    const over: Seg[] = [[800, 540 - R - 10 - H / 2, 1120, 540 - R - 10 - H / 2]];   // across the spot above the dot
    expect(placeTags([tag], R, H, [], SC)[0].y).toBe(540 - R - 10);
    const [p] = placeTags([tag], R, H, [], SC, over);
    expect(lineCover(p.box, over)).toBe(0);
  });
  it('skips the spots above and below when a line runs through the dot, to the right side', () => {
    const tag = { s: 'Quid', x: 960, y: 540, w: 60 };
    const lines: Seg[] = [[960, 0, 960, 1080]];   // a route straight through the actor, top to bottom
    const [p] = placeTags([tag], R, H, [], SC, lines);
    expect(p.x).toBe(960 + R + 8);
    expect(lineCover(p.box, lines)).toBe(0);
  });
  it('takes the spot with the least line under it when every spot has some', () => {
    const tag = { s: 'Quid', x: 960, y: 540, w: 60 };
    // lines across the top, middle and bottom rows of spots; the bottom one starts at x 900, so it only clips the
    // bottom-left spot
    const lines: Seg[] = [[0, 540 - R - 10 - H / 2, 1920, 540 - R - 10 - H / 2], [0, 540 + H / 3 - H / 2, 1920, 540 + H / 3 - H / 2],
      [900, 540 + R + 8 + H / 2, 1920, 540 + R + 8 + H / 2]];
    const [p] = placeTags([tag], R, H, [], SC, lines);
    expect([p.x, p.y]).toEqual([960 - R - 8 - 60, 540 + R + 8 + H]);
    expect(lineCover(p.box, lines)).toBeGreaterThan(0);
  });
  // Task 45: a made-up level where three lines pass the dot: straight down through it, and two crossing it at a
  // shallow slant, so every one of the eight near spots has some line under it
  describe('three lines through the dot', () => {
    const tag = { s: 'Quid', x: 960, y: 540, w: 60 };
    const lines: Seg[] = [[960, 0, 960, 1080], [0, 1020, 1920, 60], [0, 60, 1920, 1020]];
    const around = outTo(R + 20, 3 * R + 128);
    it('every near spot has a line under it', () => {
      const [near] = placeTags([tag], R, H, [], SC, lines);
      expect(lineCover(near.box, lines)).toBeGreaterThan(0);
    });
    it('steps out to the nearest clear side: right, 42 px from the dot', () => {
      const [p] = placeTags([tag], R, H, [], SC, lines, around);
      expect(lineCover(p.box, lines)).toBe(0);
      expect(p.x).toBe(960 + 42 + 4);
    });
    it('keeps off an X mark there: left instead', () => {
      const x: Box = [1000, 520, 1080, 560];
      const [p] = placeTags([tag], R, H, [x], SC, lines, around);
      expect(lineCover(p.box, lines)).toBe(0);
      expect(overlaps(p.box, x)).toBe(false);
      expect(p.box[2]).toBeLessThan(960);
    });
    it("does not step out nearer another pro's dot than its own, nor onto that pro's tag", () => {
      const other = { s: 'Zven', x: 1060, y: 540, w: 60 };
      const [p, q] = placeTags([tag, other], R, H, [dotBox(960, 540, R), dotBox(1060, 540, R)], SC, lines, around);
      expect(p.box[2]).toBeLessThan(960);
      expect(lineCover(p.box, lines)).toBe(0);
      expect(overlaps(p.box, q.box)).toBe(false);
    });
    it('with no clear spot in reach, takes the one with the least line under it', () => {
      const dense: Seg[] = [...lines, ...[-1, 1].flatMap(k => outTo(0, 400, 8).map((d): Seg => [0, 540 + k * d, 1920, 540 + k * d]))];
      const spots = placeTags([tag], R, H, [], SC, dense, around);
      expect(spots).toHaveLength(1);
      expect(lineCover(spots[0].box, dense)).toBeGreaterThan(0);
    });
  });
  it('still keeps tags off each other and inside the screen', () => {
    const lines: Seg[] = [[0, 500, 1920, 500], [0, 580, 1920, 580]];
    const tags = [0, 1, 2, 3].map(i => ({ s: `Pro${i}`, x: 900 + i * 20, y: 540, w: 70 }));
    const placed = placeTags(tags, R, H, [], SC, lines);
    expect(noTwoOverlap(placed.map(p => p.box))).toBe(true);
    expect(placed.every(p => insideScreen(p.box))).toBe(true);
  });
});

// Task 65.5: "At 1920x1080 ally and enemy name labels about 60 px tall overlap domes and each other."
describe('name tags off the sight domes, never on each other', () => {
  const flat = (x: number, y: number): [number, number] => [x, y];
  it('a dome edge is a closed ring of segments on its circle', () => {
    const rim = rimSegs(960, 400, 120, flat);
    expect(rim).toHaveLength(16);
    for (const [x0, y0] of rim) expect(Math.hypot(x0 - 960, y0 - 400)).toBeCloseTo(120, 6);
    expect(rim[15][2]).toBeCloseTo(rim[0][0], 6);
    expect(rim[15][3]).toBeCloseTo(rim[0][1], 6);
  });
  it('a tag whose spot above its dot has a dome edge under it takes a free side', () => {
    const rim = rimSegs(960, 400, 120, flat);   // the dome's lower edge runs through the spot above the dot
    const tag = { s: 'Quid', x: 960, y: 540, w: 60 };
    expect(lineCover(placeTags([tag], R, H, [], SC)[0].box, rim)).toBeGreaterThan(0);
    const [p] = placeTags([tag], R, H, [], SC, rim);
    expect(lineCover(p.box, rim)).toBe(0);
  });
  it('five pros bunched inside two domes: no two tags overlap, none leaves the screen', () => {
    const rims = [...rimSegs(900, 540, 150, flat), ...rimSegs(1040, 540, 150, flat)];
    const five = ['Blaber', 'Fudge', 'Jojopyun', 'Berserker', 'Vulcan'].map((s, i) => ({ s, x: 920 + i * 25, y: 530 + (i % 2) * 20, w: 15 * s.length }));
    const placed = placeTags(five, R, 28, five.map(t => dotBox(t.x, t.y, R)), SC, rims);
    expect(noTwoOverlap(placed.map(p => p.box))).toBe(true);
    expect(placed.every(p => insideScreen(p.box))).toBe(true);
  });
  it('tags are at most 28 px at 1920x1080 however far in the camera is (18.7 CSS px at 1280x720)', () => {
    expect(TAG_MAX).toBe(28);
    for (const s of [0.05, 0.135, 0.2, 0.27, 0.5]) {
      expect(tagFont(s, tagMin(1080, TAG_MIN))).toBeLessThanOrEqual(28);
      expect(tagFont(s, tagMin(720, TAG_MIN)) * 1280 / 1920).toBeLessThanOrEqual(28 * 1280 / 1920);
    }
  });
});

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

  it('YOU goes under the light when the spot above it is on a HUD panel', () => {
    const panel: Box = [28, 26, 668, 176];
    const you = placeYou(300, 200, 160, 60, H, SC, [panel], 250)!;
    expect(you.y).toBe(250);
    expect(overlaps(you.box, panel)).toBe(false);
    expect(placeYou(300, 600, 560, 60, H, SC, [panel], 650)!.y).toBe(560);
  });

  it("a tag's box takes in its outline and the descenders under the baseline", () => {
    const [t] = placeTags([{ s: 'Blaber (real)', x: 900, y: 500, w: 120 }], R, H, [], SC);
    expect(t.box[3]).toBeGreaterThanOrEqual(t.y + 0.25 * H);
    expect(t.box[0]).toBeLessThan(t.x);
  });

  it('YOU stays inside the screen when the light is at an edge, and is not drawn off the screen', () => {
    expect(insideScreen(placeYou(5, 1070, 1110, 60, H, SC)!.box)).toBe(true);
    expect(placeYou(-50, 500, 560, 60, H, SC)).toBeNull();
  });

  // Task 24: "'YOU' on top of 'Vulcan', 'Tactical (real)' running into Vulcan's dot" at 844x390
  it("YOU moves out past a pro's dot on the light (the fan's real pro at the start), still above it", () => {
    const r = 43, gap = 29, ghost = dotBox(960, 540, r);
    const you = placeYou(960, 540, 540 - gap - 0.25 * H, 60, H, SC, [ghost], 540 + gap + H, [gap, gap + r, gap + 2 * r + 8])!;
    expect(overlaps(you.box, ghost)).toBe(false);
    expect(you.box[3]).toBeLessThanOrEqual(540 - r);
  });
  it('YOU goes beside the light when pros stand above and below it', () => {
    const r = 20, gap = 29, dots = [dotBox(960, 480, r), dotBox(960, 600, r)];
    const you = placeYou(960, 540, 540 - gap - 0.25 * H, 60, H, SC, dots, 540 + gap + H, [gap, gap + r, gap + 2 * r + 8])!;
    for (const d of dots) expect(overlaps(you.box, d)).toBe(false);
    expect(you.box[0] >= 960 + gap || you.box[2] <= 960 - gap).toBe(true);
  });
  // Task 33: "2825044-g4-2404-thanatos-pit play 0.5 s: 'YOU' on Thanatos (real)'s dot" at 844x390: the fair start puts
  // the light on the real pro, and the spots above, below and beside it at three distances were all taken
  it("YOU keeps off the pro's dot on the light and the light when the panel and teammates hold every side", () => {
    const r = 40, gap = 29, h = 36, w = 80, lx = 400, ly = 300;
    const panel: Box = [42, 39, 1002, 264];
    const light = dotBox(lx, ly, 17), dots = [dotBox(lx, ly, r), dotBox(lx, ly + 2.5 * r, r), dotBox(lx + 2.5 * r, ly, r), dotBox(lx - 2.5 * r, ly, r)];
    const taken = [panel, light, ...dots];
    const you = placeYou(lx, ly, ly - gap - 0.25 * h, w, h, SC, taken, ly + gap + h, outTo(gap, gap + 8 * r + 120))!;
    for (const b of taken) expect(overlaps(you.box, b)).toBe(false);
    expect(insideScreen(you.box)).toBe(true);
  });
  it('YOU finds a free spot off a pro on the light at every dot size, in the middle, at the edges and by a panel', () => {
    const gap = 29, h = 36, w = 80, panel: Box = [42, 39, 1002, 264];
    for (const r of [7, 14, 20, 30, 43, 60, 80]) for (const [lx, ly] of [[960, 540], [400, 300], [30, 540], [1890, 1050], [960, 20]]) {
      const taken = [panel, dotBox(lx, ly, 17), dotBox(lx, ly, r), dotBox(lx + 1.5 * r, ly - r, r)];
      const you = placeYou(lx, ly, ly - gap - 0.25 * h, w, h, SC, taken, ly + gap + h, outTo(gap, gap + 8 * r + 120))!;
      for (const b of taken) expect(overlaps(you.box, b), `r ${r} at ${lx}, ${ly}`).toBe(false);
      expect(insideScreen(you.box), `r ${r} at ${lx}, ${ly}`).toBe(true);
    }
  });
  it('outTo lists the distances from near out to far, nearest first', () => {
    expect(outTo(29, 65)).toEqual([29, 41, 53, 65]);
    expect(outTo(29, 70, 20)).toEqual([29, 49, 69]);
  });
  it("a tag keeps off another actor's dot", () => {
    const vulcan = dotBox(960, 500, R);
    const [t] = placeTags([{ s: 'Tactical (real)', x: 960, y: 540, w: 140 }], R, H, [vulcan, dotBox(960, 540, R)], SC);
    expect(overlaps(t.box, vulcan)).toBe(false);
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
  // Task 43.4: at 844x390 the grown match panel (top left) took the spots above and below a goal near it, and the name
  // hid under the panel
  it('a goal beside the match panel keeps its name, off the panel, stepping out around the ring', () => {
    const matchPanel: Box = [39, 36, 579, 300];
    expect(placeGoal('NORTH PIT', 560, 200, 160, 240, 160, H, [matchPanel], SC)).toBeNull();
    const p = placeGoal('NORTH PIT', 560, 200, 160, 240, 160, H, [matchPanel], SC, outTo(54, 534, 16))!;
    expect(p).not.toBeNull();
    expect(overlaps(p.box, matchPanel)).toBe(false);
    expect(insideScreen(p.box)).toBe(true);
    expect(Math.hypot((p.box[0] + p.box[2]) / 2 - 560, (p.box[1] + p.box[3]) / 2 - 200), 'near its ring').toBeLessThan(54 + 534);
  });
  it('the spots above and below still come first when one is free', () => {
    const p = placeGoal('NORTH PIT', 960, 500, 460, 540, 160, H, [], SC, outTo(54, 534, 16))!;
    expect(p.box[3]).toBeLessThanOrEqual(460);
  });
});

describe('who gets a label first', () => {
  const tags = [
    { s: 'FarAlly', x: 100, y: 100, w: 80 },
    { s: 'NearAlly', x: 960, y: 560, w: 80 },
    { s: 'FarEnemy', x: 1800, y: 900, w: 80, enemy: true },
    { s: 'NearEnemy', x: 1100, y: 600, w: 80, enemy: true },
  ];
  it('the nearest enemy, then the rest nearest the light first', () => {
    expect(byPriority(tags, [960, 540]).map(t => t.s)).toEqual(['NearEnemy', 'NearAlly', 'FarEnemy', 'FarAlly']);
  });
  it('with no light (the result screen) in the order they came', () => {
    expect(byPriority(tags, null)).toEqual(tags);
  });
  it('the nearest enemy keeps its tag where an ally on the same spot loses it', () => {
    const you = placeYou(960, 540, 500, 60, H, SC)!;
    const crowd = byPriority([
      { s: 'Ally1', x: 1300, y: 540, w: 400 }, { s: 'Ally2', x: 1300, y: 540, w: 400 },
      { s: 'Ally3', x: 1300, y: 540, w: 400 }, { s: 'Ally4', x: 1300, y: 540, w: 400 },
      { s: 'Enemy', x: 1300, y: 540, w: 400, enemy: true },
    ], [960, 540]);
    const placed = placeTags(crowd, R, H, [you.box], SC);
    expect(placed[0].s).toBe('Enemy');
    expect(placed.length).toBeLessThan(5);
  });
});

describe("the goal's name beside its edge arrow", () => {
  it('inward from the arrow and clear of it, inside the screen', () => {
    const p = placeArrowLabel('HOME TOWER', 1830, 540, 0, 37, 200, 30, [], SC)!;
    expect(p.box[2]).toBeLessThanOrEqual(1830 - 37);
    expect(p.box[2]).toBeLessThanOrEqual(1920 - SC.margin);
  });
  it('hidden when that spot is taken (by YOU or a HUD panel)', () => {
    expect(placeArrowLabel('HOME TOWER', 1830, 540, 0, 37, 200, 30, [[1500, 500, 1800, 560]], SC)).toBeNull();
  });
});

// Task 27.1: the result panel's smallest text (30 canvas units at full size) is never under 18 CSS px
describe('the result panel on short screens', () => {
  it('full size on the booth screen, larger where its smallest text would be under 18 CSS px', () => {
    expect(resultScale(1080, 30)).toBe(1);
    expect(resultScale(390, 30)).toBeGreaterThan(1);
    for (const h of [300, 390, 540, 720, 1080]) expect(30 * resultScale(h, 30) * h / 1080).toBeGreaterThanOrEqual(RESULT_MIN_CSS - 1e-9);
  });
});

describe('the HUD on short screens', () => {
  const cssText = (cssH: number) => HUD_SMALLEST * hudScale(cssH) * cssH / 1080;
  it('full size on the booth screen, larger on a phone held sideways so no text is under 12 CSS px', () => {
    expect(hudScale(1080)).toBe(1);
    expect(hudScale(720)).toBe(1);
    expect(hudScale(390)).toBeGreaterThan(1);
    for (const h of [200, 300, 390, 500, 540, 720, 1080]) expect(cssText(h)).toBeGreaterThanOrEqual(MIN_TEXT_CSS - 1e-9);
    expect(cssText(390)).toBeCloseTo(MIN_TEXT_CSS);
  });
  it('the pros\' name tags are at least 12 CSS px on a phone held sideways, unchanged on the booth and a laptop', () => {
    expect(tagMin(1080, TAG_MIN)).toBe(TAG_MIN);
    expect(tagMin(720, TAG_MIN)).toBe(TAG_MIN);
    expect(tagMin(390, TAG_MIN)).toBeGreaterThan(TAG_MIN);
    for (const h of [200, 300, 390, 500, 540, 720, 1080]) {
      for (const s of [0.02, 0.06, 0.1]) expect(tagFont(s, tagMin(h, TAG_MIN)) * h / 1080).toBeGreaterThanOrEqual(MIN_TEXT_CSS - 1e-9);
    }
    expect(tagMin(390, TAG_MIN) * 390 / 1080).toBeCloseTo(MIN_TEXT_CSS);
  });
  it('the minimap drops its legend on a short screen and is at least 110 CSS px or hidden', () => {
    expect(legendShown(1080)).toBe(true);
    expect(legendShown(390)).toBe(false);
    expect(minimapShown(390, 220, hudScale(390))).toBe(true);
    expect(220 * hudScale(390) * 390 / 1080).toBeGreaterThanOrEqual(MINI_MIN_CSS - 0.5);
    expect(minimapShown(390, 220, 1)).toBe(false);
  });
  it('the minimap is at least 260 px wide at 1920x1080 and grows with the HUD on a phone', () => {
    expect(MINI_SIZE * hudScale(1080)).toBeGreaterThanOrEqual(260);
    expect(minimapShown(390, MINI_SIZE, hudScale(390))).toBe(true);
    expect(MINI_SIZE * hudScale(390)).toBeGreaterThan(MINI_SIZE);
  });
  it('on a short screen the minimap is only as large as 110 CSS px needs (Task 43.4), elsewhere it follows the HUD', () => {
    const k = miniScale(390, MINI_SIZE, hudScale(390));
    expect(k).toBeLessThan(hudScale(390));
    expect(MINI_SIZE * k * 390 / 1080).toBeCloseTo(MINI_MIN_CSS);
    expect(minimapShown(390, MINI_SIZE, k)).toBe(true);
    expect((MINI_SIZE + 46) * k, 'its box ends before a fifth of the 1920 canvas').toBeLessThan(1920 / 5);
    expect(miniScale(600, MINI_SIZE, hudScale(600)), 'never smaller than at full size').toBe(1);
    expect(miniScale(1080, MINI_SIZE, hudScale(1080))).toBe(1);
    expect(miniScale(720, MINI_SIZE, 1.2), 'with its legend it grows with the HUD').toBe(1.2);
  });
  it('a panel grows from its corner', () => {
    const b = scaleBox([28, 26, 668, 176], 0, 0, 1.5);
    expect(b[0]).toBeCloseTo(42); expect(b[2]).toBeCloseTo(1002);
    const m = scaleBox([40, 680, 300, 1060], 0, 1080, 0.5);
    expect(m[3]).toBeCloseTo(1070); expect(m[1]).toBeCloseTo(880);
  });
  it('the edge margin is at least 8 CSS px on a small screen', () => {
    expect(edgeMargin(1920, 1920)).toBe(12);
    expect(edgeMargin(693, 1920) * 693 / 1920).toBeCloseTo(8);
  });
});

// Task 59.1: the HUD draws over the map; a dot any HUD part covers, even in part, is hidden (and marked on the edge)
describe('dots under the HUD', () => {
  const hud: Box[] = [[28, 26, 560, 240], [1500, 26, 1892, 250]];

  it('are hidden when any HUD part covers them, even in part', () => {
    expect(underHud(dotBox(300, 230, 16), hud), 'its lower part under the level panel').toBe(true);
    expect(underHud(dotBox(1880, 260, 16), hud), "touching the time panel's corner").toBe(true);
    expect(underHud(dotBox(1600, 100, 16), hud), 'inside the time panel').toBe(true);
  });

  it('are not between the panels, nor with no HUD', () => {
    expect(underHud(dotBox(900, 120, 16), hud)).toBe(false);
    expect(underHud(dotBox(300, 230, 16), [])).toBe(false);
  });
});
