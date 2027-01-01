import { THREE, group, mat, Particles, type Stage } from '../../lib/stage3d';
import { beacon, flame, flicker, glowMat, propGeo, propMat, Puppet, type Prop } from './models';
import { gateAt, HEALER, land, LAST, zoneAt, ZONES, type Solo, type State } from '@magic-games/tro-bac';

const hash = (x: number, z: number) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); };
const noise = (x: number, z: number) => { const i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return (hash(i, j) * (1 - a) + hash(i + 1, j) * a) * (1 - b) + (hash(i, j + 1) * (1 - a) + hash(i + 1, j + 1) * a) * b; };
const height = (x: number, z: number, d = land(x, z)) => (d < 0.4 ? 0 : Math.min(3.6, (d - 0.4) * 0.75) * (0.45 + noise(x * 0.35, z * 0.35) * 0.9));

/** Ground colours of each clearing: two cold tones while the ash lies there, two warm ones once its fire burns; and the colour of its air. */
const ASH = ['#555B6B', '#8D95A8', '#4E6B3F', '#8FA65A'], LOOK: Record<number, string[]> = { 5: ['#2F5560', '#6FA3A8', '#2F7F78', '#9AD9B8'], 6: ['#2B2220', '#5C4338', '#6B4A2A', '#B98A4A'], 7: ['#2C2547', '#5E5190', '#4A3F7A', '#9A86D6'] };
const AIR = ['#4A4E5F', '#4A4E5F', '#4F4A52', '#454C62', '#54484A', '#33606A', '#4A2C22', '#3A2F5E'];
/** Ground, scenery, beacons, ash walls and falling ash. */
export class World {
  readonly fires: { fire: THREE.Group; light: THREE.PointLight; at: { x: number; z: number }; on: number; zone: number }[] = [];
  private readonly walls: { g: THREE.Group; zone: number; k: number }[] = [];
  private readonly ground: THREE.Mesh;
  private readonly tone: { c: THREE.BufferAttribute; pos: THREE.BufferAttribute; cold: Float32Array; warm: Float32Array };
  private readonly ash: THREE.Points;
  private readonly healer = new Puppet('healer');
  private painted = -1; private readonly air = new THREE.Color(); private camp: THREE.Group;
  readonly torch = new THREE.PointLight('#FFB070', 26, 15, 1.6);

