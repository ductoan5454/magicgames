import { Game, createI18n, overlay, roundRect, text, type Scene } from '@magic-games/game-engine';
import { COLS, createHop, hop, score, step, type Hop } from './logic';

const W = 600, H = 800, C = W / COLS;
const CAR_COLORS = ['#EF4444', '#3B82F6', '#F59E0B', '#8B5CF6', '#10B981', '#EC4899'];
const t = createI18n({
  en: { help: 'Tap to hop forward, swipe to hop sideways or back', car: 'Splat! Watch the cars', water: 'Splash! Ride the logs', train: 'Mind the trains!', eagle: 'Too slow, the hawk got you!', edge: 'Swept away by the river' },
  vi: { help: 'Chạm để nhảy lên, vuốt để nhảy sang ngang hoặc lùi lại', car: 'Bẹp! Coi chừng xe', water: 'Tõm! Hãy nhảy lên khúc gỗ', train: 'Coi chừng tàu hỏa!', eagle: 'Chậm quá, diều hâu bắt mất rồi!', edge: 'Bị nước cuốn trôi' },
});

new Game({
  id: 'hop-across', title: 'Hop Across', width: W, height: H,
  capabilities: { gamepad: true },
  createScene(game): Scene {
    const seed = () => (Date.now() & 0x7fffffff) >>> 0;
    let h: Hop = createHop(seed());
    let started = false, isBest = false, view = h.camera, anim = 0, fromX = h.x, fromY = h.y, facing = 0, reported = false;
    const tryHop = (dx: number, dy: number) => {
      if (h.dead) { h = createHop(seed()); view = h.camera; started = false; isBest = false; reported = false; fromX = h.x; fromY = h.y; return; }
      if (!started) { started = true; game.sdk.gameStart(); }
      const px = h.x, py = h.y;
      if (hop(h, dx, dy)) { fromX = px; fromY = py; anim = 0.12; facing = dx; game.sound.tone(660, 40, 'square', 0.04, 880); }
    };
    return {
      onDirection(d) { if (d === 'up') tryHop(0, 1); if (d === 'down') tryHop(0, -1); if (d === 'left') tryHop(-1, 0); if (d === 'right') tryHop(1, 0); },
      onAction() { tryHop(0, 1); },
      onPointer(p) { if (p.kind === 'up') tryHop(0, 1); },
      update(dt) {
        step(h, dt);
        anim = Math.max(0, anim - dt);
        view += (Math.max(h.camera, h.y - 5) - view) * Math.min(1, dt * 4);
        if (h.dead && !reported) {
          reported = true; isBest = game.recordScore(score(h)); game.sdk.gameOver(score(h));
          game.sound.tone(h.cause === 'water' ? 300 : 180, 400, h.cause === 'water' ? 'sine' : 'sawtooth', 0.1, 80);
        }
      },
      render(ctx) {
        const rowY = (r: number) => H - (r - view + 1) * C - 40;
        const first = Math.floor(view) - 2, last = Math.min(h.rows.length - 1, Math.ceil(view + H / C) + 1);
        for (let r = first; r <= last; r++) {
          const y = rowY(r);
          if (r < 0) { ctx.fillStyle = r % 2 ? '#86EFAC' : '#4ADE80'; ctx.fillRect(0, y, W, C); continue; }
          const row = h.rows[r]!;
          if (row.kind === 'grass') {
            ctx.fillStyle = r % 2 ? '#86EFAC' : '#4ADE80'; ctx.fillRect(0, y, W, C);
            for (const c of row.trees) { ctx.fillStyle = '#78350F'; ctx.fillRect(c * C + C / 2 - 5, y + C * 0.55, 10, C * 0.35); ctx.fillStyle = '#15803D'; ctx.beginPath(); ctx.arc(c * C + C / 2, y + C * 0.42, C * 0.34, 0, Math.PI * 2); ctx.fill(); }
          } else if (row.kind === 'road') {
            ctx.fillStyle = '#475569'; ctx.fillRect(0, y, W, C);
            ctx.fillStyle = 'rgba(255,255,255,0.5)'; for (let x = 10; x < W; x += 60) ctx.fillRect(x, y + C - 3, 30, 3);
            row.movers.forEach((m, i) => {
              const x = m.x * C, w = m.len * C - 8;
              ctx.fillStyle = CAR_COLORS[(r + i) % CAR_COLORS.length]!; roundRect(ctx, x + 4, y + 10, w, C - 20, 10); ctx.fill();
              ctx.fillStyle = 'rgba(224,242,254,0.85)'; const fx = row.speed > 0 ? x + w - 18 : x + 10; ctx.fillRect(fx, y + 16, 12, C - 32);
              ctx.fillStyle = '#111827'; ctx.fillRect(x + 12, y + 6, 12, 6); ctx.fillRect(x + w - 16, y + 6, 12, 6); ctx.fillRect(x + 12, y + C - 12, 12, 6); ctx.fillRect(x + w - 16, y + C - 12, 12, 6);
            });
          } else if (row.kind === 'river') {
            ctx.fillStyle = '#38BDF8'; ctx.fillRect(0, y, W, C);
            ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 2; for (let x = (h.t * 30 * Math.sign(row.speed)) % 80 - 80; x < W; x += 80) { ctx.beginPath(); ctx.moveTo(x, y + C / 2); ctx.quadraticCurveTo(x + 20, y + C / 2 - 6, x + 40, y + C / 2); ctx.stroke(); }
            for (const m of row.movers) { ctx.fillStyle = '#92400E'; roundRect(ctx, m.x * C + 2, y + 8, m.len * C - 4, C - 16, 12); ctx.fill(); ctx.fillStyle = '#B45309'; ctx.fillRect(m.x * C + 10, y + C / 2 - 2, m.len * C - 20, 4); }
          } else {
            ctx.fillStyle = '#A8A29E'; ctx.fillRect(0, y, W, C);
            ctx.fillStyle = '#57534E'; for (let x = 0; x < W; x += 24) ctx.fillRect(x, y + 8, 10, C - 16);
            ctx.fillStyle = '#44403C'; ctx.fillRect(0, y + 18, W, 4); ctx.fillRect(0, y + C - 22, W, 4);
            ctx.fillStyle = row.warn && Math.floor(h.t * 8) % 2 ? '#EF4444' : '#7F1D1D'; ctx.beginPath(); ctx.arc(W - 20, y + 14, 8, 0, Math.PI * 2); ctx.fill();
            for (const m of row.movers) { ctx.fillStyle = '#DC2626'; roundRect(ctx, m.x * C, y + 6, m.len * C, C - 12, 8); ctx.fill(); ctx.fillStyle = '#FDE68A'; for (let k = 0; k < m.len; k++) ctx.fillRect(m.x * C + k * C + 10, y + 16, C - 20, 12); }
          }
        }
        // Hero with a little hop arc.
        const k = anim / 0.12, hx = (h.x + (fromX - h.x) * k) * C + C / 2, hyRow = h.y + (fromY - h.y) * k;
        const hy = rowY(hyRow) + C / 2 - Math.sin((1 - k) * Math.PI) * 14 * (anim > 0 ? 1 : 0);
        if (!h.dead || h.cause === 'eagle' || h.cause === 'train') {
          ctx.fillStyle = 'rgba(0,0,0,0.2)'; ctx.beginPath(); ctx.ellipse(hx, rowY(hyRow) + C - 10, 16, 6, 0, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#F8FAFC'; ctx.beginPath(); ctx.ellipse(hx - 8, hy - 22, 6, 13, -0.2, 0, Math.PI * 2); ctx.ellipse(hx + 8, hy - 22, 6, 13, 0.2, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.arc(hx, hy, 18, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#FDA4AF'; ctx.beginPath(); ctx.ellipse(hx - 8, hy - 22, 2.5, 8, -0.2, 0, Math.PI * 2); ctx.ellipse(hx + 8, hy - 22, 2.5, 8, 0.2, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#0F172A'; ctx.fillRect(hx - 7 + facing * 3, hy - 4, 4, 5); ctx.fillRect(hx + 3 + facing * 3, hy - 4, 4, 5);
          ctx.fillStyle = '#FB7185'; ctx.beginPath(); ctx.arc(hx + facing * 3, hy + 4, 3, 0, Math.PI * 2); ctx.fill();
        } else if (h.cause === 'water' || h.cause === 'edge') {
          ctx.strokeStyle = '#F8FAFC'; ctx.lineWidth = 3; for (let i = 1; i <= 3; i++) { ctx.beginPath(); ctx.arc(hx, hy, i * 8, 0, Math.PI * 2); ctx.stroke(); }
        } else { ctx.fillStyle = '#F8FAFC'; ctx.beginPath(); ctx.ellipse(hx, hy + 8, 26, 8, 0, 0, Math.PI * 2); ctx.fill(); }
        // HUD.
        text(ctx, String(score(h)), 24, 50, 44, '#FFFFFF', 'left', 900);
        text(ctx, `${t('best')} ${Math.max(game.best, score(h))}`, 24, 84, 15, '#F8FAFC', 'left', 700);
        if (!started) text(ctx, t('help'), W / 2, H - 20, 15, '#14532D', 'center', 700);
        if (h.dead) {
          overlay(ctx, W, H, t(h.cause || 'car'), isBest ? t('newBest', { score: score(h) }) : t('scoreN', { score: score(h) }));
          text(ctx, t('again'), W / 2, H / 2 + 60, 15, '#CBD5E1');
        }
      },
    };
  },
});
