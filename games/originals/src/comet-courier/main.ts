import { Game, createI18n, createRng, overlay, palette, text, type Scene } from '@magic-games/game-engine';
import { createRun, jump, move, score, step, type Obj, type RunState } from './logic';

const W = 540, H = 860, HORIZON = 250, VIEW = 60;
const t = createI18n({
  en: { help: 'Swipe or arrows: change lane · Up / swipe up / Space: jump', dist: '{n} m', jumpLow: 'Jump over low barriers, go around tall ones' },
  vi: { help: 'Vuốt hoặc mũi tên: đổi làn · Lên / vuốt lên / Space: nhảy', dist: '{n} m', jumpLow: 'Nhảy qua rào thấp, tránh tường cao' },
});

/** Perspective: depth z (m) → screen y and scale. */
const proj = (z: number) => { const k = 1 / (1 + Math.max(z, -2) * 0.11); return { y: HORIZON + (H - 120 - HORIZON) * k, k }; };
const laneX = (lane: number, k: number) => W / 2 + (lane - 1) * 150 * k;

new Game({
  id: 'comet-courier', title: 'Comet Courier', width: W, height: H,
  capabilities: { gamepad: true },
  createScene(game): Scene {
    const rng = createRng(Date.now() & 0xffffffff);
    let s: RunState = createRun(), started = false, isBest = false, final = 0, time = 0;
    const begin = () => { if (!started) { started = true; game.sdk.gameStart(); } };
    const restart = () => { s = createRun(); started = false; isBest = false; };
    const act = (a: 'left' | 'right' | 'jump') => {
      if (s.over) { restart(); return; }
      begin();
      if (a === 'left') move(s, -1); else if (a === 'right') move(s, 1); else if (jump(s)) game.sound.tone(520, 80, 'triangle', 0.08);
    };
    const drawObj = (ctx: CanvasRenderingContext2D, o: Obj) => {
      const { y, k } = proj(o.z); const x = laneX(o.lane, k);
      if (o.kind === 'star') {
        ctx.fillStyle = '#FACC15'; ctx.beginPath();
        for (let i = 0; i < 10; i++) { const r = (i % 2 ? 9 : 22) * k, a = -Math.PI / 2 + (i * Math.PI) / 5; ctx.lineTo(x + Math.cos(a) * r, y - 40 * k + Math.sin(a) * r); }
        ctx.fill();
      } else if (o.kind === 'wall') {
        ctx.fillStyle = '#7C3AED'; ctx.fillRect(x - 62 * k, y - 120 * k, 124 * k, 120 * k);
        ctx.fillStyle = '#C4B5FD'; ctx.fillRect(x - 62 * k, y - 120 * k, 124 * k, 10 * k);
      } else {
        ctx.fillStyle = '#F43F5E'; ctx.fillRect(x - 62 * k, y - 34 * k, 124 * k, 22 * k);
        ctx.fillStyle = '#FDA4AF'; ctx.fillRect(x - 52 * k, y - 12 * k, 8 * k, 12 * k); ctx.fillRect(x + 44 * k, y - 12 * k, 8 * k, 12 * k);
      }
    };
    return {
      onDirection(d) { if (d === 'left' || d === 'right') act(d); else if (d === 'up') act('jump'); },
      onAction() { act('jump'); },
      onPointer(p) {
        if (p.kind !== 'up') return;
        if (s.over) { restart(); return; }
        // A tap without a swipe: left/right third changes lane, middle jumps (swipes arrive as directions).
        if (p.x < W / 3) act('left'); else if (p.x > (2 * W) / 3) act('right'); else act('jump');
      },
      update(dt) {
        time += dt;
        if (!started || s.over) return;
        const ev = step(s, dt, rng);
        if (ev === 'star') game.sound.tone(880, 60, 'sine', 0.08);
        if (ev === 'crash') {
          final = score(s); isBest = game.recordScore(final); game.sdk.gameOver(final);
          game.sound.tone(120, 400, 'sawtooth', 0.15, 40);
        }
      },
      render(ctx) {
        const sky = ctx.createLinearGradient(0, 0, 0, HORIZON);
        sky.addColorStop(0, '#0B1026'); sky.addColorStop(1, '#3B1D6E');
        ctx.fillStyle = sky; ctx.fillRect(0, 0, W, HORIZON);
        for (let i = 0; i < 40; i++) { const sx = (i * 137.5) % W, sy = (i * 53.7) % (HORIZON - 20); ctx.fillStyle = `rgba(255,255,255,${0.3 + (i % 3) * 0.2})`; ctx.fillRect(sx, sy, 2, 2); }
        ctx.fillStyle = '#F59E0B'; ctx.beginPath(); ctx.arc(W * 0.78, 120, 34, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#111432'; ctx.fillRect(0, HORIZON, W, H - HORIZON);
        // Track edges and lane lines.
        const far = proj(VIEW), near = proj(-2);
        ctx.fillStyle = '#1E2150';
        ctx.beginPath(); ctx.moveTo(laneX(-0.5, far.k), far.y); ctx.lineTo(laneX(2.5, far.k), far.y); ctx.lineTo(laneX(2.5, near.k), near.y); ctx.lineTo(laneX(-0.5, near.k), near.y); ctx.fill();
        ctx.strokeStyle = 'rgba(167,139,250,0.5)'; ctx.lineWidth = 2;
        for (const l of [0.5, 1.5]) { ctx.beginPath(); ctx.moveTo(laneX(l, far.k), far.y); ctx.lineTo(laneX(l, near.k), near.y); ctx.stroke(); }
        // Moving stripes for speed.
        for (let m = 0; m < VIEW; m += 6) {
          const z = m - (s.dist % 6); const a = proj(z), b = proj(z + 1.5);
          ctx.strokeStyle = 'rgba(34,211,238,0.35)'; ctx.lineWidth = 3 * a.k;
          for (const l of [-0.5, 2.5]) { ctx.beginPath(); ctx.moveTo(laneX(l, a.k), a.y); ctx.lineTo(laneX(l, b.k), b.y); ctx.stroke(); }
        }
        [...s.objs].filter((o) => o.z > 0.9 && o.z < VIEW).sort((a, b) => b.z - a.z).forEach((o) => drawObj(ctx, o));
        // Courier: a glowing comet with a tail.
        const p = proj(0), px = laneX(s.x, p.k), py = p.y - 40 - s.jump * 38;
        ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(px, p.y - 4, 34, 9, 0, 0, Math.PI * 2); ctx.fill();
        const glow = ctx.createRadialGradient(px, py, 4, px, py, 46); glow.addColorStop(0, '#E0F2FE'); glow.addColorStop(0.4, '#22D3EE'); glow.addColorStop(1, 'rgba(34,211,238,0)');
        ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(px, py, 46, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#F8FAFC'; ctx.beginPath(); ctx.arc(px, py, 16, 0, Math.PI * 2); ctx.fill();
        [...s.objs].filter((o) => o.z <= 0.9 && o.z > -2).forEach((o) => drawObj(ctx, o));
        text(ctx, t('dist', { n: Math.floor(s.dist) }), 20, 36, 26, palette.text, 'left', 800);
        text(ctx, `★ ${s.stars}`, 20, 70, 20, '#FACC15', 'left', 700);
        text(ctx, `${t('best')}: ${game.best}`, W - 20, 36, 18, palette.muted, 'right');
        if (!started) { overlay(ctx, W, H, 'Comet Courier', t('start')); text(ctx, t('help'), W / 2, H - 70, 15, palette.muted); text(ctx, t('jumpLow'), W / 2, H - 46, 15, palette.muted); }
        if (s.over) overlay(ctx, W, H, t('gameOver'), isBest ? t('newBest', { score: final }) : `${t('scoreN', { score: final })} · ${t('again')}`);
      },
    };
  },
});
