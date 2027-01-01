import { Game, createI18n, createRng, hit, roundRect, text, type Button, type Scene } from '@magic-games/game-engine';
import { Particles, Stage, THREE, ball, box, cyl, group, mat, torus, type Col } from '../../lib/stage3d';
import { card, chunky, coinIcon, fit, label, pill } from '../../lib/ui';
import { BIN, CASH, DESK, DOOR, PRODUCTS, SHELF_MAX, SHELF_Z, SOURCE_Z, bagSize, newState, open, progress, slotX, step, toSave, type Customer, type Pad, type PadId, type Person, type Product, type Save } from './logic';

const t = createI18n({
  en: { title: 'Mini Mart 3D', how: 'Drag or use the arrow keys to walk', how2: 'Pick goods, fill the shelves, serve the queue', open: 'Open the shop', cont: 'Continue', fresh: 'New shop', full: 'FULL', done: 'Five-star shop!', doneLine: 'Everything is unlocked. Keep raising your prices!', keep: 'Keep going', sold: 'Customers', earned: 'Earned',
    g1: 'Walk to the apple trees and fill your arms', g2: 'Carry the apples to the shelf', g3: 'Stand behind the counter to serve', g4: 'Pick up your money', g5: 'Stand on the glowing pad to buy it',
    apple: 'Apples', corn: 'Corn', egg: 'Eggs', milk: 'Milk', bread: 'Bakery', icecream: 'Ice cream', cashier: 'Cashier', helper1: 'Helper', helper2: 'Helper 2', bag: 'Bigger bag', shoes: 'Fast shoes', price: 'Prices +15%' },
  vi: { title: 'Siêu Thị Mini 3D', how: 'Kéo ngón tay hoặc phím mũi tên để đi', how2: 'Hái hàng, xếp lên kệ, tính tiền cho khách', open: 'Mở cửa hàng', cont: 'Chơi tiếp', fresh: 'Cửa hàng mới', full: 'ĐẦY', done: 'Siêu thị 5 sao!', doneLine: 'Đã mở khoá hết. Tiếp tục nâng giá bán nhé!', keep: 'Chơi tiếp', sold: 'Khách', earned: 'Đã kiếm',
    g1: 'Đến vườn táo và ôm đầy táo', g2: 'Mang táo đặt lên kệ', g3: 'Đứng sau quầy để tính tiền', g4: 'Lấy tiền bán hàng', g5: 'Đứng lên ô phát sáng để mua',
    apple: 'Táo', corn: 'Ngô', egg: 'Trứng', milk: 'Sữa', bread: 'Lò bánh', icecream: 'Kem', cashier: 'Thu ngân', helper1: 'Phụ việc', helper2: 'Phụ việc 2', bag: 'Túi to hơn', shoes: 'Giày chạy', price: 'Giá bán +15%' },
});
const TINT: Record<Product, string> = { apple: '#EF4444', corn: '#FACC15', egg: '#FDBA74', milk: '#60A5FA', bread: '#D97706', icecream: '#F472B6' };

