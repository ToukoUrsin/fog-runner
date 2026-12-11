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
    const v = this.v3.set(x, y, z).project(this.camera);
    return [(v.x + 1) / 2 * W, (1 - v.y) / 2 * H];
  }

  // the result screen's paths as glowing lines (null clears them); grow() draws the green one up to a fraction
  setPaths(p: SlabPaths | null) {
    const pts = p ? [p.green, p.white, p.gold] : [null, null, null];
    this.paths.forEach((mesh, i) => {
      mesh.geometry.dispose();
      const line = pts[i];
      mesh.geometry = line && line.length > 1 ? ribbonGeometry(line, PATH_PX * p!.span / H) : new BufferGeometry();
      mesh.visible = !!line && line.length > 1;
    });
  }
  grow(fraction: number) {
    const g = this.paths[0].geometry, n = g.index?.count ?? 0;
    g.setDrawRange(0, Math.round(n / 6 * Math.max(0, Math.min(1, fraction))) * 6);
  }

  private aim(c: Cam, tilt: number, yaw: number) {
    const p = cameraPose(c.cx, c.cy, c.span, tilt, yaw, FOV);
    this.camera.position.set(...p.position);
    this.camera.up.set(...p.up);
    this.camera.lookAt(...p.target);
    this.camera.updateMatrixWorld();
  }

  private placePieces(run: Run, t: number) {
    let n = 0;
    const put = (x: number, y: number, r: number, h: number, c: Color) => {
      if (n >= MAX_PIECES) return;
      this.pucks.setMatrixAt(n, this.m4.makeScale(r, r, h).setPosition(x, y, 0));
      this.pucks.setColorAt(n, c);
      n++;
    };
    const player = (tr: Track, c: Color) => { const p = alive(tr, t); if (p) put(p[0], p[1], PUCK_R, PUCK_H, c); };
    for (const a of run.allies) player(a.tr, this.ally);
    for (const e of run.enemies) player(e.tr, this.enemy);
    for (const w of run.towers) if (w.falls === null || w.falls > t) put(w.x, w.y, TOWER_R, TOWER_H, w.team === 'enemy' ? this.enemy : this.ally);
    this.pucks.count = n;
    this.pucks.instanceMatrix.needsUpdate = true;
    if (this.pucks.instanceColor) this.pucks.instanceColor.needsUpdate = true;
  }

  // each enemy's sight on the floor, with exactly the engine's radius
  private placeDomes(run: Run, t: number, circles: boolean, runner: [number, number] | null) {
    const all: [number, number, number][] = [];
    if (circles) {
      for (const e of run.enemies) { const p = alive(e.tr, t); if (p) all.push([p[0], p[1], sightRadius(false)]); }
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
}

// ---------- the board: one mesh, one material, one draw call ----------
// The texture is render.ts slabLayerCanvas (a light floor with faint worn paths, dark stone tops with a lighter rim, no
// 2D wall look) with a swatch of side colour in its top-left corner, which lies in the wall around the map; every stone
// side takes its colour from that swatch. The layer itself also lights the board (emissive), so the floor reads even
// where no light falls.
function boardMesh(walkMask: Uint8Array, layer: HTMLCanvasElement): Mesh {
  const tex = new CanvasTexture(stoneTexture(layer));
  tex.colorSpace = SRGBColorSpace;
  tex.anisotropy = 4;
  const half = SWATCH / 2 / layer.width;
  const look = new MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 0.8, roughness: 0.95, metalness: 0 });
  return new Mesh(toGeometry(boardGeometry(walkMask, NWC, [half, 1 - half])), look);
}
function stoneTexture(layer: HTMLCanvasElement) {
  const c = document.createElement('canvas');
  c.width = layer.width; c.height = layer.height;
  const g = c.getContext('2d')!;
  g.drawImage(layer, 0, 0);
  g.fillStyle = STONE_SIDE; g.fillRect(0, 0, SWATCH, SWATCH);
  return c;
}
function toGeometry(g: Geo) {
  const b = new BufferGeometry();
  b.setAttribute('position', new BufferAttribute(g.position, 3));
  b.setAttribute('normal', new BufferAttribute(g.normal, 3));
  b.setAttribute('uv', new BufferAttribute(g.uv, 2));
  b.setIndex(new BufferAttribute(g.index, 1));
  b.computeBoundingSphere();
  return b;
}

// ---------- pucks: players and towers, one instanced mesh in team colours ----------
function pieces() {
  const shape = new CylinderGeometry(1, 1, 1, 32).rotateX(Math.PI / 2).translate(0, 0, 0.5);
  const p = new InstancedMesh(shape, new MeshStandardMaterial({ roughness: 0.45, metalness: 0.1 }), MAX_PIECES);
  for (let i = 0; i < MAX_PIECES; i++) p.setColorAt(i, new Color(COL.ally));   // the colour buffer exists before the first compile
  p.frustumCulled = false;
  return p;
}

