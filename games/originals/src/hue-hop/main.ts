import { Game, createI18n, createRng, text, type Scene } from '@magic-games/game-engine';
import { BALL_R, COLORS, X, newGame, step, tap, type Obstacle, type State } from './logic';

const W = 600, H = 1000;
const t = createI18n({
  en: { title: 'Hue Hop', tap: 'Tap to hop', rule: 'Only pass through your own colour', over: 'Wrong colour!' },
  vi: { title: 'Hue Hop', tap: 'Chạm để nảy lên', rule: 'Chỉ đi qua được phần cùng màu với bóng', over: 'Sai màu rồi!' },
});

new Game({
  id: 'hue-hop', title: 'Hue Hop', width: W, height: H,
  capabilities: { gamepad: false, keyboard: true },
  createScene(game): Scene {
    const rng = createRng(Date.now() >>> 0);
    let s: State = newGame(rng), cam = 0, deadT = 0, parts: { x: number; y: number; vx: number; vy: number; c: string }[] = [], reported = false;
    const sy = (y: number) => 520 + (y - cam);
    const hop = () => {
      if (s.dead) { if (deadT > 0.7) { s = newGame(rng); cam = 0; parts = []; reported = false; } return; }
      if (!s.started) game.sdk.gameStart();
      tap(s);
    };
    return {
      onPointer(p) { if (p.kind === 'down') hop(); },
      onAction() { hop(); },
      update(dt) {
        dt = Math.min(dt, 0.05);
        const wasDead = s.dead;
        step(s, dt, rng);
        for (const e of s.events) {
          if (e === 'jump') game.sound.tone(520, 40, 'sine', 0.05, 700);
          else if (e === 'star') game.sound.chord([784, 1047], 90);
          else if (e === 'swap') game.sound.tone(660, 90, 'triangle', 0.06, 990);
        }
        s.events = [];
        if (!wasDead && s.dead) {
          deadT = 0;
          for (let i = 0; i < 36; i++) { const a = rng() * Math.PI * 2, v = 150 + rng() * 350; parts.push({ x: X, y: s.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, c: COLORS[i % 4]! }); }
          game.sound.tone(160, 260, 'sawtooth', 0.07, 60);
        }
        if (s.dead) {
          deadT += dt;
          for (const q of parts) { q.vy += 900 * dt; q.x += q.vx * dt; q.y += q.vy * dt; }
          if (!reported) { reported = true; game.recordScore(s.score); game.sdk.gameOver(s.score); }
        }
        cam += (Math.min(cam, s.top) - cam) * Math.min(1, dt * 8);
        if (s.top < cam) cam += (s.top - cam) * Math.min(1, dt * 6);
      },
      render(ctx) {
        ctx.fillStyle = '#0B0F1A'; ctx.fillRect(0, 0, W, H);
        const tm = s.time;
        for (const o of s.obstacles) { const y = sy(o.y); if (y < -260 || y > H + 260) continue; drawObstacle(ctx, o, y, tm); }
        for (const p of s.pickups) {
          if (p.taken) continue;
          const y = sy(p.y); if (y < -40 || y > H + 40) continue;
          if (p.kind === 'star') star(ctx, X, y, 16, '#F8FAFC');
          else for (let k = 0; k < 4; k++) { ctx.fillStyle = COLORS[k]!; ctx.beginPath(); ctx.moveTo(X, y); ctx.arc(X, y, 16, k * Math.PI / 2 + tm, (k + 1) * Math.PI / 2 + tm); ctx.closePath(); ctx.fill(); }
        }
        if (!s.dead) { ctx.fillStyle = COLORS[s.color]!; ctx.shadowColor = COLORS[s.color]!; ctx.shadowBlur = 18; ctx.beginPath(); ctx.arc(X, sy(s.y), BALL_R, 0, 7); ctx.fill(); ctx.shadowBlur = 0; }
        for (const q of parts) { ctx.fillStyle = q.c; ctx.beginPath(); ctx.arc(q.x, sy(q.y), 5, 0, 7); ctx.fill(); }
        text(ctx, String(s.score), 30, 64, 48, '#F8FAFC', 'left', 800);
        if (game.best) text(ctx, `${t('best')}: ${game.best}`, W - 24, 56, 18, '#94A3B8', 'right', 600);
        if (!s.started) {
          text(ctx, t('title'), W / 2, 820, 54, '#F8FAFC', 'center', 800);
          text(ctx, t('tap'), W / 2, 870, 22, '#FDE68A', 'center', 700);
          text(ctx, t('rule'), W / 2, 905, 16, '#94A3B8', 'center', 600);
        }
        if (s.dead && deadT > 0.4) {
          ctx.fillStyle = 'rgba(2,6,23,0.6)'; ctx.fillRect(0, 0, W, H);
          text(ctx, t('over'), W / 2, 420, 40, '#FCA5A5', 'center', 800);
          text(ctx, t('scoreN', { score: s.score }), W / 2, 480, 28, '#F8FAFC', 'center', 700);
          text(ctx, `${t('best')}: ${game.best}`, W / 2, 520, 20, '#CBD5E1', 'center', 600);
          if (deadT > 0.7) text(ctx, t('again'), W / 2, 590, 18, '#E2E8F0', 'center', 600);
        }
      },
    };
  },
});

function drawObstacle(ctx: CanvasRenderingContext2D, o: Obstacle, y: number, tm: number) {
  ctx.lineCap = 'butt';
  if (o.kind === 'ring' || o.kind === 'double') {
    const rings = o.kind === 'double' ? [{ r: o.r, sign: 1 }, { r: o.r - o.thick - 6, sign: -1 }] : [{ r: o.r, sign: 1 }];
    for (const ring of rings) {
      const a = o.a0 + o.w * tm * ring.sign;
      for (let k = 0; k < 4; k++) { ctx.strokeStyle = COLORS[k]!; ctx.lineWidth = o.thick; ctx.beginPath(); ctx.arc(X, y, ring.r, a + k * Math.PI / 2, a + (k + 1) * Math.PI / 2); ctx.stroke(); }
    }
  } else if (o.kind === 'bars') {
    const off = o.off0 + o.v * tm, span = o.seg * 4;
    for (let x = ((off % span) + span) % span - span; x < W; x += o.seg) {
      const k = Math.round((((x - off) % span) + span) % span / o.seg) % 4;
      ctx.fillStyle = COLORS[k]!; ctx.fillRect(x, y - o.thick / 2, o.seg, o.thick);
    }
  } else {
    const a = o.a0 + o.w * tm;
    ctx.lineCap = 'round';
    for (let k = 0; k < 4; k++) { const ang = a + k * Math.PI / 2; ctx.strokeStyle = COLORS[k]!; ctx.lineWidth = o.thick; ctx.beginPath(); ctx.moveTo(o.cx, y); ctx.lineTo(o.cx + Math.cos(ang) * o.len, y + Math.sin(ang) * o.len); ctx.stroke(); }
    ctx.fillStyle = '#0B0F1A'; ctx.beginPath(); ctx.arc(o.cx, y, 8, 0, 7); ctx.fill();
  }
}
function star(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, c: string) {
  ctx.fillStyle = c; ctx.beginPath();
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r; i ? ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr) : ctx.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
  ctx.closePath(); ctx.fill();
}
