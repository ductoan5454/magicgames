import { Game, createI18n, palette, text, overlay, roundRect, type Scene } from '@magic-games/game-engine';
import { createLevel, flip, hideMismatch, levelBonus, LEVELS, type MemoryState } from './logic';

/** In-game text: this game's own lines; Score, Best, Level and the like come from the engine in every portal language. */
const tr = createI18n({
  en: {"begin": "Tap a card (or arrows + Space) to begin", "well": "Well remembered!", "allFound": "All runes found! {score}", "tapAgain": "Tap to play again"},
  vi: {"begin": "Chạm một lá bài (hoặc mũi tên + Space) để bắt đầu", "well": "Nhớ giỏi lắm!", "allFound": "Đã tìm đủ rune! {score}", "tapAgain": "Chạm để chơi lại"},
});


const W = 600, H = 680, TOP = 70;
const COLORS = ['#7C3AED', '#06B6D4', '#22C55E', '#F59E0B', '#EF4444', '#EC4899', '#3B82F6', '#A3E635', '#F97316', '#14B8A6', '#E879F9', '#FACC15', '#60A5FA', '#FB7185', '#34D399'];

/** Each rune is an original procedural glyph: polygon + inner marks derived from its id. */
function drawRune(ctx: CanvasRenderingContext2D, id: number, cx: number, cy: number, r: number) {
  const sides = 3 + (id % 5);
  ctx.strokeStyle = COLORS[id % COLORS.length]!;
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let i = 0; i <= sides; i++) { const a = (i / sides) * Math.PI * 2 - Math.PI / 2; ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); }
  ctx.stroke();
  const marks = 1 + Math.floor(id / 5);
  for (let m = 0; m < marks; m++) {
    const a = (m / marks) * Math.PI * 2 + (id % 2 ? 0 : Math.PI / 4);
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a) * r * 0.7, cy + Math.sin(a) * r * 0.7); ctx.stroke();
  }
  ctx.beginPath(); ctx.arc(cx, cy, r * 0.18, 0, Math.PI * 2); ctx.fillStyle = ctx.strokeStyle; ctx.fill();
}

new Game({
  id: 'rune-memory', title: 'Rune Memory', width: W, height: H,
  capabilities: { gamepad: false },
  createScene(game): Scene {
    let s: MemoryState = createLevel(0, Date.now() & 0xffffffff);
    let hideAt = 0, clock = 0, started = false, banner: string | null = null, bannerUntil = 0, finished = false;
    const layout = () => {
      const def = LEVELS[s.level]!;
      const gap = 10, cw = Math.min((W - 40 - gap * (def.cols - 1)) / def.cols, 110), ch = Math.min((H - TOP - 30 - gap * (def.rows - 1)) / def.rows, 130);
      const gw = def.cols * cw + (def.cols - 1) * gap, gh = def.rows * ch + (def.rows - 1) * gap;
      return { def, gap, cw, ch, x0: (W - gw) / 2, y0: TOP + (H - TOP - gh) / 2 };
    };
    const cardAt = (px: number, py: number) => {
      const { def, gap, cw, ch, x0, y0 } = layout();
      const c = Math.floor((px - x0) / (cw + gap)), r = Math.floor((py - y0) / (ch + gap));
      if (c < 0 || r < 0 || c >= def.cols || r >= def.rows) return -1;
      if (px - x0 - c * (cw + gap) > cw || py - y0 - r * (ch + gap) > ch) return -1;
      return r * def.cols + c;
    };
    let cursor = 0;
    const doFlip = (i: number) => {
      if (finished) { s = createLevel(0, Date.now() & 0xffffffff); finished = false; started = false; return; }
      if (hideAt) return;
      if (!started) { started = true; game.sdk.gameStart(); game.sdk.levelStart(1); }
      const r = flip(s, i);
      if (r === 'ignored') return;
      game.sound.tone(r === 'mismatch' ? 260 : 600, 80, 'triangle', 0.15);
      if (r === 'mismatch') hideAt = clock + 0.8;
      if (r === 'match') game.sound.chord([660, 990]);
      if (r === 'levelComplete') {
        s.score += levelBonus(s);
        game.sdk.levelComplete(s.level + 1, s.score);
        game.sound.chord([523, 659, 784, 1046]);
        if (s.level + 1 >= LEVELS.length) {
          finished = true; game.recordScore(s.score); game.sdk.gameOver(s.score);
        } else {
          banner = tr('level', { n: s.level + 2 }); bannerUntil = clock + 1.4;
          const next = s.level + 1, score = s.score;
          setTimeout(() => { s = createLevel(next, Date.now() & 0xffffffff, score); cursor = 0; game.sdk.levelStart(next + 1); }, 900);
        }
      }
    };
    return {
      onPointer(p) { if (p.kind === 'up') { const i = cardAt(p.x, p.y); if (i >= 0 || finished) doFlip(i); } },
      onDirection(d) {
        const cols = LEVELS[s.level]!.cols, n = s.cards.length;
        if (d === 'left') cursor = (cursor - 1 + n) % n;
        if (d === 'right') cursor = (cursor + 1) % n;
        if (d === 'up') cursor = (cursor - cols + n) % n;
        if (d === 'down') cursor = (cursor + cols) % n;
      },
      onAction() { doFlip(cursor); },
      update(dt) { clock += dt; if (hideAt && clock >= hideAt) { hideMismatch(s); hideAt = 0; } },
      render(ctx) {
        text(ctx, tr('level', { n: `${s.level + 1}/${LEVELS.length}` }), 20, 34, 20, palette.text, 'left');
        text(ctx, tr('moves', { n: s.moves }), W / 2, 34, 20, palette.muted);
        text(ctx, tr('scoreN', { score: s.score }), W - 20, 34, 20, palette.text, 'right');
        const { def, gap, cw, ch, x0, y0 } = layout();
        s.cards.forEach((c, i) => {
          const x = x0 + (i % def.cols) * (cw + gap), y = y0 + Math.floor(i / def.cols) * (ch + gap);
          ctx.fillStyle = c.matched ? '#14223D' : c.faceUp ? palette.panel2 : palette.primary;
          roundRect(ctx, x, y, cw, ch, 10); ctx.fill();
          if (!c.faceUp) {
            ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 2;
            roundRect(ctx, x + 8, y + 8, cw - 16, ch - 16, 6); ctx.stroke();
          } else {
            ctx.globalAlpha = c.matched ? 0.45 : 1;
            drawRune(ctx, c.rune, x + cw / 2, y + ch / 2, Math.min(cw, ch) * 0.3);
            ctx.globalAlpha = 1;
          }
          if (i === cursor) { ctx.strokeStyle = palette.secondary; ctx.lineWidth = 3; roundRect(ctx, x - 3, y - 3, cw + 6, ch + 6, 12); ctx.stroke(); }
        });
        if (!started) overlay(ctx, W, H, 'Rune Memory', tr('begin'));
        if (banner && clock < bannerUntil) overlay(ctx, W, H, banner, tr('well'));
        if (finished) overlay(ctx, W, H, tr('allFound', { score: s.score }), tr('tapAgain'));
      },
    };
  },
});
