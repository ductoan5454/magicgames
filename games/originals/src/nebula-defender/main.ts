import { Game, createI18n, palette, text, overlay, type Scene } from '@magic-games/game-engine';
import { createNebula, SHIP_R, SHIP_Y, step, VIEW_H as H, VIEW_W as W, type NebulaState } from './logic';

const t = createI18n({
  en: { title: 'Nebula Defender', help: 'Drag or use arrow keys to steer. Your ship fires on its own.', double: 'Twin fire', shield: 'Shield' },
  vi: { title: 'Nebula Defender', help: 'Kéo hoặc dùng phím mũi tên để lái. Phi thuyền tự bắn.', double: 'Bắn đôi', shield: 'Khiên' },
});
const ENEMY_COLORS = { line: '#F472B6', sine: '#22D3EE', dive: '#FBBF24' } as const;

new Game({
  id: 'nebula-defender', title: 'Nebula Defender', width: W, height: H,
  singleTouch: true,
  createScene(game): Scene {
    let s: NebulaState = createNebula(Date.now() & 0xffffffff);
    let phase: 'ready' | 'play' | 'over' = 'ready', isBest = false, clock = 0, overAt = 0, waveFlash = 0;
    let targetX: number | null = null;
    const keys = new Set<string>();
    const stars = [...Array(90)].map((_, i) => ({ x: (i * 97) % W, y: (i * 233) % H, z: 0.3 + ((i * 37) % 10) / 10 }));
    let sparks: Array<{ x: number; y: number; vx: number; vy: number; t: number; c: string }> = [];
    const burst = (x: number, y: number, c: string, n = 14) => { for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; sparks.push({ x, y, vx: Math.cos(a) * (80 + (i % 3) * 60), vy: Math.sin(a) * (80 + (i % 3) * 60), t: 0.5, c }); } };
    const begin = () => {
      if (phase === 'ready') { phase = 'play'; game.sdk.gameStart(); }
      else if (phase === 'over' && clock - overAt > 0.8) { s = createNebula(Date.now() & 0xffffffff); phase = 'ready'; isBest = false; sparks = []; }
    };
    return {
      onPointer(p) {
        if (p.kind === 'down') { begin(); targetX = p.x; }
        if (p.kind === 'move' && targetX !== null) targetX = p.x;
        if (p.kind === 'release') targetX = null;
      },
      onKey(code) { keys.add(code); if (code === 'Space' || code === 'Enter') begin(); },
      onKeyUp(code) { keys.delete(code); },
      update(dt) {
        clock += dt;
        for (const st of stars) { st.y += st.z * 90 * dt; if (st.y > H) st.y -= H; }
        sparks = sparks.filter((p) => (p.t -= dt) > 0);
        for (const p of sparks) { p.x += p.vx * dt; p.y += p.vy * dt; }
        waveFlash = Math.max(0, waveFlash - dt);
        if (phase !== 'play') return;
        const dir = (keys.has('ArrowRight') || keys.has('KeyD') ? 1 : 0) - (keys.has('ArrowLeft') || keys.has('KeyA') ? 1 : 0);
        step(s, Math.min(dt, 0.05), { dir, targetX });
        for (const b of s.blasts.splice(0)) burst(b.x, b.y, ENEMY_COLORS[b.kind]);
        for (const ev of s.events.splice(0)) {
          if (ev === 'kill') game.sound.tone(300, 80, 'square', 0.07, 120);
          if (ev === 'hit') game.sound.tone(500, 30, 'triangle', 0.05);
          if (ev === 'hurt') { game.sound.tone(90, 300, 'sawtooth', 0.15, 40); burst(s.shipX, SHIP_Y, '#F87171', 22); }
          if (ev === 'shield') game.sound.tone(700, 160, 'sine', 0.1, 300);
          if (ev === 'pickup') game.sound.chord([660, 880, 1100]);
          if (ev === 'wave') waveFlash = 1.6;
          if (ev === 'clear') game.sound.chord([523, 659, 784]);
          if (ev === 'over') { phase = 'over'; overAt = clock; isBest = game.recordScore(s.score); game.sdk.gameOver(s.score); }
        }
      },
      render(ctx) {
        const g = ctx.createLinearGradient(0, 0, 0, H);
        g.addColorStop(0, '#05030F'); g.addColorStop(0.6, '#140A33'); g.addColorStop(1, '#2A0F3D');
        ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
        const neb = ctx.createRadialGradient(W * 0.7, H * 0.3, 10, W * 0.7, H * 0.3, 260);
        neb.addColorStop(0, 'rgba(168,85,247,0.25)'); neb.addColorStop(1, 'rgba(168,85,247,0)');
        ctx.fillStyle = neb; ctx.fillRect(0, 0, W, H);
        for (const st of stars) { ctx.fillStyle = `rgba(255,255,255,${st.z * 0.8})`; ctx.fillRect(st.x, st.y, st.z * 2, st.z * 2); }
        // Pickups
        for (const p of s.pickups) {
          ctx.fillStyle = p.kind === 'double' ? '#F59E0B' : p.kind === 'shield' ? '#22D3EE' : '#F472B6';
          ctx.beginPath(); ctx.arc(p.x, p.y, 12, 0, Math.PI * 2); ctx.fill();
          text(ctx, p.kind === 'double' ? '2' : p.kind === 'shield' ? 'S' : '+', p.x, p.y + 1, 14, '#0B1020', 'center', 900);
        }
        // Enemies: small craft with a glowing core
        for (const e of s.enemies) {
          const c = ENEMY_COLORS[e.kind];
          ctx.save(); ctx.translate(e.x, e.y);
          ctx.shadowColor = c; ctx.shadowBlur = 16; ctx.fillStyle = c;
          ctx.beginPath(); ctx.moveTo(0, e.r); ctx.lineTo(e.r, -e.r * 0.5); ctx.lineTo(e.r * 0.4, -e.r * 0.2); ctx.lineTo(0, -e.r * 0.8); ctx.lineTo(-e.r * 0.4, -e.r * 0.2); ctx.lineTo(-e.r, -e.r * 0.5); ctx.closePath(); ctx.fill();
          ctx.shadowBlur = 0; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(0, 0, e.r * 0.22, 0, Math.PI * 2); ctx.fill();
          if (e.hp > 1) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, e.r + 4, 0, (Math.PI * 2 * e.hp) / 3); ctx.stroke(); }
          ctx.restore();
        }
        ctx.fillStyle = '#FCA5A5'; for (const b of s.enemyShots) { ctx.beginPath(); ctx.arc(b.x, b.y, 4.5, 0, Math.PI * 2); ctx.fill(); }
        ctx.fillStyle = '#A5F3FC'; for (const b of s.shots) ctx.fillRect(b.x - 2, b.y - 9, 4, 14);
        for (const p of sparks) { ctx.fillStyle = p.c; ctx.globalAlpha = p.t * 2; ctx.fillRect(p.x - 2, p.y - 2, 4, 4); ctx.globalAlpha = 1; }
        // Ship (blinks while invulnerable)
        if (phase !== 'over' && !(s.invulnT > 0 && Math.floor(clock * 12) % 2)) {
          ctx.save(); ctx.translate(s.shipX, SHIP_Y);
          const flame = 10 + Math.sin(clock * 40) * 4;
          ctx.fillStyle = '#F97316'; ctx.beginPath(); ctx.moveTo(-6, 14); ctx.lineTo(0, 14 + flame); ctx.lineTo(6, 14); ctx.fill();
          ctx.shadowColor = '#8B5CF6'; ctx.shadowBlur = 18;
          ctx.fillStyle = '#C4B5FD'; ctx.beginPath(); ctx.moveTo(0, -SHIP_R - 6); ctx.lineTo(SHIP_R, 14); ctx.lineTo(0, 8); ctx.lineTo(-SHIP_R, 14); ctx.closePath(); ctx.fill();
          ctx.shadowBlur = 0; ctx.fillStyle = '#22D3EE'; ctx.beginPath(); ctx.ellipse(0, -4, 5, 9, 0, 0, Math.PI * 2); ctx.fill();
          if (s.shieldT > 0) { ctx.strokeStyle = `rgba(34,211,238,${0.5 + Math.sin(clock * 8) * 0.3})`; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, SHIP_R + 12, 0, Math.PI * 2); ctx.stroke(); }
          ctx.restore();
        }
        // HUD
        text(ctx, String(s.score), W / 2, 30, 26, palette.text, 'center', 900);
        text(ctx, `${t('best')} ${Math.max(game.best, s.score)}`, 14, 26, 14, palette.muted, 'left');
        for (let i = 0; i < s.lives; i++) { ctx.fillStyle = '#C4B5FD'; ctx.beginPath(); ctx.moveTo(W - 20 - i * 22, 16); ctx.lineTo(W - 12 - i * 22, 32); ctx.lineTo(W - 28 - i * 22, 32); ctx.closePath(); ctx.fill(); }
        const status = [s.doubleT > 0 ? `${t('double')} ${Math.ceil(s.doubleT)}` : '', s.shieldT > 0 ? `${t('shield')} ${Math.ceil(s.shieldT)}` : ''].filter(Boolean).join(' · ');
        if (status) text(ctx, status, 14, 50, 13, '#FDE68A', 'left', 700);
        if (waveFlash > 0 && phase === 'play') { ctx.globalAlpha = Math.min(1, waveFlash); text(ctx, t('wave', { n: s.wave }), W / 2, H * 0.4, 40, '#E9D5FF', 'center', 900); ctx.globalAlpha = 1; }
        if (phase === 'ready') { overlay(ctx, W, H, t('title'), t('help')); text(ctx, t('start'), W / 2, H / 2 + 60, 15, palette.muted); }
        if (phase === 'over') overlay(ctx, W, H, isBest ? t('newBest', { score: s.score }) : t('scoreN', { score: s.score }), t('again'));
      },
    };
  },
});
