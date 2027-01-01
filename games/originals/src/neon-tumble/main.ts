import { Game, createI18n, createRng, hit, type Button, type Scene } from '@magic-games/game-engine';
import { Particles, Stage, THREE, box, group, mat } from '../../lib/stage3d';
import { Skins } from '../../lib/skins';
import { Steer } from '../../lib/steer';
import { card, chunky, label, pill } from '../../lib/ui';
import { R, SLOPE, extend, newRun, score, step, type Gem, type Plat } from './logic';

const t = createI18n({
  en: { title: 'Neon Tumble', how: 'Drag or use ← → to steer the ball', how2: 'Dodge the red blocks and stay on the track', play: 'Roll', again: 'Again', fall: 'Into the void!', crash: 'Smashed!', dist: 'Distance', gems: 'Gems', fast: 'Faster!' },
  vi: { title: 'Bóng Lăn Neon', how: 'Kéo ngón tay hoặc phím ← → để lái bóng', how2: 'Né khối đỏ và đừng rơi khỏi đường', play: 'Lăn', again: 'Chơi lại', fall: 'Rơi xuống vực!', crash: 'Vỡ tan!', dist: 'Quãng đường', gems: 'Ngọc', fast: 'Tăng tốc!' },
});
const BALLS = [['#22D3EE', '#0E7490'], ['#F472B6', '#9D174D'], ['#A3E635', '#3F6212'], ['#FBBF24', '#B45309'], ['#C084FC', '#5B21B6'], ['#F8FAFC', '#EF4444']] as const;
const gemIcon = (ctx: CanvasRenderingContext2D) => (x: number, y: number, r: number) => { ctx.fillStyle = '#FDE047'; ctx.beginPath(); ctx.moveTo(x, y - r * 1.2); ctx.lineTo(x + r, y); ctx.lineTo(x, y + r * 1.2); ctx.lineTo(x - r, y); ctx.fill(); ctx.fillStyle = '#FEF9C3'; ctx.beginPath(); ctx.moveTo(x, y - r * 1.2); ctx.lineTo(x + r * 0.35, y); ctx.lineTo(x - r, y); ctx.fill(); };

function gridTexture(): THREE.Texture {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d')!;
  x.fillStyle = '#1B1147'; x.fillRect(0, 0, 128, 128); x.strokeStyle = '#6D4BE0'; x.lineWidth = 5; x.strokeRect(0, 0, 128, 128);
  const k = new THREE.CanvasTexture(c); k.wrapS = k.wrapT = THREE.RepeatWrapping; k.colorSpace = THREE.SRGBColorSpace; k.anisotropy = 4; return k;
}
function ballTexture([a, b]: readonly [string, string]): THREE.Texture {
  const c = document.createElement('canvas'); c.width = 128; c.height = 64; const x = c.getContext('2d')!;
  x.fillStyle = a; x.fillRect(0, 0, 128, 64); x.fillStyle = b; for (let i = 0; i < 4; i++) x.fillRect(i * 32, 0, 12, 64); x.fillStyle = '#fff'; x.fillRect(0, 29, 128, 6);
  const k = new THREE.CanvasTexture(c); k.colorSpace = THREE.SRGBColorSpace; return k;
}

