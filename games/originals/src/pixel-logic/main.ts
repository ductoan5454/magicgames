import { Game, createI18n, drawButton, hit, text, type Scene } from '@magic-games/game-engine';
import { clues, colsOf, complete, mark, newPlay, randomPuzzle, type Play } from './logic';
import { PICTURES } from './pictures';

const W = 600, H = 800, BX = 180, BY = 230, BS = 400;
const t = createI18n({
  en: { fill: 'Fill', cross: 'Cross', help: 'The numbers say how many filled squares are in a row, in order', done: 'It\'s a {name}!', bonus: 'Bonus puzzle', next: 'Next puzzle', perfect: 'Perfect, no mistakes!', errs: 'Mistakes {n}' },
  vi: { fill: 'Tô', cross: 'Đánh dấu X', help: 'Các số cho biết có bao nhiêu ô tô liền nhau trên hàng, theo thứ tự', done: 'Đó là {name}!', bonus: 'Câu đố thêm', next: 'Câu tiếp theo', perfect: 'Hoàn hảo, không sai ô nào!', errs: 'Sai {n} ô' },
});
const lang = t('fill') === 'Tô' ? 'vi' : 'en';

function puzzleFor(level: number): { sol: number[][]; name: string } {
  const p = PICTURES[level - 1];
  if (p) return { sol: p.rows.map((r) => [...r].map((c) => (c === '#' ? 1 : 0))), name: lang === 'vi' ? p.vi : p.en };
  const size = level < 30 ? 10 : 12;
  return { sol: randomPuzzle(size, level * 131), name: t('bonus') };
}

