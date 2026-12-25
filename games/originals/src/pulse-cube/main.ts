import { Game, createI18n, createRng, roundRect, text, type Scene } from '@magic-games/game-engine';
import { GROUND, PX, SIZE, newRun, press, progress, step, unpress, type State } from './logic';

const W = 600, H = 1000;
const t = createI18n({
  en: { title: 'Pulse Cube', tap: 'Tap to jump, hold to keep jumping', level: 'Level {n}', attempt: 'Attempt {n}', done: 'Level complete!', next: 'Tap for the next level', bestP: 'Best {n}%' },
  vi: { title: 'Pulse Cube', tap: 'Chạm để nhảy, giữ để nhảy liên tục', level: 'Màn {n}', attempt: 'Lần thử {n}', done: 'Hoàn thành màn!', next: 'Chạm để sang màn mới', bestP: 'Tốt nhất {n}%' },
});

new Game({
  id: 'pulse-cube', title: 'Pulse Cube', width: W, height: H,
  capabilities: { gamepad: false, keyboard: true },
  createScene(game): Scene {
    let level = game.getData<number>('level') ?? 0;
    const mk = (lv: number, att = 1) => newRun(lv, createRng(lv * 7727 + 3), att);
    let s: State = mk(level), deadT = 0, winT = 0, beat = 0, sdkOn = false;
    let parts: { x: number; y: number; vx: number; vy: number; life: number }[] = [];
    const trail: { x: number; y: number }[] = [];
    const bestOf = (lv: number) => (game.getData<number[]>('bestPct') ?? [])[lv] ?? 0;
    const saveBest = () => { const arr = game.getData<number[]>('bestPct') ?? []; const p = Math.floor(progress(s) * 100); if (p > (arr[level] ?? 0)) { arr[level] = p; game.setData('bestPct', arr); } };
    const hue = () => (level * 53 + 260) % 360;
    const down = () => {
      if (s.won) { if (winT > 0.6) { level++; s = mk(level); winT = 0; } return; }
      if (s.dead) return;
      if (!sdkOn) { sdkOn = true; game.sdk.gameStart(); }
      press(s);
    };
    return {
      onPointer(p) { if (p.kind === 'down') down(); else if (p.kind === 'up' || p.kind === 'release') unpress(s); },
      onAction() { down(); },
      onKey(c) { if (c === 'ArrowUp' || c === 'KeyW') down(); },
      onKeyUp(c) { if (c === 'Space' || c === 'Enter' || c === 'ArrowUp' || c === 'KeyW') unpress(s); },
      update(dt) {
        dt = Math.min(dt, 0.033);
        beat = (beat + dt * 2) % 1;
        const wasDead = s.dead;
        step(s, dt);
        for (const e of s.events) {
          if (e === 'jump') game.sound.tone(520, 50, 'square', 0.03, 780);
          else if (e === 'pad') game.sound.tone(400, 160, 'sine', 0.06, 1200);
          else if (e === 'die') game.sound.tone(160, 260, 'sawtooth', 0.06, 50);
          else if (e === 'win') { game.sound.chord([523, 659, 784, 1047], 420); game.setData('level', level + 1); game.recordScore(level + 1); game.sdk.gameOver(level + 1); }
        }
        s.events = [];
        if (s.started && !s.dead) { trail.push({ x: s.x + PX + SIZE / 2, y: s.y + SIZE / 2 }); if (trail.length > 14) trail.shift(); }
        if (!wasDead && s.dead) {
          deadT = 0; saveBest();
          for (let i = 0; i < 26; i++) { const a = Math.random() * Math.PI * 2, v = 120 + Math.random() * 380; parts.push({ x: s.x + PX + SIZE / 2, y: s.y + SIZE / 2, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.8 }); }
        }
        for (const q of parts) { q.vy += 900 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.life -= dt; }
        parts = parts.filter((q) => q.life > 0);
        if (s.dead) { deadT += dt; if (deadT > 0.85) { const att = s.attempts + 1, held = s.held; s = mk(level, att); s.started = true; s.held = held; trail.length = 0; } }
        if (s.won) { if (winT === 0) saveBest(); winT += dt; }
      },
      render(ctx) {
        const h = hue(), cam = s.x;
        const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, `hsl(${h},55%,16%)`); g.addColorStop(1, `hsl(${(h + 40) % 360},60%,28%)`);
        ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
        // parallax squares pulsing with the beat
        const pulse = 1 + (1 - beat) * 0.08;
        ctx.strokeStyle = `hsla(${h},80%,70%,0.12)`; ctx.lineWidth = 3;
        for (let i = 0; i < 8; i++) { const x = ((i * 170 - cam * 0.25) % 1360 + 1360) % 1360 - 120, y = 180 + (i % 3) * 140, sz = (60 + (i % 4) * 25) * pulse; ctx.strokeRect(x - sz / 2, y - sz / 2, sz, sz); }
        // ground
        ctx.fillStyle = `hsl(${h},55%,12%)`; ctx.fillRect(0, GROUND, W, H - GROUND);
        ctx.strokeStyle = `hsl(${(h + 180) % 360},90%,65%)`; ctx.lineWidth = 3; ctx.shadowColor = ctx.strokeStyle; ctx.shadowBlur = 12;
        ctx.beginPath(); ctx.moveTo(0, GROUND); ctx.lineTo(W, GROUND); ctx.stroke(); ctx.shadowBlur = 0;
        ctx.strokeStyle = `hsla(${h},60%,50%,0.25)`; ctx.lineWidth = 2;
        for (let x = -((cam % 60) + 60) % 60; x < W; x += 60) { ctx.beginPath(); ctx.moveTo(x, GROUND); ctx.lineTo(x - 40, H); ctx.stroke(); }
        // finish line
        const fx = s.length - cam;
        if (fx < W + 20) { for (let y = 0; y < GROUND; y += 30) { ctx.fillStyle = (y / 30) % 2 ? '#F8FAFC' : '#0F172A'; ctx.fillRect(fx, y, 16, 30); } }
        for (const o of s.obs) {
          const x = o.x - cam; if (x > W + 10 || x + o.w < -10) continue;
          if (o.kind === 'spike') {
            ctx.fillStyle = '#0B0F1A'; ctx.strokeStyle = '#F8FAFC'; ctx.lineWidth = 3;
            ctx.beginPath(); ctx.moveTo(x + 4, o.y + o.h); ctx.lineTo(x + o.w / 2, o.y); ctx.lineTo(x + o.w - 4, o.y + o.h); ctx.closePath(); ctx.fill(); ctx.stroke();
          } else if (o.kind === 'pad') {
            ctx.fillStyle = '#FACC15'; ctx.shadowColor = '#FACC15'; ctx.shadowBlur = 16;
            ctx.beginPath(); ctx.ellipse(x + o.w / 2, o.y + o.h, o.w / 2, o.h, 0, Math.PI, Math.PI * 2); ctx.fill(); ctx.shadowBlur = 0;
          } else {
            ctx.fillStyle = `hsl(${h},50%,14%)`; ctx.fillRect(x, o.y, o.w, o.h);
            ctx.strokeStyle = `hsl(${(h + 180) % 360},90%,65%)`; ctx.lineWidth = 3; ctx.strokeRect(x + 1.5, o.y + 1.5, o.w - 3, o.h - 3);
            ctx.strokeStyle = `hsla(${(h + 180) % 360},90%,65%,0.3)`; for (let k = 0; k < o.w / 60; k++) ctx.strokeRect(x + k * 60 + 12, o.y + 12, 36, Math.min(36, o.h - 24));
          }
        }
        // trail + player
        trail.forEach((p, i) => { ctx.fillStyle = `hsla(${(h + 180) % 360},90%,70%,${(i / trail.length) * 0.35})`; const sz = 8 + i; ctx.fillRect(p.x - cam - sz / 2, p.y - sz / 2, sz, sz); });
        if (!s.dead) {
          ctx.save(); ctx.translate(PX + SIZE / 2, s.y + SIZE / 2); ctx.rotate(s.rot);
          ctx.fillStyle = '#FB7185'; ctx.fillRect(-SIZE / 2, -SIZE / 2, SIZE, SIZE);
          ctx.strokeStyle = '#0F172A'; ctx.lineWidth = 4; ctx.strokeRect(-SIZE / 2 + 2, -SIZE / 2 + 2, SIZE - 4, SIZE - 4);
          // A pulse line across the face, after the game's name.
          ctx.strokeStyle = '#FFF1F2'; ctx.lineJoin = 'round'; ctx.beginPath(); for (const [a, b] of [[-16, 3], [-8, 3], [-3, -11], [4, 12], [9, 3], [16, 3]]) ctx.lineTo(a!, b!); ctx.stroke();
          ctx.restore();
        }
        for (const q of parts) { ctx.fillStyle = `rgba(253,224,71,${q.life})`; ctx.fillRect(q.x - cam - 5, q.y - 5, 10, 10); }
        // HUD
        const pr = progress(s);
        roundRect(ctx, 100, 28, 400, 14, 7); ctx.fillStyle = 'rgba(255,255,255,0.15)'; ctx.fill();
        roundRect(ctx, 100, 28, Math.max(14, 400 * pr), 14, 7); ctx.fillStyle = '#4ADE80'; ctx.fill();
        text(ctx, `${Math.floor(pr * 100)}%`, W / 2, 70, 22, '#F8FAFC', 'center', 800);
        text(ctx, t('level', { n: level + 1 }), 24, 36, 18, '#E2E8F0', 'left', 700);
        text(ctx, t('attempt', { n: s.attempts }), W - 24, 36, 16, '#CBD5E1', 'right', 600);
        const b = bestOf(level); if (b) text(ctx, t('bestP', { n: b }), W - 24, 62, 14, '#94A3B8', 'right', 600);
        if (!s.started) {
          text(ctx, t('title'), W / 2, 420, 60, '#FDE047', 'center', 900);
          text(ctx, t('tap'), W / 2, 475, 20, '#F8FAFC', 'center', 700);
        }
        if (s.won && winT > 0.3) {
          ctx.fillStyle = 'rgba(2,6,23,0.6)'; ctx.fillRect(0, 0, W, H);
          text(ctx, t('done'), W / 2, 420, 46, '#4ADE80', 'center', 800);
          text(ctx, t('attempt', { n: s.attempts }), W / 2, 475, 22, '#F8FAFC', 'center', 600);
          if (winT > 0.6) text(ctx, t('next'), W / 2, 540, 20, '#E2E8F0', 'center', 700);
        }
      },
    };
  },
});
