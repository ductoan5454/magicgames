import { Game, createI18n, createRng, hit, type Button, type Scene } from '@magic-games/game-engine';
import { Particles, Stage, THREE, ball, box, cyl, group, mat, torus } from '../../lib/stage3d';
import { Skins } from '../../lib/skins';
import { Steer } from '../../lib/steer';
import { card, chunky, label, pill } from '../../lib/ui';
import { HALF, hill, jump, newRun, score, spawn, step, type Item, type Kind } from './logic';

const t = createI18n({
  en: { title: 'Frost Sled', how: 'Drag or use ← → to steer', how2: 'Flick up, tap or press Space to jump', play: 'Play', again: 'Again', over: 'Snowed in!', dist: 'Distance', gifts: 'Gifts', near: 'Close call! +5', air: 'Big air!' },
  vi: { title: 'Trượt Tuyết', how: 'Kéo ngón tay hoặc phím ← → để lái', how2: 'Vuốt lên, chạm hoặc nhấn Space để nhảy', play: 'Chơi', again: 'Chơi lại', over: 'Vùi trong tuyết!', dist: 'Quãng đường', gifts: 'Hộp quà', near: 'Suýt nữa! +5', air: 'Bay cao!' },
});
const SKINS = [['#EF4444', '#FDE68A'], ['#2563EB', '#E0F2FE'], ['#16A34A', '#FECACA'], ['#F59E0B', '#7C2D12'], ['#A855F7', '#FBCFE8'], ['#0F172A', '#22D3EE']] as const;
const GIFT = ['#EF4444', '#22C55E', '#3B82F6', '#F59E0B', '#EC4899'];
const giftIcon = (ctx: CanvasRenderingContext2D) => (x: number, y: number, r: number) => {
  ctx.fillStyle = '#EF4444'; ctx.fillRect(x - r, y - r * 0.7, r * 2, r * 1.7); ctx.fillStyle = '#FDE68A'; ctx.fillRect(x - r * 0.25, y - r * 0.7, r * 0.5, r * 1.7); ctx.fillRect(x - r, y - r * 0.1, r * 2, r * 0.4);
};

function model(kind: Kind, seed: number): THREE.Object3D {
  const snow = '#F8FCFF';
  if (kind === 'tree') {
    const k = 0.85 + (seed % 5) * 0.1, g = group(cyl(0.18, 0.24, 1, '#7C4A2D', [0, 0.5, 0], 7));
    [[1.35, 1.7, 1.5], [1.05, 1.5, 2.5], [0.7, 1.3, 3.4]].forEach(([r, h, y], i) => {
      g.add(cyl(0, r!, h!, ['#15803D', '#16A34A', '#22A85A'][i]!, [0, y!, 0], 8), cyl(0, r! * 0.66, h! * 0.55, snow, [0, y! + h! * 0.27, 0], 8));
    });
    g.scale.setScalar(k); return g;
  }
  if (kind === 'rock') { const a = ball(0.95, '#64748B', [0, 0.35, 0], 0), b = ball(0.78, snow, [0.05, 0.86, 0], 0); b.scale.y = 0.55; a.rotation.y = seed; return group(a, b); }
  if (kind === 'snowman') {
    const nose = cyl(0, 0.09, 0.45, '#F97316', [0, 1.75, 0.45], 6); nose.rotation.x = Math.PI / 2;
    const scarf = torus(0.36, 0.1, '#EF4444', [0, 1.42, 0]); scarf.rotation.x = Math.PI / 2;
    return group(ball(0.7, snow, [0, 0.55, 0]), ball(0.46, snow, [0, 1.25, 0]), ball(0.36, snow, [0, 1.75, 0]), nose, scarf, ball(0.05, '#0F172A', [0.13, 1.86, 0.32], 1), ball(0.05, '#0F172A', [-0.13, 1.86, 0.32], 1), cyl(0.26, 0.28, 0.35, '#1E293B', [0, 2.2, 0]), cyl(0.44, 0.44, 0.05, '#1E293B', [0, 2.04, 0]));
  }
  if (kind === 'log') { const a = cyl(0.36, 0.36, HALF * 2 + 4, '#8B5A33', [0, 0.36, 0], 10), b = cyl(0.3, 0.3, HALF * 2 + 3, snow, [0, 0.52, 0], 8); a.rotation.z = b.rotation.z = Math.PI / 2; return group(a, b); }
  if (kind === 'ramp') { const p = box(2.6, 0.14, 2.6, '#38BDF8', [0, 0.45, 0], 0.05); p.rotation.x = 0.36; const s = box(1.5, 0.05, 0.3, '#FDE047', [0, 0.62, -0.2]); s.rotation.x = 0.36; const s2 = box(1.5, 0.05, 0.3, '#FDE047', [0, 0.36, 0.6]); s2.rotation.x = 0.36; return group(p, s, s2, box(2.4, 0.7, 0.2, '#0369A1', [0, 0.4, -1.1])); }
  const c = GIFT[seed % GIFT.length]!;
  return group(box(0.75, 0.62, 0.75, c, [0, 0.42, 0], 0.06), box(0.2, 0.66, 0.79, '#FEF3C7', [0, 0.42, 0]), box(0.79, 0.66, 0.2, '#FEF3C7', [0, 0.42, 0]), ball(0.13, '#FEF3C7', [0.13, 0.84, 0], 1), ball(0.13, '#FEF3C7', [-0.13, 0.84, 0], 1));
}