new Game({
  id: 'neon-tumble', title: 'Neon Tumble', width: 560, height: 560, fluid: true, capabilities: { gamepad: false },
  singleTouch: true,
  createScene(game): Scene {
    const stage = new Stage(game, { sky: ['#0B0726', '#7A1F7E'], fog: { color: '#4B1766', near: 70, far: 200 }, fov: 62, sun: { color: '#C4B5FD', intensity: 1.7, dir: [4, 18, 6], range: 26 }, ambient: { sky: '#A78BFA', ground: '#EC4899', intensity: 1.5 } });
    const { scene, camera } = stage, rng = createRng((Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0), grid = gridTexture();
    let s = newRun(rng), phase: 'menu' | 'play' | 'over' = 'menu', since = 0, clock = 0, btn: Button | null = null, best = false, tier = 0, toastT = 0, camX = 0, camY = 0;
    const steer = new Steer(0.026), skins = new Skins(game, [0, 40, 100, 200, 350, 600]);
    const orb = new THREE.Mesh(new THREE.SphereGeometry(R, 28, 18)); orb.castShadow = true; scene.add(orb);
    const paint = (i: number) => { orb.material = new THREE.MeshStandardMaterial({ map: ballTexture(BALLS[i]!), roughness: 0.25, metalness: 0.2, emissive: BALLS[i]![0], emissiveIntensity: 0.28 }); };
    paint(skins.active);
    const trail = new Particles(scene, 170, true);
    // Everything on the track hangs from one group that is tilted down the slope; inside it z = -distance and y = relative height.
    const world = group(); scene.add(world);
    const tilt = Math.atan(SLOPE), at = (d: number, y: number): [number, number] => [y - d * SLOPE, -d];
    const plats = new Map<Plat, THREE.Group>(), gems = new Map<Gem, THREE.Mesh>();
    const gemGeo = new THREE.OctahedronGeometry(0.5, 0), gemMat = mat('#FDE047', { glow: 0.7 });
    const EDGE = ['#22D3EE', '#F472B6', '#A3E635', '#FBBF24', '#A78BFA'];
    const platMesh = (p: Plat) => {
      const L = p.d1 - p.d0, len = L * Math.hypot(1, SLOPE), g = group(), edge = EDGE[Math.floor(p.d0 / 500) % EDGE.length]!;
      const tex = grid.clone(); tex.repeat.set(p.w / 2, len / 2); tex.needsUpdate = true;
      const top = new THREE.Mesh(new THREE.BoxGeometry(p.w, 0.4, len), [mat('#2A1A66'), mat('#2A1A66'), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6 }), mat('#2A1A66'), mat('#2A1A66'), mat('#2A1A66')]);
      top.position.y = -0.2; top.receiveShadow = true; g.add(top);
      for (const sd of [-1, 1]) { const e = box(0.14, 0.16, len, mat(edge, { glow: 1.2 }), [sd * p.w / 2, 0.02, 0]); e.castShadow = false; g.add(e); }
      const lip = box(p.w, 0.16, 0.16, mat(edge, { glow: 1.2 }), [0, 0.02, len / 2]); lip.castShadow = false; g.add(lip);
      const k = len / L;
      for (const b of p.blocks) { const z = ((p.d0 + p.d1) / 2 - b.d) * k; g.add(box(b.w, 1.5, 1, mat('#F43F5E', { glow: 0.35 }), [b.x - p.x, 0.75, z], 0.1), box(b.w * 0.7, 0.08, 0.7, mat('#FFE4E6', { glow: 0.5 }), [b.x - p.x, 1.52, z])); }
      if (p.pad) for (let i = 0; i < 3; i++) for (const sd of [-1, 1]) { const c = box(p.w * 0.3, 0.06, 0.3, mat('#4ADE80', { glow: 1 }), [sd * p.w * 0.13, 0.04, -len / 2 + 0.6 + i * 1.1]); c.rotation.y = -sd * 0.5; c.castShadow = false; g.add(c); }
      if (p.i % 3 === 1) { const m = mat(edge, { glow: 0.9 }); g.add(box(0.3, 6, 0.3, m, [-p.w / 2 - 0.8, 2, 0]), box(0.3, 6, 0.3, m, [p.w / 2 + 0.8, 2, 0]), box(p.w + 1.9, 0.3, 0.3, m, [0, 5, 0])); }
      const [y, z] = at((p.d0 + p.d1) / 2, p.o); g.position.set(p.x, y, z); g.rotation.x = -tilt; world.add(g);
      return g;
    };
    const drop = () => { for (const g of plats.values()) world.remove(g); for (const g of gems.values()) world.remove(g); plats.clear(); gems.clear(); };
    // Skyline and stars far away.
    const stars = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(Array.from({ length: 1500 }, (_, i) => i % 3 === 0 ? Math.random() * 500 - 250 : i % 3 === 1 ? Math.random() * 170 - 30 : -200 - Math.random() * 40)), 3)), new THREE.PointsMaterial({ color: '#fff', size: 1.3, fog: false })); scene.add(stars);
    const sunC = document.createElement('canvas'); sunC.width = sunC.height = 256; const sx = sunC.getContext('2d')!, sg = sx.createLinearGradient(0, 0, 0, 256); sg.addColorStop(0, '#FDE047'); sg.addColorStop(0.6, '#FB7185'); sg.addColorStop(1, '#C026D3'); sx.fillStyle = sg; sx.beginPath(); sx.arc(128, 128, 126, 0, 7); sx.fill(); sx.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 6; i++) sx.fillRect(0, 130 + i * 20, 256, 3 + i * 1.7);
    const sun = new THREE.Mesh(new THREE.PlaneGeometry(90, 90), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sunC), transparent: true, fog: false })); scene.add(sun);
    const towers = group(...Array.from({ length: 26 }, (_, i) => { const h = 20 + (i * 53 % 46), b = box(7, h, 7, new THREE.MeshBasicMaterial({ color: i % 2 ? '#2B1160' : '#3B1678', fog: false }), [(i - 12.5) * 14, h / 2, (i % 3) * 8]); b.castShadow = false; return b; })); scene.add(towers);
    const start = () => { if (phase === 'play' || since < 0.35) return; drop(); s = newRun(rng); phase = 'play'; since = 0; best = false; tier = 0; steer.target = null; orb.visible = true; paint(skins.active); game.sdk.gameStart(); game.sound.chord([262, 392, 523], 140); };
    return {
      onKey(c) { steer.key(c); if (phase === 'menu' && (c === 'ArrowLeft' || c === 'ArrowRight')) { skins.move(c === 'ArrowLeft' ? -1 : 1); paint(skins.index); } },
      onKeyUp(c) { steer.keyUp(c); },
      onAction() { if (phase !== 'play') start(); },
      onPointer(p) {
        if (phase === 'play' || p.kind === 'release') { steer.pointer(p, s.x, 60); return; }
        if (p.kind !== 'down') return;
        if (phase === 'menu' && skins.press(p.x, p.y)) { paint(skins.index); return; }
        if (btn && hit(btn, p.x, p.y)) start();
      },
      update(dt) {
        clock += dt; since += dt; toastT = Math.max(0, toastT - dt);
        const px = s.x, pd = s.d;
        if (phase !== 'menu') { for (let i = 0; i < 2; i++) step(s, steer, dt / 2); extend(s, rng); }
        const [y, z] = at(s.d, s.y);
        for (const e of s.events) {
          if (e === 'gem') { game.sound.tone(900 + (s.got % 5) * 110, 90, 'sine', 0.12); trail.burst(10, s.x, y + 0.4, z - 1, ['#FDE047', '#FEF9C3'], { size: 0.18, v: [0, 3, -s.speed * 0.6] }); } else if (e === 'pad') { game.sound.tone(300, 380, 'sawtooth', 0.09, 1200); } else if (e === 'land') { game.sound.tone(130, 90, 'triangle', 0.2); trail.burst(12, s.x, y - 0.3, z, ['#22D3EE', '#F472B6'], { size: 0.2, v: [0, 2, -s.speed * 0.5] }); } else {
            phase = 'over'; since = 0; best = game.recordScore(score(s)); skins.collect(s.got); game.sdk.gameOver(score(s));
            if (e === 'crash') { orb.visible = false; trail.burst(70, s.x, y, z, [BALLS[skins.active]![0], '#fff', '#F43F5E'], { size: 0.32, spread: 15, life: 1.1, v: [0, 5, 0] }); game.sound.tone(160, 420, 'sawtooth', 0.16, 40); } else game.sound.tone(500, 800, 'sine', 0.14, 60);
          }
        }
        s.events = [];
        if (phase === 'play' && Math.floor(s.d / 500) > tier) { tier++; toastT = 1.2; game.sound.chord([523, 659, 784, 1047], 110); }
        for (const p of s.plats) if (!plats.has(p) && p.d0 < s.d + 200) plats.set(p, platMesh(p));
        for (const [p, g] of plats) if (!s.plats.includes(p)) { world.remove(g); plats.delete(p); }
        for (const g of s.gems) if (!gems.has(g)) { const p = s.plats.find((q) => g.d >= q.d0 - 1 && g.d <= q.d1 + 1); if (!p) continue; const m = new THREE.Mesh(gemGeo, gemMat), [gy, gz] = at(g.d, p.o + 0.8); m.position.set(g.x, gy, gz); m.castShadow = true; world.add(m); gems.set(g, m); }
        for (const [g, m] of gems) { m.visible = !g.done; m.rotation.y = clock * 3; if (!s.gems.includes(g)) { world.remove(m); gems.delete(g); } }
        orb.position.set(s.x, y, z);
        const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-(s.d - pd) / R - (phase === 'menu' ? dt * 5 : 0), 0, -(s.x - px) / R)); orb.quaternion.premultiply(q);
        if (phase === 'play') trail.emit(s.x, y - 0.1, z + 0.4, BALLS[skins.active]![0], { v: [0, 0.4, 0], spread: 0.7, gravity: 0, size: 0.34, life: 0.5 });
        trail.update(dt);
        const tall = game.height / game.width, back = 7.5 + Math.min(4, Math.max(0, tall - 0.6) * 3.2), menu = phase === 'menu';
        const ground = Math.max(s.y, (s.plats.find((p) => p.d1 > s.d) ?? s.plats[0]!).o - 2);
        camY += (ground - camY) * Math.min(1, dt * 5); camX += (s.x * 0.85 - camX) * Math.min(1, dt * 8);
        if (menu || since < 0.05 && phase === 'play') camY = ground;
        const [cy, cz] = at(s.d, camY);
        camera.position.set(camX + (menu ? 2.6 : 0), cy + (menu ? 2 : 4.4 + Math.min(2, tall)), cz + (menu ? 5 : back)); camera.lookAt(camX * 0.95, cy + (menu ? (tall < 0.9 ? -0.6 : 0.2) : -2.4), cz - (menu ? 2 : 10));
        const fov = menu ? 58 : 62 + (s.speed - 18) * 0.7; if (Math.abs(fov - camera.fov) > 0.05) { camera.fov = fov; camera.updateProjectionMatrix(); }
        stars.position.set(camX, cy, cz); sun.position.set(camX * 0.9, cy + (menu ? 18 : -22), cz - 215); towers.position.set(camX * 0.9, cy - (menu ? 60 : 108), cz - 205);
        stage.lightAt(s.x, cy - 4, cz - 12);
      },
      render(ctx) {
        const { width: w, height: h } = game;
        stage.draw(ctx);
        if (phase !== 'menu') { label(ctx, String(score(s)), w / 2, 52, 56); pill(ctx, String(s.got), 18, 40, { icon: gemIcon(ctx) }); pill(ctx, `${t('best')} ${game.best}`, w - 18, 40, { size: 18, align: 'right' }); }
        if (toastT > 0 && phase === 'play') { ctx.globalAlpha = Math.min(1, toastT * 1.6); label(ctx, t('fast'), w / 2, 124, 34, '#F472B6'); ctx.globalAlpha = 1; }
        if (phase === 'menu') {
          label(ctx, t('title'), w / 2, h * 0.1 + 16, Math.min(74, w * 0.115), '#A5F3FC', 'center', '#86198F');
          label(ctx, t('how'), w / 2, h * 0.1 + 74, 20); label(ctx, t('how2'), w / 2, h * 0.1 + 102, 17, '#FBCFE8');
          skins.draw(ctx, w / 2, h - 150, gemIcon(ctx));
          btn = { x: w / 2 - 130, y: h - 104, w: 260, h: 68, label: t('play') }; chunky(ctx, btn, '#D946EF', '#86198F');
        } else if (phase === 'over' && since > 0.8) btn = card(ctx, w, h, { title: t(s.dead === 'crash' ? 'crash' : 'fall'), accent: '#C026D3', shade: '#701A75', badge: best ? t('newBest', { score: score(s) }) : undefined, stats: [[t('score'), String(score(s))], [t('dist'), `${Math.floor(s.d)} m`], [t('gems'), String(s.got)]], button: t('again') }, (since - 0.8) * 3);
        else btn = null;
      },
    };
  },
});
