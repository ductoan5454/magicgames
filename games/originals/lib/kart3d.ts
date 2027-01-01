import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createRng } from '@magic-games/game-engine';
import { THREE, ball, box, cyl, group, mat, torus, type Col, type Particles, type Stage } from './stage3d';
import { at, locate, type Kart, type Pickup, type Race, type Track } from './kart';

type G = THREE.Group;
/** Merges a hand-built group into one mesh for lit parts and one for glowing parts, colours baked into the vertices. */
export function bake(g: THREE.Object3D): { solid: THREE.BufferGeometry | null; glow: THREE.BufferGeometry | null } {
  const parts: [THREE.BufferGeometry[], THREE.BufferGeometry[]] = [[], []];
  g.updateMatrixWorld(true);
  g.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const m = o.material as THREE.MeshStandardMaterial, q = (o.geometry as THREE.BufferGeometry), src = q.index ? q.toNonIndexed() : q.clone();
    for (const n of Object.keys(src.attributes)) if (n !== 'position' && n !== 'normal') src.deleteAttribute(n);
    src.applyMatrix4(o.matrixWorld);
    const n = src.attributes.position!.count, c = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) m.color.toArray(c, i * 3);
    src.setAttribute('color', new THREE.BufferAttribute(c, 3));
    parts[m.emissiveIntensity > 0 && m.emissive.getHex() ? 1 : 0].push(src);
  });
  return { solid: parts[0].length ? mergeGeometries(parts[0]) : null, glow: parts[1].length ? mergeGeometries(parts[1]) : null };
}
const flat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, flatShading: true });
const glowMat = new THREE.MeshBasicMaterial({ vertexColors: true });
let paint: THREE.MeshStandardMaterial | null = null;

// ---------------------------------------------------------------- karts
export interface Look { style: 'dart' | 'bug' | 'retro' | 'beast' | 'donut' | 'berry' | 'burger' | 'melon' | 'pop' | 'toast'; body: Col; trim: Col; fur: Col; ears: 'cat' | 'bunny' | 'bear' | 'fox' | 'frog' | 'horn' }

