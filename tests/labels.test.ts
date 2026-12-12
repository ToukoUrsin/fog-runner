// Words over the map never sit on each other: YOU keeps its spot, the goal's name and the name tags move or hide,
// and everything stays inside the screen by a margin.
import { describe, it, expect } from 'vitest';
import { Box, Screen, overlaps, placeYou, placeGoal, placeTags, placeArrowLabel, byPriority } from '../web/src/labels';
import { hudScale, scaleBox, edgeMargin, legendShown, minimapShown, tagMin, MIN_TEXT_CSS, HUD_SMALLEST, MINI_MIN_CSS } from '../web/src/hud';
import { tagFont, TAG_MIN } from '../web/src/render';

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
