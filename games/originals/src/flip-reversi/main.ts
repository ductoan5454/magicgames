import { Game, createI18n, drawButton, hit, roundRect, text, type Scene } from '@magic-games/game-engine';
import { N, bestMove, count, flips, movesFor, newGame, play, winner, type State } from './logic';

const W = 600, H = 1000, CELL = 66, BX = (W - CELL * N) / 2, BY = 250;
const t = createI18n({
  en: { replay: 'Play again', title: 'Flip Reversi', sub: 'Outflank and flip: own the most discs', two: '2 players', you: 'You', cpu: 'CPU', black: 'Black', white: 'White', turn: "{p}'s turn", think: 'CPU is thinking…', pass: '{p} has no move and passes', win: '{p} wins!', draw: 'Draw!', menu: 'Menu' },
  vi: { replay: 'Chơi lại', title: 'Flip Reversi', sub: 'Kẹp và lật quân: ai nhiều quân hơn sẽ thắng', two: '2 người chơi', you: 'Bạn', cpu: 'Máy', black: 'Đen', white: 'Trắng', turn: 'Lượt {p}', think: 'Máy đang nghĩ…', pass: '{p} không có nước đi, mất lượt', win: '{p} thắng!', draw: 'Hòa!', menu: 'Menu' },
});
const MODES = ['easy', 'medium', 'hard', 'two'] as const, MODE_COL = ['#10B981', '#3B82F6', '#EF4444', '#8B5CF6'];
const DEPTH = [1, 2, 4], NOISE = [40, 4, 0];

