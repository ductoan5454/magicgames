import { Game, createI18n, drawButton, hit, roundRect, text, type Scene } from '@magic-games/game-engine';
import { COLS, ROWS, bestMove, canDrop, drop, idx, newGame, type State } from './logic';

const W = 600, H = 1000, CELL = 80, BX = (W - CELL * COLS) / 2, BY = 300;
const COL = ['', '#F97316', '#2DD4BF'];
const t = createI18n({
  en: { replay: 'Play again', title: 'Four Drop', sub: 'Drop discs and line up four in a row', two: '2 players', you: 'You', cpu: 'CPU', p1: 'Orange', p2: 'Teal', turn: "{p}'s turn", win: '{p} wins!', draw: 'Draw!', menu: 'Menu', think: 'CPU is thinking…' },
  vi: { replay: 'Chơi lại', title: 'Four Drop', sub: 'Thả đĩa, xếp bốn quân thẳng hàng để thắng', two: '2 người chơi', you: 'Bạn', cpu: 'Máy', p1: 'Cam', p2: 'Xanh', turn: 'Lượt {p}', win: '{p} thắng!', draw: 'Hòa!', menu: 'Menu', think: 'Máy đang nghĩ…' },
});
const MODES = ['easy', 'medium', 'hard', 'two'] as const, MODE_COL = ['#10B981', '#3B82F6', '#EF4444', '#8B5CF6'];
const DEPTH = [2, 4, 6], NOISE = [60, 3, 0];