function driver(l: Look): G {
  const g = group(), skin = '#FFE4C7';
  g.add(cyl(0.3, 0.42, 0.62, l.trim, [0, 0.3, 0], 12), ball(0.5, l.fur, [0, 1, 0], 3), box(0.72, 0.3, 0.3, '#0F172A', [0, 1.02, 0.34], 0.12), box(0.5, 0.06, 0.05, '#7DD3FC', [0.02, 1.09, 0.5]), box(0.8, 0.09, 0.86, l.body, [0, 1.32, 0], 0.04));
  for (const s of [-1, 1]) {
    const arm = cyl(0.1, 0.1, 0.6, l.trim, [s * 0.36, 0.42, 0.28], 8); arm.rotation.x = 1.15; g.add(arm, ball(0.12, skin, [s * 0.3, 0.34, 0.58], 1));
    if (l.ears === 'cat' || l.ears === 'fox') { const h = l.ears === 'fox' ? 0.5 : 0.36, e = cyl(0, 0.2, h, l.fur, [s * 0.28, 1.52, 0], 4), i = cyl(0, 0.11, h * 0.7, '#FBCFE8', [s * 0.28, 1.5, 0.08], 4); e.rotation.z = i.rotation.z = -s * 0.25; g.add(e, i); } else if (l.ears === 'bunny') { const e = cyl(0.1, 0.13, 0.75, l.fur, [s * 0.2, 1.72, -0.08], 8), i = cyl(0.05, 0.07, 0.6, '#FBCFE8', [s * 0.2, 1.72, 0.02], 8); e.rotation.x = i.rotation.x = -0.25; g.add(e, i); } else if (l.ears === 'bear') g.add(ball(0.17, l.fur, [s * 0.36, 1.42, 0], 2), ball(0.09, '#FDE68A', [s * 0.36, 1.43, 0.12], 1));
    else if (l.ears === 'frog') g.add(ball(0.19, l.fur, [s * 0.27, 1.46, 0.12], 2), ball(0.1, '#FFFFFF', [s * 0.27, 1.5, 0.24], 2), ball(0.05, '#0F172A', [s * 0.27, 1.5, 0.33], 1));
    else { const e = cyl(0.02, 0.11, 0.42, '#FDE047', [s * 0.24, 1.5, 0], 7); e.rotation.z = -s * 0.35; g.add(e); }
  }
  const scarf = box(0.26, 0.05, 0.7, l.body, [0.1, 0.72, -0.55], 0.02); scarf.rotation.x = 0.25; g.add(scarf);
  g.position.set(0, 0.42, -0.25); g.scale.setScalar(0.94);
  return g;
}
function shell(l: Look): G {
  const g = group(), dark = '#1E293B', steel = '#CBD5E1', lamp = mat('#FEF9C3', { glow: 1 }), tail = mat('#F43F5E', { glow: 1 });
  const nose = (w: number, y: number, z: number, len: number, c: Col, tilt = 0.12) => { const n = box(w, 0.3, len, c, [0, y, z], 0.13); n.rotation.x = tilt; g.add(n); };
  g.add(box(1.24, 0.16, 2.3, dark, [0, 0.3, 0], 0.06));
  for (const s of [-1, 1]) g.add(cyl(0.12, 0.15, 0.5, steel, [s * 0.36, 0.52, -1.28], 10)), g.children.at(-1)!.rotation.x = Math.PI / 2 - 0.2;
  const wheelRing = torus(0.2, 0.035, dark, [0, 0.98, 0.42]); wheelRing.rotation.x = -0.5; g.add(wheelRing);
  const lamps = (x: number, y: number, z: number, r = 0.13) => { for (const s of [-1, 1]) g.add(ball(r, lamp, [s * x, y, z], 1)); };
  switch (l.style) {
    case 'dart':
      nose(0.7, 0.55, 1.05, 1.5, l.body); nose(1.5, 0.36, 1.6, 0.42, l.trim, 0); for (const s of [-1, 1]) g.add(box(0.36, 0.42, 1.5, l.body, [s * 0.66, 0.52, -0.25], 0.12), box(0.38, 0.07, 1.1, l.trim, [s * 0.66, 0.75, -0.25], 0.03), box(0.08, 0.5, 0.4, dark, [s * 0.5, 0.95, -1.15]));
      g.add(box(1.7, 0.09, 0.5, l.trim, [0, 1.24, -1.2], 0.04), box(0.16, 0.03, 1.3, l.trim, [0, 0.73, 1.05])); lamps(0.28, 0.5, 1.72, 0.1); g.add(box(1.1, 0.1, 0.06, tail, [0, 0.62, -1.2])); break;
    case 'bug':
      g.add(ball(0.72, l.body, [0, 0.42, 0.85], 3), ball(0.62, l.body, [0, 0.46, -0.85], 3)); g.children.at(-2)!.scale.set(1, 0.72, 1.05); g.add(box(1.4, 0.34, 1.7, l.body, [0, 0.46, 0], 0.15), box(0.2, 0.04, 1, l.trim, [0, 0.93, 0.85], 0.02)); lamps(0.42, 0.66, 1.4, 0.17);
      for (const s of [-1, 1]) g.add(ball(0.12, tail, [s * 0.4, 0.62, -1.36], 1), ball(0.16, l.trim, [s * 0.5, 0.66, 0.62], 1)); break;
    case 'retro':
      g.add(cyl(0.34, 0.5, 1.7, l.body, [0, 0.56, 0.85], 14)); g.children.at(-1)!.rotation.x = Math.PI / 2; g.add(cyl(0.36, 0.36, 0.08, l.trim, [0, 0.56, 1.7], 14)); g.children.at(-1)!.rotation.x = Math.PI / 2; g.add(box(1.16, 0.46, 1.4, l.body, [0, 0.54, -0.5], 0.18), box(0.24, 0.03, 1.4, l.trim, [0, 1.0, 0.6], 0.01), ball(0.42, l.trim, [0, 0.72, -1.15], 2)); lamps(0.5, 0.74, 1.3, 0.15); g.add(box(0.5, 0.1, 0.06, tail, [0, 0.45, -1.36])); break;
    case 'beast':
      g.add(box(1.5, 0.5, 2.3, l.body, [0, 0.58, 0.05], 0.16), box(1.1, 0.22, 0.8, l.trim, [0, 0.92, 0.85], 0.08), box(1.66, 0.24, 0.24, dark, [0, 0.46, 1.36], 0.06)); for (const s of [-1, 1]) { g.add(cyl(0.05, 0.05, 1.1, steel, [s * 0.62, 1.3, -0.95], 8), cyl(0.1, 0.1, 0.8, steel, [s * 0.86, 0.95, -0.75], 8)); } g.add(box(1.36, 0.1, 0.12, steel, [0, 1.84, -0.95], 0.03)); lamps(0.5, 1.94, -0.92, 0.13); g.add(box(1.1, 0.12, 0.06, tail, [0, 0.72, -1.14])); break;
    case 'donut': {
      const t = torus(0.86, 0.36, l.body, [0, 0.5, 0]); t.rotation.x = Math.PI / 2; t.scale.set(1, 1.3, 1); const ice = torus(0.86, 0.3, l.trim, [0, 0.66, 0]); ice.rotation.x = Math.PI / 2; ice.scale.set(1, 1.3, 1); g.add(t, ice);
      ['#F43F5E', '#38BDF8', '#FDE047', '#4ADE80'].forEach((c, i) => { for (let j = 0; j < 5; j++) { const a = (i + j * 4) / 20 * Math.PI * 2, r = 0.78 + (j % 2) * 0.16, s = box(0.07, 0.07, 0.2, c, [Math.cos(a) * r, 0.95, Math.sin(a) * r * 1.3]); s.rotation.y = a * 3; g.add(s); } }); lamps(0.3, 0.56, 1.46); break; }
    case 'berry': {
      const b = ball(0.86, l.body, [0, 0.5, 0.25], 3); b.scale.set(0.95, 0.66, 1.5); g.add(b); for (let i = 0; i < 16; i++) { const a = i * 2.4, z = -0.5 + (i % 6) * 0.32; g.add(ball(0.05, '#FDE68A', [Math.sin(a) * 0.74, 0.62 + Math.abs(Math.cos(a)) * 0.22, z + 0.3], 0)); }
      for (let i = 0; i < 6; i++) { const a = i / 6 * 6.28, f = box(0.24, 0.06, 0.6, l.trim, [Math.sin(a) * 0.36, 0.72 + Math.cos(a) * 0.36, -1.05], 0.03); f.rotation.z = -a; g.add(f); } lamps(0.36, 0.6, 1.38); break; }
    case 'burger':
      g.add(box(1.6, 0.3, 2.4, l.body, [0, 0.36, 0], 0.15), box(1.74, 0.12, 2.5, '#4ADE80', [0, 0.57, 0], 0.05), box(1.6, 0.18, 2.36, '#7C2D12', [0, 0.7, 0], 0.08), box(1.7, 0.06, 2.44, l.trim, [0, 0.82, 0], 0.02)); { const bun = ball(0.74, l.body, [0, 0.78, 0.85], 3); bun.scale.set(1.02, 0.52, 0.7); g.add(bun); for (let i = 0; i < 9; i++) g.add(ball(0.05, '#FEF3C7', [((i * 5) % 9 - 4) * 0.12, 1.1, 0.6 + (i % 3) * 0.2], 0)); } lamps(0.44, 0.7, 1.26); break;
    case 'melon': {
      const b = cyl(0.86, 0.86, 1.5, l.body, [0, 0.72, 0], 18); b.rotation.z = Math.PI / 2; b.scale.set(0.55, 1, 1.45); const r = cyl(0.76, 0.76, 1.54, l.trim, [0, 0.72, 0], 18); r.rotation.z = Math.PI / 2; r.scale.set(0.5, 1, 1.4); g.add(b, r); for (let i = 0; i < 10; i++) for (const s of [-1, 1]) g.add(ball(0.05, '#1E293B', [s * 0.77, 0.62 + (i % 3) * 0.13, -0.8 + i * 0.18], 0)); lamps(0.4, 0.66, 1.24); break; }
    case 'pop':
      g.add(box(1.24, 0.6, 2.5, l.body, [0, 0.58, 0.1], 0.28), box(1.28, 0.24, 1.0, l.trim, [0, 0.72, 0.88], 0.1), box(0.28, 0.14, 0.9, '#D6A56B', [0, 0.5, -1.4], 0.06), box(0.14, 0.05, 1.7, '#FFFFFF', [0.34, 0.9, 0.3], 0.02)); lamps(0.36, 0.6, 1.36); break;
    default:
      g.add(box(1.5, 0.34, 2.2, '#B45309', [0, 0.46, 0], 0.15), box(1.36, 0.2, 2.05, l.body, [0, 0.68, 0], 0.09), box(0.62, 0.12, 0.62, l.trim, [0, 0.84, 0.78], 0.05), box(1.3, 0.9, 0.22, l.body, [0, 1.0, -1.05], 0.1)); lamps(0.42, 0.62, 1.12);
  }
  return g;
}

