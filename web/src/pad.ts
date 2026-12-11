// Gamepad to arrow directions, standard mapping. Pure (no DOM): main.ts feeds it navigator.getGamepads() once a frame.
export type Dir = 'u' | 'd' | 'l' | 'r';
export const DEAD_ZONE = 0.4;
const DPAD: [number, Dir][] = [[12, 'u'], [13, 'd'], [14, 'l'], [15, 'r']];
const BUTTON_A = 0;

export interface PadLike { axes: readonly number[]; buttons: readonly { pressed: boolean }[] }
export interface PadInput { dirs: Set<Dir>; a: boolean; connected: boolean }

// left stick: x right is positive, y down is positive; each axis counts only past the dead zone, so a full diagonal gives two directions
export function stickDirs(x: number, y: number, dead = DEAD_ZONE): Dir[] {
  const out: Dir[] = [];
  if (y < -dead) out.push('u'); else if (y > dead) out.push('d');
  if (x < -dead) out.push('l'); else if (x > dead) out.push('r');
  return out;
}

export function readPad(p: PadLike): PadInput {
  const dirs = new Set<Dir>(stickDirs(p.axes[0] ?? 0, p.axes[1] ?? 0));
  for (const [i, d] of DPAD) if (p.buttons[i]?.pressed) dirs.add(d);
  return { dirs, a: !!p.buttons[BUTTON_A]?.pressed, connected: true };
}

// every connected pad counts, so whichever pad is on the table works
export function readPads(pads: readonly (PadLike | null)[]): PadInput {
  const all: PadInput = { dirs: new Set(), a: false, connected: false };
  for (const p of pads) {
    if (!p) continue;
    const one = readPad(p);
    one.dirs.forEach(d => all.dirs.add(d));
    all.a = all.a || one.a;
    all.connected = true;
  }
  return all;
}
