import { Game, createI18n, palette, text, overlay, roundRect, type Scene } from '@magic-games/game-engine';
import { BALL_R, createBreaker, H, launch, PADDLE_H, PADDLE_Y, setPaddle, update, W, type BreakerState } from './logic';

/** In-game text: this game's own lines; Score, Best, Level and the like come from the engine in every portal language. */
const tr = createI18n({
  en: {"aim": "Move to aim · tap / Space to cast", "launch": "Tap or press Space to launch", "lvDone": "Level {n} cleared!", "cont": "Tap to continue", "tapAgain": "Tap to play again"},
  vi: {"aim": "Di chuyển để ngắm · chạm / Space để phóng", "launch": "Chạm hoặc nhấn Space để phóng", "lvDone": "Qua màn {n}!", "cont": "Chạm để tiếp tục", "tapAgain": "Chạm để chơi lại"},
});


const HP_COLORS = ['', '#8B5CF6', '#06B6D4', '#F59E0B'];

new Game({
  id: 'spell-breaker', title: 'Spell Breaker', width: W, height: H,
  createScene(game): Scene {
    let s: BreakerState = createBreaker();
    let started = false;
    const keys = { left: false, right: false };
    const onKeyEvent = (e: KeyboardEvent, down: boolean) => {
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') keys.left = down;
      if (e.code === 'ArrowRight' || e.code === 'KeyD') keys.right = down;
    };
    window.addEventListener('keydown', (e) => onKeyEvent(e, true));
    window.addEventListener('keyup', (e) => onKeyEvent(e, false));
    const go = () => {
      if (s.status === 'over') { s = createBreaker(); started = false; return; }
      if (s.status === 'levelClear') { s = createBreaker(s.level + 1, s.score, s.lives); game.sdk.levelStart(s.level); return; }
      if (!started) { started = true; game.sdk.gameStart(); game.sdk.levelStart(1); }
      launch(s);
    };
    return {
      onAction: go,
      onDirection(d) { if (d === 'up') go(); },
      onPointer(p) {
        if (p.kind === 'move' || p.kind === 'down') setPaddle(s, p.x);
        if (p.kind === 'up') go();
      },
      update(dt) {
        if (keys.left) setPaddle(s, s.paddleX - 480 * dt);
        if (keys.right) setPaddle(s, s.paddleX + 480 * dt);
        for (const e of update(s, dt)) {
          if (e === 'paddle') game.sound.tone(330, 50, 'triangle', 0.12);
          if (e === 'hit') game.sound.tone(500, 40, 'square', 0.08);
          if (e === 'break') game.sound.tone(760, 60, 'square', 0.1);
          if (e === 'lifeLost') game.sound.tone(180, 300, 'sawtooth', 0.15, 80);
          if (e === 'levelClear') { game.sound.chord([523, 659, 784, 1046]); game.sdk.levelComplete(s.level, s.score); }
          if (e === 'gameOver') { game.recordScore(s.score); game.sdk.gameOver(s.score); }
        }
      },
      render(ctx) {
        text(ctx, tr('scoreN', { score: s.score }), 14, 28, 20, palette.text, 'left');
        text(ctx, tr('level', { n: s.level }), W / 2, 28, 20, palette.muted);
        for (let i = 0; i < s.lives; i++) { ctx.fillStyle = palette.secondary; ctx.beginPath(); ctx.arc(W - 20 - i * 22, 28, 7, 0, Math.PI * 2); ctx.fill(); }
        for (const b of s.bricks) {
          if (b.hp <= 0) continue;
          ctx.fillStyle = HP_COLORS[Math.min(b.hp, 3)]!;
          roundRect(ctx, b.x, b.y, b.w, b.h, 5); ctx.fill();
          if (b.maxHp > b.hp) { ctx.strokeStyle = 'rgba(0,0,0,0.4)'; ctx.beginPath(); ctx.moveTo(b.x + 6, b.y + 4); ctx.lineTo(b.x + b.w / 2, b.y + b.h - 4); ctx.stroke(); }
        }
        const g = ctx.createLinearGradient(s.paddleX - s.paddleW / 2, 0, s.paddleX + s.paddleW / 2, 0);
        g.addColorStop(0, palette.primary); g.addColorStop(1, palette.secondary);
        ctx.fillStyle = g; roundRect(ctx, s.paddleX - s.paddleW / 2, PADDLE_Y, s.paddleW, PADDLE_H, 6); ctx.fill();
        ctx.shadowColor = '#FDE68A'; ctx.shadowBlur = 12; ctx.fillStyle = '#FEF3C7';
        ctx.beginPath(); ctx.arc(s.ball.x, s.ball.y, BALL_R, 0, Math.PI * 2); ctx.fill(); ctx.shadowBlur = 0;
        if (s.status === 'ready' && !started) overlay(ctx, W, H, 'Spell Breaker', tr('aim'));
        else if (s.status === 'ready') text(ctx, tr('launch'), W / 2, H / 2 + 80, 16, palette.muted);
        if (s.status === 'levelClear') overlay(ctx, W, H, tr('lvDone', { n: s.level }), tr('cont'));
        if (s.status === 'over') overlay(ctx, W, H, `${tr('gameOver')} · ${s.score}`, tr('tapAgain'));
      },
    };
  },
});
