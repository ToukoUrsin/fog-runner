// The slab view: the play view drawn in 3D as the film draws it (three.js, WebGL2): a teal table with a glossy coat,
// graphite stone with rounded tops, red glass sight domes, graphite pucks with a glow under them, a pearl runner with
// a warm light, a mint goal ring that lights the table, a cool key light and a warm rim, ACES filmic tone mapping.
// The rules, the input and the HUD are untouched: main.ts draws the HUD, labels and cards on the 2D canvas on top.
// Two tiers (speed.ts): full adds the key light's soft shadows (one SHADOW_MAP map) and a tilt-shift focus (two blur
// passes, sharp on the runner's row) with a soft vignette; lite draws the same scene straight to the screen.
// Everything drawn depends only on what render() is given, so the host-stepped film clock draws the same frame
// every time. Budget: about 15 draw calls (drawCalls()); walls are one geometry, pucks, glows and domes instanced.
import {
  WebGLRenderer, Scene, PerspectiveCamera, OrthographicCamera, Mesh, InstancedMesh, BufferGeometry, BufferAttribute,
  CanvasTexture, SRGBColorSpace, MeshStandardMaterial, MeshPhysicalMaterial, MeshBasicMaterial, ShaderMaterial,
  SpriteMaterial, Sprite, DirectionalLight, HemisphereLight, PointLight, CylinderGeometry, SphereGeometry,
  CircleGeometry, RingGeometry, PlaneGeometry, Matrix4, Color, Vector2, Vector3, AdditiveBlending, DoubleSide, Object3D,
  ACESFilmicToneMapping, PCFSoftShadowMap, WebGLRenderTarget, HalfFloatType, Material, Texture,
} from 'three';
import { Run, NWC, GOALR } from './engine';
import { W, H, COL, Cam, RUNNER_Z } from './render';
import { Pt } from './walls';
import { Tier, slabPixelRatio } from './speed';
import { boardGeometry, ribbon, cameraPose, sightCircles, alive, Geo, DOME_SEGMENTS, SLAB_FOV } from './slabgeo';

export const PUCK_H = 70;            // map units; name tags sit on top of the puck
export const PATH_Z = 12;            // the result paths, just above the floor (drawn over the walls)
export const SHADOW_MAP = 2048;
const PUCK_R = 120, TOWER_R = 80, TOWER_H = 240, GLOW_R = 2.6;   // the glow under a puck, in puck radii
const MAX_PIECES = 48, MAX_DOMES = 32;
const PATH_CORE_PX = 8, PATH_PX = 36;   // path on screen (1080p): the solid core, and the whole width with its glow
const GREEN_CORE_PX = 6, GREEN_PX = 22; // the green route, drawn last: narrower, so the gold under it still shows
// the film's light, linear RGB
const KEY = new Color(0.75, 0.85, 1.0), KEY_I = 3, KEY_DIR = new Vector3(0.45, 0.3, 0.84).normalize();
const RIM = new Color(1.0, 0.72, 0.45), RIM_I = 1.1, RIM_DIR = new Vector3(-0.55, 0.7, 0.45).normalize();
const WARM = new Color(1.0, 0.62, 0.22), MINT = new Color(0.25, 1.0, 0.8), SIGHT = new Color(1.0, 0.1, 0.07);
const GRAPHITE = '#111215';
// the runner: a pearl with a warm light that lights the table around it, and a small halo. Task 46.1: at the closer
// play span the pearl (55 radius) is about 42 px across at 1080p and the halo (HALO units across) about 100, as the
// 2D view draws them (render.ts RUNNER_R, HALO_K)
const LIGHT_Z = 170, LIGHT_RANGE = 900, LIGHT_I = 3e4, HALO = 260;
const GOAL_Z = 120, GOAL_RANGE = 900, GOAL_I = 2e4;
// the goal ring: GOAL_RING_W wide inside the engine's goal radius, at the runner's height, so seen from any tilt the
// runner is inside the drawn ring exactly when the engine has it inside the goal (on the floor, the tilted camera's
// parallax showed the raised runner inside the ring while it was still outside)
export const GOAL_RING_W = 45;
// the focus: sharp on the runner's row, softest FOCUS_PX (1080p pixels) away from it
const FOCUS_PX = 7;
const NOWHERE = -1e7;

