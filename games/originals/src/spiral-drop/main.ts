import { Game, createI18n, createRng, roundRect, text, type Scene } from '@magic-games/game-engine';
import { DANGER, GAP, SECT, begin, newLevel, rotate, step, type Disc, type State } from './logic';

const W = 600, H = 1000, RX = 235, RY = 72, IN = 0.28, BALL = 18, BALL_R = 0.64;
const t = createI18n({
  en: { title: 'Spiral Drop', drag: 'Drag sideways to turn the tower', rule: 'Fall through the gaps, avoid the red', level: 'Level {n}', won: 'Level complete!', over: 'Splat!', tap: 'Tap to continue' },
  vi: { title: 'Spiral Drop', drag: 'Kéo ngang để xoay tháp', rule: 'Rơi qua khe hở, tránh phần màu đỏ', level: 'Màn {n}', won: 'Qua màn!', over: 'Toang rồi!', tap: 'Chạm để tiếp tục' },
});

new Game({
  id: 'spiral-drop', title: 'Spiral Drop', width: W, height: H,
  capabilities: { gamepad: false, keyboard: true },
  singleTouch: true,
  createScene(game): Scene {
    let level = game.getData<number>('level') ?? 0;
    const mk = (lv: number, sc = 0) => newLevel(lv, createRng(lv * 104729 + 7), sc);
    let s: State = mk(level), cam = 0, lastX = -1, endT = 0, reported = false, squash = 0, sdkOn = false;
    const fade = new Map<Disc, number>(), keys = new Set<string>();
    let splats: { y: number; a: number }[] = [];
    const hue = () => (level * 47 + 190) % 360;
    const reset = (lv: number, sc: number) => { level = lv; s = mk(lv, sc); cam = 0; endT = 0; reported = false; fade.clear(); splats = []; };
    const next = () => {
      if (s.won && endT > 0.5) reset(level + 1, s.score);
      else if (s.dead && endT > 0.5) reset(level, 0);
    };
    const go = () => { if (!s.started) { begin(s); if (!sdkOn) { sdkOn = true; game.sdk.gameStart(); } } };
    return {
      onPointer(p) {
        if (p.kind === 'release') { lastX = -1; return; }
        if (s.won || s.dead) { if (p.kind === 'down') next(); return; }
        if (p.kind === 'down') { lastX = p.x; go(); }
        else if (p.kind === 'move' && lastX >= 0) { rotate(s, (p.x - lastX) * 0.012); lastX = p.x; }
      },
      onKey(c) { keys.add(c); if (c === 'ArrowLeft' || c === 'ArrowRight') go(); },
      onKeyUp(c) { keys.delete(c); },
      onAction() { if (s.won || s.dead) next(); else go(); },
      update(dt) {
        dt = Math.min(dt, 0.033);
        const kr = (keys.has('ArrowRight') ? 1 : 0) - (keys.has('ArrowLeft') ? 1 : 0);
        if (kr) rotate(s, kr * 4 * dt);
        step(s, dt);
        for (const e of s.events) {
          if (e === 'bounce') { squash = 0.12; splats.push({ y: s.y, a: s.rot }); if (splats.length > 30) splats.shift(); game.sound.tone(260, 40, 'sine', 0.05); }
          else if (e === 'pass') game.sound.tone(500 + s.streak * 80, 60, 'triangle', 0.05);
          else if (e === 'smash') game.sound.chord([392, 523, 659], 180);
          else if (e === 'die') game.sound.tone(180, 320, 'sawtooth', 0.06, 60);
          else if (e === 'win') { game.setData('level', level + 1); game.sound.chord([523, 659, 784, 1047], 420); }
        }
        s.events = [];
        for (const d of s.discs) if (d.broken && !fade.has(d)) { fade.set(d, 0); splats = splats.filter((sp) => Math.abs(sp.y - d.y) > 1); }
        for (const [d, v] of fade) fade.set(d, v + dt);
        squash = Math.max(0, squash - dt);
        cam += (Math.max(cam, s.y - 150) - cam) * Math.min(1, dt * 10);
        if (s.won || s.dead) {
          endT += dt;
          if (!reported) { reported = true; if (s.dead || s.won) { game.recordScore(s.score); if (s.dead) game.sdk.gameOver(s.score); } }
        }
      },
      render(ctx) {
        const h = hue();
        const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, `hsl(${h},45%,88%)`); g.addColorStop(1, `hsl(${(h + 30) % 360},40%,72%)`);
        ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
        const sy = (y: number) => 330 + (y - cam);
        ctx.fillStyle = `hsl(${h},25%,93%)`; ctx.fillRect(W / 2 - RX * IN, 0, RX * IN * 2, H);
        ctx.fillStyle = 'rgba(0,0,0,0.06)'; ctx.fillRect(W / 2 + RX * IN * 0.4, 0, RX * IN * 0.6, H);
        const visible = s.discs.filter((d) => { const y = sy(d.y); return y > -120 && y < H + 120 && (!d.broken || (fade.get(d) ?? 0) < 0.35); });
        const below = visible.filter((d) => d.y >= s.y).sort((a, b) => b.y - a.y), above = visible.filter((d) => d.y < s.y).sort((a, b) => b.y - a.y);
        for (const d of below) drawDisc(ctx, d, sy(d.y), s.rot, h, fade.get(d));
        for (const sp of splats) { const y = sy(sp.y); if (y < -50 || y > H + 50) continue; const a = Math.PI / 2 + (s.rot - sp.a); const sn = Math.sin(a); if (sn < 0) continue; ctx.fillStyle = `hsla(${(h + 180) % 360},70%,45%,0.5)`; ctx.beginPath(); ctx.ellipse(W / 2 + Math.cos(a) * RX * BALL_R, y + Math.sin(a) * RY * BALL_R, 14 * sn, 5, 0, 0, 7); ctx.fill(); }
        if (!s.dead) {
          const by = sy(s.y) + RY * BALL_R - BALL, sq = squash > 0 ? 1 - squash * 2 : 1;
          ctx.fillStyle = `hsl(${(h + 180) % 360},75%,50%)`; ctx.beginPath(); ctx.ellipse(W / 2, by + BALL * (1 - sq), BALL / sq, BALL * sq, 0, 0, 7); ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.beginPath(); ctx.arc(W / 2 - 6, by - 6, 5, 0, 7); ctx.fill();
        } else {
          const by = sy(s.y) + RY * BALL_R;
          ctx.fillStyle = `hsl(${(h + 180) % 360},75%,50%)`; ctx.beginPath(); ctx.ellipse(W / 2, by - 3, 30, 9, 0, 0, 7); ctx.fill();
        }
        for (const d of above) drawDisc(ctx, d, sy(d.y), s.rot, h, fade.get(d));
        // HUD
        const total = s.discs.length;
        roundRect(ctx, 120, 30, 360, 16, 8); ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.fill();
        roundRect(ctx, 120, 30, Math.max(16, 360 * Math.min(1, s.passed / (total - 1))), 16, 8); ctx.fillStyle = `hsl(${(h + 180) % 360},70%,50%)`; ctx.fill();
        text(ctx, String(level + 1), 96, 38, 22, '#334155', 'right', 800); text(ctx, String(level + 2), 504, 38, 22, '#334155', 'left', 800);
        text(ctx, String(s.score), W / 2, 100, 52, '#1E293B', 'center', 800);
        if (s.streak >= 2 && !s.dead) text(ctx, `×${s.streak}`, W / 2, 145, 24, s.streak >= 3 ? '#DC2626' : '#475569', 'center', 800);
        if (!s.started) {
          text(ctx, t('title'), W / 2, 840, 56, '#1E293B', 'center', 800);
          text(ctx, t('drag'), W / 2, 890, 22, '#334155', 'center', 700);
          text(ctx, t('rule'), W / 2, 925, 17, '#475569', 'center', 600);
        }
        if ((s.won || s.dead) && endT > 0.3) {
          ctx.fillStyle = 'rgba(15,23,42,0.55)'; ctx.fillRect(0, 0, W, H);
          text(ctx, s.won ? t('won') : t('over'), W / 2, 420, 46, '#FFFFFF', 'center', 800);
          text(ctx, t('scoreN', { score: s.score }), W / 2, 480, 26, '#FFFFFF', 'center', 700);
          if (game.best) text(ctx, `${t('best')}: ${game.best}`, W / 2, 520, 20, '#E2E8F0', 'center', 600);
          if (endT > 0.5) text(ctx, s.won ? t('tap') : t('again'), W / 2, 590, 20, '#F8FAFC', 'center', 700);
        }
      },
    };
  },
});

