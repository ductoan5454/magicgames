import { Game, createI18n, drawButton, hit, overlay, palette, roundRect, text, type Button, type Scene } from '@magic-games/game-engine';
import { FILES, RANKS, aiMove, createGame, inCheck, legalMoves, makeMove, status, undoMove, type Move, type XqState } from './logic';

const W = 600, H = 800, CELL = 60, X0 = (W - 8 * CELL) / 2, Y0 = 150;
const t = createI18n({
  en: { vsCpu: 'vs Computer', twoP: '2 players', normal: 'Normal', yourTurn: 'Your move (red)', cpuTurn: 'Computer is thinking…', redTurn: 'Red to move', blackTurn: 'Black to move', check: 'Check!', redWins: 'Red wins!', blackWins: 'Black wins!', youLose: 'The computer wins', flip: 'Rotate' },
  vi: { vsCpu: 'Đấu với máy', twoP: '2 người', normal: 'Thường', yourTurn: 'Lượt bạn (quân đỏ)', cpuTurn: 'Máy đang nghĩ…', redTurn: 'Lượt quân đỏ', blackTurn: 'Lượt quân đen', check: 'Chiếu tướng!', redWins: 'Quân đỏ thắng!', blackWins: 'Quân đen thắng!', youLose: 'Máy thắng rồi', flip: 'Xoay bàn' },
});
const NAMES: Record<number, string> = { 1: '帥', 2: '仕', 3: '相', 4: '傌', 5: '俥', 6: '炮', 7: '兵', [-1]: '將', [-2]: '士', [-3]: '象', [-4]: '馬', [-5]: '車', [-6]: '砲', [-7]: '卒' };
type Mode = 'cpu' | '2p';
type Level = 0 | 1 | 2;

