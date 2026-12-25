import { Game, createI18n, createRng, hit, type Button, type Scene } from '@magic-games/game-engine';
import { Particles, Stage, THREE, ball, box, cyl, group, mat, torus, type Col } from '../../lib/stage3d';
import { Skins } from '../../lib/skins';
import { card, chunky, coinIcon, label, pill } from '../../lib/ui';
import { autopilot, extend, newRun, score, step, type Seg } from './logic';

const t = createI18n({
  en: { title: 'Sky Drift', how: 'Hold to drift right, let go to drift left', how2: 'Mouse, finger or Space', play: 'Drive', again: 'Again', over: 'Off the road!', corners: 'Corners', coins: 'Coins', perfect: 'Clean line! +5' },
  vi: { title: 'Drift Trên Mây', how: 'Giữ để drift phải, thả ra để drift trái', how2: 'Dùng chuột, ngón tay hoặc phím Space', play: 'Chạy', again: 'Chơi lại', over: 'Rơi khỏi đường!', corners: 'Khúc cua', coins: 'Xu', perfect: 'Cua đẹp! +5' },
});
interface Look { body: Col; trim: Col; kind: 'mini' | 'sport' | 'truck' }
const CARS: Look[] = [{ body: '#EF4444', trim: '#FFFFFF', kind: 'mini' }, { body: '#0EA5E9', trim: '#FDE047', kind: 'sport' }, { body: '#22C55E', trim: '#FEF3C7', kind: 'truck' }, { body: '#F59E0B', trim: '#1E293B', kind: 'mini' }, { body: '#A855F7', trim: '#67E8F9', kind: 'sport' }, { body: '#F8FAFC', trim: '#EF4444', kind: 'sport' }];
const THEMES = [
  { sky: ['#6EC6FF', '#FFE3F1'], road: '#475569', side: '#FB923C', top: '#F8FAFC', leaf: '#22C55E' },
  { sky: ['#FF9A76', '#FFE29A'], road: '#4C3B66', side: '#D946EF', top: '#FDE68A', leaf: '#F97316' },
  { sky: ['#1E1B4B', '#7C3AED'], road: '#1E293B', side: '#06B6D4', top: '#A5F3FC', leaf: '#8B5CF6' },
  { sky: ['#5EEAD4', '#F0FDFA'], road: '#334155', side: '#10B981', top: '#FFFFFF', leaf: '#F472B6' },
];

function car(l: Look): THREE.Group {
  const g = group(), glass = '#1E293B', wheel = (x: number, z: number) => { const w = cyl(0.34, 0.34, 0.26, '#111827', [x, 0.34, z], 14), h = cyl(0.16, 0.16, 0.28, '#CBD5E1', [x, 0.34, z], 10); w.rotation.z = h.rotation.z = Math.PI / 2; g.add(w, h); };
  for (const x of [-0.78, 0.78]) for (const z of [-0.95, 0.95]) wheel(x, z);
  if (l.kind === 'truck') g.add(box(1.6, 0.6, 3.1, l.body, [0, 0.75, 0], 0.12), box(1.5, 0.75, 1.15, l.body, [0, 1.35, 0.45], 0.14), box(1.54, 0.42, 0.9, glass, [0, 1.42, 0.45], 0.05), box(1.3, 0.42, 0.1, glass, [0, 1.42, 1.0]), box(1.3, 0.1, 1.2, '#78350F', [0, 1.06, -0.85]), box(1.6, 0.12, 0.2, l.trim, [0, 1.8, 0.45], 0.04));
  else if (l.kind === 'sport') g.add(box(1.7, 0.42, 3.4, l.body, [0, 0.62, 0], 0.14), box(1.3, 0.42, 1.5, glass, [0, 0.98, -0.2], 0.16), box(1.2, 0.08, 1, l.body, [0, 1.21, -0.25], 0.03), box(0.34, 0.03, 3.3, l.trim, [0, 0.85, 0]), box(1.8, 0.09, 0.42, l.trim, [0, 1.2, -1.55], 0.03), box(0.1, 0.4, 0.2, l.trim, [0.6, 1, -1.55]), box(0.1, 0.4, 0.2, l.trim, [-0.6, 1, -1.55]));
  else g.add(box(1.65, 0.62, 2.7, l.body, [0, 0.72, 0], 0.18), box(1.42, 0.62, 1.55, glass, [0, 1.25, -0.12], 0.2), box(1.36, 0.12, 1.35, l.trim, [0, 1.58, -0.12], 0.05), box(0.5, 0.02, 0.9, l.trim, [0, 1.045, 0.95]));
  for (const x of [-0.52, 0.52]) g.add(ball(0.15, mat('#FEF9C3', { glow: 0.8 }), [x, 0.74, l.kind === 'mini' ? 1.32 : l.kind === 'sport' ? 1.66 : 1.52], 1), box(0.3, 0.14, 0.08, mat('#EF4444', { glow: 0.7 }), [x, 0.76, l.kind === 'mini' ? -1.35 : l.kind === 'sport' ? -1.7 : -1.55]));
  return g;
}

