import { Game, createI18n, createRng, drawButton, hit, roundRect, text, type Scene } from '@magic-games/game-engine';
import { aiAct, canPlay, deal, draw, ends, legal, newMatch, pass, play, type Side, type State } from './logic';

const W = 600, H = 1000;
const t = createI18n({
  en: { replay: 'Play again', title: 'Domino Duel', sub: 'Classic draw dominoes, first to 100', you: 'You', cpu: 'CPU', bone: 'Boneyard {n}', yourTurn: 'Your turn: tap a tile', cpuTurn: 'CPU is thinking…', draw: 'Draw', pass: 'Pass', left: '◀ Left end', right: 'Right end ▶', roundWin: 'You win the round +{n}', roundLose: 'CPU wins the round +{n}', tapGo: 'Tap to deal the next round', matchWin: 'You win the match!', matchLose: 'CPU wins the match', menu: 'Menu', noMove: 'No tile fits: draw from the boneyard', noMovePass: 'No tile fits and the boneyard is empty: pass' },
  vi: { replay: 'Chơi lại', title: 'Domino Duel', sub: 'Domino bốc cổ điển, ai tới 100 điểm trước thắng', you: 'Bạn', cpu: 'Máy', bone: 'Còn {n} quân', yourTurn: 'Lượt bạn: chạm một quân', cpuTurn: 'Máy đang nghĩ…', draw: 'Bốc', pass: 'Bỏ lượt', left: '◀ Đầu trái', right: 'Đầu phải ▶', roundWin: 'Bạn thắng ván +{n}', roundLose: 'Máy thắng ván +{n}', tapGo: 'Chạm để chia ván mới', matchWin: 'Bạn thắng trận!', matchLose: 'Máy thắng trận', menu: 'Menu', noMove: 'Không quân nào hợp: hãy bốc thêm', noMovePass: 'Không quân nào hợp và hết quân để bốc: bỏ lượt' },
});
const LV = ['easy', 'medium', 'hard'] as const, LV_COL = ['#10B981', '#3B82F6', '#EF4444'];
const PIPS: Record<number, [number, number][]> = {
  0: [], 1: [[1, 1]], 2: [[0, 0], [2, 2]], 3: [[0, 0], [1, 1], [2, 2]], 4: [[0, 0], [2, 0], [0, 2], [2, 2]],
  5: [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2]], 6: [[0, 0], [0, 1], [0, 2], [2, 0], [2, 1], [2, 2]],
};

function half(ctx: CanvasRenderingContext2D, x: number, y: number, sz: number, n: number) {
  ctx.fillStyle = '#0F172A';
  for (const [i, j] of PIPS[n]!) { ctx.beginPath(); ctx.arc(x + sz * (0.25 + i * 0.25), y + sz * (0.25 + j * 0.25), sz * 0.085, 0, 7); ctx.fill(); }
}
/** Draw a tile; `vertical` puts a on top, otherwise a on the left. */
function tile(ctx: CanvasRenderingContext2D, x: number, y: number, sz: number, a: number, b: number, vertical: boolean, glow = '') {
  const w = vertical ? sz : sz * 2, h = vertical ? sz * 2 : sz;
  if (glow) { ctx.shadowColor = glow; ctx.shadowBlur = 16; }
  roundRect(ctx, x, y, w, h, sz * 0.14); ctx.fillStyle = '#FFFBEB'; ctx.fill(); ctx.shadowBlur = 0;
  ctx.strokeStyle = glow || '#78716C'; ctx.lineWidth = glow ? 3 : 1.5; ctx.stroke();
  ctx.strokeStyle = '#A8A29E'; ctx.lineWidth = 1.5; ctx.beginPath();
  if (vertical) { ctx.moveTo(x + sz * 0.15, y + sz); ctx.lineTo(x + sz * 0.85, y + sz); } else { ctx.moveTo(x + sz, y + sz * 0.15); ctx.lineTo(x + sz, y + sz * 0.85); }
  ctx.stroke();
  half(ctx, x, y, sz, a); if (vertical) half(ctx, x, y + sz, sz, b); else half(ctx, x + sz, y, sz, b);
}

