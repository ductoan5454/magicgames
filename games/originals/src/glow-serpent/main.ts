import { Game, palette, text, overlay, roundRect, type Scene } from '@magic-games/game-engine';
import { createSerpent, speed, step, turn, type SerpentState } from './logic';

const CELL = 24, COLS = 20, ROWS = 20, TOP = 56;

new Game({
  id: 'glow-serpent', title: 'Glow Serpent', width: COLS * CELL, height: ROWS * CELL + TOP,
  createScene(game): Scene {
    let s: SerpentState = createSerpent(Date.now() & 0xffffffff, COLS, ROWS);
    let started = false, over = false, acc = 0, t = 0, newBest = false;
    const begin = () => {
      if (over) { s = createSerpent(Date.now() & 0xffffffff, COLS, ROWS); over = false; acc = 0; }
      if (!started) { started = true; game.sdk.gameStart(); }
    };
    return {
      onDirection(d) { begin(); turn(s, d); },
      onAction() { if (!started || over) begin(); },
      onPointer(p) { if (p.kind === 'up' && (!started || over)) begin(); },
      update(dt) {
        t += dt;
        if (!started || over) return;
        acc += dt;
        const interval = 1 / speed(s);
        while (acc >= interval) {
          acc -= interval;
          const ev = step(s);
          if (ev.includes('eat')) game.sound.tone(520 + s.eaten * 8, 70, 'square', 0.12);
          if (ev.includes('bonus')) game.sound.chord([660, 880, 1100]);
          if (ev.includes('die')) {
            over = true; started = false;
            game.sound.tone(220, 400, 'sawtooth', 0.2, 60);
            newBest = game.recordScore(s.score);
            game.sdk.gameOver(s.score);
            break;
          }
        }
      },
      render(ctx) {
        text(ctx, `Score ${s.score}`, 16, 28, 20, palette.text, 'left');
        text(ctx, `Best ${Math.max(game.best, s.score)}`, COLS * CELL - 16, 28, 20, palette.muted, 'right');
        ctx.save();
        ctx.translate(0, TOP);
        ctx.fillStyle = palette.panel;
        ctx.fillRect(0, 0, COLS * CELL, ROWS * CELL);
        ctx.strokeStyle = 'rgba(148,163,184,0.06)';
        for (let i = 1; i < COLS; i++) { ctx.beginPath(); ctx.moveTo(i * CELL, 0); ctx.lineTo(i * CELL, ROWS * CELL); ctx.stroke(); }
        for (let i = 1; i < ROWS; i++) { ctx.beginPath(); ctx.moveTo(0, i * CELL); ctx.lineTo(COLS * CELL, i * CELL); ctx.stroke(); }
        const pulse = 0.6 + 0.4 * Math.sin(t * 6);
        ctx.shadowColor = palette.warn; ctx.shadowBlur = 14 * pulse;
        ctx.fillStyle = palette.warn;
        ctx.beginPath(); ctx.arc(s.food.x * CELL + CELL / 2, s.food.y * CELL + CELL / 2, CELL * 0.32, 0, Math.PI * 2); ctx.fill();
        if (s.bonus) {
          ctx.shadowColor = palette.secondary; ctx.fillStyle = palette.secondary;
          const b = s.bonus.cell, r = CELL * (0.3 + 0.1 * pulse);
          ctx.beginPath();
          for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2 - Math.PI / 2, rr = i % 2 ? r * 0.45 : r; ctx.lineTo(b.x * CELL + CELL / 2 + Math.cos(a) * rr, b.y * CELL + CELL / 2 + Math.sin(a) * rr); }
          ctx.fill();
        }
        ctx.shadowColor = palette.primary; ctx.shadowBlur = 10;
        s.body.forEach((c, i) => {
          const k = 1 - i / (s.body.length + 4);
          ctx.fillStyle = i === 0 ? '#C4B5FD' : `rgba(124,58,237,${0.45 + 0.55 * k})`;
          roundRect(ctx, c.x * CELL + 2, c.y * CELL + 2, CELL - 4, CELL - 4, 7);
          ctx.fill();
        });
        ctx.shadowBlur = 0;
        ctx.restore();
        if (!started && !over) overlay(ctx, COLS * CELL, ROWS * CELL + TOP, 'Glow Serpent', 'Arrows / WASD / swipe to start');
        if (over) overlay(ctx, COLS * CELL, ROWS * CELL + TOP, newBest ? `New best: ${s.score}!` : `Score: ${s.score}`, 'Tap or press a direction to play again');
      },
    };
  },
});
