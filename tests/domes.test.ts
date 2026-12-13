// Task 35.5: the slab view's sight domes are one instanced mesh, frustum culled as one. Its bounds follow the domes of
// each frame: three keeps an instanced mesh's bounding sphere from the first frame it culls with, so a camera close to
// the board, looking at domes that had moved since, culled every dome.
import { describe, it, expect } from 'vitest';
import { Frustum, Matrix4, MeshBasicMaterial, PerspectiveCamera, Vector3 } from 'three';
import { domeMesh, setDomes } from '../web/src/slab';
import { SLAB_FOV } from '../web/src/slabgeo';
import { RC, RT } from '../web/src/engine';

// what the renderer culls with: the camera's frustum, and the mesh's sphere (computed by three only when it has none)
function seen(mesh: ReturnType<typeof domeMesh>, cam: PerspectiveCamera) {
  cam.updateMatrixWorld();
  mesh.updateMatrixWorld();
  const f = new Frustum().setFromProjectionMatrix(new Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
  return f.intersectsObject(mesh);
}
// the play camera close to the board: 1500 units up, looking down onto (x, y) at a slant
function closeCamera(x: number, y: number) {
  const cam = new PerspectiveCamera(SLAB_FOV, 16 / 9, 500, 200000);
  cam.up.set(0, 0, 1);
  cam.position.set(x, y - 1200, 1500);
  cam.lookAt(x, y, 0);
  return cam;
}

describe('the sight domes are culled with the bounds of the domes drawn', () => {
  it('shows domes that moved across the board after the first frame, to a camera close to them', () => {
    const mesh = domeMesh(new MeshBasicMaterial());
    setDomes(mesh, [[1000, 1000, RC], [1600, 900, RT]]);
    expect(seen(mesh, closeCamera(1000, 1000))).toBe(true);     // the first frame: three's bounds are set here
    setDomes(mesh, [[12000, 12000, RC]]);
    expect(seen(mesh, closeCamera(12000, 12000))).toBe(true);
    expect(seen(mesh, closeCamera(1000, 1000))).toBe(false);   // still culled where no dome is
  });

  it('bounds every dome drawn, the whole hemisphere of each (its rim and top, just inside)', () => {
    const mesh = domeMesh(new MeshBasicMaterial());
    const domes: [number, number, number][] = [[2000, 3000, RC], [9000, 4000, RT], [5000, 13000, RC]];
    setDomes(mesh, [[100, 100, RC]]);
    setDomes(mesh, domes);
    const s = mesh.boundingSphere!;
    for (const [x, y, R0] of domes) {
      const R = 0.99 * R0;
      for (const [px, py, pz] of [[x + R, y, 0], [x - R, y, 0], [x, y + R, 0], [x, y - R, 0], [x, y, R]]) {
        expect(s.containsPoint(new Vector3(px, py, pz))).toBe(true);
      }
    }
    expect(mesh.count).toBe(domes.length);
  });
});