export interface SlabFrame {
  cam: Cam; tilt: number; yaw: number;   // tilt from straight down and turn around the vertical, radians
  run: Run; t: number; circles: boolean;
  runner: [number, number] | null;       // the fan's light, if it is on the board
  pulse: number;                         // seconds, for the goal ring's pulse and the light's flicker
}
export interface SlabPaths { gold: Pt[]; white: Pt[]; green: Pt[] | null; span: number }

// null when there is no WebGL2 (the 2D view stays); keepFrames keeps each frame readable for film capture and tests
export function createSlab(canvas: HTMLCanvasElement, walkMask: Uint8Array, layer: HTMLCanvasElement, keepFrames: boolean, tier: Tier): Slab | null {
  if (!hasWebGL2()) return null;
  try { return new Slab(canvas, walkMask, layer, keepFrames, tier); } catch { return null; }
}
function hasWebGL2() {
  const gl = document.createElement('canvas').getContext('webgl2');
  gl?.getExtension('WEBGL_lose_context')?.loseContext();
  return !!gl;
}

export class Slab {
  private renderer: WebGLRenderer;
  private scene = new Scene();
  private camera = new PerspectiveCamera(SLAB_FOV, W / H, 500, 200000);
  private key = new DirectionalLight(KEY, KEY_I);
  private rim = new DirectionalLight(RIM, RIM_I);
  private lit: Material[];             // the materials that take shadows, recompiled when the tier changes
  private pucks: InstancedMesh;
  private glows: InstancedMesh;
  private domes: InstancedMesh;
  private domeLook: ShaderMaterial;
  private runner: Mesh;
  private halo: Sprite;
  private light: PointLight;
  private goal: Mesh;
  private goalLook: MeshBasicMaterial;
  private goalLight: PointLight;
  private paths: Mesh[];               // gold, white, green (on top)
  private rest: Object3D[];            // everything but the domes, hidden while a ring is probed
  private focus: Focus | null = null;
  private probe: [number, number] | null = null;
  private m4 = new Matrix4();
  private v3 = new Vector3();
  private ally = new Color(GRAPHITE).lerp(new Color(COL.ally), 0.3);
  private enemy = new Color(GRAPHITE).lerp(new Color(COL.enemy), 0.2);
  private allyGlow = new Color(COL.ally);
  private enemyGlow = new Color(COL.enemy);

