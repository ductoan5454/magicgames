import { Game, createI18n, palette, text, overlay, roundRect, type Scene } from '@magic-games/game-engine';
import { createMerge, move, SIZE, STONE, WIN_TIER, type MergeState } from './logic';

/** In-game text: this game's own lines; Score, Best, Level and the like come from the engine in every portal language. */
const tr = createI18n({
  en: {"top": "Top rune: {rune} · Goal: {goal}", "help": "Swipe or use arrow keys. Merges crack nearby stones.", "won": "Archmage! {score}", "restart": "Swipe or press any arrow to restart"},
  vi: {"top": "Rune cao nhất: {rune} · Mục tiêu: {goal}", "help": "Vuốt hoặc dùng phím mũi tên. Mỗi lần gộp làm nứt đá bên cạnh.", "won": "Đại pháp sư! {score}", "restart": "Vuốt hoặc nhấn phím mũi tên để chơi lại"},
});


const W = 540, H = 660, TOP = 110, PAD = 20;
const NAMES = ['', 'Spark', 'Ember', 'Flame', 'Glyph', 'Sigil', 'Totem', 'Relic', 'Oracle', 'Arcana', 'Mythic', 'Archmage', 'Beyond'];
const HUES = [0, 265, 280, 295, 190, 175, 150, 45, 30, 330, 0, 50, 200];

new Game({
  id: 'arcane-merge', title: 'Arcane Merge', width: W, height: H,
  createScene(game): Scene {
    let s: MergeState = createMerge(Date.now() & 0xffffffff);
    let started = false, announcedWin = false, flash: number[] = [], flashT = 0;
    const doMove = (d: 'up' | 'down' | 'left' | 'right') => {
      if (s.over) { s = createMerge(Date.now() & 0xffffffff); started = false; announcedWin = false; return; }
      const r = move(s, d);
      if (!r.moved) return;
      if (!started) { started = true; game.sdk.gameStart(); }
      flash = r.merges; flashT = 0.25;
      if (r.merges.length) game.sound.tone(300 + s.best * 60, 90, 'triangle', 0.16);
      else game.sound.tone(200, 30, 'sine', 0.06);
      if (r.stonesBroken) game.sound.tone(120, 160, 'square', 0.12, 60);
      if (s.won && !announcedWin) { announcedWin = true; game.sdk.unlockAchievement('archmage'); game.sound.chord([523, 659, 784, 1046, 1318]); }
      if (s.over) { game.recordScore(s.score); game.sdk.gameOver(s.score); }
    };
    return {
      onDirection: doMove,
      onAction() { if (s.over) doMove('up'); },
      update(dt) { flashT = Math.max(0, flashT - dt); },
      render(ctx) {
        text(ctx, 'Arcane Merge', PAD, 34, 26, palette.text, 'left', 800);
        text(ctx, tr('scoreN', { score: s.score }), W - PAD, 30, 20, palette.text, 'right');
        text(ctx, `${tr('best')} ${Math.max(game.best, s.score)}`, W - PAD, 58, 16, palette.muted, 'right');
        text(ctx, tr('top', { rune: NAMES[s.best] ?? s.best, goal: NAMES[WIN_TIER]! }), PAD, 72, 15, palette.muted, 'left', 500);
        const board = W - PAD * 2, cell = board / SIZE;
        ctx.fillStyle = palette.panel; roundRect(ctx, PAD, TOP, board, board, 16); ctx.fill();
        s.cells.forEach((v, i) => {
          const x = PAD + (i % SIZE) * cell, y = TOP + Math.floor(i / SIZE) * cell;
          if (v === STONE) {
            ctx.fillStyle = '#334155'; roundRect(ctx, x + 6, y + 6, cell - 12, cell - 12, 10); ctx.fill();
            ctx.strokeStyle = '#64748B'; ctx.lineWidth = 2;
            ctx.beginPath(); ctx.moveTo(x + cell * 0.3, y + cell * 0.25); ctx.lineTo(x + cell * 0.5, y + cell * 0.55); ctx.lineTo(x + cell * 0.7, y + cell * 0.35); ctx.stroke();
            return;
          }
          ctx.fillStyle = v ? `hsl(${HUES[v] ?? 200} 70% ${Math.max(30, 58 - v * 2)}%)` : palette.panel2;
          const grow = flash.includes(i) && flashT > 0 ? 4 : 0;
          roundRect(ctx, x + 6 - grow, y + 6 - grow, cell - 12 + grow * 2, cell - 12 + grow * 2, 10); ctx.fill();
          if (v) {
            text(ctx, String(v), x + cell / 2, y + cell / 2 - 8, cell * 0.34, palette.text, 'center', 800);
            text(ctx, NAMES[v] ?? '', x + cell / 2, y + cell * 0.74, cell * 0.14, 'rgba(255,255,255,0.85)', 'center', 600);
          }
        });
        if (!started) text(ctx, tr('help'), W / 2, H - 22, 15, palette.muted);
        if (s.over) overlay(ctx, W, H, s.won ? tr('won', { score: s.score }) : `${tr('noMoves')} · ${s.score}`, tr('restart'));
      },
    };
  },
});
