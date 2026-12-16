import { Game, createI18n, createRng, drawButton, hit, overlay, palette, roundRect, text, type Button, type Scene } from '@magic-games/game-engine';
import { aiMove, createGame, play, undo, type CaroState, type Level } from './logic';

const W = 600, H = 800, N = 15, PAD = 12, BOARD = W - PAD * 2, CELL = BOARD / N, BY = 150;
const t = createI18n({
  en: { vsCpu: 'vs Computer', twoP: '2 players', normal: 'Normal', rule: 'Blocked ends: {v}', on: 'on', off: 'off', yourTurn: 'Your turn (X)', cpuTurn: 'Computer is thinking…', turnX: 'X to move', turnO: 'O to move', xWins: 'X wins!', oWins: 'O wins!', youLose: 'The computer wins', draw: 'Draw: the board is full', help: 'Line up five in a row to win' },
  vi: { vsCpu: 'Đánh với máy', twoP: '2 người', normal: 'Thường', rule: 'Chặn 2 đầu: {v}', on: 'bật', off: 'tắt', yourTurn: 'Lượt của bạn (X)', cpuTurn: 'Máy đang nghĩ…', turnX: 'Lượt X', turnO: 'Lượt O', xWins: 'X thắng!', oWins: 'O thắng!', youLose: 'Máy thắng rồi', draw: 'Hoà: bàn cờ đã kín', help: 'Xếp 5 quân liên tiếp để thắng' },
});
type Mode = 'cpu' | '2p';

