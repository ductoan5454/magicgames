import { Game, createI18n, drawButton, hit, overlay, palette, roundRect, text, type Button, type Scene } from '@magic-games/game-engine';
import { CAP, createLevel, hintMove, isSolved, isStuck, pour, undoPour, type PourState } from './logic';

const W = 600, H = 800;
const t = createI18n({
  en: { restart: 'Restart', stuck: 'No useful pours left: undo or restart', help: 'Tap a flask, then tap where to pour', next: 'Tap to brew the next level' },
  vi: { restart: 'Chơi lại', stuck: 'Hết nước rót có ích: hãy hoàn tác hoặc chơi lại', help: 'Chạm một bình, rồi chạm bình muốn rót vào', next: 'Chạm để sang màn tiếp theo' },
});
const COLORS = ['#EF4444', '#3B82F6', '#22C55E', '#EAB308', '#A855F7', '#F97316', '#06B6D4', '#EC4899', '#84CC16', '#F8FAFC', '#8B5E34'];
const GLYPHS = ['●', '■', '▲', '◆', '★', '✚', '⬟', '♥', '✦', '◐', '▼'];

new Game({
  id: 'potion-pour', title: 'Potion Pour', width: W, height: H,
  capabilities: { gamepad: false },
  createScene(game): Scene {
    let level = game.getData<number>('level') ?? 1;
    let s: PourState = createLevel(level, (Date.now() & 0xffff) * 31 + level);
    let start = JSON.stringify(s.tubes);
    let sel = -1, cursor = 0, hint: [number, number] | null = null, won = false, started = false, total = game.getData<number>('total') ?? 0, isBest = false;
    const undoBtn: Button = { x: 24, y: H - 92, w: 170, h: 56, label: t('undo') };
    const restartBtn: Button = { x: W / 2 - 85, y: H - 92, w: 170, h: 56, label: t('restart') };
    const hintBtn: Button = { x: W - 194, y: H - 92, w: 170, h: 56, label: t('hint') };

    const layout = () => {
      const n = s.tubes.length, perRow = n <= 7 ? n : Math.ceil(n / 2), rows = Math.ceil(n / perRow);
      const tw = Math.min(64, (W - 40) / perRow - 14), th = tw * 3.4, gap = (W - perRow * tw) / (perRow + 1);
      return s.tubes.map((_, i) => {
        const r = Math.floor(i / perRow), c = i % perRow, inRow = Math.min(perRow, n - r * perRow);
        const g = (W - inRow * tw) / (inRow + 1);
        return { x: g + c * (tw + g), y: (rows === 1 ? 260 : 150 + r * (th + 70)), w: tw, h: th, gap };
      });
    };
    const next = () => {
      level++; game.setData('level', level);
      s = createLevel(level, (Date.now() & 0xffff) * 31 + level); start = JSON.stringify(s.tubes);
      sel = -1; cursor = 0; hint = null; won = false; isBest = false;
      game.sdk.levelStart(level);
    };
    const tap = (i: number) => {
      if (won) { next(); return; }
      if (!started) { started = true; game.sdk.gameStart(); game.sdk.levelStart(level); }
      hint = null;
      if (sel < 0) { if (s.tubes[i]!.length) { sel = i; game.sound.tone(500, 30, 'sine', 0.06); } return; }
      if (sel === i) { sel = -1; return; }
      const n = pour(s, sel, i);
      if (n) {
        game.sound.tone(300 + n * 90, 90, 'triangle', 0.1);
        sel = -1;
        if (isSolved(s.tubes)) {
          won = true;
          const gained = Math.max(10, 100 + level * 20 - s.moves * 2);
          total += gained; game.setData('total', total);
          isBest = game.recordScore(total);
          game.sdk.levelComplete(level, total); game.sdk.submitScore(total);
          game.sound.chord([523, 659, 784, 1046]);
        }
      } else { sel = s.tubes[i]!.length ? i : -1; game.sound.tone(180, 60, 'square', 0.05); }
    };
    return {
      onPointer(p) {
        if (p.kind !== 'up') return;
        if (won) { next(); return; }
        if (hit(undoBtn, p.x, p.y)) { if (undoPour(s)) { sel = -1; hint = null; } return; }
        if (hit(restartBtn, p.x, p.y)) { s.tubes = JSON.parse(start); s.history = []; s.moves = 0; sel = -1; hint = null; return; }
        if (hit(hintBtn, p.x, p.y)) { hint = hintMove(s); sel = -1; total = Math.max(0, total - 5); return; }
        const i = layout().findIndex((b) => p.x >= b.x - b.gap / 2 && p.x <= b.x + b.w + b.gap / 2 && p.y >= b.y - 40 && p.y <= b.y + b.h + 20);
        if (i >= 0) { cursor = i; tap(i); }
      },
      onDirection(d) {
        const n = s.tubes.length;
        if (d === 'left') cursor = (cursor + n - 1) % n;
        if (d === 'right') cursor = (cursor + 1) % n;
      },
      onAction() { tap(cursor); },
      onKey(code) {
        if (code === 'KeyU' || code === 'KeyZ') { undoPour(s); sel = -1; }
        if (code === 'KeyR') { s.tubes = JSON.parse(start); s.history = []; s.moves = 0; sel = -1; }
        if (code === 'KeyH') hint = hintMove(s);
      },
      update() {},
      render(ctx) {
        text(ctx, t('level', { n: level }), 24, 40, 28, palette.text, 'left', 800);
        text(ctx, t('moves', { n: s.moves }), 24, 74, 18, palette.muted, 'left');
        text(ctx, t('scoreN', { score: total }), W - 24, 40, 20, palette.warn, 'right', 700);
        text(ctx, `${t('best')}: ${game.best}`, W - 24, 70, 16, palette.muted, 'right');
        const L = layout();
        L.forEach((b, i) => {
          const lift = i === sel ? -30 : 0, y = b.y + lift;
          const isHintFrom = hint && hint[0] === i, isHintTo = hint && hint[1] === i;
          ctx.fillStyle = 'rgba(148,163,184,0.12)'; roundRect(ctx, b.x, y, b.w, b.h, b.w / 2.4); ctx.fill();
          const seg = (b.h - 16) / CAP;
          s.tubes[i]!.forEach((c, k) => {
            const sy = y + b.h - 8 - (k + 1) * seg;
            ctx.fillStyle = COLORS[c]!;
            roundRect(ctx, b.x + 6, sy + 1, b.w - 12, seg - 2, k === 0 ? b.w / 3.2 : 6); ctx.fill();
            text(ctx, GLYPHS[c]!, b.x + b.w / 2, sy + seg / 2 + 1, seg * 0.42, 'rgba(15,23,42,0.55)', 'center', 800);
          });
          ctx.lineWidth = 3;
          ctx.strokeStyle = isHintFrom || isHintTo ? palette.warn : i === cursor ? palette.secondary : 'rgba(203,213,225,0.55)';
          roundRect(ctx, b.x, y, b.w, b.h, b.w / 2.4); ctx.stroke();
          if (isHintTo) text(ctx, '▼', b.x + b.w / 2, y - 16, 22, palette.warn);
        });
        drawButton(ctx, undoBtn, palette.panel2); drawButton(ctx, restartBtn, palette.panel2); drawButton(ctx, hintBtn, palette.primary);
        if (!started) text(ctx, t('help'), W / 2, H - 120, 16, palette.muted);
        else if (!won && isStuck(s.tubes)) text(ctx, t('stuck'), W / 2, H - 120, 16, palette.warn);
        if (won) overlay(ctx, W, H, t('levelClear'), isBest ? t('newBest', { score: total }) : t('next'));
      },
    };
  },
});
