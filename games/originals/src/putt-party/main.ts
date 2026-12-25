import { Game, createI18n, drawButton, hit, overlay, roundRect, text, type Scene } from '@magic-games/game-engine';
import { BALL_R, HOLE_R, MAX_SPEED, MAX_STROKES, newRound, segments, startHole, step, strike, total, type Round } from './logic';
import { HOLES } from './holes';

const W = 600, H = 800;
const t = createI18n({
  en: { hole: 'Hole {n}/{m}', par: 'Par {n}', strokes: 'Strokes {n}', help: 'Drag back from the ball, aim, and let go', holeInOne: 'HOLE IN ONE!', names: 'Eagle!|Birdie!|Par|Bogey|Double bogey', next: 'Next hole', card: 'Total {s} (par {p})', splash: 'Splash! +1 stroke', replay: 'Tap to play again' },
  vi: { hole: 'Lỗ {n}/{m}', par: 'Par {n}', strokes: 'Số gậy {n}', help: 'Kéo ngược từ quả bóng, ngắm rồi thả tay', holeInOne: 'MỘT GẬY VÀO LỖ!', names: 'Eagle!|Birdie!|Par|Bogey|Double bogey', next: 'Lỗ tiếp theo', card: 'Tổng {s} gậy (par {p})', splash: 'Rơi xuống nước! +1 gậy', replay: 'Chạm để chơi lại' },
});

