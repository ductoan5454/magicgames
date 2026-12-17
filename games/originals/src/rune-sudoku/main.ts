import { Game, createI18n, drawButton, hit, palette, text, overlay, roundRect, type Button, type Scene } from '@magic-games/game-engine';
import { createSudoku, enter, hint, MAX_MISTAKES, score, type Difficulty, type SudokuState } from './logic';

const W = 540, H = 800, X0 = 18, Y0 = 86, C = 56, B = C * 9;
const t = createI18n({
  en: { title: 'Rune Sudoku', pick: 'Choose a difficulty', notes: 'Notes', notesOn: 'Notes: on', erase: 'Erase', menu: 'Menu', rule: 'Fill every row, column and 3×3 box with 1 to 9.' },
  vi: { title: 'Rune Sudoku', pick: 'Chọn độ khó', notes: 'Ghi chú', notesOn: 'Ghi chú: bật', erase: 'Xóa', menu: 'Menu', rule: 'Điền 1 đến 9 vào mỗi hàng, cột và ô 3×3.' },
});
const DIFFS: Difficulty[] = ['easy', 'medium', 'hard'];

new Game({
  id: 'rune-sudoku', title: 'Rune Sudoku', width: W, height: H,
  capabilities: { gamepad: false },
  createScene(game): Scene {
    let s: SudokuState | null = null, sel = 40, notes = false, clock = 0, startAt = 0, endSecs = 0, isBest = false, flashBad = 0, finalScore = 0;
    const pad: Button[] = [...Array(9)].map((_, i) => ({ x: X0 + i * C + 3, y: Y0 + B + 22, w: C - 6, h: 58, label: String(i + 1) }));
    const acts: Record<'notes' | 'erase' | 'hint' | 'menu', Button> = {
      notes: { x: X0, y: Y0 + B + 96, w: 120, h: 46, label: t('notes') },
      erase: { x: X0 + 128, y: Y0 + B + 96, w: 120, h: 46, label: t('erase') },
      hint: { x: X0 + 256, y: Y0 + B + 96, w: 120, h: 46, label: t('hint') },
      menu: { x: X0 + 384, y: Y0 + B + 96, w: 120, h: 46, label: t('menu') },
    };
    const diffBtns: Button[] = DIFFS.map((d, i) => ({ x: W / 2 - 130, y: 330 + i * 86, w: 260, h: 64, label: t(d) }));
    const start = (d: Difficulty) => { s = createSudoku(Date.now() & 0xffffffff, d); sel = 40; notes = false; startAt = clock; isBest = false; game.sdk.gameStart(); };
    const secs = () => Math.floor(s && (s.won || s.over) ? endSecs : clock - startAt);
    const finish = () => {
      if (!s) return;
      endSecs = clock - startAt;
      finalScore = score(s, endSecs);
      if (s.won) { isBest = game.recordScore(finalScore); game.sound.chord([392, 523, 659, 784, 1046]); }
      else game.sound.tone(110, 500, 'sawtooth', 0.14, 40);
      game.sdk.gameOver(finalScore);
    };
    const put = (v: number) => {
      if (!s) return;
      const r = enter(s, sel, v, notes);
      if (r === 'correct') game.sound.tone(520 + v * 30, 70, 'triangle', 0.1);
      if (r === 'wrong') { flashBad = 0.5; game.sound.tone(150, 160, 'square', 0.1); }
      if (r === 'noted') game.sound.tone(800, 25, 'sine', 0.05);
      if (s.won || s.over) finish();
    };
    const act = (k: keyof typeof acts) => {
      if (!s) return;
      if (k === 'notes') notes = !notes;
      if (k === 'erase') put(0);
      if (k === 'hint') { const i = hint(s); if (i !== null) { sel = i; game.sound.tone(660, 90, 'sine', 0.1); if (s.won) finish(); } }
      if (k === 'menu') s = null;
    };
    return {
      onPointer(p) {
        if (p.kind !== 'up') return;
        if (!s) { DIFFS.forEach((d, i) => { if (hit(diffBtns[i]!, p.x, p.y)) start(d); }); return; }
        if (s.won || s.over) { s = null; return; }
        if (p.x >= X0 && p.x < X0 + B && p.y >= Y0 && p.y < Y0 + B) { sel = Math.floor((p.y - Y0) / C) * 9 + Math.floor((p.x - X0) / C); return; }
        pad.forEach((b, i) => { if (hit(b, p.x, p.y)) put(i + 1); });
        for (const k of Object.keys(acts) as Array<keyof typeof acts>) if (hit(acts[k], p.x, p.y)) act(k);
      },
      onDirection(d) {
        if (!s) return;
        const r = Math.floor(sel / 9), c = sel % 9;
        sel = d === 'up' ? ((r + 8) % 9) * 9 + c : d === 'down' ? ((r + 1) % 9) * 9 + c : d === 'left' ? r * 9 + (c + 8) % 9 : r * 9 + (c + 1) % 9;
      },
      onKey(code) {
        if (!s) { const n = ['Digit1', 'Digit2', 'Digit3'].indexOf(code); if (n >= 0) start(DIFFS[n]!); return; }
        if ((s.won || s.over) && (code === 'Space' || code === 'Enter')) { s = null; return; }
        const m = /^(?:Digit|Numpad)([1-9])$/.exec(code);
        if (m) put(Number(m[1]));
        if (code === 'Backspace' || code === 'Delete' || code === 'Digit0' || code === 'Numpad0') put(0);
        if (code === 'KeyN') notes = !notes;
        if (code === 'KeyH') act('hint');
      },
      update(dt) { clock += dt; flashBad = Math.max(0, flashBad - dt); },
      render(ctx) {
        const g = ctx.createLinearGradient(0, 0, 0, H);
        g.addColorStop(0, '#0C0A1E'); g.addColorStop(1, '#1D1240');
        ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
        text(ctx, t('title'), X0, 32, 26, palette.text, 'left', 900);
        if (!s) {
          text(ctx, t('rule'), W / 2, 200, 16, palette.muted);
          text(ctx, t('pick'), W / 2, 280, 22, palette.text, 'center', 800);
          diffBtns.forEach((b, i) => drawButton(ctx, b, ['#0E7490', '#6D28D9', '#BE185D'][i]));
          if (game.best) text(ctx, `${t('best')} ${game.best}`, W / 2, 620, 16, palette.muted);
          return;
        }
        const sec = secs();
        text(ctx, `${t(s.difficulty)} · ${t('time', { t: `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}` })}`, X0, 62, 15, palette.muted, 'left');
        text(ctx, t('mistakes', { n: s.mistakes, max: MAX_MISTAKES }), W - X0, 32, 16, flashBad > 0 ? '#F87171' : palette.text, 'right', 700);
        text(ctx, `${t('best')} ${game.best}`, W - X0, 62, 14, palette.muted, 'right');
        // Board
        ctx.fillStyle = '#141032'; roundRect(ctx, X0 - 4, Y0 - 4, B + 8, B + 8, 14); ctx.fill();
        const selV = s.board[sel] || 0, sr = Math.floor(sel / 9), sc = sel % 9;
        for (let i = 0; i < 81; i++) {
          const r = Math.floor(i / 9), c = i % 9, x = X0 + c * C, y = Y0 + r * C;
          const same = selV && s.board[i] === selV, inLine = r === sr || c === sc || (Math.floor(r / 3) === Math.floor(sr / 3) && Math.floor(c / 3) === Math.floor(sc / 3));
          ctx.fillStyle = i === sel ? '#6D28D9' : same ? '#3B2A7A' : inLine ? '#221A4B' : '#1A1540';
          ctx.fillRect(x + 1, y + 1, C - 2, C - 2);
          const v = s.board[i]!;
          if (v) text(ctx, String(v), x + C / 2, y + C / 2 + 1, 28, s.puzzle[i] ? '#E9D5FF' : '#67E8F9', 'center', s.puzzle[i] ? 800 : 700);
          else if (s.notes[i]) for (let n = 1; n <= 9; n++) if (s.notes[i]! & (1 << n)) text(ctx, String(n), x + 10 + ((n - 1) % 3) * 18, y + 11 + Math.floor((n - 1) / 3) * 17, 12, '#A5B4FC', 'center', 600);
        }
        ctx.strokeStyle = '#A78BFA'; ctx.lineWidth = 2.5;
        for (let k = 0; k <= 3; k++) {
          ctx.beginPath(); ctx.moveTo(X0 + k * C * 3, Y0); ctx.lineTo(X0 + k * C * 3, Y0 + B); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(X0, Y0 + k * C * 3); ctx.lineTo(X0 + B, Y0 + k * C * 3); ctx.stroke();
        }
        // Number pad: digits already placed nine times are dimmed
        pad.forEach((b, i) => {
          const done = s!.board.filter((v) => v === i + 1).length >= 9;
          drawButton(ctx, b, done ? '#2A2550' : '#3B2F8F');
        });
        drawButton(ctx, { ...acts.notes, label: notes ? t('notesOn') : t('notes') }, notes ? '#0E7490' : '#312E81');
        drawButton(ctx, acts.erase, '#312E81');
        drawButton(ctx, acts.hint, '#312E81');
        drawButton(ctx, acts.menu, '#4B1D52');
        if (s.won) overlay(ctx, W, H, isBest ? t('newBest', { score: finalScore }) : t('youWin'), `${t('scoreN', { score: finalScore })} · ${t('again')}`);
        else if (s.over) overlay(ctx, W, H, t('gameOver'), t('again'));
      },
    };
  },
});
