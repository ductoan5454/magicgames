import { Game, createI18n, drawButton, hit, overlay, text, type Button, type Scene } from '@magic-games/game-engine';
import { aiMove, createGame, dark, legalMoves, makeMove, status, undoMove, type Move, type State } from './logic';

const W = 600, H = 800, SQ = 68, BX = (W - 8 * SQ) / 2, BY = 150;
const t = createI18n({
  en: { twoP: '2 players', normal: 'Normal', yourTurn: 'Your move (red)', cpuTurn: 'Computer is thinking…', redTurn: 'Red to move', blackTurn: 'Black to move', mustJump: 'You must jump!', redWins: 'Red wins!', blackWins: 'Black wins!', youLose: 'The computer wins', draw: 'Draw' },
  vi: { twoP: '2 người', normal: 'Thường', yourTurn: 'Lượt bạn (quân đỏ)', cpuTurn: 'Máy đang nghĩ…', redTurn: 'Lượt quân đỏ', blackTurn: 'Lượt quân đen', mustJump: 'Bắt buộc phải ăn quân!', redWins: 'Đỏ thắng!', blackWins: 'Đen thắng!', youLose: 'Máy thắng', draw: 'Hòa' },
});
type Mode = 'cpu' | '2p';
type Level = 0 | 1 | 2;
const xy = (i: number) => ({ x: BX + (i & 7) * SQ, y: BY + (i >> 3) * SQ });