new Game({
  id: 'sky-drift', title: 'Sky Drift', width: 560, height: 560, fluid: true, capabilities: { gamepad: false },
  createScene(game): Scene {
    const rng = createRng((Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0), theme = THEMES[Math.floor(Math.random() * THEMES.length)]!;
    const stage = new Stage(game, { sky: theme.sky as [string, string], fov: 34, sun: { dir: [-7, 16, 3], range: 34, intensity: 2.3 } });
    const { scene, camera } = stage;
    let s = newRun(rng), phase: 'menu' | 'play' | 'over' = 'menu', hold = false, since = 0, clock = 0, btn: Button | null = null, best = false, toastT = 0;
    const skins = new Skins(game, [0, 30, 80, 150, 260, 420]);
    let me = car(CARS[skins.active]!); scene.add(me);
    const smoke = new Particles(scene, 180), sparks = new Particles(scene, 80, true);
    const roads = new Map<Seg, { g: THREE.Group; coins: THREE.Object3D[]; born: number; drop: number }>();
    const cloudMat = mat('#FFFFFF', { alpha: 0.82 });
    const clouds = Array.from({ length: 16 }, () => { const g = group(ball(2.4, cloudMat, [0, 0, 0], 1), ball(1.7, cloudMat, [2.2, -0.3, 0.4], 1), ball(1.5, cloudMat, [-2.1, -0.4, -0.3], 1)); g.traverse((c) => { c.castShadow = c.receiveShadow = false; }); g.position.set(Math.random() * 90 - 45, -11 - Math.random() * 14, Math.random() * 90 - 45); g.scale.setScalar(0.8 + Math.random()); scene.add(g); return g; });
    const skid = Array.from({ length: 120 }, () => { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.62), mat('#0F172A', { alpha: 0.32 })); m.rotation.order = 'YXZ'; m.rotation.x = -Math.PI / 2; m.visible = false; scene.add(m); return m; });
    let skidI = 0, skidAt = 0;
    const segMesh = (g: Seg) => {
      const L = g.len + g.w, o = group(), hue = new THREE.Color(theme.side).offsetHSL(g.i * 0.012, 0, 0).getStyle(), put = (m: THREE.Object3D, u: number, v: number) => { m.position.x = g.b ? u : v; m.position.z = g.b ? v : u; o.add(m); return m; };
      const slab = (w: number, h: number, len: number, c: Col, y: number, r = 0) => box(g.b ? len : w, h, g.b ? w : len, c, [0, y, 0], r);
      // Alternate segments sit a hair apart in height so the shared corner square never flickers.
      const lift = g.b ? 0 : 0.012;
      put(slab(g.w, 0.5, L, theme.road, -0.25 + lift), g.len / 2, 0); put(slab(g.w + 0.5, 1.5, L + 0.5, hue, -1.02 + lift, 0.2), g.len / 2, 0); put(slab(g.w * 0.62, 1.4, L * 0.7, new THREE.Color(hue).multiplyScalar(0.72).getStyle(), -2.3, 0.2), g.len / 2, 0);
      for (const v of [-1, 1]) put(slab(0.16, 0.03, g.len - g.w, theme.top, 0.02), g.len / 2, v * (g.w / 2 - 0.16));
      for (let u = g.w / 2 + 1; u < g.len - g.w / 2 - 0.5; u += 2.4) put(slab(0.14, 0.03, 1.1, '#FDE047', 0.02), u, 0);
      for (let k = 0; k < 2; k++) if (Math.random() < 0.62) {
        const u = Math.random() * g.len, v = (Math.random() < 0.5 ? -1 : 1) * (g.w / 2 + 3.4 + Math.random() * 3), h = -1.4 - Math.random() * 2, isle = cyl(1.5, 0.5, 1.5, theme.leaf, [0, h, 0], 7), stem = cyl(0.13, 0.18, 1, '#7C4A2D', [0, h + 1.2, 0], 6), crown = Math.random() < 0.5 ? ball(0.85, theme.leaf, [0, h + 2.2, 0], 1) : cyl(0, 0.9, 2, theme.leaf, [0, h + 2.4, 0], 7);
        [isle, stem, crown].forEach((m) => put(m, u, v));
      }
      const coins = g.coins.map((c) => { const m = cyl(0.55, 0.55, 0.16, mat('#FBBF24', { glow: 0.25 }), [0, 0.95, 0], 18), r = torus(0.42, 0.06, '#FDE68A'); m.rotation.z = Math.PI / 2; r.rotation.y = Math.PI / 2; const h = group(m, r); r.position.y = 0.95; return put(h, c.at, 0); });
      o.position.set(g.x, 0, g.z); scene.add(o);
      return { g: o, coins, born: clock, drop: -1 };
    };
    const keys = new Set<string>();
    const reset = (auto: boolean) => { for (const r of roads.values()) scene.remove(r.g); roads.clear(); s = newRun(rng); skid.forEach((k) => { k.visible = false; }); hold = false; if (!auto) scene.remove(me), me = car(CARS[skins.active]!), scene.add(me); };
    const start = () => { if (phase === 'play' || since < 0.35) return; reset(false); phase = 'play'; since = 0; best = false; game.sdk.gameStart(); game.sound.chord([392, 523, 659], 130); };
    const focus = new THREE.Vector3(0, 0, 8);
    return {
      onKey(c) { if (c === 'Space' || c === 'ArrowRight' || c === 'KeyD') { keys.add(c); hold = true; } if (phase === 'menu' && c === 'ArrowLeft') skins.move(-1); if (phase === 'menu' && c === 'ArrowRight') skins.move(1); },
      onKeyUp(c) { if (keys.delete(c)) hold = keys.size > 0 || game.touching > 0; },
      onAction() { if (phase !== 'play') start(); },
      onPointer(p) {
        if (phase === 'play') { if (p.kind === 'down') hold = true; else if (p.kind === 'release') hold = game.touching > 0 || keys.size > 0; return; }
        if (p.kind !== 'down') return;
        if (phase === 'menu' && skins.press(p.x, p.y)) { scene.remove(me); me = car(CARS[skins.index]!); scene.add(me); return; }
        if (btn && hit(btn, p.x, p.y)) start();
      },
      update(dt) {
        clock += dt; since += dt; toastT = Math.max(0, toastT - dt);
        const demo = phase === 'menu';
        for (let i = 0; i < 2; i++) step(s, demo ? autopilot(s) : hold, dt / 2);
        extend(s, rng);
        for (const e of s.events) {
          if (demo) continue;
          if (e === 'coin') { game.sound.tone(990, 60, 'square', 0.05); game.sound.tone(1320, 120, 'square', 0.04); sparks.burst(9, s.x, 1, s.z, ['#FBBF24', '#FDE68A'], { size: 0.2 }); } else if (e === 'corner') game.sound.tone(210 + (s.cur % 8) * 22, 70, 'triangle', 0.08);
          else if (e === 'perfect') { toastT = 1; game.sound.chord([659, 784, 988], 110); } else if (e === 'fall') { phase = 'over'; since = 0; best = game.recordScore(score(s)); skins.collect(s.coins); game.sound.tone(420, 600, 'sawtooth', 0.1, 70); game.sdk.gameOver(score(s)); }
        }
        s.events = [];
        if (demo && s.cur > 60) reset(true);
        for (const g of s.segs) if (!roads.has(g)) roads.set(g, segMesh(g));
        for (const [g, r] of roads) {
          if (g.i < s.cur - 1 && r.drop < 0) r.drop = clock;
          r.g.position.y = r.drop >= 0 ? -Math.pow(clock - r.drop, 2) * 9 : -Math.pow(Math.max(0, 1 - (clock - r.born) * 1.8), 2) * 14;
          if (!s.segs.includes(g) || r.g.position.y < -45) { r.g.visible = false; if (!s.segs.includes(g)) { scene.remove(r.g); roads.delete(g); } }
          r.coins.forEach((c, i) => { c.visible = !g.coins[i]!.done; c.rotation.y = clock * 3; });
        }
        me.position.set(s.x, s.y, s.z); me.rotation.set(s.fallen ? -s.y * 0.09 : 0, s.body, s.fallen ? s.y * 0.12 : (s.body - s.ang) * 0.12);
        const slip = Math.abs(s.body - s.ang);
        if (slip > 0.18 && !s.fallen) {
          const bx = s.x - Math.sin(s.body) * 1.1, bz = s.z - Math.cos(s.body) * 1.1;
          smoke.emit(bx, 0.2, bz, '#F1F5F9', { v: [0, 1.5, 0], spread: 1.6, gravity: -1, size: 0.55, life: 0.55 });
          if (clock - skidAt > 0.022) { skidAt = clock; for (const sd of [-0.7, 0.7]) { const k = skid[skidI = (skidI + 1) % skid.length]!; k.visible = true; k.position.set(bx + Math.cos(s.body) * sd, 0.03, bz - Math.sin(s.body) * sd); k.rotation.y = s.ang; } }
        }
        smoke.update(dt); sparks.update(dt);
        for (const c of clouds) { if (c.position.x < focus.x - 45) c.position.x += 90; if (c.position.z < focus.z - 45) c.position.z += 90; }
        // The camera looks along the road's diagonal; "b" (+x) runs to the right of the picture.
        const lead = demo ? 1.5 : 5.5, k = Math.min(1, dt * 5), mid = (s.x + s.z) / 2;
        focus.x += (s.x * 0.65 + mid * 0.35 + lead - focus.x) * k; focus.z += (s.z * 0.65 + mid * 0.35 + lead - focus.z) * k;
        const tall = game.height / game.width, far = (demo ? 34 : 42) * Math.max(1, Math.min(1.75, tall * 1.02));
        camera.position.set(focus.x - far * 0.5, far * 0.74, focus.z - far * 0.5); camera.lookAt(focus.x, 0, focus.z);
        stage.lightAt(focus.x, 0, focus.z);
      },
      render(ctx) {
        const { width: w, height: h } = game;
        stage.draw(ctx);
        if (phase !== 'menu') { label(ctx, String(score(s)), w / 2, 54, 60); pill(ctx, String(s.coins), 18, 40, { icon: coinIcon(ctx) }); pill(ctx, `${t('best')} ${game.best}`, w - 18, 40, { size: 18, align: 'right' }); }
        if (toastT > 0 && phase === 'play') { ctx.globalAlpha = Math.min(1, toastT * 2); label(ctx, t('perfect'), w / 2, 120 - (1 - toastT) * 16, 28, '#FDE047'); ctx.globalAlpha = 1; }
        if (phase === 'menu') {
          label(ctx, t('title'), w / 2, h * 0.1 + 16, Math.min(74, w * 0.115), '#fff', 'center', '#BE185D');
          label(ctx, t('how'), w / 2, h * 0.1 + 74, 20); label(ctx, t('how2'), w / 2, h * 0.1 + 102, 17, '#E0F2FE');
          skins.draw(ctx, w / 2, h - 150, coinIcon(ctx));
          btn = { x: w / 2 - 130, y: h - 104, w: 260, h: 68, label: t('play') }; chunky(ctx, btn, '#F43F5E', '#9F1239');
        } else if (phase === 'over' && since > 0.8) btn = card(ctx, w, h, { title: t('over'), accent: '#F43F5E', shade: '#9F1239', badge: best ? t('newBest', { score: score(s) }) : undefined, stats: [[t('score'), String(score(s))], [t('corners'), String(s.cur)], [t('coins'), String(s.coins)]], button: t('again') }, (since - 0.8) * 3);
        else btn = null;
      },
    };
  },
});