new Game({
  id: 'putt-party', title: 'Putt Party', width: W, height: H,
  capabilities: { gamepad: false, keyboard: false },
  singleTouch: true,
  createScene(game): Scene {
    let r: Round = newRound(); startHole(r, HOLES, 0);
    let segs = segments(HOLES[0]!);
    let drag: { x: number; y: number } | null = null, started = false, acc = 0, msg: { text: string; t: number } | null = null, finished = false, isBest = false;
    const nextBtn = { x: 175, y: 500, w: 250, h: 58, label: t('next') };
    const par = HOLES.reduce((s, h) => s + h.par, 0);
    const go = (i: number) => { startHole(r, HOLES, i); segs = segments(HOLES[i]!); };
    const shotVec = (p: { x: number; y: number }) => { const dx = r.ball.x - p.x, dy = r.ball.y - p.y; const k = 4.2; return { vx: dx * k, vy: dy * k }; };

    return {
      onPointer(p) {
        if (finished) { if (p.kind === 'up') { r = newRound(); go(0); finished = false; isBest = false; } return; }
        if (r.sunk) { if (p.kind === 'up' && hit(nextBtn, p.x, p.y)) { if (r.hole + 1 < HOLES.length) go(r.hole + 1); else { finished = true; const sc = Math.max(0, 200 - total(r) * 4); isBest = game.recordScore(sc); game.sdk.gameOver(sc); } } return; }
        if (r.ball.moving) return;
        if (p.lost) { drag = null; return; }
        if (p.kind === 'down') drag = { x: p.x, y: p.y };
        if ((p.kind === 'move' || p.kind === 'release') && drag) drag = { x: p.x, y: p.y };
        if (p.kind === 'release' && drag) {
          const v = shotVec(drag); drag = null;
          if (!started) { started = true; game.sdk.gameStart(); }
          if (strike(r, v.vx, v.vy)) game.sound.tone(300 + Math.min(1, Math.hypot(v.vx, v.vy) / MAX_SPEED) * 300, 50, 'triangle', 0.08);
        }
      },
      update(dt) {
        acc += Math.min(dt, 0.1);
        const h = HOLES[r.hole]!;
        while (acc >= 1 / 120) { acc -= 1 / 120; step(r, h, segs, 1 / 120); }
        for (const e of r.events) {
          if (e === 'wall') game.sound.tone(220, 30, 'square', 0.04);
          if (e === 'splash') { msg = { text: t('splash'), t: 1.4 }; game.sound.tone(400, 300, 'sine', 0.08, 120); }
          if (e === 'sink') {
            const s = r.strokes[r.hole]!, diff = s - h.par, names = t('names').split('|');
            msg = { text: s === 1 ? t('holeInOne') : names[Math.max(0, Math.min(4, diff + 2))]!, t: 99 };
            game.sound.chord(s === 1 ? [523, 659, 784, 1047, 1319] : [523, 659, 784], 220);
          }
        }
        r.events = [];
        // Too many strokes: pick the ball up and move on with the maximum.
        if (!r.sunk && !r.ball.moving && (r.strokes[r.hole] ?? 0) >= MAX_STROKES) { r.sunk = true; msg = { text: `${MAX_STROKES}`, t: 99 }; }
        if (msg && msg.t < 50 && (msg.t -= dt) <= 0) msg = null;
        if (!r.sunk && msg && msg.t > 50) msg = null;
      },
      render(ctx) {
        const h = HOLES[r.hole]!;
        ctx.fillStyle = '#14532D'; ctx.fillRect(0, 0, W, H);
        for (let y = 0; y < H; y += 40) { ctx.fillStyle = (y / 40) % 2 ? 'rgba(255,255,255,0.02)' : 'rgba(0,0,0,0.03)'; ctx.fillRect(0, y, W, 40); }
        // Green: fill the outer polygon, then cut inner walls as blocks.
        const [outer, ...inner] = h.walls;
        ctx.fillStyle = '#4ADE80'; ctx.beginPath(); outer!.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = '#78350F'; ctx.lineWidth = 10; ctx.lineJoin = 'round'; ctx.stroke();
        for (const s of h.sand) { ctx.fillStyle = '#FDE68A'; roundRect(ctx, s.x, s.y, s.w, s.h, 26); ctx.fill(); }
        for (const w of h.water) { ctx.fillStyle = '#38BDF8'; roundRect(ctx, w.x, w.y, w.w, w.h, 22); ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(w.x + 20, w.y + w.h / 2); ctx.quadraticCurveTo(w.x + w.w / 2, w.y + w.h / 2 - 10, w.x + w.w - 20, w.y + w.h / 2); ctx.stroke(); }
        for (const poly of inner) { ctx.fillStyle = '#78350F'; ctx.beginPath(); poly.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); ctx.fill(); }
        for (const [x, y, rad] of h.bumpers ?? []) { ctx.fillStyle = '#F43F5E'; ctx.beginPath(); ctx.arc(x, y, rad, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#FDA4AF'; ctx.beginPath(); ctx.arc(x - rad * 0.3, y - rad * 0.3, rad * 0.35, 0, Math.PI * 2); ctx.fill(); }
        // Cup and flag.
        ctx.fillStyle = '#052e16'; ctx.beginPath(); ctx.arc(h.cup[0], h.cup[1], HOLE_R, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#F8FAFC'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(h.cup[0], h.cup[1]); ctx.lineTo(h.cup[0], h.cup[1] - 56); ctx.stroke();
        ctx.fillStyle = '#EF4444'; ctx.beginPath(); ctx.moveTo(h.cup[0], h.cup[1] - 56); ctx.lineTo(h.cup[0] + 28, h.cup[1] - 46); ctx.lineTo(h.cup[0], h.cup[1] - 36); ctx.fill();
        // Aim.
        const b = r.ball;
        if (drag && !b.moving && !r.sunk) {
          const v = shotVec(drag), sp = Math.min(MAX_SPEED, Math.hypot(v.vx, v.vy)), a = Math.atan2(v.vy, v.vx), len = 40 + (sp / MAX_SPEED) * 140;
          const pw = sp / MAX_SPEED;
          ctx.strokeStyle = `hsl(${120 - pw * 120}, 90%, 50%)`; ctx.lineWidth = 6; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(b.x + Math.cos(a) * len, b.y + Math.sin(a) * len); ctx.stroke();
          ctx.setLineDash([4, 8]); ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(drag.x, drag.y); ctx.stroke(); ctx.setLineDash([]);
        }
        if (!r.sunk || b.x !== h.cup[0]) {
          ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.arc(b.x + 2, b.y + 3, BALL_R, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); ctx.arc(b.x, b.y, BALL_R, 0, Math.PI * 2); ctx.fill();
        }
        // HUD.
        text(ctx, t('hole', { n: r.hole + 1, m: HOLES.length }), 24, 40, 26, '#F0FDF4', 'left', 900);
        text(ctx, t('par', { n: h.par }), 24, 72, 16, '#BBF7D0', 'left', 700);
        text(ctx, t('strokes', { n: r.strokes[r.hole] ?? 0 }), W - 24, 40, 20, '#F0FDF4', 'right', 800);
        text(ctx, t('card', { s: total(r), p: HOLES.slice(0, r.hole + 1).reduce((s, x) => s + x.par, 0) }), W - 24, 72, 14, '#BBF7D0', 'right', 600);
        if (!started) text(ctx, t('help'), W / 2, 100, 15, '#F0FDF4', 'center', 700);
        if (msg) text(ctx, msg.text, W / 2, 440, 40, '#FACC15', 'center', 900);
        if (r.sunk && !finished) drawButton(ctx, nextBtn, '#16A34A');
        if (finished) {
          overlay(ctx, W, H, t('card', { s: total(r), p: par }), isBest ? t('newBest', { score: Math.max(0, 200 - total(r) * 4) }) : t('scoreN', { score: Math.max(0, 200 - total(r) * 4) }));
          text(ctx, t('replay'), W / 2, H / 2 + 60, 16, '#CBD5E1');
        }
      },
    };
  },
});