/** One kart on screen: body, driver, wheels, flames and bubble, posed from the simulation. */
export class KartView {
  readonly root = group();
  private readonly body = group();
  private readonly wheels: THREE.Group[] = [];
  private readonly flames: THREE.Mesh[] = [];
  private readonly bubble: THREE.Mesh;
  private roll = 0;
  private squash = 0;
  private smoke = 0;
  constructor(stage: Stage, look: Look) {
    paint ??= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.32, metalness: 0.08, envMap: stage.reflections(), envMapIntensity: 0.75 });
    const all = group(shell(look), driver(look)), b = bake(all);
    if (b.solid) { const m = new THREE.Mesh(b.solid, paint); m.castShadow = true; this.body.add(m); }
    if (b.glow) this.body.add(new THREE.Mesh(b.glow, glowMat));
    const tyre = bake((() => { const w = cyl(0.36, 0.36, 0.34, '#1F2937', [0, 0, 0], 16), h = cyl(0.2, 0.2, 0.37, look.trim, [0, 0, 0], 8), c = box(0.38, 0.08, 0.34, '#F8FAFC'); w.rotation.z = h.rotation.z = Math.PI / 2; return group(w, h, c); })()).solid!;
    for (const [x, z] of [[-0.78, 0.95], [0.78, 0.95], [-0.8, -0.85], [0.8, -0.85]] as const) { const m = new THREE.Mesh(tyre, paint), w = group(m); m.castShadow = true; w.position.set(x, 0.36, z); this.wheels.push(w); this.root.add(w); }
    for (const s of [-1, 1]) { const f = new THREE.Mesh(new THREE.ConeGeometry(0.2, 1.5, 10, 1, true).rotateX(-Math.PI / 2).translate(0, 0, -0.75), new THREE.MeshBasicMaterial({ color: '#38BDF8', transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); f.position.set(s * 0.36, 0.56, -1.45); f.visible = false; this.flames.push(f); this.body.add(f); }
    this.bubble = new THREE.Mesh(new THREE.SphereGeometry(1.9, 24, 16), new THREE.MeshStandardMaterial({ color: '#A5F3FC', transparent: true, opacity: 0.28, roughness: 0.05, envMap: stage.reflections(), envMapIntensity: 1.6, depthWrite: false }));
    this.bubble.position.y = 0.9; this.bubble.visible = false;
    this.root.add(this.body, this.bubble); stage.scene.add(this.root);
  }
  update(k: Kart, tr: Track, dt: number, clock: number, fx: Particles, spark: Particles): void {
    const ahead = at(tr, k.s + 2).y, behind = at(tr, k.s - 2).y, along = Math.cos(k.h - tr.pts[k.seg]!.h), slip = Math.atan2(Math.sin(k.h - k.m), Math.cos(k.h - k.m));
    this.root.position.set(k.x, k.y, k.z);
    this.root.rotation.set(0, k.h + (k.spin > 0 ? k.spin * 11.4 : 0), 0);
    this.root.rotation.order = 'YXZ'; this.root.rotation.x = k.air ? -k.vy * 0.02 : -Math.atan2(ahead - behind, 4) * along;
    this.roll += ((k.drift ? -k.drift * 0.13 : k.steer * 0.05) - this.roll) * Math.min(1, dt * 9);
    this.squash = Math.max(0, this.squash - dt * 4);
    this.body.rotation.set(k.nitro > 0 ? -0.07 : 0, 0, this.roll);
    this.body.position.y = Math.sin(clock * 31 + k.id) * 0.012 * Math.min(1, k.v / 15) + Math.abs(this.roll) * 0.4; this.body.scale.set(1 + this.squash * 0.12, 1 - this.squash * 0.2, 1);
    this.wheels.forEach((w, i) => { w.rotation.y = i < 2 ? -k.steer * 0.4 - slip * 0.5 : 0; w.children[0]!.rotation.x += k.v * dt / 0.36; });
    const boost = k.nitro > 0 ? 1 : k.mini > 0 ? 0.55 : 0;
    for (const f of this.flames) { f.visible = boost > 0; f.scale.set(1 + boost * 0.5, 1 + boost * 0.5, boost * (0.8 + Math.random() * 0.45)); (f.material as THREE.MeshBasicMaterial).color.set(k.nitro > 0 ? '#38BDF8' : '#FB923C'); }
    this.bubble.visible = k.shield > 0; if (k.shield > 0) { this.bubble.scale.setScalar(1 + Math.sin(clock * 6) * 0.03); if (k.shield < 1.5) this.bubble.visible = Math.sin(clock * 24) > -0.3; }
    this.smoke += dt;
    if (this.smoke > 0.022 && !k.air) {
      this.smoke = 0;
      const bx = k.x - Math.sin(k.h) * 0.95, bz = k.z - Math.cos(k.h) * 0.95;
      if (k.drift || k.spin > 0) for (const s of [-1, 1]) {
        const x = bx + Math.cos(k.h) * s * 0.8, z = bz - Math.sin(k.h) * s * 0.8;
        fx.emit(x, k.y + 0.25, z, '#F1F5F9', { v: [0, 1.4, 0], spread: 1.5, gravity: -1, size: 0.42, life: 0.42 });
        if (k.driftT > 0.5) spark.emit(x, k.y + 0.2, z, k.charge > 0.9 ? '#F0ABFC' : k.charge > 0.45 ? '#FDBA74' : '#7DD3FC', { v: [-Math.sin(k.m) * 4, 3, -Math.cos(k.m) * 4], spread: 4, size: 0.17, life: 0.35, gravity: 14 });
      } else if (k.off && k.v > 8) fx.emit(bx, k.y + 0.2, bz, '#D6C08D', { v: [0, 2, 0], spread: 2.5, size: 0.35, life: 0.45, gravity: 4 });
      if (k.nitro > 0) spark.emit(bx, k.y + 0.6, bz, Math.random() < 0.5 ? '#7DD3FC' : '#E0F2FE', { v: [-Math.sin(k.h) * 9, 1, -Math.cos(k.h) * 9], spread: 2, size: 0.24, life: 0.3, gravity: 0 });
    }
  }
  land(): void { this.squash = 1; }
}