new Game({
  id: 'four-drop', title: 'Four Drop', width: W, height: H,
  capabilities: { gamepad: false, keyboard: true },
  createScene(game): Scene {
    let s: State | null = null, mode = 0, hover = 3, anim: { c: number; r: number; y: number; p: number } | null = null, aiT = 0, endT = 0, games = 0, reported = false;
    const btns = MODES.map((m, i) => ({ x: 120, y: 470 + i * 100, w: 360, h: 78, label: t(m) }));
    const againBtn = { x: 120, y: 860, w: 170, h: 70, label: t('replay') }, menuBtn = { x: 310, y: 860, w: 170, h: 70, label: t('menu') };
    const vsCpu = () => mode < 3;
    const name = (p: number) => (vsCpu() ? (p === 1 ? t('you') : t('cpu')) : p === 1 ? t('p1') : t('p2'));
    const start = (m: number) => { mode = m; s = newGame(games++ % 2 === 0 ? 1 : 2); anim = null; aiT = 0; endT = 0; reported = false; game.sdk.gameStart(); };
    const doDrop = (c: number) => {
      if (!s || anim || !canDrop(s, c)) return;
      const p = s.turn, r = drop(s, c);
      anim = { c, r, y: BY - CELL, p };
      game.sound.tone(p === 1 ? 440 : 520, 40, 'triangle', 0.04);
    };
    const human = () => s && !s.winner && !(vsCpu() && s.turn === 2);
    return {
      onPointer(p) {
        if (!s) { if (p.kind === 'down') btns.forEach((b, i) => { if (hit(b, p.x, p.y)) start(i); }); return; }
        if (s.winner && !anim) { if (p.kind === 'down' && endT > 0.5) { if (hit(againBtn, p.x, p.y)) start(mode); else if (hit(menuBtn, p.x, p.y)) s = null; } return; }
        const c = Math.floor((p.x - BX) / CELL);
        if (c >= 0 && c < COLS) hover = c;
        if (p.kind === 'up' && human() && p.y > BY - 120 && p.y < BY + ROWS * CELL + 20) doDrop(c);
      },
      onKey(c) {
        if (!s || !human()) return;
        if (c === 'ArrowLeft') hover = Math.max(0, hover - 1); else if (c === 'ArrowRight') hover = Math.min(COLS - 1, hover + 1);
        else if (c === 'ArrowDown') doDrop(hover);
      },
      onAction() { if (!s) start(1); else if (s.winner && !anim && endT > 0.5) start(mode); else if (human()) doDrop(hover); },
      update(dt) {
        if (!s) return;
        if (anim) {
          const target = BY + (ROWS - 1 - anim.r) * CELL;
          anim.y += dt * 1800;
          if (anim.y >= target) { anim = null; game.sound.tone(200, 50, 'square', 0.04); if (s.winner) game.sound.chord(s.winner === 3 ? [392, 392] : s.winner === 1 || !vsCpu() ? [523, 659, 784] : [330, 262], 320); }
          return;
        }
        if (s.winner) {
          endT += dt;
          if (!reported) { reported = true; const pts = vsCpu() ? (s.winner === 1 ? 100 * (mode + 1) - s.moves.length : s.winner === 3 ? 20 : 0) : 0; if (vsCpu()) { game.recordScore(pts); game.sdk.gameOver(pts); } }
          return;
        }
        if (vsCpu() && s.turn === 2) { aiT += dt; if (aiT > 0.45) { aiT = 0; doDrop(bestMove(s, DEPTH[mode]!, Math.random, NOISE[mode]!)); } }
      },
      render(ctx) {
        const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#0F172A'); g.addColorStop(1, '#1E293B');
        ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
        if (!s) {
          text(ctx, t('title'), W / 2, 230, 68, '#F8FAFC', 'center', 800);
          text(ctx, t('sub'), W / 2, 290, 20, '#CBD5E1', 'center', 600);
          [1, 2, 1, 2].forEach((p, i) => { ctx.fillStyle = COL[p]!; ctx.beginPath(); ctx.arc(210 + i * 60, 370, 24, 0, 7); ctx.fill(); });
          btns.forEach((b, i) => drawButton(ctx, b, MODE_COL[i]!));
          return;
        }
        // status
        const st = s.winner && !anim ? (s.winner === 3 ? t('draw') : t('win', { p: name(s.winner) })) : vsCpu() && s.turn === 2 ? t('think') : t('turn', { p: name(s.turn) });
        text(ctx, st, W / 2, 120, 34, s.winner && !anim && s.winner < 3 ? COL[s.winner]! : '#F8FAFC', 'center', 800);
        if (vsCpu()) text(ctx, t(MODES[mode]!), W / 2, 165, 18, '#94A3B8', 'center', 600);
        // hover disc
        if (human() && !anim) { ctx.fillStyle = COL[s.turn]!; ctx.globalAlpha = 0.85; ctx.beginPath(); ctx.arc(BX + hover * CELL + CELL / 2, BY - CELL / 2 - 6, CELL * 0.4, 0, 7); ctx.fill(); ctx.globalAlpha = 1; }
        // discs behind the board
        for (let c = 0; c < COLS; c++) for (let r = 0; r < ROWS; r++) {
          const v = s.grid[idx(c, r)]; if (!v) continue;
          if (anim && anim.c === c && anim.r === r) continue;
          disc(ctx, BX + c * CELL + CELL / 2, BY + (ROWS - 1 - r) * CELL + CELL / 2, v);
        }
        if (anim) disc(ctx, BX + anim.c * CELL + CELL / 2, anim.y + CELL / 2, anim.p);
        // board with holes
        ctx.save(); ctx.beginPath(); roundRect(ctx, BX - 14, BY - 10, CELL * COLS + 28, CELL * ROWS + 24, 18);
        for (let c = 0; c < COLS; c++) for (let r = 0; r < ROWS; r++) { const x = BX + c * CELL + CELL / 2, y = BY + r * CELL + CELL / 2; ctx.moveTo(x + CELL * 0.38, y); ctx.arc(x, y, CELL * 0.38, 0, Math.PI * 2, true); }
        ctx.fillStyle = '#7C4A21'; ctx.fill('evenodd'); ctx.restore();
        ctx.fillStyle = '#5B3415'; ctx.fillRect(BX - 30, BY + CELL * ROWS + 14, 24, 60); ctx.fillRect(BX + CELL * COLS + 6, BY + CELL * ROWS + 14, 24, 60);
        if (s.winner && s.winner < 3 && !anim) {
          ctx.strokeStyle = '#F8FAFC'; ctx.lineWidth = 5;
          for (const i of s.line) { const c = i % COLS, r = Math.floor(i / COLS); ctx.beginPath(); ctx.arc(BX + c * CELL + CELL / 2, BY + (ROWS - 1 - r) * CELL + CELL / 2, CELL * 0.3, 0, 7); ctx.stroke(); }
        }
        if (s.winner && !anim && endT > 0.5) { drawButton(ctx, againBtn, '#2563EB'); drawButton(ctx, menuBtn, '#334155'); }
      },
    };
  },
});

function disc(ctx: CanvasRenderingContext2D, x: number, y: number, p: number) {
  ctx.fillStyle = COL[p]!; ctx.beginPath(); ctx.arc(x, y, CELL * 0.4, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.18)'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(x, y, CELL * 0.28, 0, 7); ctx.stroke();
}
