import { Game, createI18n, text, type Scene } from '@magic-games/game-engine';
import { H_BLOCK, drop, newGame, step, type Block, type State } from './logic';

const W = 600, H = 1000, C = 0.866, S = 0.5;
const t = createI18n({
  en: { title: 'Slice Stack', tap: 'Tap to drop the block', rule: 'Line it up perfectly to keep it wide', perfect: 'Perfect!', over: 'Tower fell!' },
  vi: { title: 'Slice Stack', tap: 'Chạm để thả khối', rule: 'Thả thật khớp để khối không bị cắt nhỏ', perfect: 'Hoàn hảo!', over: 'Tháp đổ rồi!' },
});

new Game({
  id: 'slice-stack', title: 'Slice Stack', width: W, height: H,
  capabilities: { gamepad: false, keyboard: true },
  createScene(game): Scene {
    const hue0 = () => Math.floor(Math.random() * 360);
    let s: State = newGame(hue0()), cam = 0, deadT = 0, flash = 0, reported = false;
    const P = (x: number, y: number, z: number): [number, number] => [W / 2 + (x - z) * C, 640 + cam + (x + z) * S - y];
    const act = () => {
      if (s.dead) { if (deadT > 0.6) { s = newGame(hue0()); cam = 0; reported = false; } return; }
      if (!s.started) game.sdk.gameStart();
      drop(s);
    };
    function poly(ctx: CanvasRenderingContext2D, pts: [number, number][], fill: string) {
      ctx.fillStyle = fill; ctx.beginPath(); ctx.moveTo(pts[0]![0], pts[0]![1]);
      for (const p of pts.slice(1)) ctx.lineTo(p[0], p[1]);
      ctx.closePath(); ctx.fill();
    }
    function box(ctx: CanvasRenderingContext2D, b: { x: number; z: number; w: number; d: number; hue: number }, y0: number, y1: number) {
      const { x, z, w, d, hue } = b;
      poly(ctx, [P(x + w, y1, z), P(x + w, y1, z + d), P(x + w, y0, z + d), P(x + w, y0, z)], `hsl(${hue},55%,42%)`);
      poly(ctx, [P(x, y1, z + d), P(x + w, y1, z + d), P(x + w, y0, z + d), P(x, y0, z + d)], `hsl(${hue},60%,52%)`);
      poly(ctx, [P(x, y1, z), P(x + w, y1, z), P(x + w, y1, z + d), P(x, y1, z + d)], `hsl(${hue},70%,66%)`);
    }
    return {
      onPointer(p) { if (p.kind === 'down') act(); },
      onAction() { act(); },
      update(dt) {
        dt = Math.min(dt, 0.05);
        const was = s.dead;
        step(s, dt);
        for (const e of s.events) {
          if (e === 'place') game.sound.tone(330, 70, 'triangle', 0.06);
          else if (e === 'perfect') { flash = 0.8; game.sound.tone(440 * Math.pow(2, Math.min(s.combo, 12) / 12), 110, 'sine', 0.07); }
          else if (e === 'grow') game.sound.chord([660, 880, 1100], 160);
          else if (e === 'miss') game.sound.tone(200, 300, 'sawtooth', 0.06, 70);
        }
        s.events = [];
        if (!was && s.dead) deadT = 0;
        if (s.dead) { deadT += dt; if (!reported) { reported = true; game.recordScore(s.score); game.sdk.gameOver(s.score); } }
        flash = Math.max(0, flash - dt);
        const target = Math.max(0, s.blocks.length * H_BLOCK - 140);
        cam += (target - cam) * Math.min(1, dt * 5);
      },
      render(ctx) {
        const top = s.blocks[s.blocks.length - 1]!.hue;
        const g = ctx.createLinearGradient(0, 0, 0, H);
        g.addColorStop(0, `hsl(${(top + 40) % 360},45%,82%)`); g.addColorStop(1, `hsl(${(top + 10) % 360},40%,60%)`);
        ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
        s.blocks.forEach((b: Block, i) => box(ctx, b, i === 0 ? -900 : i * H_BLOCK, (i + 1) * H_BLOCK));
        if (!s.dead) box(ctx, s.cur, s.blocks.length * H_BLOCK, (s.blocks.length + 1) * H_BLOCK);
        for (const c of s.chips) box(ctx, c, c.y, c.y + H_BLOCK);
        text(ctx, String(s.score), W / 2, 120, 72, '#FFFFFF', 'center', 800);
        if (game.best) text(ctx, `${t('best')}: ${game.best}`, W / 2, 160, 20, 'rgba(255,255,255,0.85)', 'center', 600);
        if (flash > 0 && !s.dead) {
          ctx.globalAlpha = Math.min(1, flash * 2);
          text(ctx, s.combo > 1 ? `${t('perfect')} ×${s.combo}` : t('perfect'), W / 2, 220, 30, '#FFFFFF', 'center', 800);
          ctx.globalAlpha = 1;
        }
        if (!s.started) {
          text(ctx, t('title'), W / 2, 830, 56, '#FFFFFF', 'center', 800);
          text(ctx, t('tap'), W / 2, 880, 22, '#FFFFFF', 'center', 700);
          text(ctx, t('rule'), W / 2, 915, 16, 'rgba(255,255,255,0.85)', 'center', 600);
        }
        if (s.dead && deadT > 0.4) {
          ctx.fillStyle = 'rgba(15,23,42,0.45)'; ctx.fillRect(0, 0, W, H);
          text(ctx, t('over'), W / 2, 420, 42, '#FFFFFF', 'center', 800);
          text(ctx, t('scoreN', { score: s.score }), W / 2, 480, 28, '#FFFFFF', 'center', 700);
          text(ctx, `${t('best')}: ${game.best}`, W / 2, 520, 20, '#E2E8F0', 'center', 600);
          if (deadT > 0.6) text(ctx, t('again'), W / 2, 590, 18, '#F8FAFC', 'center', 600);
        }
      },
    };
  },
});