/** A penguin on a sled. */
function rider(skin: number): { root: THREE.Group; tilt: THREE.Group } {
  const [c, trim] = SKINS[skin]!;
  const runner = (x: number) => { const r = box(0.12, 0.1, 2, '#94A3B8', [x, 0.08, 0]); const f = box(0.12, 0.5, 0.1, '#94A3B8', [x, 0.28, -0.98]); return [r, f]; };
  const belly = ball(0.42, '#F8FAFC', [0, 0.95, -0.16]); belly.scale.set(1.02, 1.2, 1);
  const body = ball(0.5, '#1E293B', [0, 0.95, 0]); body.scale.y = 1.15;
  const beak = cyl(0, 0.13, 0.32, '#FB923C', [0, 1.62, -0.48], 6); beak.rotation.x = -Math.PI / 2;
  const wing = (s: number) => { const w = ball(0.3, '#1E293B', [s * 0.55, 1, 0]); w.scale.set(0.3, 1, 0.6); w.rotation.z = s * 0.6; return w; };
  const scarf = torus(0.36, 0.11, c, [0, 1.36, 0]); scarf.rotation.x = Math.PI / 2;
  const tail = box(0.18, 0.1, 0.7, c, [0.22, 1.34, 0.55], 0.04); tail.rotation.x = -0.2;
  const tilt = group(box(1.05, 0.14, 1.9, c, [0, 0.36, 0], 0.06), box(0.24, 0.16, 1.92, trim, [0, 0.37, 0], 0.05), ...runner(0.42), ...runner(-0.42), body, belly, ball(0.4, '#1E293B', [0, 1.62, 0]), beak,
    ball(0.12, '#fff', [0.16, 1.74, -0.31], 1), ball(0.12, '#fff', [-0.16, 1.74, -0.31], 1), ball(0.06, '#0F172A', [0.17, 1.75, -0.41], 1), ball(0.06, '#0F172A', [-0.17, 1.75, -0.41], 1),
    wing(1), wing(-1), scarf, tail, cyl(0.1, 0.4, 0.5, c, [0, 2.08, 0.02], 12), cyl(0.43, 0.43, 0.14, trim, [0, 1.87, 0.02], 14), ball(0.14, trim, [0, 2.38, 0.04], 1));
  return { root: group(tilt), tilt };
}

