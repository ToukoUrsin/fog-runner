// Where words go on the 1920x1080 screen, in this order: "YOU" (always shown, above the light or else below or beside
// it), the goal's name (over its ring, or beside the edge arrow while the goal is off the screen), the nearest enemy's
// tag, then the other tags nearest the light first. None sits on another or on the boxes to avoid (HUD panels, the
// minimap, the intro card's text); "YOU" and the tags keep off the actors' dots and the light too, and the tags off the
// sight domes' edges where a free spot allows. All stay inside the screen by a margin. A word with no free spot hides
// (its dot stays).
// Pure (no DOM): render.ts measures the text and draws what comes back.
export type Box = [number, number, number, number];   // screen x0, y0, x1, y1
export interface Screen { w: number; h: number; margin: number }
export interface Tag { s: string; x: number; y: number; w: number; enemy?: boolean }   // the actor on screen, the text's width
export interface Placed { s: string; x: number; y: number; box: Box }  // x, y: the left end of the text's baseline
export type Seg = [number, number, number, number];   // a drawn line from (x0, y0) to (x1, y1) on screen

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
// below: a second baseline (under the light), used when the first spot sits on a box to avoid (a word, an actor's
// dot); around: when both do, "YOU" tries above, below, right and left of the light, then its four corners, its
// nearest edge or corner each of these distances from the light's centre, in the order given (outTo(): nearest
// first). With no free spot it stays above the light: it is always shown.
export function placeYou(lightX: number, lightY: number, y: number, w: number, h: number, sc: Screen, taken: Box[] = [], below = y, around: number[] = []): Placed | null {
  if (!onScreen(lightX, lightY, sc)) return null;
  const spots = [[lightX - w / 2, y], [lightX - w / 2, below], ...around.flatMap(d => spotsAt(lightX, lightY, d, w, h))]
    .map(([x, b]) => keptInside('YOU', x, b, w, h, sc));
  return spots.find(p => free(p, taken)) ?? spots[0];
}
// the left end of the baseline of a w-wide, h-tall word whose nearest edge (the sides) or corner (the corners) is d
// from (x, y): above, below, right, left, then above right, above left, below right, below left
function spotsAt(x: number, y: number, d: number, w: number, h: number): [number, number][] {
  const c = d * Math.SQRT1_2, up = (k: number) => y - k - 0.25 * h - EDGE, down = (k: number) => y + k + h;
  const right = (k: number) => x + k + EDGE, left = (k: number) => x - k - EDGE - w;
  return [[x - w / 2, up(d)], [x - w / 2, down(d)], [right(d), y + h / 3], [left(d), y + h / 3],
    [right(c), up(c)], [left(c), up(c)], [right(c), down(c)], [left(c), down(c)]];
}
// the distances for placeYou's `around`: near, then every `step` out to far
export function outTo(near: number, far: number, step = 12): number[] {
  return Array.from({ length: Math.floor((far - near) / step) + 1 }, (_, k) => near + k * step);
}

// an actor's dot (radius r on screen) as a box words keep off
export const dotBox = (x: number, y: number, r: number): Box => [x - r, y - r, x + r, y + r];
// Task 59.1: a dot that any of `hud` (the HUD's parts as drawn) covers, even in part, is hidden by it
export function underHud(dot: Box, hud: Box[]) { return hud.some(b => overlaps(dot, b)); }

