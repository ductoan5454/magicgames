import { Game, createI18n, overlay, roundRect, text, type Scene } from '@magic-games/game-engine';
import { H, HERO_W, PLAT_W, W, createRun, score, step, type Run } from './logic';

const t = createI18n({
  en: { help: 'Hold left or right side of the screen (or arrow keys) to steer', fell: 'You fell!', bird: 'Bonked by a bird!', height: '{n} m' },
  vi: { help: 'Giữ nửa trái hoặc phải màn hình (hoặc phím mũi tên) để lái', fell: 'Bạn rơi mất rồi!', bird: 'Bị chim tông!', height: '{n} m' },
});
const PCOL = { solid: '#22C55E', moving: '#38BDF8', crumble: '#A16207', spring: '#22C55E' } as const;

new Game({
  id: 'sky-hopper', title: 'Sky Hopper', width: W, height: H,
  capabilities: { gamepad: false, keyboard: true },
  createScene(game): Scene {
    const seed = () => (Date.now() & 0x7fffffff) >>> 0;
    let r: Run = createRun(seed()), started = false, endT = 0, isBest = false, hold = 0, squash = 0, why = '';
    const keys = new Set<string>();
    const fingers = new Map<number, number>();
    const restart = () => { r = createRun(seed()); started = false; endT = 0; isBest = false; hold = 0; };
    const begin = () => { if (!started) { started = true; game.sdk.gameStart(); } };
    return {
      onPointer(p) {
        // Each finger pulls to its side; the one that came down last wins, and lifting it falls back to the other.
        const id = p.pointerId ?? 0;
        if (p.kind === 'release') fingers.delete(id);
        else if (p.kind === 'down' || (p.kind === 'move' && fingers.has(id))) fingers.set(id, p.x < W / 2 ? -1 : 1);
        hold = [...fingers.values()].pop() ?? 0;
        if (r.over) { if (p.kind === 'up' && endT > 0.8) restart(); return; }
        if (p.kind === 'down') begin();
      },
      onKey(c) { keys.add(c); if (r.over) { if ((c === 'Space' || c === 'Enter') && endT > 0.8) restart(); } else begin(); },
      onKeyUp(c) { keys.delete(c); },
      update(dt) {
        let dir = hold;
        if (keys.has('ArrowLeft') || keys.has('KeyA')) dir = -1;
        if (keys.has('ArrowRight') || keys.has('KeyD')) dir = 1;
        if (started) { const d = Math.min(dt, 0.05); step(r, d / 2, dir); step(r, d / 2, dir); }
        for (const e of r.events) {
          if (e === 'bounce') { game.sound.tone(520, 60, 'sine', 0.05, 780); squash = 0.12; }
          else if (e === 'spring') { game.sound.tone(400, 220, 'triangle', 0.07, 1400); squash = 0.15; }
          else if (e === 'crumble') game.sound.tone(140, 120, 'square', 0.05, 80);
          else if (e === 'fall' || e === 'bird') { why = e === 'bird' ? t('bird') : t('fell'); isBest = game.recordScore(score(r)); game.sdk.gameOver(score(r)); game.sound.tone(500, 600, 'sawtooth', 0.08, 80); }
        }
        r.events = [];
        squash = Math.max(0, squash - dt);
        if (r.over) endT += dt;
      },
      render(ctx) {
        const k = Math.min(1, r.height / 30000);
        const g = ctx.createLinearGradient(0, 0, 0, H);
        g.addColorStop(0, `hsl(${205 + k * 60},70%,${70 - k * 45}%)`); g.addColorStop(1, `hsl(${195 + k * 40},80%,${85 - k * 45}%)`);
        ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
        // Parallax clouds.
        for (let i = 0; i < 7; i++) { const y = ((i * 260 - r.top * 0.3) % (H + 200) + H + 200) % (H + 200) - 100, x = (i * 173) % W; ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.beginPath(); ctx.ellipse(x, y, 70, 22, 0, 0, 7); ctx.ellipse(x + 40, y - 12, 40, 20, 0, 0, 7); ctx.fill(); }
        ctx.save(); ctx.translate(0, -r.top);
        for (const p of r.plats) {
          if (p.broken) { ctx.globalAlpha = 0.35; }
          ctx.fillStyle = PCOL[p.kind]; roundRect(ctx, p.x, p.y, PLAT_W, 16, 8); ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,0.35)'; roundRect(ctx, p.x + 6, p.y + 3, PLAT_W - 12, 4, 2); ctx.fill();
          if (p.kind === 'crumble') { ctx.strokeStyle = '#451A03'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(p.x + 30, p.y); ctx.lineTo(p.x + 38, p.y + 16); ctx.moveTo(p.x + 60, p.y); ctx.lineTo(p.x + 54, p.y + 16); ctx.stroke(); }
          if (p.kind === 'spring') { ctx.fillStyle = '#E5E7EB'; ctx.fillRect(p.x + PLAT_W / 2 - 10, p.y - 12, 20, 12); ctx.fillStyle = '#EF4444'; roundRect(ctx, p.x + PLAT_W / 2 - 14, p.y - 16, 28, 6, 3); ctx.fill(); }
          ctx.globalAlpha = 1;
        }
        for (const b of r.birds) {
          const flap = Math.sin(Date.now() / 80) * 10;
          ctx.fillStyle = '#7C3AED'; ctx.beginPath(); ctx.ellipse(b.x, b.y, 18, 13, 0, 0, 7); ctx.fill();
          ctx.beginPath(); ctx.moveTo(b.x - 6, b.y); ctx.lineTo(b.x - 26, b.y - 6 - flap); ctx.lineTo(b.x - 4, b.y - 8); ctx.moveTo(b.x + 6, b.y); ctx.lineTo(b.x + 26, b.y - 6 - flap); ctx.lineTo(b.x + 4, b.y - 8); ctx.fill();
          ctx.fillStyle = '#FDE047'; ctx.beginPath(); ctx.moveTo(b.x + (b.vx > 0 ? 18 : -18), b.y); ctx.lineTo(b.x + (b.vx > 0 ? 28 : -28), b.y + 3); ctx.lineTo(b.x + (b.vx > 0 ? 18 : -18), b.y + 6); ctx.fill();
        }
        // Hero: a round little sprout with leaf ears; squashes on bounce.
        for (const ox of [0, r.x < HERO_W ? W : r.x > W - HERO_W ? -W : null]) {
          if (ox === null) continue;
          const x = r.x + ox, sq = squash > 0 ? 1 - squash * 2 : 1;
          ctx.save(); ctx.translate(x, r.y); ctx.scale(2 - sq, sq);
          ctx.fillStyle = '#F97316'; ctx.beginPath(); ctx.ellipse(0, -24, HERO_W / 2, 24, 0, 0, 7); ctx.fill();
          ctx.fillStyle = '#16A34A'; ctx.beginPath(); ctx.ellipse(-10, -52, 6, 12, -0.5, 0, 7); ctx.ellipse(10, -52, 6, 12, 0.5, 0, 7); ctx.fill();
          ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(-8, -28, 6, 0, 7); ctx.arc(8, -28, 6, 0, 7); ctx.fill();
          ctx.fillStyle = '#0F172A'; ctx.beginPath(); ctx.arc(-7 + hold * 2, -27, 3, 0, 7); ctx.arc(9 + hold * 2, -27, 3, 0, 7); ctx.fill();
          ctx.restore();
        }
        ctx.restore();
        ctx.fillStyle = 'rgba(15,23,42,0.6)'; roundRect(ctx, 16, 16, 170, 64, 14); ctx.fill();
        text(ctx, t('height', { n: score(r) }), 32, 52, 28, '#FFFFFF', 'left', 900);
        text(ctx, `${t('best')} ${Math.max(game.best, score(r))}`, 32, 72, 13, '#CBD5E1', 'left', 700);
        if (!started) { ctx.fillStyle = 'rgba(15,23,42,0.75)'; roundRect(ctx, 40, H / 2 - 40, W - 80, 60, 16); ctx.fill(); text(ctx, t('help'), W / 2, H / 2 - 4, 16, '#F8FAFC', 'center', 700); }
        if (r.over && endT > 0.6) { overlay(ctx, W, H, why || t('gameOver'), isBest ? t('newBest', { score: score(r) }) : t('scoreN', { score: score(r) })); text(ctx, t('again'), W / 2, H / 2 + 70, 15, '#CBD5E1'); }
      },
    };
  },
});