function item(p: Product): THREE.Object3D {
  if (p === 'apple') return group(ball(0.23, '#EF4444', [0, 0.2, 0], 2), cyl(0.02, 0.03, 0.14, '#7C4A2D', [0, 0.46, 0], 5), box(0.14, 0.03, 0.08, '#22C55E', [0.08, 0.48, 0]));
  if (p === 'corn') { const a = ball(0.17, '#FACC15', [0, 0.25, 0], 1); a.scale.y = 1.6; return group(a, cyl(0.19, 0.08, 0.26, '#65A30D', [0, 0.1, 0], 7)); }
  if (p === 'egg') return group(box(0.46, 0.14, 0.34, '#A8A29E', [0, 0.08, 0], 0.03), ...[-0.11, 0.11].map((x) => { const e = ball(0.12, '#FFEDD5', [x, 0.22, 0], 2); e.scale.y = 1.25; return e; }));
  if (p === 'milk') return group(box(0.3, 0.42, 0.3, '#F8FAFC', [0, 0.21, 0], 0.03), box(0.31, 0.16, 0.31, '#3B82F6', [0, 0.18, 0]), box(0.3, 0.1, 0.08, '#F8FAFC', [0, 0.46, 0]));
  if (p === 'bread') { const b = ball(0.2, '#D97706', [0, 0.17, 0], 2); b.scale.set(1.5, 0.85, 0.9); return group(b, ...[-0.12, 0, 0.12].map((x) => box(0.04, 0.04, 0.24, '#FDE68A', [x, 0.33, 0]))); }
  return group(cyl(0.15, 0.02, 0.32, '#D9A066', [0, 0.16, 0], 8), ball(0.17, '#F9A8D4', [0, 0.38, 0], 2), ball(0.12, '#FEF3C7', [0, 0.54, 0], 2), ball(0.05, '#EF4444', [0, 0.67, 0], 1));
}
interface Actor { root: THREE.Group; legs: THREE.Object3D[]; arms: THREE.Object3D[]; stack: THREE.Group; shown: string }
/** Chunky little people; the player wears a bear hood so they stand out in the crowd. */
function actor(shirt: Col, skin: Col, hair: Col, extra?: 'bear' | 'cap'): Actor {
  const leg = (x: number) => { const p = group(box(0.22, 0.42, 0.26, extra === 'bear' ? '#92400E' : '#334155', [0, -0.2, 0], 0.06)); p.position.set(x, 0.44, 0); return p; };
  const arm = (x: number) => { const p = group(box(0.17, 0.5, 0.2, shirt, [0, -0.2, 0], 0.06), ball(0.1, skin, [0, -0.46, 0], 1)); p.position.set(x, 1.1, 0); return p; };
  const legs = [leg(-0.16), leg(0.16)], arms = [arm(-0.42), arm(0.42)], stack = group(); stack.position.set(0, 0.85, 0.62);
  const root = group(box(0.66, 0.72, 0.46, shirt, [0, 0.82, 0], 0.14), ball(0.36, skin, [0, 1.48, 0], 2), ball(0.05, '#0F172A', [-0.13, 1.52, 0.33], 1), ball(0.05, '#0F172A', [0.13, 1.52, 0.33], 1), ...legs, ...arms, stack);
  if (extra === 'bear') {
    const hood = ball(0.43, '#B45309', [0, 1.56, -0.09], 2); root.add(hood, ball(0.15, '#B45309', [-0.3, 1.94, -0.05], 1), ball(0.15, '#B45309', [0.3, 1.94, -0.05], 1), ball(0.08, '#FCD34D', [-0.3, 1.95, 0.07], 1), ball(0.08, '#FCD34D', [0.3, 1.95, 0.07], 1), box(0.5, 0.5, 0.08, '#FEF3C7', [0, 0.78, 0.22], 0.06));
  } else { const h = ball(0.39, hair, [0, 1.6, -0.08], 1); root.add(h); if (extra === 'cap') root.add(cyl(0.36, 0.42, 0.24, '#22C55E', [0, 1.93, -0.02], 14), box(0.46, 0.05, 0.32, '#16A34A', [0, 1.83, 0.42], 0.02)); }
  return { root, legs, arms, stack, shown: '' };
}
function sourceModel(p: Product): THREE.Group {
  const g = group(box(3, 0.16, 2.6, p === 'bread' || p === 'icecream' ? '#CBD5E1' : p === 'corn' ? '#8B5E3C' : '#86EFAC', [0, 0.04, -0.5], 0.06));
  if (p === 'apple') for (const x of [-0.85, 0.85]) g.add(cyl(0.16, 0.22, 1.3, '#7C4A2D', [x, 0.7, -0.9], 7), ball(0.95, '#22A34A', [x, 1.9, -0.9], 1), ball(0.6, '#4ADE80', [x + 0.25, 2.3, -0.65], 1), ...[[-0.5, 1.7, -0.1], [0.4, 2, -0.05], [0.1, 1.45, 0], [-0.2, 2.3, -0.1]].map(([a, b, c]) => ball(0.16, '#EF4444', [x + a!, b!, c!], 1)));
  if (p === 'corn') for (let i = 0; i < 8; i++) { const x = -1.1 + (i % 4) * 0.73, z = -1.3 + Math.floor(i / 4) * 0.85; const c = ball(0.15, '#FACC15', [x + 0.12, 1.15, z + 0.06], 1); c.scale.y = 1.7; g.add(cyl(0.05, 0.07, 1.6, '#4D7C0F', [x, 0.8, z], 5), c, box(0.5, 0.05, 0.13, '#84CC16', [x, 0.75, z], 0.02), box(0.13, 0.05, 0.5, '#84CC16', [x, 1.35, z], 0.02)); }
  if (p === 'egg') {
    g.add(box(2.2, 1.1, 1.1, '#B45309', [0, 0.65, -1.1], 0.05)); const r1 = box(2.5, 0.12, 0.9, '#EF4444', [0, 1.42, -0.75], 0.03), r2 = box(2.5, 0.12, 0.9, '#DC2626', [0, 1.42, -1.45], 0.03); r1.rotation.x = 0.5; r2.rotation.x = -0.5; g.add(r1, r2);
    for (const x of [-0.65, 0.1, 0.8]) { const b = cyl(0, 0.06, 0.16, '#F97316', [x, 0.78, 0.13], 5); b.rotation.x = Math.PI / 2; g.add(ball(0.28, '#FFFFFF', [x, 0.42, -0.2], 1), ball(0.17, '#FFFFFF', [x, 0.76, -0.05], 1), b, box(0.06, 0.12, 0.16, '#EF4444', [x, 0.95, -0.06], 0.02)); }
  }
  if (p === 'milk') { const cow = group(box(0.95, 0.85, 1.6, '#F8FAFC', [0, 0.95, 0], 0.2), box(0.5, 0.4, 0.5, '#1E293B', [0.27, 1.22, -0.3], 0.1), box(0.4, 0.4, 0.4, '#1E293B', [-0.32, 0.9, 0.3], 0.1), box(0.55, 0.55, 0.5, '#F8FAFC', [0, 1.45, 0.95], 0.13), box(0.46, 0.26, 0.2, '#FDA4AF', [0, 1.32, 1.24], 0.07), ball(0.05, '#0F172A', [-0.16, 1.58, 1.2], 1), ball(0.05, '#0F172A', [0.16, 1.58, 1.2], 1), ...[[-0.3, 0.5], [0.3, 0.5], [-0.3, -0.5], [0.3, -0.5]].map(([x, z]) => box(0.2, 0.6, 0.2, '#F8FAFC', [x!, 0.35, z!], 0.05))); cow.position.set(0, 0, -1); cow.rotation.y = 0.7; g.add(cow, cyl(0.28, 0.32, 0.6, '#94A3B8', [-1, 0.4, -0.2], 10), cyl(0.28, 0.32, 0.6, '#94A3B8', [1.05, 0.4, -0.2], 10)); }
  if (p === 'bread') g.add(box(2.4, 1.9, 1.3, '#9A3412', [0, 1, -1.1], 0.12), box(1.3, 0.8, 0.1, mat('#FB923C', { glow: 0.9 }), [0, 0.95, -0.43], 0.03), box(1.6, 0.14, 0.24, '#FDE68A', [0, 1.45, -0.42], 0.04), cyl(0.24, 0.3, 1.2, '#7C2D12', [0.7, 2.5, -1.2], 8));
  if (p === 'icecream') { const c = group(cyl(0.5, 0.06, 1.1, '#D9A066', [0, 0.55, 0], 10), ball(0.56, '#F9A8D4', [0, 1.3, 0], 2), ball(0.42, '#FEF3C7', [0, 1.9, 0], 2), ball(0.14, '#EF4444', [0, 2.38, 0], 1)); c.position.set(0, 1.3, -1.2); g.add(box(2.4, 1.2, 1.2, '#F0ABFC', [0, 0.65, -1.1], 0.15), box(2.5, 0.12, 1.3, '#FFFFFF', [0, 1.3, -1.1], 0.05), c); }
  return g;
}
const shelfModel = (p: Product) => group(box(2.7, 0.5, 1.2, '#FFFFFF', [0, 0.27, 0], 0.08), box(2.72, 0.2, 1.22, TINT[p], [0, 0.34, 0], 0.08), box(2.5, 0.08, 1.02, '#E2E8F0', [0, 0.56, 0]));