  constructor(private readonly stage: Stage, s: State) {
    const { scene } = stage, near = (x: number, z: number) => ZONES.reduce((b, q, i) => (Math.hypot(x - q.x, z - q.z) - q.r < Math.hypot(x - ZONES[b]!.x, z - ZONES[b]!.z) - ZONES[b]!.r ? i : b), 0);
    // Ground: cliffs rise by themselves wherever the land is not walkable.
    const X0 = -76, X1 = 138, Z0 = -148, Z1 = 28, g = new THREE.PlaneGeometry(X1 - X0, Z1 - Z0, 196, 162).rotateX(-Math.PI / 2).translate((X0 + X1) / 2, 0, (Z0 + Z1) / 2), pos = g.getAttribute('position') as THREE.BufferAttribute;
    const n = pos.count, col = new THREE.BufferAttribute(new Float32Array(n * 3), 3), cold = new Float32Array(n * 3), warm = new Float32Array(n * 3), c = new THREE.Color(), t = new THREE.Color();
    for (let i = 0; i < n; i++) {
      const x = pos.getX(i), z = pos.getZ(i), d = land(x, z), k = noise(x * 0.5, z * 0.5) * 0.6 + noise(x * 1.7, z * 1.7) * 0.4;
      pos.setY(i, height(x, z, d));
      const tone = LOOK[near(x, z)] ?? ASH; c.set(tone[0]!).lerp(t.set(tone[1]!), k); if (d > 0.4) c.lerp(t.set('#3A3E4B'), Math.min(0.85, d * 0.3)); else if (d > -1.6) c.lerp(t.set('#434857'), 0.4);
      c.toArray(cold, i * 3);
      c.set(tone[2]!).lerp(t.set(tone[3]!), k); if (d > 0.4) c.lerp(t.set('#5C5346'), Math.min(0.85, d * 0.3));
      c.toArray(warm, i * 3);
    }
    g.setAttribute('color', col); g.computeVertexNormals();
    this.ground = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, flatShading: true })); this.ground.receiveShadow = true; scene.add(this.ground);
    this.tone = { c: col, pos, cold, warm };

    // Scenery, one instanced mesh per shape.
    const put = new Map<string, THREE.Matrix4[]>(), o = new THREE.Object3D();
    const add = (k: Prop, v: number, x: number, z: number, size: number, r = hash(x, z) * 6.283) => { o.position.set(x, height(x, z) - 0.05, z); o.rotation.set(0, r, 0); o.scale.setScalar(size); o.updateMatrix(); const key = `${k}|${v}`; put.set(key, [...(put.get(key) ?? []), o.matrix.clone()]); };
    for (const r of s.rocks) { const i = near(r.x, r.z), v = Math.floor(hash(r.x, r.z) * 4); if (i === 1) add(v < 2 ? 'rock' : 'tree', v, r.x, r.z, v < 2 ? r.r * 1.25 : 1); else if (i === 2) add('tree', v, r.x, r.z, 0.9 + r.r * 0.5); else if (i === 3) add(v < 2 ? 'pillar' : 'grave', v % 2, r.x, r.z, v < 2 ? 0.95 : 1.3); else if (i === 5) add('glass', v % 2, r.x, r.z, 0.7 + r.r * 0.3); else if (i === 6) add(v ? 'lava' : 'anvil', v % 2, r.x, r.z, v ? r.r * 1.2 : 1); else add(i === 7 ? 'star' : 'shard', v % 2, r.x, r.z, 1); }
    for (let i = 0; i < 3800; i++) {
      const x = X0 + hash(i, 1) * (X1 - X0), z = Z0 + hash(i, 2) * (Z1 - Z0), d = land(x, z), q = near(x, z), v = i % 4;
      if (d > 0.7 && d < 7 && hash(i, 3) < 0.6) add(q === 5 ? (v < 3 ? 'glass' : 'rock') : q === 6 ? 'lava' : q === 7 ? (v < 3 ? 'star' : 'rock') : q === 2 || v === 0 ? 'tree' : q === 4 && v < 2 ? 'shard' : 'rock', v % (q >= 4 ? 2 : 4), x, z, 0.8 + hash(i, 4) * 0.9);
      else if (d < -1.2 && hash(i, 3) < 0.2 && q) add(q === 3 && v < 2 ? 'grave' : 'crystal', v % 2, x, z, q === 3 && v < 2 ? 0.6 : 0.8 + hash(i, 5) * 0.6);
    }
    add('tent', 0, 6, -2.5, 1.1, -0.9); add('tent', 0, -4, 6.5, 1, 2.6); add('tent', 0, 6, 6.5, 0.9, -2.3);
    for (let i = 0; i < 22; i++) { const a = i / 22 * 6.283; if (Math.cos(a) < 0.9) add('fence', 0, Math.sin(a) * 11, -Math.cos(a) * 11 * -1 * -1, 1, -a); }
    for (const [key, list] of put) {
      const [k, v] = key.split('|') as [Prop, string], b = propGeo(k, +v);
      for (const [geo, m] of [[b.solid, propMat], [b.glow, glowMat]] as const) if (geo) { const im = new THREE.InstancedMesh(geo, m, list.length); list.forEach((q, i) => im.setMatrixAt(i, q)); im.castShadow = m === propMat; im.receiveShadow = m === propMat; im.frustumCulled = false; scene.add(im); }
    }
    // Camp fire, healer, beacons and the ash walls between zones.
    this.camp = flame(0.8); this.camp.position.y = 0.1; const cl = new THREE.PointLight('#FF9A4A', 40, 22, 1.5); cl.position.set(0, 2.4, 0); scene.add(this.camp, cl);
    for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283, m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.26, 0), mat('#6E7688')); m.position.set(Math.cos(a) * 0.95, 0.1, Math.sin(a) * 0.95); scene.add(m); }
    scene.add(this.healer.root);
    ZONES.forEach((q, i) => {
      if (i === LAST || !i) return;
      if (q.beacon) {
      const b = beacon(), light = new THREE.PointLight('#FFA860', 0, 34, 1.3); b.root.position.set(q.beacon.x, 0, q.beacon.z); light.position.set(q.beacon.x, 5, q.beacon.z); scene.add(b.root, light);
      this.fires.push({ fire: b.fire, light, at: q.beacon, on: s.lit >= i ? 1 : 0, zone: i });
      }
      const next = ZONES[i + 1]!, len = Math.hypot(next.x - q.x, next.z - q.z), d = gateAt(i) + 0.8, w = group();
      for (let k = 0; k < 9; k++) { const p = new THREE.Mesh(new THREE.IcosahedronGeometry(1.5 + (k % 3) * 0.35, 1), new THREE.MeshStandardMaterial({ color: k % 2 ? '#5D6373' : '#767D90', transparent: true, opacity: 0.8, roughness: 1, flatShading: true })); p.position.set((k % 5 - 2) * 1.7, 0.9 + Math.floor(k / 5) * 1.7, (k % 2) * 0.8); w.add(p); }
      w.position.set(q.x + (next.x - q.x) / len * d, 0, q.z + (next.z - q.z) / len * d); w.rotation.y = Math.atan2(next.x - q.x, next.z - q.z); w.visible = s.lit < i; scene.add(w); this.walls.push({ g: w, zone: i, k: s.lit < i ? 1 : 0 });
    });
    const dots = new Float32Array(700 * 3); for (let i = 0; i < dots.length; i++) dots[i] = Math.random() * 36;
    this.ash = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(dots, 3)), new THREE.PointsMaterial({ color: '#C9D1E0', size: 0.1, transparent: true, opacity: 0.65 })); this.ash.frustumCulled = false; scene.add(this.ash, this.torch);
    this.paint();
  }
  /** Colours come back to the land around every burning beacon. */
  private paint(): void {
    const { c, pos, cold, warm } = this.tone, a = c.array as Float32Array;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i); let k = Math.max(0, 0.75 - Math.hypot(x, z) / 15);
      for (const f of this.fires) if (f.on > 0) k = Math.max(k, Math.min(0.92, (f.on * 27 - Math.hypot(x - f.at.x, z - f.at.z)) * 0.12));
      for (let j = i * 3; j < i * 3 + 3; j++) a[j] = cold[j]! + (warm[j]! - cold[j]!) * k;
    }
    c.needsUpdate = true;
  }
  update(s: Solo, dt: number, clock: number, fx: Particles): void {
    const h = s.hero, fog = this.stage.scene.fog; let sum = 0; if (fog) fog.color.lerp(this.air.set(AIR[zoneAt(h)]!), Math.min(1, dt * 1.2));
    for (const f of this.fires) { const on = s.lit >= f.zone; f.on = on ? Math.min(1, f.on + dt * 0.45) : 0; sum += f.on; f.fire.visible = on || (s.waveLeft > 0 && s.lit + 1 === f.zone); if (f.fire.visible) flicker(f.fire, clock); f.light.intensity = f.on * (85 + Math.sin(clock * 11) * 8) + (!on && f.fire.visible ? 40 : 0); if (f.fire.visible && Math.random() < dt * 14) fx.emit(f.at.x, 3.4, f.at.z, '#FFB45A', { v: [0, 2.6, 0], spread: 1.2, life: 1.3, size: 0.12, gravity: -0.5 }); }
    if (Math.round(sum * 24) !== this.painted) { this.painted = Math.round(sum * 24); this.paint(); }
    for (const w of this.walls) { const open = s.lit >= w.zone; w.k = open ? Math.max(0, w.k - dt * 0.7) : 1; w.g.visible = w.k > 0; const veil = Math.max(0.22, Math.min(1, (Math.hypot(h.x - w.g.position.x, h.z - w.g.position.z) - 4) / 8)); /* thin when the hero stands behind it */ if (w.g.visible) w.g.children.forEach((p, i) => { p.position.y = 0.9 + Math.floor(i / 5) * 1.7 + Math.sin(clock * 1.3 + i) * 0.25 + (1 - w.k) * 3; p.rotation.y = clock * 0.3 + i; ((p as THREE.Mesh).material as THREE.Material).opacity = 0.8 * w.k * veil; }); }
    flicker(this.camp, clock); this.healer.pose(dt, { ...HEALER, a: 0.7, moving: false, speed: 0, swing: -1, clock });
    this.torch.position.set(h.x, 3.2, h.z); this.torch.intensity = 13 + Math.sin(clock * 8) * 2;
    const p = this.ash.geometry.getAttribute('position') as THREE.BufferAttribute, wrap = (v: number, c: number) => ((v - c + 18) % 36 + 36) % 36 + c - 18;
    for (let i = 0; i < p.count; i++) p.setXYZ(i, wrap(p.getX(i) + dt * (0.5 + (i % 5) * 0.12), h.x), (p.getY(i) - dt * (0.5 + (i % 7) * 0.1) + 12) % 12, wrap(p.getZ(i) + dt * 0.25, h.z));
    p.needsUpdate = true; this.stage.lightAt(h.x, 0, h.z);
  }
}
