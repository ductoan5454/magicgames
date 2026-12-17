import { Game, createI18n, palette, text, overlay, roundRect, drawButton, hit, type Scene, type Button } from '@magic-games/game-engine';
import { clickTile, createPuzzle, isSolved, moveDir, type SlideState } from './logic';

/** In-game text: this game's own lines; Score, Best, Level and the like come from the engine in every portal language. */
const tr = createI18n({
  en: {"fewest": "Fewest moves ({size}): {n}", "solved": "Solved in {n} moves!", "again2": "Tap to shuffle a new crystal", "help": "Tap a tile next to the gap, or use arrow keys / swipe"},
  vi: {"fewest": "Ít lượt nhất ({size}): {n}", "solved": "Giải xong sau {n} lượt!", "again2": "Chạm để xáo viên pha lê mới", "help": "Chạm ô cạnh chỗ trống, hoặc dùng phím mũi tên / vuốt"},
});


const W = 560, H = 680, TOP = 120, PAD = 30;
const SIZES = [3, 4, 5];

new Game({
  id: 'crystal-slide', title: 'Crystal Slide', width: W, height: H,
  createScene(game): Scene {
    let size = game.getData<number>('size') ?? 3;
    let s: SlideState = createPuzzle(size, Date.now() & 0xffffffff);
    let started = false, done = false, time = 0;
    const buttons: Array<Button & { n: number }> = SIZES.map((n, i) => ({ n, x: 90 + i * 135, y: 62, w: 115, h: 40, label: `${n}×${n}` }));
    const board = W - PAD * 2;
    const newGame = (n: number) => { size = n; game.setData('size', n); s = createPuzzle(n, Date.now() & 0xffffffff); started = false; done = false; time = 0; };
    const after = (moved: boolean) => {
      if (!moved) return;
      if (!started) { started = true; game.sdk.gameStart(); }
      game.sound.tone(440 + (s.moves % 6) * 30, 50, 'triangle', 0.12);
      if (isSolved(s)) {
        done = true;
        const score = Math.max(10, Math.round(size * size * 1000 / (s.moves + time)));
        game.recordScore(score);
        game.setData(`best-${size}`, Math.min(game.getData<number>(`best-${size}`) ?? Infinity, s.moves));
        game.sdk.gameOver(score);
        game.sound.chord([523, 659, 784, 1046]);
      }
    };
    return {
      onDirection(d) { if (!done) after(moveDir(s, d)); },
      onAction() { if (done) newGame(size); },
      onPointer(p) {
        if (p.kind !== 'up') return;
        const b = buttons.find((bb) => hit(bb, p.x, p.y));
        if (b) { newGame(b.n); return; }
        if (done) { newGame(size); return; }
        const cell = board / s.n, c = Math.floor((p.x - PAD) / cell), r = Math.floor((p.y - TOP) / cell);
        if (c >= 0 && r >= 0 && c < s.n && r < s.n) after(clickTile(s, r * s.n + c));
      },
      update(dt) { if (started && !done) time += dt; },
      render(ctx) {
        text(ctx, tr('moves', { n: s.moves }), PAD, 30, 20, palette.text, 'left');
        text(ctx, tr('time', { t: `${time.toFixed(0)}s` }), W - PAD, 30, 20, palette.muted, 'right');
        const best = game.getData<number>(`best-${size}`);
        if (best) text(ctx, tr('fewest', { size: `${size}×${size}`, n: best }), W / 2, 30, 15, palette.muted);
        buttons.forEach((b) => drawButton(ctx, b, b.n === size ? palette.primary : palette.panel2));
        const cell = board / s.n;
        ctx.fillStyle = palette.panel; roundRect(ctx, PAD - 6, TOP - 6, board + 12, board + 12, 14); ctx.fill();
        s.tiles.forEach((t, i) => {
          if (!t) return;
          const x = PAD + (i % s.n) * cell, y = TOP + Math.floor(i / s.n) * cell;
          const correct = t === i + 1;
          const g = ctx.createLinearGradient(x, y, x + cell, y + cell);
          g.addColorStop(0, correct ? '#0E7490' : '#6D28D9'); g.addColorStop(1, correct ? '#06B6D4' : '#8B5CF6');
          ctx.fillStyle = g; roundRect(ctx, x + 4, y + 4, cell - 8, cell - 8, 10); ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,0.18)';
          ctx.beginPath(); ctx.moveTo(x + 10, y + 10); ctx.lineTo(x + cell * 0.45, y + 10); ctx.lineTo(x + 10, y + cell * 0.45); ctx.fill();
          text(ctx, String(t), x + cell / 2, y + cell / 2, cell * 0.36, palette.text, 'center', 800);
        });
        if (done) overlay(ctx, W, H, tr('solved', { n: s.moves }), tr('again2'));
        else if (!started) text(ctx, tr('help'), W / 2, H - 22, 15, palette.muted);
      },
    };
  },
});
