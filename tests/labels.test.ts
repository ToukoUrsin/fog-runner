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
