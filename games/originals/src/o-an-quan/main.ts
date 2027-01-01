import { Game, createI18n, drawButton, hit, overlay, palette, roundRect, text, type Button, type Scene } from '@magic-games/game-engine';
import { aiMove, clone, createGame, legalMoves, ownSquares, play, score, type Event, type QuanState } from './logic';

const W = 800, H = 560, SQ = 104, BX = (W - 5 * SQ) / 2, TOP = 190, ROW = 104;
const t = createI18n({
  en: { vsCpu: 'vs Computer', twoP: '2 players', normal: 'Normal', you: 'You', cpu: 'Computer', p1: 'Player 1', p2: 'Player 2', yourTurn: 'Your turn: tap one of your squares', cpuTurn: 'Computer is thinking…', turnP: '{p}: tap one of your squares', pickDir: 'Choose a direction', refill: '{p} spreads 5 stones', youWin: 'You win {a} – {b}!', youLose: 'The computer wins {b} – {a}', pWins: '{p} wins {a} – {b}!', draw: 'Draw {a} – {b}', mandarin: 'Mandarin = 10' },
  vi: { vsCpu: 'Đấu với máy', twoP: '2 người', normal: 'Thường', you: 'Bạn', cpu: 'Máy', p1: 'Người 1', p2: 'Người 2', yourTurn: 'Lượt bạn: chạm vào một ô dân của bạn', cpuTurn: 'Máy đang tính…', turnP: '{p}: chạm vào một ô dân của mình', pickDir: 'Chọn hướng rải', refill: '{p} rải 5 quân ra ô', youWin: 'Bạn thắng {a} – {b}!', youLose: 'Máy thắng {b} – {a}', pWins: '{p} thắng {a} – {b}!', draw: 'Hòa {a} – {b}', mandarin: 'Quan = 10 điểm' },
});

type Mode = 'cpu' | '2p';
type Level = 0 | 1 | 2;
const rect = (i: number) => {
  if (i === 0) return { x: BX - 92, y: TOP, w: 92, h: ROW * 2 };
  if (i === 6) return { x: BX + 5 * SQ, y: TOP, w: 92, h: ROW * 2 };
  if (i <= 5) return { x: BX + (i - 1) * SQ, y: TOP + ROW, w: SQ, h: ROW };
  return { x: BX + (11 - i) * SQ, y: TOP, w: SQ, h: ROW };
};
// deterministic scatter for stone dots
const spots = (n: number, w: number, h: number, seed: number) => Array.from({ length: n }, (_, k) => {
  const a = Math.sin(seed * 12.9898 + k * 78.233) * 43758.5453, b = Math.sin(seed * 39.3468 + k * 11.135) * 24634.6345;
  return [(a - Math.floor(a)) * (w - 28) + 14, (b - Math.floor(b)) * (h - 28) + 14] as const;
});

