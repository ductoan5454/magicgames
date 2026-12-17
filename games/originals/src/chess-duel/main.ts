import { Game, createI18n, drawButton, hit, overlay, palette, roundRect, text, type Button, type Scene } from '@magic-games/game-engine';
import { KING, aiMove, createGame, inCheck, legalMoves, makeMove, status, undoMove, type ChessState, type Move } from './logic';

const W = 600, H = 800, SQ = 68, BX = (W - 8 * SQ) / 2, BY = 150;
const t = createI18n({
  en: { twoP: '2 players', normal: 'Normal', yourTurn: 'Your move (white)', cpuTurn: 'Computer is thinking…', whiteTurn: 'White to move', blackTurn: 'Black to move', check: 'Check!', whiteWins: 'White wins by checkmate!', blackWins: 'Black wins by checkmate!', youLose: 'Checkmate: the computer wins', stalemate: 'Stalemate: draw', draw: 'Draw' },
  vi: { twoP: '2 người', normal: 'Thường', yourTurn: 'Lượt bạn (quân trắng)', cpuTurn: 'Máy đang nghĩ…', whiteTurn: 'Lượt quân trắng', blackTurn: 'Lượt quân đen', check: 'Chiếu!', whiteWins: 'Trắng chiếu hết, trắng thắng!', blackWins: 'Đen chiếu hết, đen thắng!', youLose: 'Bị chiếu hết: máy thắng', stalemate: 'Hết nước đi: hòa', draw: 'Hòa' },
});
// Solid glyphs with text presentation (U+FE0E) so no platform turns them into emoji.
const GLYPH = ['', '♟︎', '♞︎', '♝︎', '♜︎', '♛︎', '♚︎'];
type Mode = 'cpu' | '2p';
type Level = 0 | 1 | 2;

