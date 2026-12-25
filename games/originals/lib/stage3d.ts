import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { Game } from '@magic-games/game-engine';

export { THREE };
export type Col = number | string;

/** One WebGL renderer per page: a restart builds a new scene and reuses the context. */
let shared: THREE.WebGLRenderer | null | undefined;
function getRenderer(): THREE.WebGLRenderer | null {
  if (shared !== undefined) return shared;
  try {
    shared = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    shared.shadowMap.enabled = true;
    shared.shadowMap.type = THREE.PCFShadowMap;
  } catch { shared = null; }
  return shared;
}

let studio: THREE.Texture | null = null;

export interface StageOptions { sky: [string, string]; fog?: { color: string; near: number; far: number }; fov?: number; sun?: { color?: Col; intensity?: number; dir?: [number, number, number]; range?: number }; ambient?: { sky: Col; ground: Col; intensity: number } }

/**
 * Low-poly 3D stage drawn under a game's 2D canvas (HUD, menus and input stay in the shared engine).
 * The scene is rendered to its own WebGL canvas and copied into the game canvas once per frame.
 */
export class Stage {
  readonly scene = new THREE.Scene();
  readonly camera: THREE.PerspectiveCamera;
  readonly sun: THREE.DirectionalLight;
  private readonly r = getRenderer();
  private readonly dir: THREE.Vector3;

  constructor(private readonly game: Game, o: StageOptions) {
    this.camera = new THREE.PerspectiveCamera(o.fov ?? 55, 1, 0.1, 600);
    this.scene.background = gradient(o.sky);
    if (o.fog) this.scene.fog = new THREE.Fog(o.fog.color, o.fog.near, o.fog.far);
    const a = o.ambient ?? { sky: '#ffffff', ground: '#8899bb', intensity: 1.6 };
    this.scene.add(new THREE.HemisphereLight(a.sky, a.ground, a.intensity));
    this.sun = new THREE.DirectionalLight(o.sun?.color ?? '#fff4dd', o.sun?.intensity ?? 2.2);
    this.dir = new THREE.Vector3(...(o.sun?.dir ?? [8, 18, 6]));
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(1024, 1024);
    const range = o.sun?.range ?? 24, c = this.sun.shadow.camera;
    c.left = c.bottom = -range; c.right = c.top = range; c.near = 1; c.far = 90;
    this.sun.shadow.bias = -0.0006; this.sun.shadow.normalBias = 0.04;
    this.scene.add(this.sun, this.sun.target);
    this.lightAt(0, 0, 0);
  }
  get ok(): boolean { return this.r !== null; }
  /** Soft studio reflections for shiny things such as car paint. */
  reflections(): THREE.Texture | null {
    if (!this.r) return null;
    if (!studio) { const g = new THREE.PMREMGenerator(this.r), room = new RoomEnvironment(); studio = g.fromScene(room, 0.04).texture; g.dispose(); }
    return studio;
  }
  /** Keeps the shadow area around the action. */
  lightAt(x: number, y: number, z: number): void {
    this.sun.target.position.set(x, y, z);
    this.sun.position.copy(this.sun.target.position).addScaledVector(this.dir, 1.8);
  }
  draw(ctx: CanvasRenderingContext2D): void {
    const r = this.r, { width: w, height: h, canvas } = this.game;
    if (!r) {
      ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.font = '600 20px system-ui, sans-serif';
      ctx.fillText('This game needs WebGL (3D graphics).', w / 2, h / 2);
      return;
    }
    // Phones with very dense screens render the 3D layer at a lower resolution to stay smooth.
    const k = Math.min(1, 1600 / Math.max(canvas.width, canvas.height));
    const pw = Math.max(1, Math.round(canvas.width * k)), ph = Math.max(1, Math.round(canvas.height * k));
    if (r.domElement.width !== pw || r.domElement.height !== ph) r.setSize(pw, ph, false);
    const aspect = pw / ph;
    if (this.camera.aspect !== aspect) { this.camera.aspect = aspect; this.camera.updateProjectionMatrix(); }
    r.render(this.scene, this.camera);
    ctx.drawImage(r.domElement, 0, 0, w, h);
  }
  /** World position to game (2D) coordinates, for labels over 3D things. */
  project(x: number, y: number, z: number): { x: number; y: number; visible: boolean } {
    const v = new THREE.Vector3(x, y, z).project(this.camera);
    return { x: (v.x + 1) / 2 * this.game.width, y: (1 - v.y) / 2 * this.game.height, visible: v.z < 1 };
  }
}

