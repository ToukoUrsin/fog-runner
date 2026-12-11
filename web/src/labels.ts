// Where words go on the 1920x1080 screen, in this order: "YOU" (always shown, above the light or else below it), the
// goal's name (over its ring, or beside the edge arrow while the goal is off the screen), the nearest enemy's tag, then
// the other tags nearest the light first. None sits on another or on the boxes to avoid (HUD panels, the minimap, the
// intro card's text), and all stay inside the screen by a margin. A word with no free spot hides (its dot stays).
// Pure (no DOM): render.ts measures the text and draws what comes back.
export type Box = [number, number, number, number];   // screen x0, y0, x1, y1
export interface Screen { w: number; h: number; margin: number }
export interface Tag { s: string; x: number; y: number; w: number; enemy?: boolean }   // the actor on screen, the text's width
export interface Placed { s: string; x: number; y: number; box: Box }  // x, y: the left end of the text's baseline

export const overlaps = (a: Box, b: Box) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];
const onScreen = (x: number, y: number, sc: Screen) => x >= 0 && x <= sc.w && y >= 0 && y <= sc.h;
function inside(b: Box, sc: Screen) {
  return b[0] >= sc.margin && b[1] >= sc.margin && b[2] <= sc.w - sc.margin && b[3] <= sc.h - sc.margin;
}
// one line of text h px tall, w px wide, its baseline starting at (x, y); the box takes in the dark outline the words
// are drawn with and the descenders below the baseline ("Blaber (real)")
const EDGE = 4;
function placed(s: string, x: number, y: number, w: number, h: number): Placed {
  return { s, x, y, box: [x - EDGE, y - h, x + w + EDGE, y + 0.25 * h + EDGE] };
}
const free = (p: Placed, taken: Box[]) => !taken.some(o => overlaps(p.box, o));
// moved the least way that brings the line's whole box (outline and descenders too) inside the screen's margin
function keptInside(s: string, x: number, y: number, w: number, h: number, sc: Screen): Placed {
  const cx = Math.min(Math.max(x, sc.margin + EDGE), sc.w - sc.margin - EDGE - w);
  const cy = Math.min(Math.max(y, sc.margin + h), sc.h - sc.margin - EDGE - 0.25 * h);
  return placed(s, cx, cy, w, h);
}

// "YOU", centred on the light with its baseline at y, kept inside the screen; nothing when the light is off it.
// below: a second baseline (under the light), used when the first spot sits on a box to avoid
export function placeYou(lightX: number, lightY: number, y: number, w: number, h: number, sc: Screen, taken: Box[] = [], below = y): Placed | null {
  if (!onScreen(lightX, lightY, sc)) return null;
  const spots = [y, below].map(b => keptInside('YOU', lightX - w / 2, b, w, h, sc));
  return spots.find(p => free(p, taken)) ?? spots[0];
}

// the goal's name above its ring (top: the ring's top on screen), else below it (bottom), each moved inside the screen
// if it must; nothing when the goal is off the screen or both spots are taken
export function placeGoal(s: string, x: number, y: number, top: number, bottom: number, w: number, h: number, taken: Box[], sc: Screen): Placed | null {
  if (!onScreen(x, y, sc)) return null;
  const spots = [placed(s, x - w / 2, top - 14, w, h), placed(s, x - w / 2, bottom + 14 + h, w, h)];
  return spots.find(p => inside(p.box, sc) && free(p, taken))
    ?? spots.map(p => keptInside(s, p.x, p.y, w, h, sc)).find(p => free(p, taken))
    ?? null;
}

// the goal's name beside its edge arrow (at x, y, pointing along angle): inward from the arrow, `reach` from its centre
// plus enough that the whole name clears it; nothing when that spot is taken
export function placeArrowLabel(s: string, x: number, y: number, angle: number, reach: number, w: number, h: number, taken: Box[], sc: Screen): Placed | null {
  const ux = Math.cos(angle), uy = Math.sin(angle);
  const back = reach + EDGE + Math.abs(ux) * w / 2 + Math.abs(uy) * h / 2;
  const p = keptInside(s, x - ux * back - w / 2, y - uy * back + h / 3, w, h, sc);
  return free(p, taken) ? p : null;
}

// the order tags claim their spots: the enemy nearest the light first, then the rest nearest the light first;
// without a light (the result screen) as they came
export function byPriority(tags: Tag[], light: [number, number] | null): Tag[] {
  if (!light) return tags;
  const d = (t: Tag) => Math.hypot(t.x - light[0], t.y - light[1]);
  const rest = [...tags].sort((a, b) => d(a) - d(b));
  const enemy = rest.find(t => t.enemy);
  return enemy ? [enemy, ...rest.filter(t => t !== enemy)] : rest;
}

// name tags (r: the actor's radius on screen, h: the text's height): above the actor, below, right, left; the first
// spot that is free and inside the screen wins
export function placeTags(tags: Tag[], r: number, h: number, taken: Box[], sc: Screen): Placed[] {
  const boxes = [...taken];
  const out: Placed[] = [];
  for (const t of tags) {
    const spots: [number, number][] = [[t.x - t.w / 2, t.y - r - 10], [t.x - t.w / 2, t.y + r + 8 + h], [t.x + r + 8, t.y + h / 3], [t.x - r - 8 - t.w, t.y + h / 3]];
    const p = spots.map(([x, y]) => placed(t.s, x, y, t.w, h)).find(c => inside(c.box, sc) && free(c, boxes));
    if (!p) continue;
    boxes.push(p.box);
    out.push(p);
  }
  return out;
}