new Game({
  id: 'mini-mart', title: 'Mini Mart 3D', width: 560, height: 560, fluid: true, capabilities: { gamepad: false },
  singleTouch: true,
  createScene(game): Scene {
    const stage = new Stage(game, { sky: ['#7DD3FC', '#BBF7D0'], fov: 36, sun: { dir: [-6, 15, 9], range: 19, intensity: 2.1 } }), { scene, camera } = stage, rng = createRng((Date.now() & 0xffffff) + 1);
    const saved = game.getData<Save>('mart');
    let s = newState(saved), phase: 'menu' | 'play' | 'done' = 'menu', since = 0, clock = 0, saveT = 0, btn: Button | null = null, btn2: Button | null = null, celebrated = progress(s) === 1, ding = 0;
    const keys = new Set<string>(); let stick: { x: number; y: number; dx: number; dy: number } | null = null;
    const floats: { x: number; z: number; s: string; t: number; c: string }[] = [], fx = new Particles(scene, 160);
    // Building
    const tiles = document.createElement('canvas'); tiles.width = tiles.height = 128; const tx = tiles.getContext('2d')!; tx.fillStyle = '#FFF4DC'; tx.fillRect(0, 0, 128, 128); tx.fillStyle = '#FBE3BC'; tx.fillRect(0, 0, 64, 64); tx.fillRect(64, 64, 64, 64);
    const tt = new THREE.CanvasTexture(tiles); tt.wrapS = tt.wrapT = THREE.RepeatWrapping; tt.repeat.set(7, 6); tt.colorSpace = THREE.SRGBColorSpace;
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(25.6, 13.6), new THREE.MeshStandardMaterial({ map: tt, roughness: 0.9 })); floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0.02, 3); floor.receiveShadow = true;
    const lawn = new THREE.Mesh(new THREE.PlaneGeometry(160, 160), mat('#8EE07A')); lawn.rotation.x = -Math.PI / 2; lawn.position.y = -0.05; lawn.receiveShadow = true;
    scene.add(floor, lawn, box(0.35, 0.7, 13.6, '#FB7185', [-12.9, 0.35, 3], 0.1), box(0.35, 0.7, 13.6, '#FB7185', [12.9, 0.35, 3], 0.1), box(21, 0.5, 0.35, '#FB7185', [-2.5, 0.25, 9.9], 0.1), box(4.2, 0.06, 3, '#94A3B8', [DOOR.x, 0, 11.6], 0.02));
    for (let i = 0; i < 26; i++) { const side = i % 2 ? 1 : -1, x = side * (15 + rng() * 9), z = -14 + rng() * 26; scene.add(cyl(0.16, 0.24, 1.2, '#7C4A2D', [x, 0.6, z], 6), ball(1.1 + rng() * 0.4, i % 3 ? '#4ADE80' : '#22C55E', [x, 2, z], 1)); }
    for (let x = -13; x <= 13; x += 1.3) scene.add(box(0.16, 0.9, 0.12, '#FFFFFF', [x, 0.45, -10], 0.03)); scene.add(box(26, 0.14, 0.08, '#FFFFFF', [0, 0.6, -10]));
    scene.add(group(box(3, 0.95, 1.1, '#6366F1', [DESK.x, 0.48, DESK.z], 0.12), box(3.1, 0.12, 1.2, '#E0E7FF', [DESK.x, 0.98, DESK.z], 0.05), box(0.6, 0.4, 0.5, '#1E293B', [DESK.x + 0.8, 1.22, DESK.z], 0.06), box(0.5, 0.3, 0.06, mat('#67E8F9', { glow: 0.6 }), [DESK.x + 0.8, 1.55, DESK.z - 0.05])));
    scene.add(box(1.5, 0.12, 1.2, '#A16207', [CASH.x, 0.1, CASH.z], 0.04), cyl(0.5, 0.4, 0.9, '#64748B', [BIN.x + 0.4, 0.45, BIN.z], 10), cyl(0.55, 0.55, 0.12, '#334155', [BIN.x + 0.4, 0.95, BIN.z], 10));
    const bills = Array.from({ length: 24 }, (_, i) => { const b = box(0.42, 0.1, 0.24, i % 2 ? '#4ADE80' : '#22C55E', [CASH.x - 0.45 + (i % 3) * 0.45, 0.22 + Math.floor(i / 9) * 0.11, CASH.z - 0.35 + (Math.floor(i / 3) % 3) * 0.32], 0.02); scene.add(b); return b; });
    const stations = new Map<Product, { root: THREE.Group; stock: THREE.Object3D[]; goods: THREE.Object3D[]; born: number }>();
    const me = actor('#F97316', '#FFD8B5', '#7C2D12', 'bear'); scene.add(me.root);
    const cashier = actor('#EC4899', '#FBC9A0', '#3B1D0F', 'cap'); cashier.root.position.set(DESK.x, 0, DESK.z + 1.1); cashier.root.rotation.y = Math.PI; scene.add(cashier.root);
    const helpers = [actor('#22C55E', '#E0A878', '#111827', 'cap'), actor('#14B8A6', '#FFD8B5', '#92400E', 'cap')]; helpers.forEach((h) => scene.add(h.root));
    const people = new Map<Customer, Actor>(), padMesh = new Map<Pad, THREE.Group>();
    const ring = torus(0.8, 0.07, mat('#FDE047', { glow: 0.8 })); ring.rotation.x = Math.PI / 2; ring.castShadow = false; scene.add(ring);
    const arrow = group(cyl(0.34, 0, 0.6, mat('#F43F5E', { glow: 0.5 }), [0, 0, 0], 4)); scene.add(arrow);
    const pose = (a: Actor, p: Person, bag: Product[], dt: number, moving: boolean) => {
      a.root.position.set(p.x, 0, p.z); let d = p.dir - a.root.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); a.root.rotation.y += d * Math.min(1, dt * 14);
      const w = moving ? Math.sin(p.walk * 3.2) * 0.75 : 0; a.legs[0]!.rotation.x = w; a.legs[1]!.rotation.x = -w; a.root.position.y = moving ? Math.abs(Math.sin(p.walk * 3.2)) * 0.07 : 0;
      a.arms.forEach((r, i) => { r.rotation.x = bag.length ? -1.25 : (i ? w : -w) * 0.8; });
      const key = bag.join(); if (key !== a.shown) { a.shown = key; a.stack.clear(); bag.forEach((p2, i) => { const m = item(p2); m.position.y = i * 0.34; a.stack.add(m); }); }
      a.stack.rotation.x = moving ? -0.06 : 0;
    };
    const persist = () => { game.setData('mart', toSave(s)); game.recordScore(s.earned); };
    const begin = (fresh: boolean) => { if (fresh) { s = newState(); stations.forEach((q) => scene.remove(q.root)); stations.clear(); celebrated = false; } phase = 'play'; since = 0; game.sdk.gameStart(); game.sound.chord([523, 659, 784], 120); };
    const goal = (): { x: number; z: number; k: string } | null => {
      if (s.served >= 12) return null;
      const pad = s.pads.find((p) => p.cost - p.paid <= s.money);
      if (pad) return { x: pad.x, z: pad.z, k: 'g5' };
      if (s.pile > 5) return { x: CASH.x, z: CASH.z, k: 'g4' };
      if (s.customers.some((c) => c.state === 'queue') && !s.done.has('cashier')) return { x: DESK.x, z: DESK.z + 1.4, k: 'g3' };
      return s.player.bag.length >= 3 || s.shelf.apple > 5 ? { x: slotX('apple'), z: SHELF_Z - 1.2, k: 'g2' } : { x: slotX('apple'), z: SOURCE_Z + 0.9, k: 'g1' };
    };
    let guide = goal(); const eye = new THREE.Vector3(0, 0, 0);
    return {
      onKey(c) { keys.add(c); },
      onKeyUp(c) { keys.delete(c); },
      onAction() { if (phase === 'menu') begin(false); else if (phase === 'done' && since > 0.6) phase = 'play'; },
      onPointer(p) {
        if (p.kind === 'release') { stick = null; return; }
        if (phase !== 'play') { if (p.kind === 'down') { if (btn && hit(btn, p.x, p.y)) { if (phase === 'menu') begin(false); else phase = 'play'; } else if (btn2 && hit(btn2, p.x, p.y)) begin(true); } return; }
        if (p.kind === 'down') stick = { x: p.x, y: p.y, dx: 0, dy: 0 };
        else if (p.kind === 'move' && stick) { let dx = p.x - stick.x, dy = p.y - stick.y; const l = Math.hypot(dx, dy); if (l > 70) { stick.x += dx * (1 - 70 / l); stick.y += dy * (1 - 70 / l); dx *= 70 / l; dy *= 70 / l; } stick.dx = dx / 55; stick.dy = dy / 55; }
      },
      update(dt) {
        clock += dt; since += dt; ding = Math.max(0, ding - dt);
        const has = (...c: string[]) => c.some((k) => keys.has(k)) ? 1 : 0, kx = has('ArrowRight', 'KeyD') - has('ArrowLeft', 'KeyA'), kz = has('ArrowDown', 'KeyS') - has('ArrowUp', 'KeyW');
        const mv = phase === 'play' ? stick ? { x: stick.dx, z: stick.dy } : { x: kx, z: kz } : { x: 0, z: 0 }, moving = Math.hypot(mv.x, mv.z) > 0.12;
        if (phase !== 'done') step(s, mv, rng, dt);
        for (const e of s.events) {
          if (phase === 'menu') continue;
          if (e.e === 'pick') game.sound.tone(420 + s.player.bag.length * 45, 60, 'triangle', 0.12);
          else if (e.e === 'put') game.sound.tone(300, 50, 'sine', 0.12);
          else if (e.e === 'sale') { floats.push({ x: e.x, z: e.z, s: `+${e.n}`, t: 0, c: '#4ADE80' }); game.sound.tone(1180, 70, 'square', 0.03); } else if (e.e === 'cash') { floats.push({ x: e.x, z: e.z, s: `+${e.n}`, t: 0, c: '#FDE047' }); game.sound.chord([880, 1175, 1568], 90); fx.burst(14, e.x, 0.8, e.z, ['#4ADE80', '#FDE047'], { size: 0.2, v: [0, 5, 0] }); } else if (e.e === 'pay') { if (ding <= 0) { ding = 0.07; game.sound.tone(700, 40, 'square', 0.03); } } else if (e.e === 'unlock') { game.sound.chord([523, 659, 784, 1047], 170); fx.burst(50, e.x, 0.6, e.z, ['#F43F5E', '#FDE047', '#22D3EE', '#4ADE80', '#A78BFA'], { size: 0.26, spread: 11, v: [0, 8, 0], life: 1.1 }); floats.push({ x: e.x, z: e.z, s: t(e.id!), t: 0, c: '#fff' }); persist(); }
        }
        s.events = [];
        if (phase === 'play') { saveT += dt; if (saveT > 5) { saveT = 0; persist(); } if (!celebrated && progress(s) === 1) { celebrated = true; phase = 'done'; since = 0; stick = null; persist(); game.sdk.submitScore(s.earned); } }
        for (let i = floats.length - 1; i >= 0; i--) if ((floats[i]!.t += dt) > 1.2) floats.splice(i, 1);
        for (const p of open(s)) {
          let q = stations.get(p);
          if (!q) {
            const src = sourceModel(p), shelf = shelfModel(p), root = group(src, shelf); src.position.set(slotX(p), 0, SOURCE_Z - 0.3); shelf.position.set(slotX(p), 0, SHELF_Z);
            const stock = Array.from({ length: 6 }, (_, i) => { const m = item(p); m.position.set(slotX(p) - 1.1 + i * 0.44, 0.13, SOURCE_Z + 0.35); root.add(m); return m; });
            const goods = Array.from({ length: SHELF_MAX }, (_, i) => { const m = item(p); m.position.set(slotX(p) - 0.9 + (i % 4) * 0.6, 0.6, SHELF_Z - 0.24 + Math.floor(i / 4) * 0.5); root.add(m); return m; });
            scene.add(root); q = { root, stock, goods, born: clock }; stations.set(p, q);
          }
          q.root.scale.y = Math.min(1, 0.05 + (clock - q.born) * 3); q.stock.forEach((m, i) => { m.visible = i < s.source[p].n; }); q.goods.forEach((m, i) => { m.visible = i < s.shelf[p]; });
        }
        bills.forEach((b, i) => { b.visible = i < Math.ceil(s.pile / 4); });
        cashier.root.visible = s.done.has('cashier'); cashier.arms.forEach((a, i) => { a.rotation.x = -0.9 + Math.sin(clock * 9 + i * 2) * (s.deskT > 0 ? 0.35 : 0.04); });
        pose(me, s.player, s.player.bag, dt, moving);
        helpers.forEach((h, i) => { const l = s.helpers[i]; h.root.visible = !!l; if (l) { const was = h.root.position.x + h.root.position.z; pose(h, l, l.bag, dt, true); if (Math.abs(was - h.root.position.x - h.root.position.z) < 0.001) h.legs.forEach((q) => { q.rotation.x = 0; }); } });
        for (const c of s.customers) {
          let a = people.get(c);
          if (!a) { a = actor(['#3B82F6', '#A855F7', '#F43F5E', '#14B8A6', '#F59E0B', '#64748B'][c.look % 6]!, ['#FFD8B5', '#E0A878', '#A56A43', '#FBC9A0'][(c.look >> 3) % 4]!, ['#1F2937', '#7C2D12', '#F59E0B', '#4B5563'][(c.look >> 5) % 4]!); a.root.scale.setScalar(0.92); people.set(c, a); scene.add(a.root); }
          const ox = a.root.position.x, oz = a.root.position.z; pose(a, c, Array<Product>(c.have).fill(c.want), dt, true);
          if (Math.hypot(ox - c.x, oz - c.z) < 0.004) a.legs.forEach((l) => { l.rotation.x = 0; });
        }
        for (const [c, a] of people) if (!s.customers.includes(c)) { scene.remove(a.root); people.delete(c); }
        for (const p of s.pads) if (!padMesh.has(p)) { const g = group(box(2, 0.08, 2, '#FFFFFF', [0, 0.06, 0], 0.03), box(1.8, 0.08, 1.8, p.id === 'price' ? '#FDE68A' : '#A7F3D0', [0, 0.08, 0], 0.03), box(1.8, 0.1, 1.8, '#22C55E', [0, 0.085, 0])); g.position.set(p.x, 0, p.z); g.children.forEach((c) => { c.castShadow = false; }); padMesh.set(p, g); scene.add(g); }
        for (const [p, g] of padMesh) { if (!s.pads.includes(p)) { scene.remove(g); padMesh.delete(p); continue; } const f = Math.max(0.001, p.paid / p.cost), b = g.children[2]!; b.scale.z = f; b.position.z = 0.9 * (1 - f); }
        guide = phase === 'play' ? goal() : null; arrow.visible = ring.visible = !!guide; if (guide) { arrow.position.set(guide.x, 2.6 + Math.sin(clock * 6) * 0.25, guide.z); arrow.rotation.y = clock * 2; ring.position.set(guide.x, 0.12, guide.z); ring.scale.setScalar(1 + Math.sin(clock * 6) * 0.08); }
        fx.update(dt);
        const tall = game.height / game.width, menu = phase === 'menu', far = menu ? 34 : 22 * Math.max(1, Math.min(1.35, tall * 0.9)), fx0 = menu ? (tall > 1 ? -5 : 0) : Math.max(-7.5, Math.min(7.5, s.player.x)), fz0 = menu ? 1 : Math.max(-6, Math.min(6.5, s.player.z));
        const k = since < 0.02 || menu ? 1 : Math.min(1, dt * 5); eye.x += (fx0 - eye.x) * k; eye.z += (fz0 - eye.z) * k;
        camera.position.set(eye.x, far * 0.8, eye.z + far * 0.62); camera.lookAt(eye.x, 0.5, eye.z); stage.lightAt(eye.x, 0, eye.z);
      },
      render(ctx) {
        const { width: w, height: h } = game;
        stage.draw(ctx);
        const icon = (id: PadId, x: number, y: number, r: number) => { ctx.fillStyle = (PRODUCTS as readonly string[]).includes(id) ? TINT[id as Product] : id === 'price' ? '#F59E0B' : id === 'bag' ? '#8B5CF6' : id === 'shoes' ? '#F43F5E' : '#0EA5E9'; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); };
        if (phase !== 'menu') {
          for (const p of s.pads) { const q = stage.project(p.x, 0.1, p.z); if (!q.visible) continue; const name = t(p.id), sz = fit(ctx, name, 96, 17); label(ctx, name, q.x, q.y - 13, sz); label(ctx, String(p.cost - p.paid), q.x + 8, q.y + 11, 21, '#FDE047'); coinIcon(ctx)(q.x - 14 - String(p.cost - p.paid).length * 4, q.y + 10, 8); }
          for (const c of s.customers) if (c.state === 'shop' && Math.abs(c.dir - Math.PI) < 0.01) {
            const q = stage.project(c.x, 2.75, c.z), n = c.need - c.have; ctx.fillStyle = c.mood > 9 ? '#FECACA' : '#FFFFFF'; roundRect(ctx, q.x - 26, q.y - 15, 52, 30, 15); ctx.fill(); icon(c.want, q.x - 10, q.y, 8); text(ctx, String(n), q.x + 11, q.y + 1, 18, '#0F172A', 'center', 900);
          }
          if (s.player.bag.length >= bagSize(s)) { const q = stage.project(s.player.x, 2.5, s.player.z); label(ctx, t('full'), q.x, q.y, 18, '#FCA5A5'); }
          for (const f of floats) { const q = stage.project(f.x, 1.6 + f.t * 1.8, f.z); ctx.globalAlpha = Math.min(1, (1.2 - f.t) * 2); label(ctx, f.s, q.x, q.y, 26, f.c); ctx.globalAlpha = 1; }
          pill(ctx, String(s.money), 16, 38, { size: 26, icon: coinIcon(ctx) });
          const pw = Math.min(180, w * 0.3); ctx.fillStyle = 'rgba(15,23,42,0.6)'; roundRect(ctx, w - pw - 16, 26, pw, 22, 11); ctx.fill(); ctx.fillStyle = '#4ADE80'; roundRect(ctx, w - pw - 13, 29, Math.max(16, (pw - 6) * progress(s)), 16, 8); ctx.fill(); text(ctx, `${Math.round(progress(s) * 100)}%`, w - 16 - pw / 2, 38, 13, '#fff', 'center', 900);
          if (guide) pill(ctx, t(guide.k), w / 2, 88, { size: fit(ctx, t(guide.k), w - 80, 19), align: 'center', bg: 'rgba(190,24,93,0.88)' });
          if (stick) { ctx.fillStyle = 'rgba(255,255,255,0.22)'; ctx.beginPath(); ctx.arc(stick.x, stick.y, 58, 0, 7); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.beginPath(); ctx.arc(stick.x + stick.dx * 45, stick.y + stick.dy * 45, 26, 0, 7); ctx.fill(); }
        }
        btn = btn2 = null;
        if (phase === 'menu') {
          label(ctx, t('title'), w / 2, h * 0.1 + 14, Math.min(72, w * 0.105), '#fff', 'center', '#15803D'); label(ctx, t('how'), w / 2, h * 0.1 + 70, 20); label(ctx, t('how2'), w / 2, h * 0.1 + 98, fit(ctx, t('how2'), w - 40, 17), '#FEF9C3');
          const old = !!saved && s.served > 0; btn = { x: w / 2 - 140, y: h - (old ? 176 : 116), w: 280, h: 68, label: t(old ? 'cont' : 'open') }; chunky(ctx, btn, '#22C55E', '#15803D');
          if (old) { btn2 = { x: w / 2 - 100, y: h - 88, w: 200, h: 50, label: t('fresh') }; chunky(ctx, btn2, '#64748B', '#334155'); }
        } else if (phase === 'done') btn = card(ctx, w, h, { title: t('done'), accent: '#22C55E', shade: '#15803D', stats: [[t('sold'), String(s.served)], [t('earned'), String(s.earned)]], lines: [t('doneLine')], button: t('keep') }, since * 3);
      },
    };
  },
});