  constructor(canvas: HTMLCanvasElement, walkMask: Uint8Array, layer: HTMLCanvasElement, keepFrames: boolean, private tier: Tier) {
    this.renderer = new WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: keepFrames, powerPreference: 'high-performance' });
    this.renderer.setClearColor(COL.bg);
    this.renderer.toneMapping = ACESFilmicToneMapping;
    this.renderer.shadowMap.type = PCFSoftShadowMap;
    this.renderer.info.autoReset = false;   // a full-tier frame is several renders; drawCalls() counts them all
    this.keyShadow();
    const [floor, walls] = boardMeshes(walkMask, layer);
    this.pucks = pieces();
    this.glows = glowDiscs();
    this.domeLook = domeMaterial();
    this.domes = domeMesh(this.domeLook);
    this.runner = new Mesh(new SphereGeometry(55, 24, 16), new MeshPhysicalMaterial({ color: '#fff6ea', emissive: WARM, emissiveIntensity: 0.9, roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.1 }));
    // blended, not added: added over the core it would burn to white, and over a dome it would wash out the red
    this.halo = new Sprite(new SpriteMaterial({ map: glowTexture('255,170,80'), depthWrite: false, depthTest: false, transparent: true }));
    this.halo.renderOrder = 3;
    this.light = new PointLight(WARM, LIGHT_I, LIGHT_RANGE, 2);
    this.goalLook = new MeshBasicMaterial({ color: MINT, transparent: true, blending: AdditiveBlending, depthWrite: false });
    this.goal = new Mesh(new RingGeometry(GOALR - GOAL_RING_W, GOALR, 96), this.goalLook);
    this.goalLight = new PointLight(MINT, GOAL_I, GOAL_RANGE, 2);
    this.paths = [COL.gold, '#ffffff', COL.goal].map((c, i) => {
      const p = new Mesh(new BufferGeometry(), ribbonMaterial(c, i === 2 ? GREEN_CORE_PX / GREEN_PX : PATH_CORE_PX / PATH_PX));
      p.renderOrder = 10 + i; p.visible = false; p.frustumCulled = false;
      return p;
    });
    this.lit = [floor.material, walls.material, this.pucks.material] as Material[];
    this.rest = [floor, walls, this.pucks, this.glows, this.runner, this.halo, this.goal, ...this.paths];
    this.scene.add(new HemisphereLight('#3b5f73', '#05080a', 1));
    this.scene.add(this.key, this.key.target, this.rim, this.light, this.goalLight);
    this.scene.add(floor, walls, this.pucks, this.glows, this.domes, this.runner, this.halo, this.goal, ...this.paths);
    this.setTier(tier);
    this.renderer.compile(this.scene, this.camera);
  }

  // the full tier: shadows and focus; lite: neither (speed.ts). Only ever steps down, so the focus targets are freed.
  setTier(tier: Tier) {
    this.tier = tier;
    const full = tier === 'full';
    this.renderer.shadowMap.enabled = full;
    this.key.castShadow = full;
    this.lit.forEach(m => { m.needsUpdate = true; });
    if (!full) { this.focus?.dispose(); this.focus = null; }
    if (full && !this.focus) this.focus = new Focus();
    this.fitFocus();
  }

  // the speed guard gave up on the slab: free the GPU for the flat view
  dispose() {
    this.focus?.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }

  resize(cssW: number, cssH: number, dpr: number) {
    this.renderer.setPixelRatio(slabPixelRatio(this.tier, dpr));
    this.renderer.setSize(cssW, cssH);
    this.fitFocus();
  }
  private fitFocus() {
    if (!this.focus) return;
    const size = this.renderer.getDrawingBufferSize(new Vector2());
    this.focus.setSize(size.x, size.y);
  }

  // the draw calls of the last frame, shadow and focus passes included
  drawCalls() { return this.renderer.info.render.calls; }

  render(f: SlabFrame) {
    this.renderer.info.reset();
    this.aim(f.cam, f.tilt, f.yaw);
    this.placePieces(f.run, f.t);
    this.placeDomes(f.run, f.t, f.circles, f.runner);
    this.placeRunner(f.runner, f.pulse);
    this.placeGoal(f.run, f.pulse);
    if (this.probe) this.renderProbe();
    else if (this.focus) this.focus.render(this.renderer, this.scene, this.camera, f.runner ? 1 - this.project(f.runner[0], f.runner[1], RUNNER_Z)[1] / H : 0.5);
    else this.renderer.render(this.scene, this.camera);
  }

  // Look checks (test build): while set, frames show only the ground circle of the sight dome centred nearest to `at`
  // (map units) on the bare background: no board, pieces, shell or paths, so the circle is the only edge in the frame.
  probeRing(at: [number, number] | null) { this.probe = at; }
  private renderProbe() {
    const shown = this.rest.map(o => o.visible);
    this.rest.forEach(o => { o.visible = false; });
    this.domeLook.uniforms.uRingOnly.value = 1;
    this.renderer.setRenderTarget(null);
    this.renderer.render(this.scene, this.camera);
    this.domeLook.uniforms.uRingOnly.value = 0;
    this.rest.forEach((o, i) => { o.visible = shown[i]; });
  }

  // a map point (z up, map units) on the 1920x1080 screen, as the last frame drew it
  project(x: number, y: number, z = 0): [number, number] {
    const v = this.v3.set(x, y, z).project(this.camera);
    return [(v.x + 1) / 2 * W, (1 - v.y) / 2 * H];
  }

  // the result screen's paths as glowing tubes, each whole from the first frame (null clears them)
  setPaths(p: SlabPaths | null) {
    const pts = p ? [p.gold, p.white, p.green] : [null, null, null];
    this.paths.forEach((mesh, i) => {
      mesh.geometry.dispose();
      const line = pts[i];
      mesh.geometry = line && line.length > 1 ? ribbonGeometry(line, (i === 2 ? GREEN_PX : PATH_PX) * p!.span / H) : new BufferGeometry();
      mesh.visible = !!line && line.length > 1;
    });
  }

  // point the camera (and the lights) as render() does, nothing drawn: project() then gives that frame's screen
  aim(c: Cam, tilt: number, yaw: number) {
    const p = cameraPose(c.cx, c.cy, c.span, tilt, yaw, SLAB_FOV);
    this.camera.position.set(...p.position);
    this.camera.up.set(...p.up);
    this.camera.lookAt(...p.target);
    this.camera.updateMatrixWorld();
    this.aimLights(c);
  }
  // the key and the rim come from the same sides of the table wherever the camera is; the key's shadow covers what the
  // camera sees, the far table included
  private aimLights(c: Cam) {
    const D = 40000, ext = c.span * 1.6;
    this.key.position.set(c.cx + KEY_DIR.x * D, c.cy + KEY_DIR.y * D, KEY_DIR.z * D);
    this.key.target.position.set(c.cx, c.cy, 0);
    this.key.target.updateMatrixWorld();
    this.rim.position.set(c.cx + RIM_DIR.x * D, c.cy + RIM_DIR.y * D, RIM_DIR.z * D);
    const s = this.key.shadow.camera as OrthographicCamera;
    if (s.right !== ext) { s.left = -ext; s.right = ext; s.top = ext; s.bottom = -ext; s.updateProjectionMatrix(); }
  }
  private keyShadow() {
    const s = this.key.shadow;
    s.mapSize.set(SHADOW_MAP, SHADOW_MAP);
    s.camera.near = 1000; s.camera.far = 80000;
    s.bias = -0.0004; s.normalBias = 12; s.radius = 4;
  }

  private placePieces(run: Run, t: number) {
    let n = 0;
    const put = (x: number, y: number, r: number, h: number, c: Color, glow: Color) => {
      if (n >= MAX_PIECES) return;
      this.pucks.setMatrixAt(n, this.m4.makeScale(r, r, h).setPosition(x, y, 0));
      this.pucks.setColorAt(n, c);
      this.glows.setMatrixAt(n, this.m4.makeScale(r * GLOW_R, r * GLOW_R, 1).setPosition(x, y, 3));
      this.glows.setColorAt(n, glow);
      n++;
    };
    for (const a of run.allies) { const p = alive(a.tr, t); if (p) put(p[0], p[1], PUCK_R, PUCK_H, this.ally, this.allyGlow); }
    for (const e of run.enemies) { const p = alive(e.tr, t); if (p) put(p[0], p[1], PUCK_R, PUCK_H, this.enemy, this.enemyGlow); }
    for (const w of run.towers) {
      const enemy = w.team === 'enemy';
      if (w.falls === null || w.falls > t) put(w.x, w.y, TOWER_R, TOWER_H, enemy ? this.enemy : this.ally, enemy ? this.enemyGlow : this.allyGlow);
    }
    for (const m of [this.pucks, this.glows]) {
      m.count = n;
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
  }

  // each enemy's sight as a glass dome on the floor, with exactly the engine's radius
  private placeDomes(run: Run, t: number, circles: boolean, runner: [number, number] | null) {
    const all = circles ? sightCircles(run, t) : [];
    const shown = this.probe ? nearest(all, this.probe) : all.slice(0, MAX_DOMES);
    setDomes(this.domes, shown, this.m4);
    (this.domeLook.uniforms.uRunner.value as Vector2).set(runner?.[0] ?? NOWHERE, runner?.[1] ?? NOWHERE);
  }

  // the runner: a pearl with a warm light that lights the table around it (kept in the scene so the lights never change)
  private placeRunner(at: [number, number] | null, pulse: number) {
    this.runner.visible = this.halo.visible = !!at;
    this.light.intensity = at ? LIGHT_I : 0;
    if (!at) return;
    const flick = 1 + 0.08 * Math.sin(pulse * 23) + 0.05 * Math.sin(pulse * 37);
    this.runner.position.set(at[0], at[1], RUNNER_Z);
    this.halo.position.set(at[0], at[1], RUNNER_Z);
    this.halo.scale.setScalar(HALO * flick);
    this.light.position.set(at[0], at[1], LIGHT_Z);
    this.light.intensity = LIGHT_I * flick;
  }

  private placeGoal(run: Run, pulse: number) {
    const beat = 0.5 + 0.5 * Math.sin(pulse * 4);
    this.goal.position.set(run.L.goal[0], run.L.goal[1], RUNNER_Z);
    this.goalLook.opacity = 0.6 + 0.4 * beat;
    this.goalLight.position.set(run.L.goal[0], run.L.goal[1], GOAL_Z);
    this.goalLight.intensity = GOAL_I * (0.75 + 0.25 * beat);
  }
}

