import { Game, createI18n, createRng, roundRect, text, type Scene } from '@magic-games/game-engine';
import { ARROWS, aim, newRound, release, roundScore, startDraw, step, sway, type Shot, type State } from './logic';

const W = 600, H = 1000, CX = 300, CY = 400;
const RING = ['#F8FAFC', '#F8FAFC', '#1E293B', '#1E293B', '#3B82F6', '#3B82F6', '#EF4444', '#EF4444', '#FACC15', '#FACC15'];
const t = createI18n({
  en: { title: 'Bullseye Bow', hold: 'Press and hold to draw, drag to aim, release to shoot', round: 'Round {n}', wind: 'Wind', need: 'Need {n}', pass: 'Qualified!', fail: 'Not enough points', next: 'Tap for the next round', total: 'Total {n}', x: 'Bullseye!' },
  vi: { title: 'Bullseye Bow', hold: 'Giữ để kéo cung, kéo để ngắm, thả tay để bắn', round: 'Vòng {n}', wind: 'Gió', need: 'Cần {n}', pass: 'Đạt chuẩn!', fail: 'Chưa đủ điểm', next: 'Chạm để sang vòng mới', total: 'Tổng {n}', x: 'Hồng tâm!' },
});

new Game({
  id: 'bullseye-bow', title: 'Bullseye Bow', width: W, height: H,
  capabilities: { gamepad: false, keyboard: true },
  singleTouch: true,
  createScene(game): Scene {
    const rng = createRng(Date.now() >>> 0);
    let s: State = newRound(0, rng), lx = 0, ly = 0, fly: { shot: Shot; t: number } | null = null, endT = 0, started = false, reported = false, popT = 0, pop = '';
    const R = () => 150 * Math.sqrt(30 / s.dist);
    const doRelease = () => {
      const shot = release(s); if (!shot) return;
      fly = { shot, t: 0 }; game.sound.tone(900, 90, 'triangle', 0.05, 300);
    };
    const tapAfter = () => {
      if (endT < 0.5 || fly) return;
      if (s.over) { s = newRound(0, rng); reported = false; endT = 0; return; }
      if (s.roundDone) { s = newRound(s.round + 1, rng, s.total); endT = 0; }
    };
    return {
      onPointer(p) {
        if (s.roundDone || s.over) { if (p.kind === 'down') tapAfter(); return; }
        if (fly) return;
        if (p.kind === 'down') { if (!started) { started = true; game.sdk.gameStart(); } lx = p.x; ly = p.y; startDraw(s); game.sound.tone(180, 120, 'sine', 0.03, 240); }
        else if (p.kind === 'move' && s.drawing) { aim(s, (p.x - lx) / R() * 0.6, (p.y - ly) / R() * 0.6); lx = p.x; ly = p.y; }
        else if (p.kind === 'release') { if (p.lost) s.drawing = false; else doRelease(); }
      },
      onAction() { if (s.roundDone || s.over) tapAfter(); else if (!s.drawing && !fly) { startDraw(s); if (!started) { started = true; game.sdk.gameStart(); } } },
      onKey(c) {
        if (!s.drawing) return;
        const d = 0.04;
        if (c === 'ArrowLeft') aim(s, -d, 0); else if (c === 'ArrowRight') aim(s, d, 0); else if (c === 'ArrowUp') aim(s, 0, -d); else if (c === 'ArrowDown') aim(s, 0, d);
      },
      onKeyUp(c) { if ((c === 'Space' || c === 'Enter') && s.drawing) doRelease(); },
      update(dt) {
        dt = Math.min(dt, 0.05);
        step(s, dt); popT = Math.max(0, popT - dt);
        if (fly) {
          fly.t += dt;
          if (fly.t > 0.35) {
            const sh = fly.shot; fly = null;
            if (sh.pts >= 10) { pop = sh.x10 ? t('x') : '10'; game.sound.chord([784, 988, 1319], 260); }
            else { pop = sh.pts ? String(sh.pts) : '✕'; game.sound.tone(sh.pts ? 300 + sh.pts * 40 : 140, 90, 'square', 0.04); }
            popT = 0.9;
          }
        }
        if ((s.roundDone || s.over) && !fly) {
          endT += dt;
          if (s.over && !reported) { reported = true; game.recordScore(s.total); game.sdk.gameOver(s.total); }
        }
      },
      render(ctx) {
        const sky = ctx.createLinearGradient(0, 0, 0, 640); sky.addColorStop(0, '#7DD3FC'); sky.addColorStop(1, '#E0F2FE');
        ctx.fillStyle = sky; ctx.fillRect(0, 0, W, 640);
        ctx.fillStyle = '#86EFAC'; ctx.fillRect(0, 560, W, 440);
        ctx.fillStyle = '#4ADE80'; for (let i = 0; i < 12; i++) ctx.fillRect(0, 600 + i * 34, W, 14);
        const r = R();
        // stand + target
        ctx.fillStyle = '#92400E'; ctx.fillRect(CX - r * 0.7, CY + r * 0.6, 14, 640 - CY); ctx.fillRect(CX + r * 0.7 - 14, CY + r * 0.6, 14, 640 - CY);
        ctx.fillStyle = '#FEF3C7'; ctx.beginPath(); ctx.arc(CX, CY, r * 1.08, 0, 7); ctx.fill();
        for (let i = 0; i < 10; i++) {
          ctx.fillStyle = RING[i]!; ctx.beginPath(); ctx.arc(CX, CY, r * (1 - i * 0.1), 0, 7); ctx.fill();
          ctx.strokeStyle = i === 2 || i === 3 ? '#64748B' : '#1E293B'; ctx.lineWidth = 1; ctx.stroke();
        }
        ctx.strokeStyle = '#1E293B'; ctx.beginPath(); ctx.arc(CX, CY, r * 0.05, 0, 7); ctx.stroke();
        for (const a of s.arrows) if (!fly || fly.shot !== a) arrowMark(ctx, CX + a.x * r, CY + a.y * r);
        if (fly) {
          const k = fly.t / 0.35, x = CX + fly.shot.x * r, y = CY + fly.shot.y * r;
          const fx = x + (1 - k) * (CX - x) * 0.2, fy = y + (1 - k) * 380, sz = 1 + (1 - k) * 3;
          ctx.strokeStyle = '#78350F'; ctx.lineWidth = 3 * sz; ctx.beginPath(); ctx.moveTo(fx, fy); ctx.lineTo(fx, fy + 30 * sz); ctx.stroke();
        }
        // crosshair
        if (!s.roundDone && !fly) {
          const [sx, sy] = sway(s), x = CX + (s.aimX + sx) * r, y = CY + (s.aimY + sy) * r;
          ctx.strokeStyle = s.drawing ? '#DC2626' : 'rgba(30,41,59,0.6)'; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.arc(x, y, 16, 0, 7); ctx.moveTo(x - 26, y); ctx.lineTo(x - 8, y); ctx.moveTo(x + 8, y); ctx.lineTo(x + 26, y); ctx.moveTo(x, y - 26); ctx.lineTo(x, y - 8); ctx.moveTo(x, y + 8); ctx.lineTo(x, y + 26); ctx.stroke();
        }
        if (popT > 0) { ctx.globalAlpha = Math.min(1, popT * 2); text(ctx, pop, CX, CY - r - 40 - (0.9 - popT) * 40, 40, '#B91C1C', 'center', 900); ctx.globalAlpha = 1; }
        // HUD
        roundRect(ctx, 16, 16, 568, 76, 16); ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.fill();
        text(ctx, t('round', { n: s.round + 1 }), 36, 44, 22, '#0F172A', 'left', 800);
        text(ctx, `${s.dist} m · ${t('need', { n: s.need })}`, 36, 74, 16, '#475569', 'left', 600);
        text(ctx, String(roundScore(s)), W / 2, 56, 40, '#0F172A', 'center', 800);
        text(ctx, t('total', { n: s.total }), W - 36, 44, 18, '#0F172A', 'right', 700);
        // wind
        const wx = W - 130, wy = 74, wl = Math.min(60, Math.abs(s.wind) * 6) * Math.sign(s.wind);
        text(ctx, `${t('wind')} ${Math.abs(s.wind).toFixed(1)}`, W - 36, 74, 16, '#475569', 'right', 600);
        if (wl) { ctx.strokeStyle = '#0284C7'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(wx - wl / 2 - 40, wy); ctx.lineTo(wx + wl / 2 - 40, wy); ctx.lineTo(wx + wl / 2 - 40 - Math.sign(wl) * 8, wy - 6); ctx.moveTo(wx + wl / 2 - 40, wy); ctx.lineTo(wx + wl / 2 - 40 - Math.sign(wl) * 8, wy + 6); ctx.stroke(); }
        // arrows left
        for (let i = 0; i < ARROWS; i++) {
          const x = 180 + i * 60, used = i < s.arrows.length;
          ctx.strokeStyle = used ? 'rgba(15,23,42,0.25)' : '#78350F'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(x, 900); ctx.lineTo(x, 960); ctx.stroke();
          ctx.fillStyle = used ? 'rgba(15,23,42,0.25)' : '#DC2626'; ctx.beginPath(); ctx.moveTo(x - 8, 960); ctx.lineTo(x, 975); ctx.lineTo(x + 8, 960); ctx.fill();
          if (used) text(ctx, String(s.arrows[i]!.pts), x, 880, 20, '#0F172A', 'center', 800);
        }
        // bow tension
        if (s.drawing) { const k = Math.min(1, s.drawT / 1.2); roundRect(ctx, 150, 820, 300, 14, 7); ctx.fillStyle = 'rgba(15,23,42,0.2)'; ctx.fill(); roundRect(ctx, 150, 820, 300 * k, 14, 7); ctx.fillStyle = s.drawT > 3 ? '#F97316' : '#16A34A'; ctx.fill(); }
        if (!started) { text(ctx, t('title'), W / 2, 700, 52, '#14532D', 'center', 800); text(ctx, t('hold'), W / 2, 750, 18, '#166534', 'center', 700); }
        if ((s.roundDone || s.over) && !fly && endT > 0.3) {
          ctx.fillStyle = 'rgba(2,6,23,0.6)'; ctx.fillRect(0, 0, W, H);
          const ok = !s.over;
          text(ctx, ok ? t('pass') : t('fail'), W / 2, 420, 44, ok ? '#86EFAC' : '#FCA5A5', 'center', 800);
          text(ctx, `${roundScore(s)} / ${s.need}`, W / 2, 480, 30, '#F8FAFC', 'center', 700);
          text(ctx, t('total', { n: s.total }), W / 2, 525, 22, '#E2E8F0', 'center', 600);
          if (s.over && game.best) text(ctx, `${t('best')}: ${game.best}`, W / 2, 560, 18, '#CBD5E1', 'center', 600);
          if (endT > 0.5) text(ctx, ok ? t('next') : t('again'), W / 2, 620, 20, '#F8FAFC', 'center', 700);
        }
      },
    };
  },
});

function arrowMark(ctx: CanvasRenderingContext2D, x: number, y: number) {
  ctx.fillStyle = '#0F172A'; ctx.beginPath(); ctx.arc(x, y, 4, 0, 7); ctx.fill();
  ctx.strokeStyle = '#78350F'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 10, y + 22); ctx.stroke();
  ctx.fillStyle = '#DC2626'; ctx.beginPath(); ctx.moveTo(x + 8, y + 18); ctx.lineTo(x + 18, y + 26); ctx.lineTo(x + 10, y + 30); ctx.fill();
}