new Game({
  id: 'caro-five', title: 'Caro Five', width: W, height: H,
  capabilities: { gamepad: false },
  createScene(game): Scene {
    let mode: Mode = game.getData<Mode>('mode') ?? 'cpu';
    let level: Level = game.getData<Level>('level') ?? 1;
    let blocked = game.getData<boolean>('blocked') ?? true;
    let s: CaroState = createGame(N, blocked);
    let cursor = Math.floor(N / 2) * N + Math.floor(N / 2);
    let think = 0, started = false, ended = false, isBest = false, finalScore = 0;
    const rng = createRng(Date.now() & 0xffffffff);
    const lvlBtns: Array<Button & { l: Level }> = ([0, 1, 2] as Level[]).map((l, i) => ({ l, x: PAD + i * 98, y: 60, w: 92, h: 36, label: [t('easy'), t('normal'), t('hard')][i]! }));
    const twoBtn: Button = { x: PAD + 3 * 98, y: 60, w: 92, h: 36, label: t('twoP') };
    const ruleBtn: Button = { x: W - PAD - 176, y: 104, w: 176, h: 34, label: '' };
    const undoBtn: Button = { x: W - PAD - 86, y: 60, w: 86, h: 36, label: t('undo') };
    const newBtn: Button = { x: W / 2 - 110, y: BY + BOARD + 22, w: 220, h: 48, label: t('newGame') };

    const reset = () => { s = createGame(N, blocked); think = 0; started = false; ended = false; isBest = false; };
    const cpuTurn = () => mode === 'cpu' && s.turn === 2 && !s.winner;
    const finish = () => {
      if (ended || !s.winner) return;
      ended = true;
      const humanWon = mode === 'cpu' ? s.winner === 1 : s.winner !== 3;
      if (mode === 'cpu' && s.winner === 1) {
        const myMoves = Math.ceil(s.moves.length / 2);
        finalScore = (level + 1) * 1000 + Math.max(0, 60 - myMoves) * 20;
        isBest = game.recordScore(finalScore);
        game.sdk.gameOver(finalScore);
      } else game.sdk.gameOver(0);
      if (humanWon) game.sound.chord([523, 659, 784, 1046]); else if (s.winner !== 3) game.sound.tone(150, 450, 'sawtooth', 0.16, 50);
    };
    const place = (i: number) => {
      if (s.winner) { reset(); return; }
      if (cpuTurn()) return;
      if (!play(s, i)) return;
      if (!started) { started = true; game.sdk.gameStart(); }
      game.sound.tone(s.turn === 2 ? 660 : 520, 45, 'triangle', 0.1);
      if (s.winner) finish(); else if (cpuTurn()) think = 0.35;
    };
    const doUndo = () => {
      if (ended) return;
      if (mode === 'cpu') { if (s.turn === 1 && s.moves.length >= 2) { undo(s); undo(s); } }
      else undo(s);
      think = 0;
    };
    const cellAt = (x: number, y: number) => {
      const c = Math.floor((x - PAD) / CELL), r = Math.floor((y - BY) / CELL);
      return c >= 0 && r >= 0 && c < N && r < N ? r * N + c : -1;
    };
    const status = () => {
      if (s.winner === 3) return t('draw');
      if (s.winner) return mode === 'cpu' ? (s.winner === 1 ? t('youWin') : t('youLose')) : (s.winner === 1 ? t('xWins') : t('oWins'));
      if (mode === 'cpu') return s.turn === 1 ? t('yourTurn') : t('cpuTurn');
      return s.turn === 1 ? t('turnX') : t('turnO');
    };

    return {
      onPointer(p) {
        if (p.kind !== 'up') return;
        const lb = lvlBtns.find((b) => hit(b, p.x, p.y));
        if (lb) { mode = 'cpu'; level = lb.l; game.setData('mode', mode); game.setData('level', level); reset(); return; }
        if (hit(twoBtn, p.x, p.y)) { mode = '2p'; game.setData('mode', mode); reset(); return; }
        if (hit(ruleBtn, p.x, p.y)) { blocked = !blocked; game.setData('blocked', blocked); reset(); return; }
        if (hit(undoBtn, p.x, p.y)) { doUndo(); return; }
        if (hit(newBtn, p.x, p.y)) { reset(); return; }
        const i = cellAt(p.x, p.y);
        if (i >= 0) { cursor = i; place(i); } else if (s.winner) reset();
      },
      onDirection(d) {
        const r = Math.floor(cursor / N), c = cursor % N;
        if (d === 'up' && r > 0) cursor -= N;
        if (d === 'down' && r < N - 1) cursor += N;
        if (d === 'left' && c > 0) cursor -= 1;
        if (d === 'right' && c < N - 1) cursor += 1;
      },
      onAction() { place(cursor); },
      onKey(code) { if (code === 'KeyU') doUndo(); if (code === 'KeyN') reset(); },
      update(dt) {
        if (!cpuTurn() || think <= 0) return;
        think -= dt;
        if (think <= 0) {
          const i = aiMove(s, level, rng);
          if (i >= 0 && play(s, i)) { game.sound.tone(440, 45, 'triangle', 0.1); if (s.winner) finish(); }
        }
      },
      render(ctx) {
        text(ctx, status(), PAD, 30, 22, s.winner ? palette.warn : palette.text, 'left', 800);
        text(ctx, `${t('best')}: ${game.best}`, W - PAD, 30, 16, palette.muted, 'right');
        lvlBtns.forEach((b) => drawButton(ctx, b, mode === 'cpu' && b.l === level ? palette.primary : palette.panel2));
        drawButton(ctx, twoBtn, mode === '2p' ? palette.primary : palette.panel2);
        drawButton(ctx, undoBtn, palette.panel2);
        ruleBtn.label = t('rule', { v: blocked ? t('on') : t('off') });
        drawButton(ctx, ruleBtn, blocked ? '#9F1239' : palette.panel2);
        text(ctx, mode === 'cpu' ? t('vsCpu') : t('twoP'), PAD, 122, 16, palette.muted, 'left');

        ctx.fillStyle = '#F5E9D3'; roundRect(ctx, PAD - 4, BY - 4, BOARD + 8, BOARD + 8, 10); ctx.fill();
        ctx.strokeStyle = 'rgba(30,41,59,0.35)'; ctx.lineWidth = 1;
        for (let k = 0; k <= N; k++) {
          ctx.beginPath(); ctx.moveTo(PAD + k * CELL, BY); ctx.lineTo(PAD + k * CELL, BY + BOARD); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(PAD, BY + k * CELL); ctx.lineTo(PAD + BOARD, BY + k * CELL); ctx.stroke();
        }
        const last = s.moves[s.moves.length - 1];
        const win = new Set(s.winLine);
        s.cells.forEach((v, i) => {
          const x = PAD + (i % N) * CELL, y = BY + Math.floor(i / N) * CELL;
          if (win.has(i)) { ctx.fillStyle = 'rgba(250,204,21,0.55)'; ctx.fillRect(x + 1, y + 1, CELL - 2, CELL - 2); }
          else if (i === last) { ctx.fillStyle = 'rgba(59,130,246,0.18)'; ctx.fillRect(x + 1, y + 1, CELL - 2, CELL - 2); }
          const m = CELL * 0.24, cx = x + CELL / 2, cy = y + CELL / 2;
          ctx.lineWidth = CELL * 0.13; ctx.lineCap = 'round';
          if (v === 1) {
            ctx.strokeStyle = '#DC2626';
            ctx.beginPath(); ctx.moveTo(x + m, y + m); ctx.lineTo(x + CELL - m, y + CELL - m); ctx.moveTo(x + CELL - m, y + m); ctx.lineTo(x + m, y + CELL - m); ctx.stroke();
          } else if (v === 2) {
            ctx.strokeStyle = '#1D4ED8';
            ctx.beginPath(); ctx.arc(cx, cy, CELL / 2 - m, 0, Math.PI * 2); ctx.stroke();
          }
        });
        if (!s.winner) {
          const x = PAD + (cursor % N) * CELL, y = BY + Math.floor(cursor / N) * CELL;
          ctx.strokeStyle = palette.warn; ctx.lineWidth = 2; ctx.strokeRect(x + 1, y + 1, CELL - 2, CELL - 2);
        }
        drawButton(ctx, newBtn, palette.primary);
        if (!started && !s.moves.length) text(ctx, t('help'), W / 2, H - 22, 15, palette.muted);
        if (ended && s.winner) {
          const title = status();
          const sub = mode === 'cpu' && s.winner === 1 ? (isBest ? t('newBest', { score: finalScore }) : t('scoreN', { score: finalScore })) : t('again');
          overlay(ctx, W, H, title, sub);
        }
      },
    };
  },
});