// the one dome (x, y, R) centred nearest to `at`, or none
function nearest(domes: [number, number, number][], at: [number, number]) {
  const d = (q: [number, number, number]) => Math.hypot(q[0] - at[0], q[1] - at[1]);
  return domes.length ? [domes.reduce((a, b) => (d(b) < d(a) ? b : a))] : [];
}

// ---------- the focus: a tilt-shift look in two blur passes ----------
// The scene renders into a target (linear, multisampled); the first pass blurs it across, the second down and onto the
// screen with the tone mapping and a soft vignette. The blur grows with the distance from the runner's row (focusY,
// 0 at the bottom), so the far table and the near foreground go soft.
class Focus {
  private sharp = new WebGLRenderTarget(1, 1, { type: HalfFloatType, samples: 4 });
  private across = new WebGLRenderTarget(1, 1, { type: HalfFloatType, depthBuffer: false });
  private quad = new Mesh(new PlaneGeometry(2, 2));
  private screen = new Scene();
  private still = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private first = blurMaterial(false);
  private second = blurMaterial(true);
  constructor() { this.quad.frustumCulled = false; this.screen.add(this.quad); }
  setSize(w: number, h: number) {
    this.sharp.setSize(w, h); this.across.setSize(w, h);
    for (const m of [this.first, this.second]) {
      (m.uniforms.uTexel.value as Vector2).set(1 / w, 1 / h);
      m.uniforms.uMaxPx.value = FOCUS_PX * h / H;
    }
  }
  render(r: WebGLRenderer, scene: Scene, camera: PerspectiveCamera, focusY: number) {
    r.setRenderTarget(this.sharp);
    r.render(scene, camera);
    this.pass(r, this.first, this.sharp.texture, this.across, focusY);
    this.pass(r, this.second, this.across.texture, null, focusY);
  }
  private pass(r: WebGLRenderer, m: ShaderMaterial, from: Texture, to: WebGLRenderTarget | null, focusY: number) {
    m.uniforms.uTex.value = from;
    m.uniforms.uFocusY.value = focusY;
    this.quad.material = m;
    r.setRenderTarget(to);
    r.render(this.screen, this.still);
  }
  dispose() {
    this.sharp.dispose(); this.across.dispose();
    this.first.dispose(); this.second.dispose(); this.quad.geometry.dispose();
  }
}
function blurMaterial(last: boolean) {
  return new ShaderMaterial({
    uniforms: {
      uTex: { value: null }, uTexel: { value: new Vector2(1, 1) }, uDir: { value: last ? new Vector2(0, 1) : new Vector2(1, 0) },
      uFocusY: { value: 0.5 }, uMaxPx: { value: FOCUS_PX },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
    fragmentShader: `
      uniform sampler2D uTex; uniform vec2 uTexel; uniform vec2 uDir; uniform float uFocusY; uniform float uMaxPx;
      varying vec2 vUv;
      void main() {
        float r = smoothstep(0.1, 0.45, abs(vUv.y - uFocusY)) * uMaxPx / 4.0;
        vec3 sum = vec3(0.0); float wsum = 0.0;
        for (int i = -4; i <= 4; i++) {
          float w = exp(-float(i * i) / 8.0);
          sum += texture2D(uTex, vUv + uDir * uTexel * float(i) * r).rgb * w;
          wsum += w;
        }
        vec3 c = sum / wsum;
        ${last ? 'c *= 1.0 - 0.25 * smoothstep(0.35, 0.85, length((vUv - 0.5) * vec2(1.4, 1.0)));' : ''}
        gl_FragColor = vec4(c, 1.0);
        ${last ? '#include <tonemapping_fragment>\n        #include <colorspace_fragment>' : ''}
      }`,
    depthTest: false, depthWrite: false, toneMapped: last,
  });
}

// ---------- the board: the teal table and the graphite stone, one geometry each ----------
// The table is render.ts slabLayerCanvas (the teal ramp with the worn paths), with a light glossy coat; it also lights
// itself a little (emissive), so the floor reads where no light falls. The stone is plain graphite, rounded at the top.
function boardMeshes(walkMask: Uint8Array, layer: HTMLCanvasElement): [Mesh, Mesh] {
  const tex = new CanvasTexture(layer);
  tex.colorSpace = SRGBColorSpace;
  tex.anisotropy = 4;
  const g = boardGeometry(walkMask, NWC);
  const floor = new Mesh(toGeometry(g, 0, g.floorEnd), new MeshPhysicalMaterial({
    map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 0.8, roughness: 0.6, metalness: 0, clearcoat: 0.5, clearcoatRoughness: 0.2,
  }));
  const walls = new Mesh(toGeometry(g, g.floorEnd, g.index.length), new MeshStandardMaterial({ color: GRAPHITE, roughness: 0.85, metalness: 0 }));
  floor.receiveShadow = true;
  walls.castShadow = walls.receiveShadow = true;
  return [floor, walls];
}
// the triangles from index `from` to `to` of the board
function toGeometry(g: Geo, from: number, to: number) {
  const b = new BufferGeometry();
  b.setAttribute('position', new BufferAttribute(g.position, 3));
  b.setAttribute('normal', new BufferAttribute(g.normal, 3));
  b.setAttribute('uv', new BufferAttribute(g.uv, 2));
  b.setIndex(new BufferAttribute(g.index.subarray(from, to), 1));
  b.computeBoundingSphere();
  return b;
}

// ---------- pucks: players and towers, graphite tinted toward the team, one instanced mesh ----------
function pieces() {
  const shape = new CylinderGeometry(1, 1, 1, 32).rotateX(Math.PI / 2).translate(0, 0, 0.5);
  const p = new InstancedMesh(shape, new MeshStandardMaterial({ roughness: 0.4, metalness: 0.15 }), MAX_PIECES);
  for (let i = 0; i < MAX_PIECES; i++) p.setColorAt(i, new Color(GRAPHITE));   // the colour buffer exists before the first compile
  p.frustumCulled = false;
  p.castShadow = true;
  return p;
}
// the team-coloured glow on the table under each puck
function glowDiscs() {
  const look = new MeshBasicMaterial({ map: glowTexture('255,255,255'), transparent: true, blending: AdditiveBlending, depthWrite: false });
  const d = new InstancedMesh(new CircleGeometry(1, 32), look, MAX_PIECES);
  for (let i = 0; i < MAX_PIECES; i++) d.setColorAt(i, new Color(COL.enemy));
  d.frustumCulled = false;
  return d;
}

// ---------- sight domes: a unit hemisphere and its floor disc, scaled to the radius per instance ----------
export function domeMesh(look: Material) {
  const d = new InstancedMesh(domeGeometry(), look, MAX_DOMES);
  d.renderOrder = 2;
  return d;
}
// the domes (x, y, R) of this frame. The bounds follow them (Task 35.5): three keeps an instanced mesh's bounding sphere
// from the first frame it is culled with, so domes that moved since could all be culled by a camera close to the board.
export function setDomes(mesh: InstancedMesh, domes: [number, number, number][], m4 = new Matrix4()) {
  domes.forEach(([x, y, R], i) => mesh.setMatrixAt(i, m4.makeScale(R, R, R).setPosition(x, y, 0)));
  mesh.count = domes.length;
  mesh.instanceMatrix.needsUpdate = true;
  mesh.computeBoundingSphere();
}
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
// Red glass: the shell is clear where it faces the camera and bright at its rim (fresnel), lit from inside; the floor
// disc brightens toward its edge, and a solid bright band marks the ground circle (the edge of sight, readable by
// shape as well as colour and, Task 46.1, from 3 m; it widens on the side facing a runner within 1.5x the radius, as
// in 2D). No depth writes, so the pieces inside stay seen.
function domeMaterial() {
  return new ShaderMaterial({
    uniforms: { uRunner: { value: new Vector2(NOWHERE, NOWHERE) }, uColor: { value: SIGHT.clone() }, uRingOnly: { value: 0 } },
    vertexShader: `
      varying vec3 vLocal; varying vec3 vNormal; varying vec3 vView; varying vec2 vCentre; varying float vR;
      void main() {
        vLocal = position;
        vec4 mv = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
        vCentre = instanceMatrix[3].xy;
        vR = length(instanceMatrix[0].xyz);
        vNormal = normalize(normalMatrix * mat3(instanceMatrix) * normal);
        vView = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform vec2 uRunner; uniform vec3 uColor; uniform float uRingOnly;
      varying vec3 vLocal; varying vec3 vNormal; varying vec3 vView; varying vec2 vCentre; varying float vR;
      void main() {
        float r = length(vLocal.xy);
        float onFloor = 1.0 - step(0.012, vLocal.z);
        vec2 toRunner = uRunner - vCentre;
        float d = length(toRunner);
        float near = clamp((1.5 * vR - d) / (0.5 * vR), 0.0, 1.0);
        float facing = d > 0.0 && r > 0.0 ? max(0.0, dot(vLocal.xy / r, toRunner / d)) : 0.0;
        float band = 0.955 - 0.05 * near * facing;
        float edge = smoothstep(band - 0.012, band, r) * (1.0 - smoothstep(0.0, 0.07, vLocal.z));
        float fill = onFloor * (0.05 + 0.14 * smoothstep(0.55, 1.0, r));
        float fresnel = pow(1.0 - abs(dot(normalize(vNormal), normalize(vView))), 3.0);
        float glass = (1.0 - onFloor) * (0.03 + 0.8 * fresnel);
        if (uRingOnly > 0.5) { if (onFloor * edge <= 0.0) discard; gl_FragColor = vec4(uColor, onFloor * edge); return; }
        gl_FragColor = vec4(uColor * (1.0 + 0.8 * fresnel + 0.6 * edge), min(1.0, fill + glass + edge));
      }`,
    transparent: true, depthWrite: false, side: DoubleSide,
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
// a tube in the path's own colour (core: its share of the width), shaded round with a thin highlight along its top,
// and a soft glow to each side; drawn over everything, stone included, so a wall never hides a path. Blended, not
// added: added over the lit floor (or over another path) the gold core would burn toward white and read as the real
// pro's white path.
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
        float round = sqrt(max(0.0, 1.0 - (a / uCore) * (a / uCore)));
        float glow = pow(1.0 - a, 2.5) * 0.55;
        vec3 c = uColor * (0.7 + 0.3 * round) + 0.25 * pow(round, 12.0);
        gl_FragColor = vec4(mix(uColor, c, core), min(1.0, core + glow));
        #include <colorspace_fragment>
      }`,
    transparent: true, depthTest: false, depthWrite: false, side: DoubleSide,
  });
}

// a soft round glow in the given "r,g,b"
function glowTexture(rgb: string) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, `rgba(${rgb},0.6)`); gr.addColorStop(0.3, `rgba(${rgb},0.3)`); gr.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}