new Game({
  id: 'domino-duel', title: 'Domino Duel', width: W, height: H,
  capabilities: { gamepad: false, keyboard: false },
  createScene(game): Scene {
    const rng = createRng(Date.now() >>> 0);
    let s: State | null = null, aiT = 0, sel = -1, endT = 0, reported = false;
    const lvBtns = LV.map((k, i) => ({ x: 120, y: 470 + i * 110, w: 360, h: 84, label: t(k) }));
    const drawBtn = { x: 160, y: 920, w: 130, h: 60, label: t('draw') }, passBtn = { x: 310, y: 920, w: 130, h: 60, label: t('pass') };
    const leftBtn = { x: 40, y: 920, w: 250, h: 60, label: t('left') }, rightBtn = { x: 310, y: 920, w: 250, h: 60, label: t('right') };
    const againBtn = { x: 120, y: 560, w: 360, h: 80, label: t('replay') }, menuBtn = { x: 120, y: 660, w: 360, h: 70, label: t('menu') };
    let handRects: { x: number; y: number; w: number; h: number; i: number }[] = [];
    const start = (lv: number) => { s = newMatch(rng, lv); aiT = 0; sel = -1; endT = 0; reported = false; game.sdk.gameStart(); };
    const sound = () => { if (!s) return; for (const e of s.log) { if (e === 'play') game.sound.tone(300, 50, 'square', 0.05); else if (e === 'draw') game.sound.tone(500, 40, 'triangle', 0.04); else if (e === 'round') game.sound.chord(s.roundWinner === 0 ? [523, 659, 784] : [330, 262], 260); } s.log = []; };
    const tryPlay = (i: number, side: Side) => { if (s && play(s, 0, i, side)) { sel = -1; aiT = 0; sound(); } };
    return {
      onPointer(p) {
        if (p.kind !== 'down') return;
        if (!s) { lvBtns.forEach((b, i) => { if (hit(b, p.x, p.y)) start(i); }); return; }
        if (s.matchOver) { if (endT > 0.6) { if (hit(againBtn, p.x, p.y)) start(s.level); else if (hit(menuBtn, p.x, p.y)) s = null; } return; }
        if (s.roundOver) { if (endT > 0.6) { deal(s, rng); endT = 0; aiT = 0; sel = -1; } return; }
        if (s.turn !== 0) return;
        const moves = legal(s, 0);
        if (!moves.length) {
          if (s.bone.length && hit(drawBtn, p.x, p.y)) { draw(s, 0); sound(); }
          else if (!s.bone.length && hit(passBtn, p.x, p.y)) { pass(s, 0); aiT = 0; sound(); }
          return;
        }
        if (sel >= 0) {
          if (hit(leftBtn, p.x, p.y)) return tryPlay(sel, 'L');
          if (hit(rightBtn, p.x, p.y)) return tryPlay(sel, 'R');
        }
        for (const r of handRects) if (hit(r, p.x, p.y)) {
          const sides = canPlay(s, s.hands[0][r.i]!);
          if (!sides.length) { sel = -1; game.sound.tone(150, 60, 'square', 0.03); return; }
          const e = ends(s);
          if (sides.length === 1 || (e && e[0] === e[1])) return tryPlay(r.i, sides[0]!);
          sel = r.i; return;
        }
        sel = -1;
      },
      update(dt) {
        if (!s) return;
        if (s.roundOver || s.matchOver) {
          endT += dt;
          if (s.matchOver && !reported) {
            reported = true;
            const pts = s.scores[0] + (s.roundWinner === 0 ? 50 * (s.level + 1) : 0);
            game.recordScore(pts); game.sdk.gameOver(pts);
          }
          return;
        }
        if (s.turn === 1) { aiT += dt; if (aiT > 0.7) { aiT = 0.35; aiAct(s, 1, rng); sound(); } }
      },
      render(ctx) {
        ctx.fillStyle = '#14532D'; ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#166534'; for (let y = 0; y < H; y += 8) if ((y / 8) % 2) ctx.fillRect(0, y, W, 4);
        if (!s) {
          text(ctx, t('title'), W / 2, 230, 66, '#FEF3C7', 'center', 800);
          text(ctx, t('sub'), W / 2, 290, 20, '#BBF7D0', 'center', 600);
          tile(ctx, 210, 330, 44, 6, 3, false); tile(ctx, 310, 320, 44, 5, 5, true);
          lvBtns.forEach((b, i) => drawButton(ctx, b, LV_COL[i]!));
          return;
        }
        // scoreboard
        roundRect(ctx, 16, 14, 568, 60, 14); ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fill();
        text(ctx, `${t('you')} ${s.scores[0]}`, 36, 46, 24, '#FEF3C7', 'left', 800);
        text(ctx, `${s.scores[1]} ${t('cpu')}`, W - 36, 46, 24, '#FECACA', 'right', 800);
        text(ctx, `→ ${s.target}`, W / 2, 46, 16, '#BBF7D0', 'center', 600);
        // cpu hand
        const n1 = s.hands[1].length, cw = Math.min(30, 520 / Math.max(1, n1));
        for (let i = 0; i < n1; i++) { const x = W / 2 - (n1 * cw) / 2 + i * cw; roundRect(ctx, x, 90, cw - 4, 48, 5); ctx.fillStyle = '#1E3A8A'; ctx.fill(); ctx.strokeStyle = '#93C5FD'; ctx.lineWidth = 1.5; ctx.stroke(); }
        text(ctx, t('bone', { n: s.bone.length }), W / 2, 160, 15, '#BBF7D0', 'center', 600);
        // chain, laid out in rows that snake back and forth
        const sz = 34, rows: { a: number; b: number; w: number; dbl: boolean }[][] = [[]];
        let rowW = 0;
        for (const c of s.chain) { const dbl = c.a === c.b, w = dbl ? sz : sz * 2; if (rowW + w + 4 > 540) { rows.push([]); rowW = 0; } rows[rows.length - 1]!.push({ ...c, w, dbl }); rowW += w + 4; }
        rows.forEach((row, r) => {
          const tw = row.reduce((a, c) => a + c.w + 4, -4), y = 220 + r * 96;
          let x = r % 2 === 0 ? (W - tw) / 2 : (W + tw) / 2;
          for (const c of row) {
            if (r % 2 === 0) { if (c.dbl) tile(ctx, x, y - sz / 2, sz, c.a, c.b, true); else tile(ctx, x, y, sz, c.a, c.b, false); x += c.w + 4; }
            else { x -= c.w; if (c.dbl) tile(ctx, x, y - sz / 2, sz, c.a, c.b, true); else tile(ctx, x, y, sz, c.b, c.a, false); x -= 4; }
          }
        });
        const e = ends(s);
        if (e) text(ctx, `${e[0]}  ⟷  ${e[1]}`, W / 2, 720, 18, '#FEF3C7', 'center', 700);
        // message
        const myMoves = s.turn === 0 ? legal(s, 0) : [];
        const msg = s.turn === 1 ? t('cpuTurn') : myMoves.length ? t('yourTurn') : s.bone.length ? t('noMove') : t('noMovePass');
        if (!s.roundOver) text(ctx, msg, W / 2, 756, 18, s.turn === 0 ? '#FDE68A' : '#BBF7D0', 'center', 700);
        // player hand
        const n0 = s.hands[0].length, tsz = Math.min(42, Math.floor(560 / Math.max(1, n0) - 6)), gap = 6, total = n0 * (tsz + gap) - gap;
        handRects = [];
        s.hands[0].forEach((tl, i) => {
          const x = W / 2 - total / 2 + i * (tsz + gap), y = sel === i ? 772 : 786;
          const ok = s!.turn === 0 && canPlay(s!, tl).length > 0;
          tile(ctx, x, y, tsz, tl[0], tl[1], true, sel === i ? '#FACC15' : ok ? '#4ADE80' : '');
          if (s!.turn === 0 && !ok) { roundRect(ctx, x, y, tsz, tsz * 2, tsz * 0.14); ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.fill(); }
          handRects.push({ x, y, w: tsz, h: tsz * 2, i });
        });
        if (s.turn === 0 && !s.roundOver) {
          if (!myMoves.length) { if (s.bone.length) drawButton(ctx, drawBtn, '#2563EB'); else drawButton(ctx, passBtn, '#64748B'); }
          else if (sel >= 0) { drawButton(ctx, leftBtn, '#CA8A04'); drawButton(ctx, rightBtn, '#CA8A04'); }
        }
        if ((s.roundOver || s.matchOver) && endT > 0.3) {
          ctx.fillStyle = 'rgba(2,6,23,0.7)'; ctx.fillRect(0, 0, W, H);
          if (s.matchOver) {
            text(ctx, s.roundWinner === 0 ? t('matchWin') : t('matchLose'), W / 2, 400, 44, s.roundWinner === 0 ? '#86EFAC' : '#FCA5A5', 'center', 800);
            text(ctx, `${s.scores[0]} – ${s.scores[1]}`, W / 2, 470, 34, '#F8FAFC', 'center', 800);
            if (endT > 0.6) { drawButton(ctx, againBtn, '#2563EB'); drawButton(ctx, menuBtn, '#334155'); }
          } else {
            text(ctx, s.roundWinner === 0 ? t('roundWin', { n: s.roundPts }) : t('roundLose', { n: s.roundPts }), W / 2, 420, 36, s.roundWinner === 0 ? '#86EFAC' : '#FCA5A5', 'center', 800);
            text(ctx, `${s.scores[0]} – ${s.scores[1]}`, W / 2, 480, 30, '#F8FAFC', 'center', 700);
            const n2 = s.hands[1].length; s.hands[1].forEach((tl, i) => tile(ctx, W / 2 - (n2 * 36) / 2 + i * 36, 520, 15, tl[0], tl[1], true));
            if (endT > 0.6) text(ctx, t('tapGo'), W / 2, 620, 20, '#E2E8F0', 'center', 700);
          }
        }
      },
    };
  },
});