new Game({
  id: 'co-tuong', title: 'Xiangqi', width: W, height: H,
  capabilities: { gamepad: false },
  createScene(game): Scene {
    let mode: Mode = game.getData<Mode>('mode') ?? 'cpu';
    let level: Level = game.getData<Level>('level') ?? 1;
    let s: XqState = createGame(), sel = -1, targets: Move[] = [], think = 0, started = false, ended: string | null = null, isBest = false, last: Move | null = null;
    const lvlBtns: Array<Button & { l: Level }> = ([0, 1, 2] as Level[]).map((l, i) => ({ l, x: 16 + i * 96, y: 60, w: 90, h: 40, label: [t('easy'), t('normal'), t('hard')][i]! }));
    const twoBtn: Button = { x: 16 + 3 * 96, y: 60, w: 100, h: 40, label: t('twoP') };
    const undoBtn: Button = { x: W - 166, y: 60, w: 150, h: 40, label: t('undo') };
    const newBtn: Button = { x: W / 2 - 110, y: H - 66, w: 220, h: 50, label: t('newGame') };
    const pos = (i: number) => ({ x: X0 + (i % FILES) * CELL, y: Y0 + Math.floor(i / FILES) * CELL });
    const reset = () => { s = createGame(); sel = -1; targets = []; think = 0; started = false; ended = null; isBest = false; last = null; };
    const after = () => {
      const st = status(s);
      if (st) {
        const loser = s.side;
        ended = loser > 0 ? (mode === 'cpu' ? t('youLose') : t('blackWins')) : (mode === 'cpu' ? t('youWin') : t('redWins'));
        if (mode === 'cpu' && loser < 0) { const sc = (level + 1) * 1000 + Math.max(0, 200 - s.history.length) * 5; isBest = game.recordScore(sc); game.sdk.gameOver(sc); }
        else game.sdk.gameOver(0);
        if (mode === '2p' || loser < 0) game.sound.chord([523, 659, 784, 1046]); else game.sound.tone(150, 450, 'sawtooth', 0.14, 50);
      } else if (inCheck(s.b, s.side)) game.sound.tone(880, 160, 'square', 0.08);
    };
    const doMove = (m: Move) => {
      if (!started) { started = true; game.sdk.gameStart(); }
      makeMove(s, m); last = m; sel = -1; targets = [];
      game.sound.tone(m.captured ? 260 : 420, m.captured ? 120 : 50, 'triangle', 0.12);
      after();
    };
    const cpuTurn = () => mode === 'cpu' && s.side < 0 && !ended;
    const tapPoint = (i: number) => {
      if (ended || cpuTurn()) return;
      const m = targets.find((m) => m.to === i);
      if (m) { doMove(m); return; }
      if (Math.sign(s.b[i]!) === s.side) { sel = i; targets = legalMoves(s, i); game.sound.tone(600, 25, 'sine', 0.05); }
      else { sel = -1; targets = []; }
    };
    const pointAt = (x: number, y: number) => {
      const c = Math.round((x - X0) / CELL), r = Math.round((y - Y0) / CELL);
      if (c < 0 || r < 0 || c >= FILES || r >= RANKS) return -1;
      const p = pos(r * FILES + c);
      return Math.hypot(p.x - x, p.y - y) < CELL * 0.55 ? r * FILES + c : -1;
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
          last = s.history[s.history.length - 1] ?? null; sel = -1; targets = []; return;
        }
        if (hit(newBtn, p.x, p.y)) { reset(); return; }
        const i = pointAt(p.x, p.y);
        if (i >= 0) tapPoint(i);
      },
      onAction() { if (ended) reset(); },
      update(dt) {
        if (cpuTurn()) { think += dt; if (think > 0.35) { think = 0; const m = aiMove(s, level); if (m) doMove(m); } }
      },
      render(ctx) {
        const checked = !ended && inCheck(s.b, s.side);
        const turnText = mode === 'cpu' ? (s.side > 0 ? t('yourTurn') : t('cpuTurn')) : s.side > 0 ? t('redTurn') : t('blackTurn');
        text(ctx, checked ? t('check') : turnText, W / 2, 28, 22, checked ? palette.danger : palette.text, 'center', 800);
        lvlBtns.forEach((b) => drawButton(ctx, b, mode === 'cpu' && b.l === level ? palette.primary : palette.panel2));
        drawButton(ctx, twoBtn, mode === '2p' ? palette.primary : palette.panel2);
        drawButton(ctx, undoBtn, palette.panel2);
        // board
        ctx.fillStyle = '#E9C98F'; roundRect(ctx, X0 - 38, Y0 - 38, 8 * CELL + 76, 9 * CELL + 76, 14); ctx.fill();
        ctx.strokeStyle = '#6B3F1D'; ctx.lineWidth = 2;
        for (let r = 0; r < RANKS; r++) { ctx.beginPath(); ctx.moveTo(X0, Y0 + r * CELL); ctx.lineTo(X0 + 8 * CELL, Y0 + r * CELL); ctx.stroke(); }
        for (let c = 0; c < FILES; c++) {
          ctx.beginPath();
          if (c === 0 || c === 8) { ctx.moveTo(X0 + c * CELL, Y0); ctx.lineTo(X0 + c * CELL, Y0 + 9 * CELL); }
          else { ctx.moveTo(X0 + c * CELL, Y0); ctx.lineTo(X0 + c * CELL, Y0 + 4 * CELL); ctx.moveTo(X0 + c * CELL, Y0 + 5 * CELL); ctx.lineTo(X0 + c * CELL, Y0 + 9 * CELL); }
          ctx.stroke();
        }
        for (const r0 of [0, 7]) { ctx.beginPath(); ctx.moveTo(X0 + 3 * CELL, Y0 + r0 * CELL); ctx.lineTo(X0 + 5 * CELL, Y0 + (r0 + 2) * CELL); ctx.moveTo(X0 + 5 * CELL, Y0 + r0 * CELL); ctx.lineTo(X0 + 3 * CELL, Y0 + (r0 + 2) * CELL); ctx.stroke(); }
        text(ctx, 'SÔNG  ·  RIVER', W / 2, Y0 + 4.5 * CELL, 18, 'rgba(107,63,29,0.55)', 'center', 800);
        if (last) for (const i of [last.from, last.to]) { const p = pos(i); ctx.strokeStyle = '#2563EB'; ctx.lineWidth = 3; ctx.strokeRect(p.x - CELL * 0.45, p.y - CELL * 0.45, CELL * 0.9, CELL * 0.9); }
        s.b.forEach((v, i) => {
          if (!v) return;
          const p = pos(i), red = v > 0, R = CELL * 0.43;
          ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.arc(p.x + 2, p.y + 3, R, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = i === sel ? '#FFF7D6' : '#F8EBD0'; ctx.beginPath(); ctx.arc(p.x, p.y, R, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = red ? '#B91C1C' : '#111827'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(p.x, p.y, R - 4, 0, Math.PI * 2); ctx.stroke();
          if (i === sel) { ctx.strokeStyle = palette.primary; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(p.x, p.y, R + 3, 0, Math.PI * 2); ctx.stroke(); }
          text(ctx, NAMES[v]!, p.x, p.y + 2, R * 1.05, red ? '#B91C1C' : '#111827', 'center', 800);
        });
        if (checked) { const k = s.b.indexOf(s.side); if (k >= 0) { const p = pos(k); ctx.strokeStyle = palette.danger; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(p.x, p.y, CELL * 0.5, 0, Math.PI * 2); ctx.stroke(); } }
        targets.forEach((m) => { const p = pos(m.to); ctx.fillStyle = m.captured ? 'rgba(239,68,68,0.7)' : 'rgba(34,197,94,0.75)'; ctx.beginPath(); ctx.arc(p.x, p.y, m.captured ? CELL * 0.2 : CELL * 0.13, 0, Math.PI * 2); ctx.fill(); });
        drawButton(ctx, newBtn, palette.primary);
        if (ended) overlay(ctx, W, H, ended, isBest ? t('newBest', { score: game.best }) : t('again'));
      },
    };
  },
});