// ---------------------------------------------------------------- scenery
export type PropKind = 'karst' | 'palm' | 'pine' | 'tree' | 'rock' | 'mesa' | 'cactus' | 'house' | 'tower' | 'lanterns' | 'junk' | 'hut' | 'lolly' | 'cane' | 'drop' | 'cupcake' | 'cone' | 'donut' | 'soda' | 'fries' | 'burger' | 'neon' | 'wafer';
const pickOf = <T>(a: readonly T[], i: number): T => a[i % a.length]!;
/** Low-poly models, two or three colour variants each. */
function prop(kind: PropKind, v: number): G {
  const g = group();
  switch (kind) {
    case 'karst': {
      const c = pickOf(['#7C8796', '#8B93A1', '#6F7D86'], v), h = 26 + v * 7;
      g.add(cyl(3.2, 8.5, h, c, [0, h / 2 - 3, 0], 7), cyl(2, 6.5, h * 0.7, c, [6, h * 0.35 - 3, 2.5], 6), cyl(2.4, 5, h * 0.5, c, [-6, h * 0.25 - 3, -2], 6));
      for (const [x, y, z, r] of [[0, h - 3.4, 0, 4.8], [2.6, h * 0.8, 2, 4], [-3, h * 0.62, 2.6, 3.4], [1, h * 0.55, -4, 3.6], [6, h * 0.7 - 2, 2.5, 3.8], [-6, h * 0.5 - 2, -2, 3.2], [3, h * 0.45, 5, 2.4]] as const) { const b = ball(r, pickOf(['#3F9B57', '#2F8A4C', '#55AE5B'], v + Math.round(x + 6)), [x, y, z], 1); b.scale.y = 0.62; g.add(b); } break; }
    case 'palm': { let x = 0; for (let i = 0; i < 5; i++) { x = i * i * 0.09; g.add(cyl(0.2, 0.27, 1.5, '#A16207', [x, 0.7 + i * 1.35, 0], 6)); } for (let i = 0; i < 7; i++) { const a = i / 7 * 6.28, l = group(box(0.7, 0.08, 2.1, '#22A35A', [0, 0, 1]), box(0.55, 0.08, 1.7, '#178A48', [0, -0.42, 2.6])); l.children[1]!.rotation.x = 0.5; l.rotation.y = a; l.rotation.x = 0.12; l.position.set(x, 7.1, 0); g.add(l); } g.add(ball(0.3, '#78350F', [x + 0.3, 6.8, 0.2], 1), ball(0.3, '#78350F', [x - 0.2, 6.8, -0.3], 1)); break; }
    case 'pine': g.add(cyl(0.3, 0.42, 2.4, '#6B4226', [0, 1.2, 0], 6)); for (let i = 0; i < 4; i++) g.add(cyl(0, 2.3 - i * 0.45, 2.6, pickOf(['#1F6F54', '#2A8060', '#195C49'], v), [0, 2.8 + i * 1.45, 0], 7)); break;
    case 'tree': { const c = pickOf(['#4CB963', '#F59EB8', '#F6B73C'], v); g.add(cyl(0.25, 0.4, 2.4, '#7C4A2D', [0, 1.2, 0], 6), ball(1.7, c, [0, 3.5, 0], 1), ball(1.2, c, [1.2, 2.9, 0.4], 1), ball(1.1, c, [-1.1, 3, -0.4], 1)); break; }
    case 'rock': { const c = pickOf(['#94A3B8', '#A8A29E', '#8A7F78'], v), a = ball(1.4, c, [0, 0.5, 0], 1), b = ball(0.8, c, [1.4, 0.3, 0.6], 1); a.scale.set(1.2, 0.8, 1); g.add(a, b); break; }
    case 'mesa': { const h = 13 + v * 7; ['#C2410C', '#EA7A3B', '#B4450F', '#F19A5B'].forEach((c, i) => g.add(cyl(6.4 - i * 0.7, 7.2 - i * 0.7, h / 4, c, [0, h * (i + 0.5) / 4 - 1, 0], 8))); g.add(cyl(2, 3, h * 0.5, '#D9622B', [8, h * 0.25 - 1, 2], 7)); break; }
    case 'cactus': g.add(cyl(0.42, 0.48, 3.6, '#3C9D5B', [0, 1.8, 0], 8), ball(0.42, '#3C9D5B', [0, 3.6, 0], 1)); for (const s of [-1, 1]) g.add(box(0.9, 0.4, 0.4, '#3C9D5B', [s * 0.7, 1.6 + s * 0.4, 0], 0.15), cyl(0.27, 0.27, 1.3, '#3C9D5B', [s * 1.1, 2.2 + s * 0.4, 0], 7)); g.add(ball(0.22, '#F472B6', [0, 4.05, 0], 1)); break;
    case 'house': {
      const w = pickOf(['#F2B84B', '#F7D08A', '#E58B4E'], v), h = 5 + v * 1.4, d = 6;
      g.add(box(7, h, d, w, [0, h / 2 - 0.5, 0]), box(7.3, 0.25, d + 0.3, '#FFF3D6', [0, h * 0.52, 0]));
      for (const s of [-1, 1]) { const r = box(8, 0.35, 4, '#A63D2A', [0, h + 0.7, s * 1.7]); r.rotation.x = s * 0.5; g.add(r); }
      for (const z of [-1, 1]) for (const x of [-2.2, 0, 2.2]) g.add(box(1.1, 1.4, 0.14, mat('#FFD27A', { glow: 1 }), [x, h * 0.75, z * (d / 2 + 0.03)]), box(1.1, x ? 1.3 : 2, 0.14, x ? mat('#FFC35C', { glow: 1 }) : '#6B3F1D', [x, x ? 1.6 : 1.1, z * (d / 2 + 0.03)]));
      for (const s of [-1, 1]) for (const z of [-1, 1]) g.add(ball(0.42, mat(pickOf(['#FF5A4F', '#FFB13B', '#FF77B7'], v + (s > 0 ? 1 : 0)), { glow: 1 }), [s * 2.8, h * 0.5 - 0.5, z * (d / 2 + 0.6)], 1)); break; }
    case 'tower': { const h = 24 + v * 13, c = pickOf(['#27306B', '#3A2A6E', '#1F4068'], v); g.add(box(8, h, 8, c, [0, h / 2 - 2, 0]), box(5, 3, 5, '#1B2250', [0, h - 0.5, 0]), box(8.3, 0.4, 8.3, mat(pickOf(['#22D3EE', '#F472B6', '#FDE047'], v), { glow: 1 }), [0, h - 2, 0])); for (let y = 3; y < h - 4; y += 3) for (let i = 0; i < 3; i++) if ((y * 7 + i * 5 + v) % 4) for (const [x, z, sx, sz] of [[i * 2.4 - 2.4, 4.03, 1.5, 0.1], [i * 2.4 - 2.4, -4.03, 1.5, 0.1], [4.03, i * 2.4 - 2.4, 0.1, 1.5], [-4.03, i * 2.4 - 2.4, 0.1, 1.5]] as const) g.add(box(sx, 1.3, sz, mat(pickOf(['#FDE68A', '#A5B4FC', '#FCD34D'], y + i), { glow: 1 }), [x, y, z])); break; }
    case 'lanterns': for (const s of [-1, 1]) g.add(cyl(0.1, 0.14, 6, '#5B3A29', [s * 4, 3, 0], 6)); for (let i = 0; i < 6; i++) { const x = -3.4 + i * 1.36, y = 5.6 - (1 - ((x / 3.6) ** 2)) * 0.9, l = ball(0.46, mat(pickOf(['#FF5A4F', '#FFC145', '#4ADEDE', '#FF77B7', '#A3E635'], i + v), { glow: 1 }), [x, y - 0.4, 0], 1); l.scale.y = 1.15; g.add(l, box(1.4, 0.04, 0.04, '#5B3A29', [x, y + 0.2, 0])); } break;
    case 'junk': { const hull = box(3, 1.4, 9, '#7C4A2D', [0, 0.6, 0], 0.5); g.add(hull, box(2.2, 1.4, 2.4, '#9A5B34', [0, 1.8, -2.8], 0.15)); for (const [z, s] of [[0.2, 1], [3, 0.72]] as const) { g.add(cyl(0.1, 0.12, 8 * s, '#5B3A29', [0, 4 * s + 1, z], 6)); for (let i = 0; i < 4; i++) { const f = box(0.12, 1.5 * s, (4.2 - i * 0.55) * s, pickOf(['#D9432F', '#E8622C', '#C93A4B'], v), [0.1, (2.2 + i * 1.55) * s + 0.6, z - 0.7 * s]); g.add(f); } } break; }
    case 'hut': g.add(box(4.6, 2.6, 4, '#C98A4B', [0, 2, 0], 0.08), cyl(0, 4.4, 2.8, '#D9B25F', [0, 4.6, 0], 4), box(1.1, 1.7, 0.14, '#5B3A29', [0, 1.6, 2.03])); g.children[1]!.rotation.y = Math.PI / 4; for (const x of [-1, 1]) for (const z of [-1, 1]) g.add(cyl(0.14, 0.14, 2, '#6B4226', [x * 2, 0, z * 1.7], 6)); break;
    case 'lolly': { const c = pickOf(['#FB5C8D', '#43C6F0', '#9B6BFF'], v), d = cyl(2, 2, 0.6, c, [0, 6, 0], 22), r = torus(1.35, 0.17, '#FFFFFF', [0, 6, 0.26]), r2 = torus(0.7, 0.16, '#FFFFFF', [0, 6, 0.28]); d.rotation.x = Math.PI / 2; r2.position.z = r.position.z = 0.24; const b = r.clone(), b2 = r2.clone(); b.position.z = b2.position.z = -0.24; g.add(cyl(0.16, 0.16, 4.6, '#FFF7ED', [0, 2, 0], 8), d, r, r2, b, b2); break; }
    case 'cane': { const c = pickOf(['#F43F5E', '#22C55E', '#F43F5E'], v); for (let i = 0; i < 8; i++) g.add(cyl(0.34, 0.34, 0.72, i % 2 ? '#FFFFFF' : c, [0, i * 0.72, 0], 10)); for (let i = 0; i < 7; i++) { const a = Math.PI - i / 6 * Math.PI * 1.1; const s = cyl(0.34, 0.34, 0.72, i % 2 ? '#FFFFFF' : c, [1.2 + Math.cos(a) * 1.2, 5.5 + Math.sin(a) * 1.2, 0], 10); s.rotation.z = a; g.add(s); } break; }
    case 'drop': { const c = pickOf(['#34D399', '#FBBF24', '#F472B6'], v), b = ball(1.7, c, [0, 0.5, 0], 2); b.scale.y = 1.15; g.add(b, cyl(1.7, 1.85, 0.9, c, [0, 0.1, 0], 16)); break; }
    case 'cupcake': { const c = pickOf(['#F9A8D4', '#A5F3FC', '#FDE68A'], v); g.add(cyl(2.6, 1.9, 2.6, '#C77B3B', [0, 1.2, 0], 14), cyl(2.62, 2.5, 0.3, '#A85F28', [0, 2.4, 0], 14)); for (let i = 0; i < 3; i++) g.add(ball(2.7 - i * 0.75, c, [0, 3.2 + i * 1.15, 0], 2)), g.children.at(-1)!.scale.y = 0.55; g.add(ball(0.55, '#EF4444', [0, 6.5, 0], 2)); break; }
    case 'cone': { const k = cyl(2, 0.2, 5, '#E0A458', [0, 2, 0], 12); g.add(k, ball(2.2, pickOf(['#FBCFE8', '#BBF7D0', '#FEF3C7'], v), [0, 5.2, 0], 2), ball(1.7, pickOf(['#A67C52', '#FDA4AF', '#C4B5FD'], v), [0, 7.4, 0], 2), ball(0.4, '#EF4444', [0, 9.1, 0], 1), box(0.35, 2.6, 0.35, '#8B5A2B', [1.2, 8.2, 0], 0.05)); g.children.at(-1)!.rotation.z = -0.4; break; }
    case 'donut': { const t = torus(2.6, 1.05, '#D79A5B', [0, 3, 0]), i = torus(2.6, 0.95, pickOf(['#FB7DB1', '#7C4A2D', '#7DD3FC'], v), [0, 3, 0.35]); g.add(t, i); for (let j = 0; j < 14; j++) { const a = j / 14 * 6.28; g.add(box(0.14, 0.14, 0.5, pickOf(['#FDE047', '#FFFFFF', '#4ADE80', '#F43F5E'], j), [Math.cos(a) * 2.6, 3 + Math.sin(a) * 2.6, 1.32])); g.children.at(-1)!.rotation.set(1.57, a * 2, 0); } break; }
    case 'soda': g.add(cyl(1.9, 1.4, 5.6, pickOf(['#EF4444', '#22D3EE', '#A855F7'], v), [0, 2.6, 0], 16), cyl(1.82, 1.62, 1.5, '#FFFFFF', [0, 3, 0], 16), cyl(2.05, 2.05, 0.35, '#F8FAFC', [0, 5.5, 0], 16), cyl(0.18, 0.18, 3.4, '#FDE047', [0.5, 7, 0], 8)); g.children[1]!.scale.set(1.03, 1, 1.03); g.children.at(-1)!.rotation.z = -0.22; break;
    case 'fries': g.add(box(3.4, 3.4, 1.8, '#EF4444', [0, 1.4, 0], 0.2), box(1.6, 1.2, 0.1, '#FDE047', [0, 1.5, 0.92], 0.04)); for (let i = 0; i < 11; i++) g.add(box(0.42, 3.4, 0.42, i % 2 ? '#FCD34D' : '#FBBF24', [-1.4 + i * 0.28, 3 + (i * 7 % 5) * 0.32, (i % 3 - 1) * 0.42])), g.children.at(-1)!.rotation.z = ((i * 3) % 5 - 2) * 0.05; break;
    case 'burger': g.add(cyl(3.2, 3, 1.1, '#E09A4A', [0, 0.4, 0], 18), cyl(3.5, 3.5, 0.35, '#65C54E', [0, 1.15, 0], 9), cyl(3.2, 3.2, 0.8, '#6B3A1E', [0, 1.7, 0], 18), box(5, 0.16, 5, '#FFC83D', [0, 2.2, 0]), cyl(3.25, 3.25, 0.4, '#EF4B3A', [0, 2.45, 0], 18)); { const b = ball(3.3, '#E8A552', [0, 2.6, 0], 2); b.scale.y = 0.62; g.add(b); for (let i = 0; i < 12; i++) { const a = i * 2.4, r = 0.4 + (i % 4) * 0.55; g.add(ball(0.13, '#FFF3D6', [Math.cos(a) * r, 2.6 + Math.sqrt(Math.max(0, 10.9 - r * r)) * 0.62, Math.sin(a) * r], 0)); } } break;
    case 'neon': { const c = mat(pickOf(['#FF4FA3', '#2DE2E6', '#FFD23F'], v), { glow: 1 }), c2 = mat(pickOf(['#2DE2E6', '#FFD23F', '#FF4FA3'], v), { glow: 1 }); g.add(cyl(0.22, 0.28, 8, '#334155', [0, 3.6, 0], 8), box(5, 3.2, 0.5, '#1E1B4B', [0, 8.4, 0], 0.15)); for (const z of [-0.3, 0.3]) { g.add(box(4.7, 0.16, 0.1, c, [0, 9.7, z]), box(4.7, 0.16, 0.1, c, [0, 7.1, z]), box(0.16, 2.7, 0.1, c, [-2.3, 8.4, z]), box(0.16, 2.7, 0.1, c, [2.3, 8.4, z])); if (v % 2) { const t = torus(0.75, 0.13, c2, [0, 8.4, z]); g.add(t); } else for (let i = 0; i < 3; i++) g.add(box(2.8 - i * 0.7, 0.18, 0.1, c2, [0, 7.8 + i * 0.55, z])); } break; }
    default: for (let i = 0; i < 4; i++) g.add(box(2.4, 0.5, 6, i % 2 ? '#FFF1D6' : '#D9A05B', [0, 0.1 + i * 0.5, 0])); g.add(ball(0.7, '#EF4444', [0, 2.6, 0.6], 2));
  }
  return g;
}