// ---------- sight domes: a unit hemisphere and its floor disc, scaled to the radius per instance ----------
function domeGeometry() {
  const shell = new SphereGeometry(1, DOME_SEGMENTS, 16, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2);
  const disc = new CircleGeometry(1, DOME_SEGMENTS).translate(0, 0, 0.006);
  const pos: number[] = [], nor: number[] = [], idx: number[] = [];
  for (const part of [shell, disc]) {
    const base = pos.length / 3;
    pos.push(...part.attributes.position.array);
    nor.push(...part.attributes.normal.array);
    idx.push(...Array.from(part.index!.array, i => i + base));
    part.dispose();
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3));
  g.setIndex(idx);
  return g;
}
// Red light from inside: the floor disc brightens toward its edge, a bright band marks the ground circle (the edge of
// sight, readable by shape as well as colour; it widens on the side facing a runner within 1.5x the radius, as in 2D),
// and the shell glows at its rim. Additive, so it only ever adds light.
function domeMaterial() {
  return new ShaderMaterial({
    uniforms: { uRunner: { value: new Vector2(NOWHERE, NOWHERE) }, uColor: { value: new Color(COL.enemy) }, uRingOnly: { value: 0 } },
    vertexShader: `
      varying vec3 vLocal; varying vec3 vNormal; varying vec2 vCentre; varying float vR;
      void main() {
        vLocal = position;
        vec4 p = instanceMatrix * vec4(position, 1.0);
        vCentre = instanceMatrix[3].xy;
        vR = length(instanceMatrix[0].xyz);
        vNormal = normalize(normalMatrix * mat3(instanceMatrix) * normal);
        gl_Position = projectionMatrix * modelViewMatrix * p;
      }`,
    fragmentShader: `
      uniform vec2 uRunner; uniform vec3 uColor; uniform float uRingOnly;
      varying vec3 vLocal; varying vec3 vNormal; varying vec2 vCentre; varying float vR;
      void main() {
        float r = length(vLocal.xy);
        float onFloor = 1.0 - step(0.012, vLocal.z);
        vec2 toRunner = uRunner - vCentre;
        float d = length(toRunner);
        float near = clamp((1.5 * vR - d) / (0.5 * vR), 0.0, 1.0);
        float facing = d > 0.0 && r > 0.0 ? max(0.0, dot(vLocal.xy / r, toRunner / d)) : 0.0;
        float band = 0.955 - 0.05 * near * facing;
        float edge = smoothstep(band - 0.012, band, r) * (1.0 - smoothstep(0.0, 0.07, vLocal.z));
        float fill = onFloor * (0.06 + 0.16 * smoothstep(0.5, 1.0, r));
        float rim = (1.0 - onFloor) * (0.03 + 0.22 * pow(1.0 - abs(normalize(vNormal).z), 3.0));
        if (uRingOnly > 0.5) { if (onFloor * edge <= 0.0) discard; gl_FragColor = vec4(uColor, onFloor * edge); return; }
        gl_FragColor = vec4(uColor, min(1.0, fill + rim + 0.75 * edge));
      }`,
    transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide,
  });
}

// ---------- glowing paths ----------
function ribbonGeometry(pts: Pt[], width: number) {
  const r = ribbon(pts, width, PATH_Z);
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(r.position, 3));
  g.setAttribute('across', new BufferAttribute(r.across, 1));
  g.setIndex(new BufferAttribute(r.index, 1));
  return g;
}
// a solid core in the path's own colour (core: its share of the width) and a soft glow to each side; drawn over
// everything, stone included, so a wall never hides a path. Blended, not added: added over the lit floor (or over
// another path) the gold core would burn toward white and read as the real pro's white path.
function ribbonMaterial(color: string, core: number) {
  return new ShaderMaterial({
    uniforms: { uColor: { value: new Color(color) }, uCore: { value: core } },
    vertexShader: `
      attribute float across; varying float vA;
      void main() { vA = across; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      uniform vec3 uColor; uniform float uCore; varying float vA;
      void main() {
        float a = abs(vA);
        float core = 1.0 - smoothstep(uCore, uCore + 0.06, a);
        float glow = pow(1.0 - a, 2.5) * 0.55;
        gl_FragColor = vec4(uColor, min(1.0, core + glow));
        #include <colorspace_fragment>
      }`,
    transparent: true, depthTest: false, depthWrite: false, side: DoubleSide,
  });
}

function glowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,214,102,0.6)'); gr.addColorStop(0.3, 'rgba(255,214,102,0.3)'); gr.addColorStop(1, 'rgba(255,214,102,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}
