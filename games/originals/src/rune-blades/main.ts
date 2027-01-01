import { Game, createI18n, overlay, roundRect, text, type Scene } from '@magic-games/game-engine';
import { CX, CY, H, R, START_Y, W, createRun, step, throwBlade, type Run } from './logic';

const t = createI18n({
  en: { help: 'Tap to throw. Never hit another blade!', boss: 'GUARDIAN SHIELD', gems: 'Gems {n}', cleared: '{n} shields broken', bossDown: 'Guardian broken!' },
  vi: { help: 'Chạm để phóng dao. Đừng chạm dao khác!', boss: 'KHIÊN HỘ VỆ', gems: 'Ngọc {n}', cleared: 'Phá được {n} khiên', bossDown: 'Phá khiên hộ vệ!' },
});

const BLADE = 74;
const PALETTES = [['#7C3AED', '#4C1D95'], ['#0EA5E9', '#075985'], ['#10B981', '#065F46'], ['#F59E0B', '#92400E'], ['#E11D48', '#881337']];

function drawBlade(ctx: CanvasRenderingContext2D, glow: boolean) {
  // Drawn pointing up from the origin (tip at 0,0), length BLADE.
  ctx.fillStyle = '#E2E8F0';
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(7, 14); ctx.lineTo(6, 42); ctx.lineTo(-6, 42); ctx.lineTo(-7, 14); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.fillRect(-1, 8, 2, 32);
  ctx.fillStyle = glow ? '#A78BFA' : '#8B5CF6'; roundRect(ctx, -13, 42, 26, 6, 3); ctx.fill();
  ctx.fillStyle = '#3F2A14'; roundRect(ctx, -5, 48, 10, BLADE - 52, 4); ctx.fill();
  ctx.fillStyle = '#FACC15'; ctx.beginPath(); ctx.arc(0, BLADE - 2, 5, 0, Math.PI * 2); ctx.fill();
}