new Game({
  id: 'pixel-logic', title: 'Pixel Logic', width: W, height: H,
  capabilities: { gamepad: false, keyboard: false },
  singleTouch: true,
  createScene(game): Scene {
    let level = Math.max(1, game.getData<number>('level') ?? 1);
    let cur = puzzleFor(level);
    let play: Play = newPlay(cur.sol);
    let mode: 1 | 2 = 1, done = false, started = false, painting: 0 | 1 | 2 = 0, shake = 0, reveal = 0;
    const fillBtn = { x: 120, y: 690, w: 170, h: 56, label: t('fill') };
    const crossBtn = { x: 310, y: 690, w: 170, h: 56, label: t('cross') };
    const nextBtn = { x: 175, y: 690, w: 250, h: 60, label: t('next') };
    const size = () => play.sol.length;
    const cs = () => BS / size();
    const rowClues = () => play.sol.map(clues), colClues = () => colsOf(play.sol).map(clues);
    const load = (n: number) => { level = n; cur = puzzleFor(level); play = newPlay(cur.sol); done = false; reveal = 0; game.setData('level', level); };

    const act = (x: number, y: number) => {
      const c = cs(), gx = Math.floor((x - BX) / c), gy = Math.floor((y - BY) / c);
      if (gx < 0 || gy < 0 || gx >= size() || gy >= size()) return;
      const before = play.marks[gy]![gx]!;
      if (painting === 2 && before === 1) return;
      if (painting === 1 && before !== 0) return;
      const r = mark(play, gx, gy, painting === 2 ? 2 : 1);
      if (r === 'wrong') { shake = 0.25; game.sound.tone(180, 120, 'square', 0.07); }
      else if (r === 'ok') game.sound.tone(painting === 2 ? 300 : 620, 30, 'sine', 0.04);
      if (complete(play)) {
        done = true; game.sound.chord([523, 659, 784, 1047], 260);
        const score = level * 100 - play.mistakes * 10;
        game.recordScore(Math.max(0, score)); game.sdk.gameOver(Math.max(0, score));
      }
    };
    return {
      onPointer(p) {
        if (done) { if (p.kind === 'up' && hit(nextBtn, p.x, p.y)) load(level + 1); return; }
        if (p.kind === 'up') { if (hit(fillBtn, p.x, p.y)) mode = 1; if (hit(crossBtn, p.x, p.y)) mode = 2; }
        if (p.kind === 'down' && p.x >= BX && p.y >= BY && p.x < BX + BS && p.y < BY + BS) {
          if (!started) { started = true; game.sdk.gameStart(); }
          painting = p.button === 2 ? 2 : mode; act(p.x, p.y);
        }
        if (p.kind === 'move' && painting) act(p.x, p.y);
        if (p.kind === 'release') painting = 0;
      },
      update(dt) { shake = Math.max(0, shake - dt); if (done) reveal = Math.min(1, reveal + dt * 1.5); },
      render(ctx) {
        ctx.fillStyle = '#F0FDF4'; ctx.fillRect(0, 0, W, H);
        text(ctx, t('level', { n: level }), 24, 40, 28, '#14532D', 'left', 900);
        text(ctx, t('errs', { n: play.mistakes }), W - 24, 40, 16, play.mistakes ? '#B91C1C' : '#4D7C0F', 'right', 700);
        text(ctx, t('help'), W / 2, 82, 13, '#4D7C0F', 'center', 600);
        const n = size(), c = cs(), rc = rowClues(), cc = colClues();
        const fs = Math.min(22, Math.max(11, Math.floor(c * 0.42)));
        ctx.save(); if (shake > 0) ctx.translate((Math.random() - 0.5) * 6, 0);
        // Clues.
        rc.forEach((cl, y) => { const filled = play.marks[y]!.map((m) => (m === 1 ? 1 : 0)); const ok = clues(filled).join() === cl.join(); text(ctx, cl.join('  '), BX - 8, BY + (y + 0.5) * c + 1, fs, ok ? '#4ADE80' : '#14532D', 'right', 800); });
        cc.forEach((cl, x) => { const filled = play.marks.map((r) => (r[x] === 1 ? 1 : 0)); const ok = clues(filled).join() === cl.join(); cl.forEach((v, i) => text(ctx, String(v), BX + (x + 0.5) * c, BY - 10 - (cl.length - 1 - i) * (fs + 3), fs, ok ? '#4ADE80' : '#14532D', 'center', 800)); });
        // Grid.
        ctx.fillStyle = '#FFFFFF'; ctx.fillRect(BX, BY, BS, BS);
        for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
          const m = play.marks[y]![x]!, px = BX + x * c, py = BY + y * c;
          if (m === 1) { ctx.fillStyle = done ? `hsl(${120 + (x + y) * 8}, 65%, ${30 + reveal * 12}%)` : '#166534'; ctx.fillRect(px + 1, py + 1, c - 2, c - 2); }
          if (m === 2 && !done) { ctx.strokeStyle = '#9CA3AF'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(px + c * 0.28, py + c * 0.28); ctx.lineTo(px + c * 0.72, py + c * 0.72); ctx.moveTo(px + c * 0.72, py + c * 0.28); ctx.lineTo(px + c * 0.28, py + c * 0.72); ctx.stroke(); }
        }
        for (let i = 0; i <= n; i++) {
          ctx.strokeStyle = i % 5 === 0 ? '#14532D' : '#BBF7D0'; ctx.lineWidth = i % 5 === 0 ? 2 : 1;
          ctx.beginPath(); ctx.moveTo(BX + i * c, BY); ctx.lineTo(BX + i * c, BY + BS); ctx.moveTo(BX, BY + i * c); ctx.lineTo(BX + BS, BY + i * c); ctx.stroke();
        }
        ctx.restore();
        if (done) {
          text(ctx, t('done', { name: cur.name }), W / 2, 156, 30, '#14532D', 'center', 900);
          if (!play.mistakes) text(ctx, t('perfect'), W / 2, 192, 16, '#15803D', 'center', 700);
          drawButton(ctx, nextBtn, '#16A34A');
        } else {
          drawButton(ctx, fillBtn, mode === 1 ? '#16A34A' : '#86EFAC');
          drawButton(ctx, crossBtn, mode === 2 ? '#16A34A' : '#86EFAC');
        }
      },
    };
  },
});