export interface Theme {
  sky: [string, string]; fog: { color: string; near: number; far: number };
  sun: { color: Col; intensity: number; dir: [number, number, number] }; ambient: { sky: Col; ground: Col; intensity: number };
  ground: [Col, Col]; road: string; line: string; curb: [string, string]; wall: [string, string]; glowWall?: Col;
  /** Height of the plain away from the road, hill size, and the water level if there is water. */
  land: { base: number; hills: number; water?: { y: number; color: Col } };
  props: { kind: PropKind; n: number; near: number; far: number; scale?: [number, number]; onWater?: boolean }[];
  sky3d?: { colors: Col[]; n: number }; stars?: boolean;
}

const tex = (w: number, h: number, draw: (x: CanvasRenderingContext2D) => void, rep: [number, number] = [1, 1]) => {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep); t.anisotropy = 8; return t;
};
/** A strip that follows the whole lap between two side offsets, each with its own height above the road. */
function ribbon(tr: Track, a: [number, number], b: [number, number], m: THREE.Material, every: number): THREE.Mesh {
  const n = tr.pts.length, pos: number[] = [], uv: number[] = [], idx: number[] = [], reps = Math.max(1, Math.round(tr.len / every));
  for (let i = 0; i <= n; i++) {
    const p = tr.pts[i % n]!, c = Math.cos(p.h), s = Math.sin(p.h);
    for (const [k, [lat, dy]] of [a, b].entries()) { pos.push(p.x + c * lat, p.y + dy, p.z - s * lat); uv.push(k, i / n * reps); }
    if (i < n) { const o = i * 2; idx.push(o, o + 2, o + 1, o + 1, o + 2, o + 3); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  const mesh = new THREE.Mesh(g, m); mesh.receiveShadow = true; return mesh;
}

/** Builds the road, terrain, scenery and pickups of a race into the stage's scene. */
export class World {
  private readonly drift: { m: THREE.Object3D; y: number; p: number }[] = [];
  private readonly picks: THREE.Object3D[] = [];
  private readonly skids: THREE.Mesh[] = [];
  private skidI = 0;
  private skidT = 0;
  private readonly scroll: THREE.Texture[] = [];
  constructor(stage: Stage, private readonly tr: Track, th: Theme, private readonly pickups: Pickup[]) {
    const { scene } = stage, rng = createRng([...tr.def.id].reduce((h, c) => h * 31 + c.charCodeAt(0), 7) >>> 0), half = tr.half, n = tr.pts.length;
    const std = (o: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial({ roughness: 0.9, side: THREE.DoubleSide, ...o });
    // Road, curbs, shoulders, barriers
    const roadTex = tex(256, 256, (x) => {
      x.fillStyle = th.road; x.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 1500; i++) { x.fillStyle = rng() < 0.5 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.07)'; x.fillRect(rng() * 256, rng() * 256, 2, 2 + rng() * 5); }
      x.fillStyle = th.line; x.fillRect(7, 0, 5, 256); x.fillRect(244, 0, 5, 256); x.globalAlpha = 0.75; x.fillRect(84, 0, 3, 120); x.fillRect(169, 0, 3, 120);
    });
    const stripes = (a: string, b: string) => tex(8, 64, (x) => { x.fillStyle = a; x.fillRect(0, 0, 8, 32); x.fillStyle = b; x.fillRect(0, 32, 8, 32); });
    scene.add(ribbon(tr, [half, 0.02], [-half, 0.02], std({ map: roadTex }), 14));
    const curb = std({ map: stripes(...th.curb) }), wallM = std({ map: stripes(...th.wall) }), sideM = std({ color: th.ground[1] });
    for (const s of [-1, 1]) {
      const o = (lat: number, y: number): [number, number] => [s * lat, y];
      scene.add(ribbon(tr, o(half + 0.9, 0.1), o(half, 0.03), curb, 4), ribbon(tr, o(tr.wall + 0.6, 0), o(half + 0.9, 0.06), std({ color: th.ground[0] }), 20));
      const w = ribbon(tr, o(tr.wall, 0), o(tr.wall, 0.95), wallM, 8); w.castShadow = true;
      scene.add(w, ribbon(tr, o(tr.wall + 0.4, 0.95), o(tr.wall, 0.95), th.glowWall ? new THREE.MeshBasicMaterial({ color: th.glowWall, side: THREE.DoubleSide }) : wallM, 8), ribbon(tr, o(tr.wall + 0.4, 0.95), o(tr.wall + 0.6, -3), sideM, 20));
    }
    scene.add(ribbon(tr, [tr.wall + 0.6, -1.4], [-tr.wall - 0.6, -1.4], sideM, 20));
    this.terrain(scene, th);
    // Start line and arch
    const check = tex(64, 16, (x) => { for (let i = 0; i < 16; i++) for (let j = 0; j < 4; j++) { x.fillStyle = (i + j) % 2 ? '#0F172A' : '#F8FAFC'; x.fillRect(i * 4, j * 4, 4, 4); } });
    const place = (m: THREE.Object3D, s: number, lat: number, dy: number) => { const p = at(tr, s, lat); m.position.set(p.x, p.y + dy, p.z); m.rotation.y = p.h; scene.add(m); return p; };
    const strip = new THREE.Mesh(new THREE.PlaneGeometry(half * 2, 4).rotateX(-Math.PI / 2), std({ map: check })); place(strip, 0, 0, 0.06);
    const arch = group(), w2 = tr.wall + 1;
    for (const s of [-1, 1]) for (let i = 0; i < 6; i++) arch.add(box(1.1, 1.25, 1.1, i % 2 ? '#F8FAFC' : th.curb[0], [s * w2, 0.6 + i * 1.25, 0], 0.08));
    const banner = new THREE.Mesh(new THREE.BoxGeometry(w2 * 2, 1.9, 0.5), new THREE.MeshBasicMaterial({ map: tex(1024, 96, (x) => {
      const g = x.createLinearGradient(0, 0, 1024, 0); g.addColorStop(0, th.curb[0]); g.addColorStop(0.5, '#7C3AED'); g.addColorStop(1, th.curb[0]); x.fillStyle = g; x.fillRect(0, 0, 1024, 96);
      for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) { x.fillStyle = (i + j) % 2 ? '#0F172A' : '#F8FAFC'; x.fillRect(i * 24, j * 24, 24, 24); x.fillRect(880 + i * 24, j * 24, 24, 24); }
      x.fillStyle = '#fff'; x.font = '900 60px system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('MAGIC GAMES', 512, 50);
    }) }));
    banner.position.y = 7.6; banner.castShadow = true; arch.add(banner); place(arch, 0, 0, 0);
    // Chevrons on the outside of sharp bends
    const chev = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, map: tex(64, 64, (x) => { x.fillStyle = '#111827'; x.fillRect(0, 0, 64, 64); x.strokeStyle = '#FDE047'; x.lineWidth = 13; x.beginPath(); x.moveTo(20, 8); x.lineTo(44, 32); x.lineTo(20, 56); x.stroke(); }) }), cg = new THREE.PlaneGeometry(1.9, 1.9);
    for (let i = 0; i < n; i += 5) { const p = tr.pts[i]!; if (Math.abs(p.k) < 0.026) continue; const s = -Math.sign(p.k), m = new THREE.Mesh(cg, chev), q = at(tr, i * tr.ds, s * (tr.wall + 0.5)); m.position.set(q.x, q.y + 2.1, q.z); m.rotation.y = p.h + Math.PI + s * 0.45; m.scale.x = s < 0 ? -1 : 1; scene.add(m); }
    // Pickups
    const padTex = tex(64, 64, (x) => { x.fillStyle = '#0E7490'; x.fillRect(0, 0, 64, 64); x.strokeStyle = '#A5F3FC'; x.lineWidth = 10; for (const y of [6, 38, 70]) { x.beginPath(); x.moveTo(8, y + 18); x.lineTo(32, y - 6); x.lineTo(56, y + 18); x.stroke(); } }, [1, 2]);
    this.scroll.push(padTex);
    const padM = new THREE.MeshBasicMaterial({ map: padTex }), coinM = bake((() => { const c = cyl(0.62, 0.62, 0.16, '#FBBF24', [0, 0, 0], 20), i = cyl(0.42, 0.42, 0.2, '#FDE68A', [0, 0, 0], 20); c.rotation.x = i.rotation.x = Math.PI / 2; return group(c, i); })()).solid!;
    const coinMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.25, metalness: 0.4, envMap: stage.reflections(), envMapIntensity: 1.2, emissive: '#7A4A00', emissiveIntensity: 0.5 });
    const gift = tex(64, 64, (x) => { const g = x.createLinearGradient(0, 0, 64, 64); g.addColorStop(0, '#F472B6'); g.addColorStop(0.5, '#A78BFA'); g.addColorStop(1, '#22D3EE'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); x.strokeStyle = 'rgba(255,255,255,0.9)'; x.lineWidth = 5; x.strokeRect(3, 3, 58, 58); x.fillStyle = '#fff'; x.font = '900 44px system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('?', 32, 35); }), giftM = new THREE.MeshBasicMaterial({ map: gift, transparent: true, opacity: 0.92 });
    for (const p of pickups) {
      let o: THREE.Object3D;
      if (p.kind === 'pad') { const f = 1.6, m = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 5).rotateX(-Math.PI / 2).rotateY(Math.PI), padM), a = at(tr, p.at + f).y - at(tr, p.at - f).y; m.rotation.order = 'YXZ'; m.rotation.set(-Math.atan2(a, 2 * f), p.h, 0); o = m; o.position.set(p.x, p.y + 0.1, p.z); } else if (p.kind === 'ramp') { const s = new THREE.Shape(); s.moveTo(-2.6, 0); s.lineTo(2, 1.15); s.lineTo(2, 0); s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: 6.4, bevelEnabled: false }).translate(0, 0, -3.2).rotateY(-Math.PI / 2); o = new THREE.Mesh(g, std({ map: tex(64, 64, (x) => { x.fillStyle = '#F97316'; x.fillRect(0, 0, 64, 64); x.fillStyle = '#FFF7ED'; for (let i = 0; i < 4; i++) x.fillRect(0, i * 16, 64, 7); }, [0.3, 0.3]) })); o.castShadow = true; o.position.set(p.x, p.y, p.z); o.rotation.y = p.h; } else if (p.kind === 'coin') { const m = new THREE.Mesh(coinM, coinMat); m.castShadow = true; o = m; o.position.set(p.x, p.y + 1.05, p.z); } else { o = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.7, 1.7), giftM); o.position.set(p.x, p.y + 1.4, p.z); }
      scene.add(o); this.picks.push(o);
    }
    this.scenery(scene, th, rng);
    const sk = mat('#0B1020', { alpha: 0.3 }), sg = new THREE.PlaneGeometry(0.3, 1.1).rotateX(-Math.PI / 2);
    for (let i = 0; i < 150; i++) { const m = new THREE.Mesh(sg, sk); m.visible = false; scene.add(m); this.skids.push(m); }
  }
  /** Ground that hugs the road and rolls away into hills, or under the water. */
  private terrain(scene: THREE.Scene, th: Theme): void {
    const tr = this.tr, xs = tr.pts.map((p) => p.x), zs = tr.pts.map((p) => p.z), pad = 190, cell = 7, x0 = Math.min(...xs) - pad, z0 = Math.min(...zs) - pad, nx = Math.ceil((Math.max(...xs) + pad - x0) / cell), nz = Math.ceil((Math.max(...zs) + pad - z0) / cell);
    const near = tr.wall + 7, reach = near + 46, pos: number[] = [], col: number[] = [], idx: number[] = [], a = new THREE.Color(th.ground[0]), b = new THREE.Color(th.ground[1]), c = new THREE.Color();
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
      const x = x0 + i * cell, z = z0 + j * cell; let d = Infinity, low = Infinity, y = 0;
      for (let q = 0; q < tr.pts.length; q += 2) { const p = tr.pts[q]!, e = Math.hypot(p.x - x, p.z - z); if (e < d) { d = e; y = p.y; } if (e < near + 3 && p.y < low) low = p.y; }
      const w = Math.sin(x * 0.021 + 1.3) * Math.cos(z * 0.024) + 0.5 * Math.sin(x * 0.05 + z * 0.043), far = th.land.base + (w * 0.5 + 0.35) * th.land.hills * Math.min(1, d / 110), t = Math.min(1, Math.max(0, (d - near) / (reach - near))), k = t * t * (3 - 2 * t);
      pos.push(x, (low < Infinity ? low - 0.9 : y - 0.9) * (1 - k) + far * k, z); c.copy(a).lerp(b, Math.min(1, Math.max(0, 0.5 + w * 0.45 + ((i * 7 + j * 13) % 5) * 0.03))); col.push(c.r, c.g, c.b);
      if (i < nx && j < nz) { const o = j * (nx + 1) + i; idx.push(o, o + nx + 1, o + 1, o + 1, o + nx + 1, o + nx + 2); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, flat); m.receiveShadow = true; scene.add(m);
    if (th.land.water) { const q = new THREE.Mesh(new THREE.PlaneGeometry(2400, 2400).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: th.land.water.color, roughness: 0.22, metalness: 0.15 })); q.position.set((x0 + nx * cell / 2), th.land.water.y, z0 + nz * cell / 2); scene.add(q); }
    this.height = (x, z) => { const i = Math.floor((x - x0) / cell), j = Math.floor((z - z0) / cell); return i < 0 || j < 0 || i >= nx || j >= nz ? th.land.base : pos[(j * (nx + 1) + i) * 3 + 1]!; };
  }
  private height: (x: number, z: number) => number = () => 0;
  private scenery(scene: THREE.Scene, th: Theme, rng: () => number): void {
    const tr = this.tr, o = new THREE.Object3D();
    for (const q of th.props) {
      const spots: THREE.Matrix4[][] = [[], [], []];
      for (let i = 0, tries = 0; i < q.n && tries < q.n * 12; tries++) {
        const s = rng() * tr.len, side = rng() < 0.5 ? -1 : 1, off = tr.wall + q.near + rng() * (q.far - q.near), p = at(tr, s, side * off), l = locate(tr, p.x, p.z);
        const away = Math.hypot(p.x - tr.pts[l.i]!.x, p.z - tr.pts[l.i]!.z);
        if (away < tr.wall + q.near - 0.5) continue;
        const water = th.land.water?.y, h = this.height(p.x, p.z);
        if (water !== undefined && !q.onWater && h < water) continue;
        if (water !== undefined && q.onWater && h > water - 0.5) continue;
        const [lo, hi] = q.scale ?? [0.8, 1.25], k = lo + rng() * (hi - lo);
        o.position.set(p.x, (q.onWater ? water! : h) - (q.kind === 'karst' ? 1 : 0.1), p.z); o.scale.setScalar(k);
        // Signs, houses and other things with a front face the road.
        o.rotation.y = ['house', 'lanterns', 'neon', 'donut', 'lolly', 'fries', 'hut'].includes(q.kind) ? p.h + side * -Math.PI / 2 : rng() * 6.28; o.updateMatrix(); spots[i % 3]!.push(o.matrix.clone()); i++;
      }
      spots.forEach((ms, v) => {
        if (!ms.length) return;
        const b = bake(prop(q.kind, v));
        for (const [g, m] of [[b.solid, flat], [b.glow, glowMat]] as const) if (g) { const im = new THREE.InstancedMesh(g, m, ms.length); ms.forEach((x, i) => im.setMatrixAt(i, x)); im.castShadow = m === flat; im.receiveShadow = m === flat; scene.add(im); }
      });
    }
    // Hot-air balloons, sky lanterns or sweets floating above
    if (th.sky3d) for (let i = 0; i < th.sky3d.n; i++) {
      const c = pickOf(th.sky3d.colors, i), s = rng() * tr.len, p = at(tr, s, (rng() < 0.5 ? -1 : 1) * (30 + rng() * 60)), y = 24 + rng() * 26, m = group();
      if (th.stars) { const l = ball(1.1, mat(c, { glow: 1 }), [0, 0, 0], 1); l.scale.y = 1.3; m.add(l); } else { const e = ball(3.6, c, [0, 0, 0], 2); e.scale.y = 1.12; m.add(e, torus(2.9, 0.45, '#FFFFFF', [0, -1.4, 0]), cyl(1.5, 0.7, 2, c, [0, -3.8, 0], 10), box(1.3, 1, 1.3, '#92400E', [0, -6, 0], 0.1)); m.children[1]!.rotation.x = Math.PI / 2; }
      const b = bake(m), h = group(); if (b.solid) h.add(new THREE.Mesh(b.solid, flat)); if (b.glow) h.add(new THREE.Mesh(b.glow, glowMat)); h.position.set(p.x, p.y + y, p.z); scene.add(h); this.drift.push({ m: h, y: p.y + y, p: rng() * 6 });
    }
    if (th.stars) { const v: number[] = []; for (let i = 0; i < 500; i++) { const a = rng() * 6.28, e = 0.08 + rng() * 1.2; v.push(150 + Math.cos(a) * Math.cos(e) * 480, Math.sin(e) * 480, Math.sin(a) * Math.cos(e) * 480); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); scene.add(new THREE.Points(g, new THREE.PointsMaterial({ color: '#E0E7FF', size: 2, sizeAttenuation: false, fog: false }))); }
  }
  update(r: Race | null, dt: number, clock: number): void {
    for (const t of this.scroll) t.offset.y = -(clock * 2) % 1;
    for (const d of this.drift) d.m.position.y = d.y + Math.sin(clock * 0.5 + d.p) * 2;
    this.pickups.forEach((p, i) => { const o = this.picks[i]!; if (p.kind === 'pad' || p.kind === 'ramp') return; o.visible = p.back <= 0; o.rotation.y = clock * (p.kind === 'coin' ? 3 : 1.4) + i; if (p.kind === 'box') { o.rotation.x = 0.5; o.position.y = p.y + 1.4 + Math.sin(clock * 2.4 + i) * 0.15; } });
    this.skidT += dt;
    if (r && this.skidT > 0.03) { this.skidT = 0; for (const k of r.karts) if ((k.drift || k.spin > 0) && !k.air && (k.id === 0 || Math.abs(k.dist - r.karts[0]!.dist) < 40)) for (const s of [-0.8, 0.8]) { const m = this.skids[this.skidI = (this.skidI + 1) % this.skids.length]!; m.visible = true; m.position.set(k.x - Math.sin(k.h) * 0.9 + Math.cos(k.h) * s, k.y + 0.055, k.z - Math.cos(k.h) * 0.9 - Math.sin(k.h) * s); m.rotation.y = k.m; } }
  }
}