// the goal's name above its ring (top: the ring's top on screen), else below it (bottom), each moved inside the screen
// if it must; around: when both are taken (Task 43.4: on a phone the grown match panel took both, and the name hid
// under it), the spots around its centre at each of these distances, as placeYou steps out; nothing when the goal is
// off the screen or every spot is taken
export function placeGoal(s: string, x: number, y: number, top: number, bottom: number, w: number, h: number, taken: Box[], sc: Screen, around: number[] = []): Placed | null {
  if (!onScreen(x, y, sc)) return null;
  const spots = [placed(s, x - w / 2, top - 14, w, h), placed(s, x - w / 2, bottom + 14 + h, w, h)];
  const out = around.flatMap(d => spotsAt(x, y, d, w, h)).map(([sx, sy]) => keptInside(s, sx, sy, w, h, sc));
  return spots.find(p => inside(p.box, sc) && free(p, taken))
    ?? [...spots.map(p => keptInside(s, p.x, p.y, w, h, sc)), ...out].find(p => free(p, taken))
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

// how much of the drawn lines runs under a box (screen px), each segment clipped to it (Liang-Barsky)
export function lineCover(b: Box, lines: Seg[]): number {
  return lines.reduce((sum, l) => sum + clippedLength(b, l), 0);
}
// Task 65.5: a sight dome's edge on the screen as n segments (x, y, r: its centre and radius in map units; project: a
// map point to the screen); the name tags take spots with no edge under them, as they do off the route lines
export function rimSegs(x: number, y: number, r: number, project: (x: number, y: number) => [number, number], n = 16): Seg[] {
  const pts = Array.from({ length: n + 1 }, (_, k) => project(x + r * Math.cos(2 * Math.PI * k / n), y + r * Math.sin(2 * Math.PI * k / n)));
  return pts.slice(1).map(([px, py], k): Seg => [pts[k][0], pts[k][1], px, py]);
}
function clippedLength([bx0, by0, bx1, by1]: Box, [x0, y0, x1, y1]: Seg): number {
  const dx = x1 - x0, dy = y1 - y0;
  let lo = 0, hi = 1;
  for (const [p, q] of [[-dx, x0 - bx0], [dx, bx1 - x0], [-dy, y0 - by0], [dy, by1 - y0]]) {
    if (p === 0) { if (q < 0) return 0; continue; }
    const k = q / p;
    if (p < 0) lo = Math.max(lo, k); else hi = Math.min(hi, k);
    if (lo > hi) return 0;
  }
  return (hi - lo) * Math.hypot(dx, dy);
}

// name tags (r: the actor's radius on screen, h: the text's height): above the actor, below, right, left, then the
// four corners; around (Task 45, the result screen): then the same eight sides each of these distances from the dot's
// centre (outTo(): nearest first), a spot only while its box is nearer its own dot than any other tag's dot. Of the
// spots that are free (off `taken`: the X marks, the line tags, the dots; and off the tags placed before) and inside
// the screen, the first with none of `lines` (the result screen's routes; in play the sight domes' edges, rimSegs())
// under it wins, else the one with the least under it, the earlier on a tie
export function placeTags(tags: Tag[], r: number, h: number, taken: Box[], sc: Screen, lines: Seg[] = [], around: number[] = []): Placed[] {
  const boxes = [...taken];
  const out: Placed[] = [];
  for (const t of tags) {
    const p = leastCovered(tagSpots(t, r, h, around, tags).filter(c => inside(c.box, sc) && free(c, boxes)), lines);
    if (!p) continue;
    boxes.push(p.box);
    out.push(p);
  }
  return out;
}
function tagSpots(t: Tag, r: number, h: number, around: number[], all: Tag[]): Placed[] {
  const above = t.y - r - 10, below = t.y + r + 8 + h, right = t.x + r + 8, left = t.x - r - 8 - t.w;
  const near: [number, number][] = [[t.x - t.w / 2, above], [t.x - t.w / 2, below], [right, t.y + h / 3], [left, t.y + h / 3],
    [right, above], [left, above], [right, below], [left, below]];
  const out = around.flatMap(d => spotsAt(t.x, t.y, d, t.w, h)).map(([x, y]) => placed(t.s, x, y, t.w, h));
  return [...near.map(([x, y]) => placed(t.s, x, y, t.w, h)), ...out.filter(p => nearestIsOwn(p.box, t, all))];
}
// the box is nearer t's dot than any other tag's dot: a tag stepped out still reads as its actor's (its middle would
// rule out most spots beside a dot with another dot near: a wide tag's middle lies far out on its side)
function nearestIsOwn(b: Box, t: Tag, all: Tag[]): boolean {
  const own = toBox(b, t.x, t.y);
  return all.every(o => o === t || toBox(b, o.x, o.y) > own);
}
const toBox = ([x0, y0, x1, y1]: Box, x: number, y: number) => Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(y0 - y, 0, y - y1));
function leastCovered(spots: Placed[], lines: Seg[]): Placed | undefined {
  if (!lines.length) return spots[0];
  let best: Placed | undefined, bestCover = Infinity;
  for (const p of spots) {
    const c = lineCover(p.box, lines);
    if (c < bestCover) { best = p; bestCover = c; }
    if (c === 0) break;
  }
  return best;
}