new Game({
  id: 'o-an-quan', title: 'Mandarin Squares', width: W, height: H,
  capabilities: { gamepad: false },
  createScene(game): Scene {
    let mode: Mode = game.getData<Mode>('mode') ?? 'cpu';
    let level: Level = game.getData<Level>('level') ?? 1;
    let s: QuanState = createGame(), view: QuanState = clone(s);
    let queue: Event[] = [], stepT = 0, hand = 0, handAt = -1, sel = -1, think = 0, started = false, ended = false, isBest = false, note = '', noteT = 0;
    const lvlBtns: Array<Button & { l: Level }> = ([0, 1, 2] as Level[]).map((l, i) => ({ l, x: 20 + i * 104, y: 16, w: 98, h: 40, label: [t('easy'), t('normal'), t('hard')][i]! }));
    const twoBtn: Button = { x: 20 + 3 * 104, y: 16, w: 110, h: 40, label: t('twoP') };
    const newBtn: Button = { x: W - 170, y: 16, w: 150, h: 40, label: t('newGame') };
    const name = (p: 0 | 1) => (mode === 'cpu' ? (p === 0 ? t('you') : t('cpu')) : p === 0 ? t('p1') : t('p2'));
    const reset = () => { s = createGame(); view = clone(s); queue = []; sel = -1; think = 0; started = false; ended = false; isBest = false; hand = 0; handAt = -1; };
    const busy = () => queue.length > 0;
    const doMove = (from: number, dir: 1 | -1) => {
      if (!started) { started = true; game.sdk.gameStart(); }
      const mover = s.turn;
      queue = play(s, from, dir); stepT = 0; sel = -1;
      const r = queue.find((e) => e.kind === 'refill');
      if (r && r.kind === 'refill') { note = t('refill', { p: name(r.player) }); noteT = 2.5; }
      void mover;
    };
    const finish = () => {
      if (!s.over || ended) return;
      ended = true;
      const a = score(s, 0), b = score(s, 1);
      if (mode === 'cpu') {
        const sc = a > b ? 100 + (a - b) * 5 * (level + 1) : 0;
        isBest = game.recordScore(sc); game.sdk.gameOver(sc);
      } else game.sdk.gameOver(0);
      if (a !== b && (mode === '2p' || a > b)) game.sound.chord([523, 659, 784, 1046]); else game.sound.tone(180, 450, 'sawtooth', 0.12, 60);
    };
    const tapSquare = (i: number) => {
      if (busy() || s.over || (mode === 'cpu' && s.turn === 1)) return;
      if (ownSquares(s.turn).includes(i) && s.small[i]! > 0) { sel = i; game.sound.tone(520, 30, 'sine', 0.05); }
    };
    const arrows = () => {
      if (sel < 0) return [] as Array<{ dir: 1 | -1; x: number; y: number; w: number; h: number; label: string }>;
      const r = rect(sel), bottom = sel <= 5, y = bottom ? r.y + r.h + 10 : r.y - 56;
      // bottom row: +1 moves right; top row: +1 moves left
      return [
        { dir: (bottom ? -1 : 1) as 1 | -1, x: r.x - 4, y, w: 52, h: 46, label: '◀' },
        { dir: (bottom ? 1 : -1) as 1 | -1, x: r.x + r.w - 48, y, w: 52, h: 46, label: '▶' },
      ];
    };
    return {
      onPointer(p) {
        if (p.kind !== 'up') return;
        if (ended) { reset(); return; }
        const lb = lvlBtns.find((b) => hit(b, p.x, p.y));
        if (lb) { level = lb.l; mode = 'cpu'; game.setData('level', level); game.setData('mode', mode); reset(); return; }
        if (hit(twoBtn, p.x, p.y)) { mode = '2p'; game.setData('mode', mode); reset(); return; }
        if (hit(newBtn, p.x, p.y)) { reset(); return; }
        const a = arrows().find((b) => hit(b, p.x, p.y));
        if (a) { doMove(sel, a.dir); return; }
        for (let i = 0; i < 12; i++) if (hit(rect(i), p.x, p.y)) { tapSquare(i); return; }
        sel = -1;
      },
      onAction() { if (ended) reset(); },
      update(dt) {
        if (noteT > 0) noteT -= dt;
        if (queue.length) {
          stepT -= dt;
          while (stepT <= 0 && queue.length) {
            const e = queue.shift()!;
            stepT += e.kind === 'drop' ? 0.13 : 0.32;
            if (e.kind === 'pick') { view.small[e.at] = 0; hand = e.n; handAt = e.at; game.sound.tone(300, 40, 'triangle', 0.06); }
            if (e.kind === 'drop') { view.small[e.at]!++; hand = Math.max(0, hand - 1); handAt = e.at; game.sound.tone(700 + (e.at % 6) * 40, 25, 'sine', 0.05); }
            if (e.kind === 'capture') { view.small[e.at] = 0; view.big[e.at] = 0; handAt = e.at; game.sound.chord(e.big ? [523, 784, 1046] : [660, 880], 90); }
          }
          if (!queue.length) { view = clone(s); hand = 0; handAt = -1; finish(); }
          return;
        }
        if (mode === 'cpu' && s.turn === 1 && !s.over) {
          think += dt;
          if (think > 0.6) { think = 0; const m = aiMove(s, level); if (m) doMove(m.from, m.dir); }
        }
        if (!legalMoves(s).length && !s.over) finish();
      },
      render(ctx) {
        lvlBtns.forEach((b) => drawButton(ctx, b, mode === 'cpu' && b.l === level ? palette.primary : palette.panel2));
        drawButton(ctx, twoBtn, mode === '2p' ? palette.primary : palette.panel2);
        drawButton(ctx, newBtn, palette.panel2);
        // scores
        text(ctx, `${name(1)}: ${score(view, 1)}`, W / 2, 92, 20, s.turn === 1 && !s.over ? palette.warn : palette.muted, 'center', 800);
        text(ctx, `${name(0)}: ${score(view, 0)}`, W / 2, H - 44, 22, s.turn === 0 && !s.over ? palette.warn : palette.muted, 'center', 800);
        // board
        ctx.fillStyle = '#6B4423'; roundRect(ctx, BX - 100, TOP - 8, 5 * SQ + 200, ROW * 2 + 16, 30); ctx.fill();
        for (let i = 0; i < 12; i++) {
          const r = rect(i), m = i === 0 || i === 6;
          ctx.fillStyle = m ? '#D9B382' : '#E8C99B';
          if (m) { ctx.beginPath(); if (i === 0) ctx.ellipse(r.x + r.w, r.y + r.h / 2, r.w - 4, r.h / 2 - 4, 0, Math.PI / 2, Math.PI * 1.5); else ctx.ellipse(r.x, r.y + r.h / 2, r.w - 4, r.h / 2 - 4, 0, -Math.PI / 2, Math.PI / 2); ctx.fill(); }
          else { roundRect(ctx, r.x + 4, r.y + 4, r.w - 8, r.h - 8, 10); ctx.fill(); }
          const canPick = !busy() && !s.over && ownSquares(s.turn).includes(i) && s.small[i]! > 0 && !(mode === 'cpu' && s.turn === 1);
          if (i === sel || i === handAt || canPick) { ctx.strokeStyle = i === sel ? palette.primary : i === handAt ? palette.warn : 'rgba(124,58,237,0.45)'; ctx.lineWidth = i === sel || i === handAt ? 4 : 2; if (m) { ctx.beginPath(); if (i === 0) ctx.ellipse(r.x + r.w, r.y + r.h / 2, r.w - 4, r.h / 2 - 4, 0, Math.PI / 2, Math.PI * 1.5); else ctx.ellipse(r.x, r.y + r.h / 2, r.w - 4, r.h / 2 - 4, 0, -Math.PI / 2, Math.PI / 2); ctx.stroke(); } else { roundRect(ctx, r.x + 4, r.y + 4, r.w - 8, r.h - 8, 10); ctx.stroke(); } }
          const ox = m ? (i === 0 ? r.x + 18 : r.x + 4) : r.x, ow = m ? r.w - 22 : r.w;
          if (view.big[i]) { ctx.fillStyle = '#7C2D12'; ctx.beginPath(); ctx.arc(ox + ow / 2, r.y + r.h / 2 - 34, 18, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,0.3)'; ctx.beginPath(); ctx.arc(ox + ow / 2 - 6, r.y + r.h / 2 - 40, 6, 0, Math.PI * 2); ctx.fill(); }
          const n = view.small[i]!;
          spots(Math.min(n, 30), ow, m ? r.h * 0.6 : r.h, i + 1).forEach(([dx, dy]) => {
            ctx.fillStyle = '#334155'; ctx.beginPath(); ctx.arc(ox + dx, r.y + (m ? r.h * 0.35 : 0) + dy, 6, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.beginPath(); ctx.arc(ox + dx - 2, r.y + (m ? r.h * 0.35 : 0) + dy - 2, 2, 0, Math.PI * 2); ctx.fill();
          });
          const label = view.big[i] ? `${n}+Q` : String(n);
          text(ctx, label, m ? (i === 0 ? r.x + 30 : r.x + r.w - 30) : r.x + r.w - 16, m ? r.y + r.h - 18 : (i <= 5 ? r.y + r.h - 16 : r.y + 18), 15, '#3F2A14', 'center', 800);
        }
        if (hand > 0 && handAt >= 0) { const r = rect(handAt); ctx.fillStyle = palette.warn; ctx.beginPath(); ctx.arc(r.x + r.w / 2, r.y - 4, 16, 0, Math.PI * 2); ctx.fill(); text(ctx, String(hand), r.x + r.w / 2, r.y - 4, 15, '#0B1020', 'center', 900); }
        arrows().forEach((a) => drawButton(ctx, a, palette.primary));
        const msg = noteT > 0 ? note : busy() ? '' : s.over ? '' : mode === 'cpu' ? (s.turn === 0 ? (sel >= 0 ? t('pickDir') : t('yourTurn')) : t('cpuTurn')) : sel >= 0 ? t('pickDir') : t('turnP', { p: name(s.turn) });
        text(ctx, msg, W / 2, 120, 17, noteT > 0 ? palette.warn : palette.text, 'center', 700);
        text(ctx, t('mandarin'), W - 20, H - 16, 12, palette.muted, 'right');
        if (ended) {
          const a = score(s, 0), b = score(s, 1);
          const title = a === b ? t('draw', { a, b }) : mode === 'cpu' ? (a > b ? t('youWin', { a, b }) : t('youLose', { a, b })) : t('pWins', { p: name(a > b ? 0 : 1), a: Math.max(a, b), b: Math.min(a, b) });
          overlay(ctx, W, H, title, isBest ? t('newBest', { score: game.best }) : t('again'));
        }
      },
    };
  },
});