new Game({
  id: 'flip-reversi', title: 'Flip Reversi', width: W, height: H,
  capabilities: { gamepad: false, keyboard: false },
  createScene(game): Scene {
    let s: State | null = null, mode = 0, aiT = 0, endT = 0, reported = false, passMsg = 0, passWho = 0, flipT = 0, flipped: number[] = [];
    const btns = MODES.map((m, i) => ({ x: 120, y: 470 + i * 100, w: 360, h: 78, label: t(m) }));
    const againBtn = { x: 120, y: 860, w: 170, h: 70, label: t('replay') }, menuBtn = { x: 310, y: 860, w: 170, h: 70, label: t('menu') };
    const vsCpu = () => mode < 3;
    const name = (p: number) => (vsCpu() ? (p === 1 ? t('you') : t('cpu')) : p === 1 ? t('black') : t('white'));
    const start = (m: number) => { mode = m; s = newGame(); aiT = 0; endT = 0; reported = false; passMsg = 0; flipped = []; game.sdk.gameStart(); };
    const doPlay = (i: number) => {
      if (!s) return;
      const who = s.turn, f = flips(s.b, i, who);
      if (!play(s, i)) return;
      flipped = f; flipT = 0.35;
      game.sound.tone(who === 1 ? 330 : 440, 60, 'triangle', 0.05);
      if (s.passed) { passMsg = 1.6; passWho = s.turn === 1 ? 2 : 1; }
      if (s.over) game.sound.chord(winner(s) === 1 || !vsCpu() ? [523, 659, 784] : [330, 262], 320);
    };
    return {
      onPointer(p) {
        if (p.kind !== 'down') return;
        if (!s) { btns.forEach((b, i) => { if (hit(b, p.x, p.y)) start(i); }); return; }
        if (s.over) { if (endT > 0.5) { if (hit(againBtn, p.x, p.y)) start(mode); else if (hit(menuBtn, p.x, p.y)) s = null; } return; }
        if (vsCpu() && s.turn === 2) return;
        const c = Math.floor((p.x - BX) / CELL), r = Math.floor((p.y - BY) / CELL);
        if (c >= 0 && c < N && r >= 0 && r < N) doPlay(r * N + c);
      },
      update(dt) {
        if (!s) return;
        passMsg = Math.max(0, passMsg - dt); flipT = Math.max(0, flipT - dt);
        if (s.over) {
          endT += dt;
          if (!reported && vsCpu()) { reported = true; const pts = winner(s) === 1 ? count(s.b, 1) * (mode + 1) : 0; game.recordScore(pts); game.sdk.gameOver(pts); }
          return;
        }
        if (vsCpu() && s.turn === 2) { aiT += dt; if (aiT > 0.55) { aiT = 0; doPlay(bestMove(s, DEPTH[mode]!, Math.random, NOISE[mode]!)); } }
      },
      render(ctx) {
        ctx.fillStyle = '#0B1A12'; ctx.fillRect(0, 0, W, H);
        if (!s) {
          text(ctx, t('title'), W / 2, 230, 64, '#F8FAFC', 'center', 800);
          text(ctx, t('sub'), W / 2, 290, 20, '#BBF7D0', 'center', 600);
          [1, 2, 2, 1].forEach((p, i) => piece(ctx, 270 + (i % 2) * 62, 345 + Math.floor(i / 2) * 62, p, 28));
          btns.forEach((b, i) => drawButton(ctx, b, MODE_COL[i]!));
          return;
        }
        // score chips
        const chip = (x: number, p: 1 | 2, label: string, active: boolean) => {
          roundRect(ctx, x, 40, 250, 80, 18); ctx.fillStyle = active ? 'rgba(250,204,21,0.18)' : 'rgba(255,255,255,0.06)'; ctx.fill();
          if (active) { ctx.strokeStyle = '#FACC15'; ctx.lineWidth = 3; ctx.stroke(); }
          piece(ctx, x + 44, 80, p, 24);
          text(ctx, label, x + 82, 66, 18, '#CBD5E1', 'left', 600);
          text(ctx, String(count(s!.b, p)), x + 82, 100, 30, '#F8FAFC', 'left', 800);
        };
        chip(40, 1, name(1), !s.over && s.turn === 1); chip(310, 2, name(2), !s.over && s.turn === 2);
        const msg = s.over ? (winner(s) ? t('win', { p: name(winner(s)) }) : t('draw')) : passMsg > 0 ? t('pass', { p: name(passWho) }) : vsCpu() && s.turn === 2 ? t('think') : t('turn', { p: name(s.turn) });
        text(ctx, msg, W / 2, 190, 26, s.over ? '#FACC15' : '#F8FAFC', 'center', 800);
        // board
        roundRect(ctx, BX - 12, BY - 12, CELL * N + 24, CELL * N + 24, 16); ctx.fillStyle = '#3F2A14'; ctx.fill();
        ctx.fillStyle = '#15803D'; ctx.fillRect(BX, BY, CELL * N, CELL * N);
        ctx.strokeStyle = '#14532D'; ctx.lineWidth = 2;
        for (let k = 0; k <= N; k++) { ctx.beginPath(); ctx.moveTo(BX + k * CELL, BY); ctx.lineTo(BX + k * CELL, BY + N * CELL); ctx.moveTo(BX, BY + k * CELL); ctx.lineTo(BX + N * CELL, BY + k * CELL); ctx.stroke(); }
        for (const [c, r] of [[2, 2], [6, 2], [2, 6], [6, 6]]) { ctx.fillStyle = '#14532D'; ctx.beginPath(); ctx.arc(BX + c! * CELL, BY + r! * CELL, 5, 0, 7); ctx.fill(); }
        for (let i = 0; i < 64; i++) {
          const v = s.b[i]; if (!v) continue;
          const x = BX + (i % N) * CELL + CELL / 2, y = BY + Math.floor(i / N) * CELL + CELL / 2;
          const squash = flipT > 0 && flipped.includes(i) ? Math.abs(Math.cos((1 - flipT / 0.35) * Math.PI)) : 1;
          piece(ctx, x, y, v, CELL * 0.4, squash);
          if (i === s.last) { ctx.fillStyle = '#EF4444'; ctx.beginPath(); ctx.arc(x, y, 6, 0, 7); ctx.fill(); }
        }
        if (!s.over && !(vsCpu() && s.turn === 2)) for (const m of movesFor(s.b, s.turn)) {
          ctx.fillStyle = s.turn === 1 ? 'rgba(15,23,42,0.35)' : 'rgba(248,250,252,0.45)';
          ctx.beginPath(); ctx.arc(BX + (m % N) * CELL + CELL / 2, BY + Math.floor(m / N) * CELL + CELL / 2, 10, 0, 7); ctx.fill();
        }
        if (s.over && endT > 0.5) { drawButton(ctx, againBtn, '#2563EB'); drawButton(ctx, menuBtn, '#334155'); }
      },
    };
  },
});

function piece(ctx: CanvasRenderingContext2D, x: number, y: number, p: number, r: number, sx = 1) {
  ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.ellipse(x + 2, y + 3, r * sx, r, 0, 0, 7); ctx.fill();
  ctx.fillStyle = p === 1 ? '#111827' : '#F8FAFC'; ctx.beginPath(); ctx.ellipse(x, y, Math.max(1, r * sx), r, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = p === 1 ? '#374151' : '#CBD5E1'; ctx.lineWidth = 2; ctx.stroke();
}