new Game({
  id: 'chess-duel', title: 'Chess Duel', width: W, height: H,
  capabilities: { gamepad: false },
  createScene(game): Scene {
    let mode: Mode = game.getData<Mode>('mode') ?? 'cpu';
    let level: Level = game.getData<Level>('level') ?? 1;
    let s: ChessState = createGame(), sel = -1, targets: Move[] = [], think = 0, started = false, ended: string | null = null, isBest = false, last: Move | null = null;
    const lvlBtns: Array<Button & { l: Level }> = ([0, 1, 2] as Level[]).map((l, i) => ({ l, x: 16 + i * 96, y: 60, w: 90, h: 40, label: [t('easy'), t('normal'), t('hard')][i]! }));
    const twoBtn: Button = { x: 16 + 3 * 96, y: 60, w: 100, h: 40, label: t('twoP') };
    const undoBtn: Button = { x: W - 166, y: 60, w: 150, h: 40, label: t('undo') };
    const newBtn: Button = { x: W / 2 - 110, y: H - 66, w: 220, h: 50, label: t('newGame') };
    const reset = () => { s = createGame(); sel = -1; targets = []; think = 0; started = false; ended = null; isBest = false; last = null; };
    const after = () => {
      const st = status(s);
      if (!st) { if (inCheck(s)) game.sound.tone(880, 150, 'square', 0.07); return; }
      if (st === 'checkmate') {
        const loser = s.side;
        ended = loser > 0 ? (mode === 'cpu' ? t('youLose') : t('blackWins')) : (mode === 'cpu' ? t('youWin') : t('whiteWins'));
        if (mode === 'cpu' && loser < 0) { const sc = (level + 1) * 1000 + Math.max(0, 150 - s.history.length) * 5; isBest = game.recordScore(sc); game.sdk.gameOver(sc); } else game.sdk.gameOver(0);
        if (mode === '2p' || loser < 0) game.sound.chord([523, 659, 784, 1046]); else game.sound.tone(150, 450, 'sawtooth', 0.14, 50);
      } else { ended = st === 'stalemate' ? t('stalemate') : t('draw'); game.sdk.gameOver(0); }
    };
    const doMove = (m: Move) => {
      if (!started) { started = true; game.sdk.gameStart(); }
      makeMove(s, m); last = m; sel = -1; targets = [];
      game.sound.tone(m.captured ? 260 : 420, m.captured ? 120 : 50, 'triangle', 0.12);
      after();
    };
    const cpuTurn = () => mode === 'cpu' && s.side < 0 && !ended;
    const tap = (i: number) => {
      if (ended || cpuTurn()) return;
      const m = targets.find((m) => m.to === i);
      if (m) { doMove(m); return; }
      if (Math.sign(s.b[i]!) === s.side) { sel = i; targets = legalMoves(s, i); game.sound.tone(600, 25, 'sine', 0.05); } else { sel = -1; targets = []; }
    };
    return {
      onPointer(p) {
        if (p.kind !== 'up') return;
        if (ended) { reset(); return; }
        const lb = lvlBtns.find((b) => hit(b, p.x, p.y));
        if (lb) { level = lb.l; mode = 'cpu'; game.setData('level', level); game.setData('mode', mode); reset(); return; }
        if (hit(twoBtn, p.x, p.y)) { mode = '2p'; game.setData('mode', mode); reset(); return; }
        if (hit(undoBtn, p.x, p.y)) {
          if (mode === 'cpu') { if (s.side > 0) { undoMove(s); undoMove(s); } } else undoMove(s);
          last = s.history[s.history.length - 1]?.m ?? null; sel = -1; targets = []; return;
        }
        if (hit(newBtn, p.x, p.y)) { reset(); return; }
        const c = Math.floor((p.x - BX) / SQ), r = Math.floor((p.y - BY) / SQ);
        if (c >= 0 && r >= 0 && c < 8 && r < 8) tap(r * 8 + c);
      },
      onAction() { if (ended) reset(); },
      update(dt) { if (cpuTurn()) { think += dt; if (think > 0.3) { think = 0; const m = aiMove(s, level); if (m) doMove(m); } } },
      render(ctx) {
        const checked = !ended && inCheck(s);
        const turnText = mode === 'cpu' ? (s.side > 0 ? t('yourTurn') : t('cpuTurn')) : s.side > 0 ? t('whiteTurn') : t('blackTurn');
        text(ctx, checked ? t('check') : turnText, W / 2, 28, 22, checked ? palette.danger : palette.text, 'center', 800);
        lvlBtns.forEach((b) => drawButton(ctx, b, mode === 'cpu' && b.l === level ? palette.primary : palette.panel2));
        drawButton(ctx, twoBtn, mode === '2p' ? palette.primary : palette.panel2);
        drawButton(ctx, undoBtn, palette.panel2);
        ctx.fillStyle = '#3B2A1A'; roundRect(ctx, BX - 14, BY - 14, 8 * SQ + 28, 8 * SQ + 28, 12); ctx.fill();
        const kingSq = checked ? s.b.indexOf(KING * s.side) : -1;
        for (let i = 0; i < 64; i++) {
          const r = Math.floor(i / 8), c = i % 8, x = BX + c * SQ, y = BY + r * SQ;
          ctx.fillStyle = (r + c) % 2 ? '#B58863' : '#F0D9B5';
          if (last && (i === last.from || i === last.to)) ctx.fillStyle = (r + c) % 2 ? '#AAA23A' : '#CDD26A';
          if (i === sel) ctx.fillStyle = '#8B9BE8';
          if (i === kingSq) ctx.fillStyle = '#E05252';
          ctx.fillRect(x, y, SQ, SQ);
          if (c === 0) text(ctx, String(8 - r), x + 7, y + 11, 11, (r + c) % 2 ? '#F0D9B5' : '#B58863', 'center', 800);
          if (r === 7) text(ctx, 'abcdefgh'[c]!, x + SQ - 7, y + SQ - 9, 11, (r + c) % 2 ? '#F0D9B5' : '#B58863', 'center', 800);
          const v = s.b[i]!;
          if (v) {
            const g = GLYPH[Math.abs(v)]!;
            ctx.font = `${SQ * 0.78}px "Segoe UI Symbol","DejaVu Sans","Noto Sans Symbols 2",serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
            ctx.lineWidth = 3; ctx.strokeStyle = v > 0 ? '#1F2937' : '#F8FAFC'; ctx.strokeText(g, x + SQ / 2, y + SQ / 2 + 3);
            ctx.fillStyle = v > 0 ? '#FFFFFF' : '#111827'; ctx.fillText(g, x + SQ / 2, y + SQ / 2 + 3);
          }
        }
        targets.forEach((m) => {
          const x = BX + (m.to % 8) * SQ + SQ / 2, y = BY + Math.floor(m.to / 8) * SQ + SQ / 2;
          ctx.fillStyle = 'rgba(20,83,45,0.45)';
          if (m.captured) { ctx.strokeStyle = 'rgba(20,83,45,0.6)'; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(x, y, SQ * 0.44, 0, Math.PI * 2); ctx.stroke(); }
          else { ctx.beginPath(); ctx.arc(x, y, SQ * 0.15, 0, Math.PI * 2); ctx.fill(); }
        });
        drawButton(ctx, newBtn, palette.primary);
        if (ended) overlay(ctx, W, H, ended, isBest ? t('newBest', { score: game.best }) : t('again'));
      },
    };
  },
});