new Game({
  id: 'frost-sled', title: 'Frost Sled', width: 560, height: 560, fluid: true, capabilities: { gamepad: false },
  singleTouch: true,
  createScene(game): Scene {
    const stage = new Stage(game, { sky: ['#5BB5F0', '#FFE9D6'], fog: { color: '#E4EFFB', near: 60, far: 150 }, fov: 58, sun: { color: '#FFE3BD', dir: [9, 16, 7], range: 30, intensity: 2 }, ambient: { sky: '#E0F0FF', ground: '#AFC6E8', intensity: 1.9 } });
    const { scene, camera } = stage;
    const rng = createRng((Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0);
    let s = newRun(rng), phase: 'menu' | 'play' | 'over' = 'menu', clock = 0, since = 0, btn: Button | null = null, shake = 0, newBest = false;
    let toast = '', toastT = 0;
    const steer = new Steer(0.024, () => { if (phase === 'play') jump(s); });
    const skins = new Skins(game, [0, 40, 100, 200, 350, 600]);
    // Rolling snow: one grid that follows the sled and is re-shaped from the hill function.
    const NX = 28, NZ = 66, CX = 2.2, CZ = 3;
    const gg = new THREE.PlaneGeometry(1, 1, NX, NZ), pos = gg.getAttribute('position') as THREE.BufferAttribute;
    const ground = new THREE.Mesh(gg, mat('#F1F7FF')); ground.receiveShadow = true; ground.frustumCulled = false; scene.add(ground);
    const side = (x: number, d: number) => { const e = Math.max(0, Math.abs(x) - HALF - 1); return e * 0.42 + (e > 0 ? Math.sin(d * 0.35 + x) * Math.min(1, e * 0.18) : 0); };
    const shape = () => {
      const base = Math.floor(s.d / CZ) * CZ - 18;
      for (let j = 0, k = 0; j <= NZ; j++) for (let i = 0; i <= NX; i++, k++) { const x = (i - NX / 2) * CX, d = base + (NZ - j) * CZ; pos.setXYZ(k, x, hill(d) + side(x, d), -d); }
      pos.needsUpdate = true;
    };
    const ri = gg.index!.array; for (let i = 0; i < ri.length; i += 3) { const a = ri[i]!; ri[i] = ri[i + 2]!; ri[i + 2] = a; }
    // The grid is written far rows first, so the winding above is flipped back when it would face down.
    const flip = () => { gg.computeVertexNormals(); const n = gg.getAttribute('normal'); if (n.getY(0) < 0) { for (let i = 0; i < ri.length; i += 3) { const a = ri[i]!; ri[i] = ri[i + 2]!; ri[i + 2] = a; } gg.index!.needsUpdate = true; } };
    shape(); flip();
    // Forest on both banks, recycled as the sled passes.
    const forest = Array.from({ length: 56 }, (_, i) => { const m = model('tree', i * 7); const o = { m, x: (i % 2 ? 1 : -1) * (HALF + 3 + Math.random() * 16), d: Math.random() * 160 - 10 }; m.scale.multiplyScalar(1 + Math.random() * 0.7); m.traverse((c) => { c.castShadow = false; }); scene.add(m); return o; });
    const peaks = group(...Array.from({ length: 9 }, (_, i) => { const h = 26 + (i * 37 % 20), g = group(cyl(0, 22, h, '#8FB4DC', [0, 0, 0], 6), cyl(0, 9.2, h * 0.42, '#FFFFFF', [0, h * 0.295, 0], 6)); g.position.set((i - 4) * 27, 0, -150 - (i % 3) * 14); g.traverse((c) => { c.castShadow = false; if (c instanceof THREE.Mesh) { const m = (c.material as THREE.MeshStandardMaterial).clone(); m.fog = false; c.material = m; } }); return g; }));
    scene.add(peaks);
    const flakes = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(Array.from({ length: 900 }, () => Math.random() * 40 - 20)), 3)), new THREE.PointsMaterial({ color: '#fff', size: 0.16, transparent: true, opacity: 0.9 }));
    scene.add(flakes);
    let pen = rider(skins.active); scene.add(pen.root);
    const spray = new Particles(scene, 200);
    const live = new Map<Item, THREE.Object3D>(), pool = new Map<Kind, THREE.Object3D[]>();
    let seed = 0;
    const sync = () => {
      for (const i of s.items) if (!live.has(i) && i.d < s.d + 150) { const m = pool.get(i.kind)?.pop() ?? model(i.kind, seed++); m.visible = true; m.position.set(i.x, hill(i.d) + i.up, -i.d); m.rotation.set(0, 0, 0); live.set(i, m); scene.add(m); }
      const here = new Set(s.items);
      for (const [i, m] of live) if (!here.has(i)) { live.delete(i); scene.remove(m); pool.set(i.kind, [...(pool.get(i.kind) ?? []), m]); }
    };
    const start = () => {
      if (phase === 'play' || since < 0.35) return;
      s = newRun(rng); phase = 'play'; since = 0; newBest = false; steer.target = null;
      scene.remove(pen.root); pen = rider(skins.active); scene.add(pen.root);
      forest.forEach((f) => { f.d %= 160; });
      game.sdk.gameStart(); game.sound.chord([523, 659, 784], 140);
    };
    const say = (m: string) => { toast = m; toastT = 1; };
    let camX = 0;
    return {
      onKey(c) { steer.key(c); if (phase === 'menu') { if (c === 'ArrowLeft') skins.move(-1); if (c === 'ArrowRight') skins.move(1); } },
      onKeyUp(c) { steer.keyUp(c); },
      onDirection(d) { if (d === 'up' && phase === 'play' && steer.target === null) jump(s); },
      onAction() { if (phase === 'play') jump(s); else start(); },
      onPointer(p) {
        if (phase === 'play' || p.kind === 'release') { steer.pointer(p, s.x, HALF); return; }
        if (p.kind === 'down') { if (phase === 'menu' && skins.press(p.x, p.y)) { scene.remove(pen.root); pen = rider(skins.index); scene.add(pen.root); return; } if (btn && hit(btn, p.x, p.y)) start(); }
      },
      update(dt) {
        clock += dt; since += dt; toastT = Math.max(0, toastT - dt); shake = Math.max(0, shake - dt);
        if (phase === 'play') {
          for (let i = 0; i < 2; i++) step(s, steer, dt / 2);
          spawn(s, rng);
          const y = hill(s.d) + s.h;
          for (const e of s.events) {
            if (e === 'gift') { game.sound.tone(880 + (s.gifts % 6) * 90, 90, 'triangle', 0.12); spray.burst(10, s.x, y + 1, -s.d - 1, GIFT, { size: 0.16, v: [0, 4, -s.speed * 0.7] }); } else if (e === 'jump') game.sound.tone(320, 160, 'sine', 0.12, 620);
            else if (e === 'ramp') { game.sound.tone(300, 320, 'sine', 0.14, 900); say(t('air')); } else if (e === 'near') { game.sound.tone(1200, 60, 'square', 0.04); say(t('near')); } else if (e === 'land') { spray.burst(16, s.x, y + 0.1, -s.d, ['#fff', '#DBEAFE'], { size: 0.22, v: [0, 3, -s.speed * 0.5] }); game.sound.tone(140, 80, 'triangle', 0.12); } else {
              phase = 'over'; since = 0; shake = 0.45; newBest = game.recordScore(score(s)); skins.collect(s.gifts);
              spray.burst(60, s.x, y + 1, -s.d, ['#fff', '#E0F2FE', SKINS[skins.active]![0]], { size: 0.34, spread: 13, v: [0, 6, -4], life: 1 });
              game.sound.tone(200, 380, 'sawtooth', 0.14, 60); game.sdk.gameOver(score(s));
            }
          }
          s.events = [];
          if (s.h === 0 && phase === 'play') for (let i = 0; i < 2; i++) spray.emit(s.x + (i ? 0.45 : -0.45), y + 0.1, -s.d + 0.9, '#fff', { v: [s.vx * -0.15, 1.6, -s.speed * 0.35], spread: 1.4, size: 0.2, life: 0.45 });
        } else if (phase === 'menu') { s.d = 6; }
        const y = hill(s.d) + s.h, pitch = Math.atan2(hill(s.d + 1.5) - hill(s.d - 1.5), 3);
        pen.root.visible = true;
        pen.root.position.set(s.x, y, -s.d);
        if (phase === 'over') { pen.tilt.rotation.x = Math.min(1.3, since * 7); pen.tilt.position.y = -Math.min(0.5, since * 2); } else {
          pen.tilt.rotation.set((s.h > 0 ? Math.max(-0.5, Math.min(0.5, s.vh * 0.035)) : 0) + pitch * (s.h > 0 ? 0.3 : 1), phase === 'menu' ? 2.5 + Math.sin(clock * 0.8) * 0.5 : -s.vx * 0.045, -s.vx * 0.035);
        }
        shape(); sync();
        for (const [i, m] of live) if (i.kind === 'gift') { m.visible = !i.done; m.rotation.y = clock * 2.4; m.position.y = hill(i.d) + i.up + Math.sin(clock * 4 + i.d) * 0.1; }
        for (const f of forest) { if (f.d < s.d - 14) f.d += 165; f.m.position.set(f.x, hill(f.d) + side(f.x, f.d) - 0.1, -f.d); }
        peaks.position.set(camX * 0.6, hill(s.d + 110) - 8, -s.d);
        const fp = flakes.geometry.getAttribute('position') as THREE.BufferAttribute;
        for (let i = 0; i < fp.count; i++) { let fy = fp.getY(i) - dt * 5; if (fy < -20) fy += 40; let fz = fp.getZ(i) + (phase === 'play' ? s.speed * dt * 0.6 : 0); if (fz > 20) fz -= 40; fp.setY(i, fy); fp.setZ(i, fz); }
        fp.needsUpdate = true; flakes.position.set(camX, y + 5, -s.d - 14);
        spray.update(dt);
        camX += (s.x * 0.75 - camX) * Math.min(1, dt * 7);
        const tall = game.height / game.width, back = phase === 'menu' ? 5.6 + tall : 7 + Math.min(4.5, Math.max(0, tall - 0.6) * 3.6), jitter = shake * (Math.random() - 0.5);
        const cy = hill(s.d - back * 0.6) + (phase === 'menu' ? 2.6 : 4.6 + Math.min(2, tall)) + s.h * 0.35;
        camera.position.set(camX + jitter, cy + jitter, -s.d + back);
        camera.lookAt(camX, hill(s.d + 9) + (phase === 'menu' ? (tall < 0.9 ? 0.6 : 2.2) : 1.2), -s.d - 9);
        const fov = 56 + (phase === 'play' ? (s.speed - 17) * 0.55 : 0); if (Math.abs(camera.fov - fov) > 0.05) { camera.fov = fov; camera.updateProjectionMatrix(); }
        stage.lightAt(s.x, hill(s.d + 10), -s.d - 12);
      },
      render(ctx) {
        const { width: w, height: h } = game;
        stage.draw(ctx);
        if (phase !== 'menu') {
          label(ctx, String(score(s)), w / 2, 50, 54);
          pill(ctx, String(s.gifts), 18, 40, { icon: giftIcon(ctx) });
          pill(ctx, `${t('best')} ${game.best}`, w - 18, 40, { size: 18, align: 'right' });
        }
        if (toastT > 0 && phase === 'play') { ctx.globalAlpha = Math.min(1, toastT * 2); label(ctx, toast, w / 2, 118 - (1 - toastT) * 16, 30, '#FDE047'); ctx.globalAlpha = 1; }
        if (phase === 'menu') {
          label(ctx, t('title'), w / 2, h * 0.11 + 14, Math.min(78, w * 0.13), '#fff', 'center', '#1D4ED8');
          label(ctx, t('how'), w / 2, h * 0.11 + 72, 20); label(ctx, t('how2'), w / 2, h * 0.11 + 100, 18, '#E0F2FE');
          skins.draw(ctx, w / 2, h - 150, giftIcon(ctx));
          btn = { x: w / 2 - 130, y: h - 104, w: 260, h: 68, label: t('play') }; chunky(ctx, btn, '#F59E0B', '#B45309');
        } else if (phase === 'over' && since > 0.7) btn = card(ctx, w, h, { title: t('over'), accent: '#2563EB', shade: '#1E40AF', badge: newBest ? t('newBest', { score: score(s) }) : undefined, stats: [[t('score'), String(score(s))], [t('dist'), `${Math.floor(s.d)} m`], [t('gifts'), String(s.gifts)]], button: t('again') }, (since - 0.7) * 3);
        else btn = null;
      },
    };
  },
});