new Game({
  id: 'checkers-duel', title: 'Checkers Duel', width: W, height: H,
  capabilities: { gamepad: false, keyboard: false },
  createScene(game): Scene {
    let mode: Mode = game.getData<Mode>('mode') ?? 'cpu';
    let level: Level = game.getData<Level>('level') ?? 1;
    let s: State = createGame(), sel = -1, opts: Move[] = [], think = 0, started = false, ended: string | null = null, isBest = false, last: Move | null = null;
    const lvlBtns: Array<Button & { l: Level }> = ([0, 1, 2] as Level[]).map((l, i) => ({ l, x: 16 + i * 96, y: 60, w: 90, h: 40, label: [t('easy'), t('normal'), t('hard')][i]! }));
    const twoBtn: Button = { x: 16 + 3 * 96, y: 60, w: 100, h: 40, label: t('twoP') };
    const undoBtn: Button = { x: W - 166, y: 60, w: 150, h: 40, label: t('undo') };
    const newBtn: Button = { x: W / 2 - 110, y: H - 54, w: 220, h: 44, label: t('newGame') };
    const reset = () => { s = createGame(); sel = -1; opts = []; think = 0; started = false; ended = null; isBest = false; last = null; };
    const after = () => {
      const st = status(s);
      if (!st) return;
      if (st === 'draw') { ended = t('draw'); game.sdk.gameOver(0); return; }
      if (mode === 'cpu') {
        if (st === 'red') { const sc = (level + 1) * 1000 + [...s.b].filter((p) => p > 0).length * 50; isBest = game.recordScore(sc); game.sdk.gameOver(sc); ended = t('youWin'); game.sound.chord([523, 659, 784, 1046]); }
        else { ended = t('youLose'); game.sdk.gameOver(0); game.sound.tone(150, 450, 'sawtooth', 0.12, 50); }
      } else { ended = st === 'red' ? t('redWins') : t('blackWins'); game.sdk.gameOver(0); game.sound.chord([523, 659, 784, 1046]); }
    };
    const doMove = (m: Move) => {
      if (!started) { started = true; game.sdk.gameStart(); }
      makeMove(s, m); last = m; sel = -1; opts = [];
      game.sound.tone(m.caps.length ? 260 : 440, m.caps.length ? 140 : 50, 'triangle', 0.12);
      if (m.crown) game.sound.chord([784, 1046], 160);
      after();
    };
    const cpuTurn = () => mode === 'cpu' && s.side < 0 && !ended;
    return {
      onPointer(p) {
        if (p.kind !== 'up') return;
        if (ended) { reset(); return; }
        const lb = lvlBtns.find((b) => hit(b, p.x, p.y));
        if (lb) { level = lb.l; mode = 'cpu'; game.setData('level', level); game.setData('mode', mode); reset(); return; }
        if (hit(twoBtn, p.x, p.y)) { mode = '2p'; game.setData('mode', mode); reset(); return; }
        if (hit(undoBtn, p.x, p.y)) { if (mode === 'cpu') { if (s.side > 0 && s.history.length >= 2) { undoMove(s); undoMove(s); } } else undoMove(s); last = s.history[s.history.length - 1]?.m ?? null; sel = -1; opts = []; return; }
        if (hit(newBtn, p.x, p.y)) { reset(); return; }
        if (cpuTurn()) return;
        const c = Math.floor((p.x - BX) / SQ), r = Math.floor((p.y - BY) / SQ);
        if (c < 0 || c > 7 || r < 0 || r > 7) { sel = -1; opts = []; return; }
        const i = r * 8 + c;
        const m = opts.find((o) => o.path[o.path.length - 1] === i);
        if (m) { doMove(m); return; }
        if (s.b[i] && Math.sign(s.b[i]!) === s.side) {
          sel = i; opts = legalMoves(s).filter((o) => o.path[0] === i);
          if (!opts.length && legalMoves(s)[0]?.caps.length) { sel = -1; game.sound.tone(130, 90, 'square', 0.05); }
          else game.sound.tone(600, 25, 'sine', 0.05);
        } else { sel = -1; opts = []; }
      },
      update(dt) {
        if (cpuTurn()) { think += dt; if (think > 0.45) { think = 0; const m = aiMove(s, level); if (m) doMove(m); } }
      },
      render(ctx) {
        ctx.fillStyle = '#1C1917'; ctx.fillRect(0, 0, W, H);
        text(ctx, 'Checkers Duel', W / 2, 38, 24, '#FDE68A', 'center', 900);
        lvlBtns.forEach((b) => drawButton(ctx, b, mode === 'cpu' && level === b.l ? '#B91C1C' : '#44403C'));
        drawButton(ctx, twoBtn, mode === '2p' ? '#B91C1C' : '#44403C'); drawButton(ctx, undoBtn, '#57534E');
        ctx.fillStyle = '#78350F'; ctx.fillRect(BX - 10, BY - 10, SQ * 8 + 20, SQ * 8 + 20);
        const hints = new Set(opts.map((o) => o.path[o.path.length - 1]!));
        const movable = new Set(!ended && !cpuTurn() ? legalMoves(s).map((m) => m.path[0]!) : []);
        for (let i = 0; i < 64; i++) {
          const { x, y } = xy(i);
          ctx.fillStyle = dark(i) ? '#166534' : '#FEF3C7'; ctx.fillRect(x, y, SQ, SQ);
          if (last && (last.path[0] === i || last.path[last.path.length - 1] === i)) { ctx.fillStyle = 'rgba(250,204,21,0.3)'; ctx.fillRect(x, y, SQ, SQ); }
          if (i === sel) { ctx.fillStyle = 'rgba(96,165,250,0.45)'; ctx.fillRect(x, y, SQ, SQ); }
          const p = s.b[i]!;
          if (p) {
            const cx = x + SQ / 2, cy = y + SQ / 2;
            ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.arc(cx + 2, cy + 4, SQ * 0.38, 0, 7); ctx.fill();
            ctx.fillStyle = p > 0 ? '#DC2626' : '#1F2937'; ctx.beginPath(); ctx.arc(cx, cy, SQ * 0.38, 0, 7); ctx.fill();
            ctx.strokeStyle = p > 0 ? '#FCA5A5' : '#6B7280'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(cx, cy, SQ * 0.27, 0, 7); ctx.stroke();
            if (Math.abs(p) === 2) text(ctx, '♔︎', cx, cy + 10, 28, '#FACC15', 'center', 900);
            if (movable.has(i) && i !== sel && legalMoves(s)[0]?.caps.length) { ctx.strokeStyle = '#FACC15'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(cx, cy, SQ * 0.44, 0, 7); ctx.stroke(); }
          }
          if (hints.has(i)) { ctx.fillStyle = 'rgba(250,204,21,0.8)'; ctx.beginPath(); ctx.arc(x + SQ / 2, y + SQ / 2, 10, 0, 7); ctx.fill(); }
        }
        const red = [...s.b].filter((p) => p > 0).length, black = [...s.b].filter((p) => p < 0).length;
        text(ctx, `● ${red}`, BX, BY + SQ * 8 + 34, 20, '#F87171', 'left', 900);
        text(ctx, `● ${black}`, BX + SQ * 8, BY + SQ * 8 + 34, 20, '#9CA3AF', 'right', 900);
        const forced = !ended && legalMoves(s)[0]?.caps.length;
        const msg = ended ? '' : cpuTurn() ? t('cpuTurn') : forced ? t('mustJump') : mode === 'cpu' ? t('yourTurn') : s.side > 0 ? t('redTurn') : t('blackTurn');
        text(ctx, msg, W / 2, BY + SQ * 8 + 34, 18, '#E7E5E4', 'center', 700);
        drawButton(ctx, newBtn, '#B91C1C');
        if (ended) { overlay(ctx, W, H, ended, isBest ? t('newBest', { score: game.best }) : undefined); text(ctx, t('again'), W / 2, H / 2 + 60, 15, '#CBD5E1'); }
      },
    };
  },
});