export function gradient([top, bottom]: [string, string]): THREE.Texture {
  const c = document.createElement('canvas'); c.width = 4; c.height = 256;
  const x = c.getContext('2d')!, g = x.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, top); g.addColorStop(1, bottom); x.fillStyle = g; x.fillRect(0, 0, 4, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const mats = new Map<string, THREE.Material>();
/** Shared flat-shaded materials, cached by colour. */
export function mat(color: Col, o: { glow?: number; alpha?: number; smooth?: boolean } = {}): THREE.Material {
  const key = `${color}|${o.glow ?? 0}|${o.alpha ?? 1}|${o.smooth ? 1 : 0}`;
  let m = mats.get(key);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color, roughness: 0.75, metalness: 0.02, flatShading: !o.smooth, emissive: o.glow ? color : 0, emissiveIntensity: o.glow ?? 0, transparent: (o.alpha ?? 1) < 1, opacity: o.alpha ?? 1 });
    mats.set(key, m);
  }
  return m;
}
const geos = new Map<string, THREE.BufferGeometry>();
function geo(key: string, make: () => THREE.BufferGeometry): THREE.BufferGeometry {
  let g = geos.get(key);
  if (!g) { g = make(); geos.set(key, g); }
  return g;
}
type P3 = [number, number, number];
function finish(g: THREE.BufferGeometry, m: Col | THREE.Material, at: P3): THREE.Mesh {
  const k = new THREE.Mesh(g, m instanceof THREE.Material ? m : mat(m));
  k.position.set(...at); k.castShadow = true; k.receiveShadow = true;
  return k;
}
/** Box with softly bevelled edges (r > 0), which reads much better than razor-sharp cubes. */
export function box(w: number, h: number, d: number, m: Col | THREE.Material, at: P3 = [0, 0, 0], r = 0): THREE.Mesh {
  if (r <= 0) return finish(geo(`b${w},${h},${d}`, () => new THREE.BoxGeometry(w, h, d)), m, at);
  return finish(geo(`rb${w},${h},${d},${r}`, () => {
    const s = new THREE.Shape(), x = w / 2 - r, y = d / 2 - r, q = Math.min(r, h / 2 - 0.001);
    s.moveTo(-x, -y - r); s.lineTo(x, -y - r); s.quadraticCurveTo(x + r, -y - r, x + r, -y); s.lineTo(x + r, y); s.quadraticCurveTo(x + r, y + r, x, y + r);
    s.lineTo(-x, y + r); s.quadraticCurveTo(-x - r, y + r, -x - r, y); s.lineTo(-x - r, -y); s.quadraticCurveTo(-x - r, -y - r, -x, -y - r);
    const g = new THREE.ExtrudeGeometry(s, { depth: h - q * 2, bevelEnabled: true, bevelThickness: q, bevelSize: q, bevelOffset: -q, bevelSegments: 2, curveSegments: 3 });
    g.translate(0, 0, -(h - q * 2) / 2); g.rotateX(-Math.PI / 2);
    return g;
  }), m, at);
}
export function cyl(rt: number, rb: number, h: number, m: Col | THREE.Material, at: P3 = [0, 0, 0], seg = 12): THREE.Mesh {
  return finish(geo(`c${rt},${rb},${h},${seg}`, () => new THREE.CylinderGeometry(rt, rb, h, seg)), m, at);
}
export function ball(r: number, m: Col | THREE.Material, at: P3 = [0, 0, 0], detail = 2): THREE.Mesh {
  return finish(geo(`s${r},${detail}`, () => new THREE.IcosahedronGeometry(r, detail)), m, at);
}
export function torus(r: number, tube: number, m: Col | THREE.Material, at: P3 = [0, 0, 0]): THREE.Mesh {
  return finish(geo(`t${r},${tube}`, () => new THREE.TorusGeometry(r, tube, 8, 20)), m, at);
}
export function group(...parts: THREE.Object3D[]): THREE.Group { const g = new THREE.Group(); if (parts.length) g.add(...parts); return g; }

/** Cheap burst / trail particles: one instanced mesh, oldest particle recycled first. */
export class Particles {
  readonly mesh: THREE.InstancedMesh;
  private readonly p: { x: number; y: number; z: number; vx: number; vy: number; vz: number; t: number; life: number; size: number; g: number }[] = [];
  private next = 0;
  private readonly o = new THREE.Object3D();
  private readonly c = new THREE.Color();
  constructor(scene: THREE.Scene, private readonly n = 160, glow = false, round = false) {
    this.mesh = new THREE.InstancedMesh(round ? new THREE.IcosahedronGeometry(0.6, 1) : new THREE.BoxGeometry(1, 1, 1), glow ? new THREE.MeshBasicMaterial() : new THREE.MeshLambertMaterial(round ? { transparent: true, opacity: 0.6, depthWrite: false } : {}), n);
    this.mesh.frustumCulled = false;
    this.o.scale.setScalar(0); this.o.updateMatrix();
    for (let i = 0; i < n; i++) { this.p.push({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, t: 9, life: 1, size: 0, g: 0 }); this.mesh.setMatrixAt(i, this.o.matrix); this.mesh.setColorAt(i, this.c); }
    scene.add(this.mesh);
  }
  emit(x: number, y: number, z: number, color: Col, o: { v?: P3; spread?: number; life?: number; size?: number; gravity?: number } = {}): void {
    const s = o.spread ?? 2, r = () => (Math.random() - 0.5) * s, v = o.v ?? [0, 2, 0];
    Object.assign(this.p[this.next]!, { x, y, z, vx: v[0] + r(), vy: v[1] + r(), vz: v[2] + r(), t: 0, life: o.life ?? 0.6, size: o.size ?? 0.2, g: o.gravity ?? 9 });
    this.mesh.setColorAt(this.next, this.c.set(color));
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
    this.next = (this.next + 1) % this.n;
  }
  burst(n: number, x: number, y: number, z: number, colors: Col[], o: Parameters<Particles['emit']>[4] = {}): void {
    for (let i = 0; i < n; i++) this.emit(x, y, z, colors[i % colors.length]!, { spread: 7, ...o });
  }
  update(dt: number): void {
    this.p.forEach((q, i) => {
      if (q.t > q.life && q.size === 0) return;
      q.t += dt; q.vy -= q.g * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt;
      const k = Math.max(0, 1 - q.t / q.life) * q.size;
      if (k === 0) q.size = 0;
      this.o.position.set(q.x, q.y, q.z); this.o.rotation.set(q.t * 5, q.t * 4, 0); this.o.scale.setScalar(k); this.o.updateMatrix();
      this.mesh.setMatrixAt(i, this.o.matrix);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
