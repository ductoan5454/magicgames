import { Game, createI18n, overlay, roundRect, text, type Scene } from '@magic-games/game-engine';
import { BALL_R, FLOOR, MAX_MISSES, board, createCourt, launchVelocity, preview, relocate, rimPoints, shoot, step, type Court } from './logic';

const W = 600, H = 800;
const t = createI18n({
  en: { help: 'Pull back from the ball and let go to shoot', swish: 'SWISH! +{n}', score: 'Score! +{n}', streak: 'Streak x{n}', miss: 'Miss', made: '{m}/{s} shots' },
  vi: { help: 'Kéo ngược từ quả bóng rồi thả tay để ném', swish: 'VÀO LƯỚI SẠCH! +{n}', score: 'Vào rổ! +{n}', streak: 'Chuỗi x{n}', miss: 'Trượt', made: 'Trúng {m}/{s} cú' },
});

new Game({
  id: 'hoop-flick', title: 'Hoop Flick', width: W, height: H,
  capabilities: { gamepad: false, keyboard: false },
  singleTouch: true,
  createScene(game): Scene {
    const seed = () => (Date.now() & 0x7fffffff) >>> 0;
    let c: Court = createCourt(seed());
    relocate(c); c.makes = 0;
    let pull: { x: number; y: number; cx: number; cy: number } | null = null, acc = 0, started = false, isBest = false;
    let popup: { text: string; color: string; t: number } | null = null, net = 0, shake = 0;
    let lastScore = 0;

    return {
      onPointer(p) {
        if (c.over) { if (p.kind === 'up') { c = createCourt(seed()); relocate(c); c.makes = 0; isBest = false; lastScore = 0; } return; }
        if (c.ball.live) return;
        if (p.lost) { pull = null; return; }
        if (p.kind === 'down') pull = { x: p.x, y: p.y, cx: p.x, cy: p.y };
        if ((p.kind === 'move' || p.kind === 'release') && pull) { pull.cx = p.x; pull.cy = p.y; }
        if (p.kind === 'release' && pull) {
          const dx = pull.cx - pull.x, dy = pull.cy - pull.y;
          pull = null;
          if (Math.hypot(dx, dy) < 18) return;
          const v = launchVelocity(dx, dy);
          if (!started) { started = true; game.sdk.gameStart(); }
          if (shoot(c, v.vx, v.vy)) game.sound.tone(240, 70, 'sine', 0.08, 360);
        }
      },
      update(dt) {
        acc += Math.min(dt, 0.1);
        while (acc >= 1 / 120) { acc -= 1 / 120; step(c, 1 / 120); }
        for (const e of c.events) {
          if (e === 'swish' || e === 'score') {
            const n = c.score - lastScore; lastScore = c.score; net = 0.5;
            popup = { text: t(e, { n }), color: e === 'swish' ? '#FACC15' : '#F8FAFC', t: 1 };
            game.sound.chord(e === 'swish' ? [784, 988, 1175] : [659, 784], 140);
          } else if (e === 'rim') game.sound.tone(700, 60, 'square', 0.05);
          else if (e === 'board') game.sound.tone(150, 80, 'triangle', 0.09);
          else if (e === 'bounce') game.sound.tone(110, 60, 'sine', 0.08);
          else if (e === 'miss') { popup = { text: t('miss'), color: '#FCA5A5', t: 0.8 }; shake = 0.2; }
          else if (e === 'over') { isBest = game.recordScore(c.score); game.sdk.gameOver(c.score); game.sound.tone(220, 500, 'sawtooth', 0.1, 90); }
        }
        c.events = [];
        if (popup && (popup.t -= dt) <= 0) popup = null;
        net = Math.max(0, net - dt); shake = Math.max(0, shake - dt);
      },
      render(ctx) {
        const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#1E3A8A'); g.addColorStop(0.75, '#312E81'); g.addColorStop(1, '#1E1B4B'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
        // Arena lights and floor.
        for (let i = 0; i < 6; i++) { ctx.fillStyle = 'rgba(255,255,255,0.05)'; ctx.beginPath(); ctx.arc(60 + i * 100, 40, 26, 0, Math.PI * 2); ctx.fill(); }
        ctx.fillStyle = '#B45309'; ctx.fillRect(0, FLOOR, W, H - FLOOR);
        ctx.fillStyle = 'rgba(0,0,0,0.12)'; for (let x = 0; x < W; x += 40) ctx.fillRect(x, FLOOR, 2, H - FLOOR);
        ctx.save(); if (shake > 0) ctx.translate((Math.random() - 0.5) * 6, 0);
        const h = c.hoop, bd = board(h), [l, r] = rimPoints(h);
        // Pole and backboard.
        ctx.fillStyle = '#64748B'; ctx.fillRect(bd.x + 10, bd.top + 40, 10, FLOOR - bd.top - 40);
        ctx.fillStyle = 'rgba(241,245,249,0.92)'; roundRect(ctx, bd.x, bd.top, 12, bd.bottom - bd.top, 4); ctx.fill();
        ctx.strokeStyle = '#EF4444'; ctx.lineWidth = 3; ctx.strokeRect(bd.x + 2, h.y - 50, 8, 40);
        // Net (sways after a make).
        const sway = Math.sin(net * 30) * net * 8;
        ctx.strokeStyle = 'rgba(248,250,252,0.85)'; ctx.lineWidth = 2;
        for (let i = 0; i <= 4; i++) {
          const top = l!.x + ((r!.x - l!.x) * i) / 4, bot = l!.x + 14 + ((r!.x - l!.x - 28) * i) / 4;
          ctx.beginPath(); ctx.moveTo(top, h.y); ctx.lineTo(bot + sway, h.y + 52 + net * 20); ctx.stroke();
        }
        for (let k = 1; k <= 3; k++) { const y = h.y + k * 16, inset = k * 4.5; ctx.beginPath(); ctx.moveTo(l!.x + inset + sway * k / 3, y); ctx.lineTo(r!.x - inset + sway * k / 3, y); ctx.stroke(); }
        // Aim preview: only the first part of the arc, so judging the rest is up to you.
        const b = c.ball;
        if (pull && !b.live) {
          const v = launchVelocity(pull.cx - pull.x, pull.cy - pull.y);
          preview(c, v.vx, v.vy, 0.32, 1 / 30).forEach((p, i) => { ctx.fillStyle = `rgba(255,255,255,${0.8 - i * 0.07})`; ctx.beginPath(); ctx.arc(p.x, p.y, 5 - i * 0.3, 0, Math.PI * 2); ctx.fill(); });
          ctx.strokeStyle = 'rgba(250,204,21,0.6)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(b.x + (pull.cx - pull.x) * 0.6, b.y + (pull.cy - pull.y) * 0.6); ctx.stroke();
        }
        // Ball (drawn before the front of the rim so it looks like it goes through).
        ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.ellipse(b.x, FLOOR + 4, BALL_R * (0.6 + Math.min(1, b.y / FLOOR) * 0.4), 6, 0, 0, Math.PI * 2); ctx.fill();
        const rot = b.live ? b.x / BALL_R : 0;
        ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(rot);
        ctx.fillStyle = '#F97316'; ctx.beginPath(); ctx.arc(0, 0, BALL_R, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#7C2D12'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-BALL_R, 0); ctx.lineTo(BALL_R, 0); ctx.moveTo(0, -BALL_R); ctx.lineTo(0, BALL_R); ctx.stroke();
        ctx.beginPath(); ctx.arc(-BALL_R * 1.1, 0, BALL_R * 0.75, -0.9, 0.9); ctx.stroke(); ctx.beginPath(); ctx.arc(BALL_R * 1.1, 0, BALL_R * 0.75, Math.PI - 0.9, Math.PI + 0.9); ctx.stroke();
        ctx.restore();
        ctx.strokeStyle = '#EA580C'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(l!.x, h.y); ctx.lineTo(r!.x, h.y); ctx.stroke();
        ctx.restore();
        // HUD.
        text(ctx, t('scoreN', { score: c.score }), 24, 40, 28, '#F8FAFC', 'left', 900);
        text(ctx, `${t('best')} ${Math.max(game.best, c.score)}`, 24, 72, 15, '#C7D2FE', 'left', 700);
        for (let i = 0; i < MAX_MISSES; i++) { ctx.fillStyle = i < MAX_MISSES - c.misses ? '#F97316' : 'rgba(255,255,255,0.15)'; ctx.beginPath(); ctx.arc(W - 30 - i * 30, 38, 11, 0, Math.PI * 2); ctx.fill(); }
        if (c.streak > 1) text(ctx, t('streak', { n: Math.min(5, c.streak) }), W - 24, 72, 16, '#FACC15', 'right', 800);
        if (popup) { ctx.globalAlpha = Math.min(1, popup.t * 2); text(ctx, popup.text, W / 2, 170 - (1 - popup.t) * 30, 34, popup.color, 'center', 900); ctx.globalAlpha = 1; }
        if (!started) text(ctx, t('help'), W / 2, 130, 17, '#E0E7FF', 'center', 700);
        if (c.over) {
          overlay(ctx, W, H, t('gameOver'), isBest ? t('newBest', { score: c.score }) : t('scoreN', { score: c.score }));
          text(ctx, t('made', { m: c.makes, s: c.shots }), W / 2, H / 2 + 56, 17, '#CBD5E1');
          text(ctx, t('again'), W / 2, H / 2 + 88, 15, '#94A3B8');
        }
      },
    };
  },
});
