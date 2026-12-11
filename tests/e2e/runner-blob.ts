// Run in the page (page.evaluate(runnerBlob)): the composited screen's bright blob around the runner, in px across at
// 1080p: the slab canvas under the 2D canvas, as the screen shows them, and the longest bright run through the
// runner's centre, across or down. Shared by booth.spec.ts (flat view) and slab.spec.ts (slab view).
export function runnerBlob() {
  const f = (window as any).__fog, r = f.run();
  const c = document.getElementById('c') as HTMLCanvasElement, slab = document.getElementById('slab') as HTMLCanvasElement | null;
  const copy = document.createElement('canvas'); copy.width = c.width; copy.height = c.height;
  const g = copy.getContext('2d')!;
  if (f.slab() && slab) g.drawImage(slab, 0, 0, c.width, c.height);
  g.drawImage(c, 0, 0);
  const k = c.width / 1920;
  const [sx, sy] = f.project(r.x, r.y, 60);
  const cx = Math.round(sx * k), cy = Math.round(sy * k);
  const bright = (x: number, y: number) => {
    const p = g.getImageData(x, y, 1, 1).data;
    return 0.2126 * p[0] + 0.7152 * p[1] + 0.0722 * p[2] > 180;
  };
  const run = (dx: number, dy: number) => {
    let n = 0;
    for (const s of [1, -1]) for (let i = s === 1 ? 0 : 1; i < 200 * k && bright(cx + s * dx * i, cy + s * dy * i); i++) n++;
    return n;
  };
  return Math.max(run(1, 0), run(0, 1)) / k;
}