function drawDisc(ctx: CanvasRenderingContext2D, d: Disc, y: number, rot: number, h: number, fadeT?: number) {
  const step = (Math.PI * 2) / SECT, cx = W / 2;
  ctx.save();
  if (fadeT !== undefined) { ctx.globalAlpha = Math.max(0, 1 - fadeT / 0.35); y += fadeT * 120; }
  for (const layer of [1, 0]) {
    for (let k = 0; k < SECT; k++) {
      const kind = d.goal ? 3 : d.s[k]!;
      if (kind === GAP) continue;
      const a0 = rot + k * step, a1 = a0 + step + 0.002, off = layer * 16;
      if (layer && Math.sin(a0 + step / 2) < -0.2) continue;
      const base = kind === DANGER ? [0, 78, 52] : kind === 3 ? [45, 90, 55] : [h, 62, 62];
      ctx.fillStyle = `hsl(${base[0]},${base[1]}%,${base[2]! - (layer ? 16 : 0)}%)`;
      ctx.beginPath();
      for (let i = 0; i <= 6; i++) { const a = a0 + (a1 - a0) * (i / 6); const px = cx + Math.cos(a) * RX, py = y + off + Math.sin(a) * RY; i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }
      for (let i = 6; i >= 0; i--) { const a = a0 + (a1 - a0) * (i / 6); ctx.lineTo(cx + Math.cos(a) * RX * IN, y + off + Math.sin(a) * RY * IN); }
      ctx.closePath(); ctx.fill();
    }
  }
  ctx.restore();
}