new Game({
  id: 'rune-blades', title: 'Rune Blades', width: W, height: H,
  capabilities: { gamepad: false, keyboard: true },
  createScene(game): Scene {
    const seed = () => (Date.now() & 0x7fffffff) >>> 0;
    let r: Run = createRun(seed());
    let started = false, isBest = false, shake = 0, flash = 0;
    let bounce: { x: number; y: number; vx: number; vy: number; rot: number } | null = null;
    let shards: Array<{ x: number; y: number; vx: number; vy: number; a: number; c: string }> = [];
    let banner: { text: string; t: number } | null = null;
    let totalGems = game.getData<number>('gems') ?? 0;

    const act = () => {
      if (r.over) { if (!bounce || bounce.y > H) { r = createRun(seed()); isBest = false; started = false; } return; }
      if (!started) { started = true; game.sdk.gameStart(); }
      throwBlade(r);
    };

    return {
      onPointer(p) { if (p.kind === 'down') act(); },
      onAction() { act(); },
      update(dt) {
        const d = Math.min(dt, 0.05);
        for (let i = 0; i < 4; i++) step(r, d / 4);
        const pal = PALETTES[(r.levelNo - 1) % PALETTES.length]!;
        for (const e of r.events) {
          if (e === 'throw') game.sound.tone(520, 40, 'triangle', 0.05, 900);
          else if (e === 'stick') { game.sound.tone(160, 70, 'square', 0.07); shake = 0.08; flash = 0.12; }
          else if (e === 'gem') { game.sound.chord([880, 1175], 120); totalGems++; game.setData('gems', totalGems); }
          else if (e === 'clear') {
            game.sound.chord([523, 659, 784, 1047], 260);
            banner = { text: r.level.boss ? t('bossDown') : t('levelClear'), t: 1.1 };
            for (let i = 0; i < 26; i++) { const a = Math.random() * Math.PI * 2, s = 150 + Math.random() * 380; shards.push({ x: CX + Math.cos(a) * R * 0.6, y: CY + Math.sin(a) * R * 0.6, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 120, a: Math.random() * 6, c: i % 2 ? pal[0]! : pal[1]! }); }
          } else if (e === 'clash') {
            game.sound.tone(900, 60, 'square', 0.08); game.sound.tone(200, 400, 'sawtooth', 0.1, 70);
            bounce = { x: CX, y: CY + R + 4, vx: (Math.random() - 0.5) * 300, vy: 260, rot: 0 }; shake = 0.3;
            isBest = game.recordScore(r.score); game.sdk.gameOver(r.score);
          }
        }
        r.events = [];
        if (bounce) { bounce.vy += 1600 * dt; bounce.x += bounce.vx * dt; bounce.y += bounce.vy * dt; bounce.rot += 9 * dt; }
        for (const s of shards) { s.vy += 900 * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.a += 6 * dt; }
        shards = shards.filter((s) => s.y < H + 40);
        if (banner && (banner.t -= dt) <= 0) banner = null;
        shake = Math.max(0, shake - dt); flash = Math.max(0, flash - dt);
      },
      render(ctx) {
        const bg = ctx.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#1E1B4B'); bg.addColorStop(1, '#0B1020'); ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
        for (let i = 0; i < 40; i++) { ctx.fillStyle = `rgba(255,255,255,${0.05 + ((i * 37) % 10) / 60})`; ctx.fillRect((i * 151) % W, (i * 97) % H, 2, 2); }
        ctx.save(); if (shake > 0) ctx.translate((Math.random() - 0.5) * 10 * shake * 10, (Math.random() - 0.5) * 6 * shake * 10);
        const pal = PALETTES[(r.levelNo - 1) % PALETTES.length]!;
        if (r.breakT <= 0) {
          // Shield with stuck blades and gems, all rotating together.
          ctx.save(); ctx.translate(CX, CY); ctx.rotate(r.angle);
          for (const a of r.stuck) { ctx.save(); ctx.rotate(a - Math.PI / 2); ctx.translate(0, R - 14); drawBlade(ctx, false); ctx.restore(); }
          if (r.level.boss) { ctx.shadowColor = '#F43F5E'; ctx.shadowBlur = 30; }
          const g = ctx.createRadialGradient(-20, -20, 10, 0, 0, R); g.addColorStop(0, pal[0]!); g.addColorStop(1, pal[1]!);
          ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2); ctx.fill(); ctx.shadowBlur = 0;
          ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, 0, R - 6, 0, Math.PI * 2); ctx.stroke();
          ctx.strokeStyle = 'rgba(255,255,255,0.18)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, R * 0.55, 0, Math.PI * 2); ctx.stroke();
          for (let i = 0; i < 8; i++) { ctx.save(); ctx.rotate((i * Math.PI) / 4); ctx.strokeStyle = 'rgba(253,230,138,0.6)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-6, -R * 0.75); ctx.lineTo(0, -R * 0.62); ctx.lineTo(6, -R * 0.75); ctx.moveTo(0, -R * 0.62); ctx.lineTo(0, -R * 0.84); ctx.stroke(); ctx.restore(); }
          ctx.fillStyle = r.level.boss ? '#F43F5E' : '#FDE68A'; ctx.beginPath(); ctx.arc(0, 0, 14, 0, Math.PI * 2); ctx.fill();
          if (flash > 0) { ctx.fillStyle = `rgba(255,255,255,${flash * 2})`; ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2); ctx.fill(); }
          for (const a of r.gems) { ctx.save(); ctx.rotate(a); ctx.translate(R + 16, 0); ctx.rotate(Math.PI / 4); ctx.fillStyle = '#22D3EE'; ctx.fillRect(-10, -10, 20, 20); ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.fillRect(-10, -10, 8, 8); ctx.restore(); }
          ctx.restore();
        }
        for (const s of shards) { ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(s.a); ctx.fillStyle = s.c; ctx.beginPath(); ctx.moveTo(0, -16); ctx.lineTo(14, 10); ctx.lineTo(-12, 8); ctx.fill(); ctx.restore(); }
        if (r.flying) { ctx.save(); ctx.translate(CX, r.flying.y); drawBlade(ctx, true); ctx.restore(); }
        else if (!r.over && r.left > 0 && r.breakT <= 0) { ctx.save(); ctx.translate(CX, START_Y); drawBlade(ctx, true); ctx.restore(); }
        if (bounce) { ctx.save(); ctx.translate(bounce.x, bounce.y); ctx.rotate(bounce.rot); drawBlade(ctx, false); ctx.restore(); }
        ctx.restore();
        // HUD.
        text(ctx, String(r.score), W / 2, 72, 44, '#F8FAFC', 'center', 900);
        text(ctx, r.level.boss ? t('boss') : t('level', { n: r.levelNo }), W / 2, 104, 17, r.level.boss ? '#FDA4AF' : '#C4B5FD', 'center', 800);
        text(ctx, `${t('best')} ${Math.max(game.best, r.score)}`, 22, 40, 15, '#A5B4FC', 'left', 700);
        ctx.fillStyle = '#22D3EE'; ctx.save(); ctx.translate(W - 110, 34); ctx.rotate(Math.PI / 4); ctx.fillRect(-7, -7, 14, 14); ctx.restore();
        text(ctx, String(totalGems), W - 94, 40, 18, '#CFFAFE', 'left', 800);
        // Blades left, bottom-left.
        for (let i = 0; i < r.level.blades; i++) {
          ctx.save(); ctx.translate(30, H - 50 - i * 28); ctx.globalAlpha = i < r.left ? 1 : 0.2; ctx.scale(0.32, 0.32); drawBlade(ctx, false); ctx.restore();
        }
        ctx.globalAlpha = 1;
        if (!started && !r.over) text(ctx, t('help'), W / 2, H - 190, 18, '#E0E7FF', 'center', 700);
        if (banner) { ctx.globalAlpha = Math.min(1, banner.t * 2); text(ctx, banner.text, W / 2, CY + 10, 36, '#FDE68A', 'center', 900); ctx.globalAlpha = 1; }
        if (r.over && (!bounce || bounce.y > H * 0.7)) {
          overlay(ctx, W, H, t('gameOver'), isBest ? t('newBest', { score: r.score }) : t('scoreN', { score: r.score }));
          text(ctx, t('cleared', { n: r.cleared }), W / 2, H / 2 + 56, 17, '#CBD5E1');
          text(ctx, t('again'), W / 2, H / 2 + 88, 15, '#94A3B8');
        }
      },
    };
  },
});
