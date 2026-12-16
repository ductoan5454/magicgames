import { Game, createI18n, drawButton, hit, overlay, palette, roundRect, text, type Button, type Scene } from '@magic-games/game-engine';
import { RANK_LABEL, SUIT_LABEL, aiChoose, canPlay, classify, deal, isOver, pass, play, rankOf, ranking, suitOf, type TLState } from './logic';

const W = 600, H = 800, CW = 62, CH = 88;
const t = createI18n({
  en: { play: 'Play', pass: 'Pass', you: 'You', cpu: 'Player {n}', yourTurn: 'Your turn', yourLead: 'Your lead: play any combo', first: 'Start with the 3♠', invalid: 'That combo cannot be played', passed: 'Pass', place: ['1st', '2nd', '3rd', '4th'].join('|'), total: 'Points {n}', next: 'Tap for the next hand', winner: '{p} goes out first!' },
  vi: { play: 'Đánh', pass: 'Bỏ lượt', you: 'Bạn', cpu: 'Máy {n}', yourTurn: 'Lượt bạn', yourLead: 'Bạn được đánh tự do', first: 'Mở đầu bằng 3♠', invalid: 'Bộ bài này không đánh được', passed: 'Bỏ', place: ['Nhất', 'Nhì', 'Ba', 'Bét'].join('|'), total: 'Điểm {n}', next: 'Chạm để chia ván mới', winner: '{p} về nhất!' },
});
const PLACE_POINTS = [3, 1, -1, -3];

function card(ctx: CanvasRenderingContext2D, x: number, y: number, c: number, w = CW, h = CH, raised = false) {
  ctx.fillStyle = 'rgba(0,0,0,0.3)'; roundRect(ctx, x + 2, y + 3, w, h, 8); ctx.fill();
  ctx.fillStyle = raised ? '#FFFBEA' : '#FFFFFF'; roundRect(ctx, x, y, w, h, 8); ctx.fill();
  ctx.strokeStyle = raised ? palette.warn : '#CBD5E1'; ctx.lineWidth = raised ? 3 : 1; roundRect(ctx, x, y, w, h, 8); ctx.stroke();
  const red = suitOf(c) >= 2, col = red ? '#DC2626' : '#111827';
  text(ctx, RANK_LABEL[rankOf(c)]!, x + 6, y + 15, w * 0.32, col, 'left', 800);
  text(ctx, SUIT_LABEL[suitOf(c)]!, x + 7, y + 36, w * 0.28, col, 'left', 700);
  text(ctx, SUIT_LABEL[suitOf(c)]!, x + w / 2 + 6, y + h - 26, w * 0.5, col, 'center', 700);
}
function back(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  ctx.fillStyle = '#4C1D95'; roundRect(ctx, x, y, w, h, 6); ctx.fill();
  ctx.strokeStyle = '#A78BFA'; ctx.lineWidth = 2; roundRect(ctx, x + 3, y + 3, w - 6, h - 6, 4); ctx.stroke();
}

new Game({
  id: 'tien-len', title: 'Tien Len', width: W, height: H,
  capabilities: { gamepad: false },
  createScene(game): Scene {
    let s: TLState = deal((Date.now() & 0xffffffff) >>> 0);
    let picked = new Set<number>(), think = 0, msg = '', msgT = 0, started = false, done = false, isBest = false;
    let lastAction: Array<string> = ['', '', '', ''];
    let total = game.getData<number>('total') ?? 0;
    const playBtn: Button = { x: W - 190, y: 560, w: 170, h: 50, label: t('play') };
    const passBtn: Button = { x: 20, y: 560, w: 170, h: 50, label: t('pass') };
    const name = (p: number) => (p === 0 ? t('you') : t('cpu', { n: p }));
    const handLayout = () => {
      const h = s.hands[0]!, n = h.length, step = n > 1 ? Math.min(CW + 6, (W - 40 - CW) / (n - 1)) : 0, start = (W - (CW + step * (n - 1))) / 2;
      return h.map((c, i) => ({ c, x: start + i * step, y: H - CH - 40 - (picked.has(c) ? 22 : 0), w: i === n - 1 ? CW : step }));
    };
    const finish = () => {
      if (done || !isOver(s)) return;
      done = true;
      const order = ranking(s), place = order.indexOf(0);
      total += PLACE_POINTS[place]!; game.setData('total', total);
      isBest = game.recordScore(Math.max(0, total));
      game.sdk.gameOver(Math.max(0, total));
      if (place === 0) game.sound.chord([523, 659, 784, 1046]); else game.sound.tone(260, 300, 'triangle', 0.1, 180);
    };
    const newHand = () => { s = deal((Date.now() & 0xffffffff) >>> 0); picked = new Set(); done = false; isBest = false; lastAction = ['', '', '', '']; think = 0; };
    const humanPlay = () => {
      if (s.turn !== 0 || done) return;
      if (!started) { started = true; game.sdk.gameStart(); }
      const cards = [...picked];
      if (!canPlay(s, 0, cards)) { msg = s.firstTrick && !cards.includes(0) ? t('first') : t('invalid'); msgT = 1.6; game.sound.tone(160, 80, 'square', 0.05); return; }
      play(s, 0, cards); picked = new Set(); lastAction[0] = ''; game.sound.tone(520, 60, 'triangle', 0.08);
      if (s.current === null) lastAction = ['', '', '', ''];
      finish();
    };
    const humanPass = () => {
      if (s.turn !== 0 || done || !s.current) return;
      pass(s, 0); picked = new Set(); lastAction[0] = t('passed');
      if (s.current === null) lastAction = ['', '', '', ''];
    };
    return {
      onPointer(p) {
        if (p.kind !== 'up') return;
        if (done) { newHand(); return; }
        if (hit(playBtn, p.x, p.y)) { humanPlay(); return; }
        if (hit(passBtn, p.x, p.y)) { humanPass(); return; }
        const L = handLayout();
        for (let i = L.length - 1; i >= 0; i--) {
          const k = L[i]!;
          if (p.x >= k.x && p.x <= k.x + (i === L.length - 1 ? CW : k.w) && p.y >= k.y && p.y <= k.y + CH) {
            if (picked.has(k.c)) picked.delete(k.c); else picked.add(k.c);
            game.sound.tone(700, 20, 'sine', 0.04); return;
          }
        }
      },
      onAction() { if (done) newHand(); else humanPlay(); },
      update(dt) {
        if (msgT > 0) msgT -= dt;
        if (done || s.turn === 0) return;
        think += dt;
        if (think < 0.75) return;
        think = 0;
        const p = s.turn, pick = aiChoose(s, p);
        if (pick) { play(s, p, pick); lastAction[p] = ''; game.sound.tone(440, 50, 'triangle', 0.07); }
        else { pass(s, p); lastAction[p] = t('passed'); }
        if (s.current === null) lastAction = ['', '', '', ''];
        finish();
      },
      render(ctx) {
        ctx.fillStyle = '#14532D'; roundRect(ctx, 10, 10, W - 20, H - 20, 28); ctx.fill();
        ctx.strokeStyle = '#166534'; ctx.lineWidth = 6; roundRect(ctx, 10, 10, W - 20, H - 20, 28); ctx.stroke();
        text(ctx, t('total', { n: total }), 30, 36, 18, palette.warn, 'left', 800);
        text(ctx, `${t('best')}: ${game.best}`, W - 30, 36, 14, '#BBF7D0', 'right');
        // opponents
        const seats = [null, { x: W - 70, y: 260, v: true }, { x: W / 2, y: 80, v: false }, { x: 70, y: 260, v: true }] as const;
        for (const p of [1, 2, 3]) {
          const st = seats[p]!, n = s.hands[p]!.length, turn = s.turn === p && !done;
          for (let k = 0; k < Math.min(n, 13); k++) {
            if (st.v) back(ctx, st.x - 22, st.y - 50 + k * 9, 44, 62); else back(ctx, st.x - 80 + k * 10, st.y, 44, 62);
          }
          const lx = st.v ? st.x : st.x, ly = st.v ? st.y + 180 : st.y + 82;
          ctx.fillStyle = turn ? palette.warn : 'rgba(0,0,0,0.35)'; roundRect(ctx, lx - 52, ly - 14, 104, 28, 14); ctx.fill();
          text(ctx, `${name(p)} · ${n}`, lx, ly, 14, turn ? '#0B1020' : '#F8FAFC', 'center', 800);
          if (lastAction[p]) text(ctx, lastAction[p]!, lx, ly + 26, 14, '#FDE68A', 'center', 700);
        }
        // table
        if (s.current) {
          const cs = s.current.cards, w = 54, h = 77, gap = Math.min(w + 4, 360 / cs.length), sx = W / 2 - (gap * (cs.length - 1) + w) / 2;
          cs.forEach((c, i) => card(ctx, sx + i * gap, 330, c, w, h));
          text(ctx, name(s.lastBy), W / 2, 430, 14, '#BBF7D0', 'center', 700);
        }
        // my hand
        const L = handLayout();
        L.forEach((k) => card(ctx, k.x, k.y, k.c, CW, CH, picked.has(k.c)));
        const myTurn = s.turn === 0 && !done;
        drawButton(ctx, passBtn, myTurn && s.current ? palette.panel2 : palette.panel);
        const sel = classify([...picked]);
        drawButton(ctx, playBtn, myTurn && sel ? palette.primary : palette.panel);
        const info = msgT > 0 ? msg : myTurn ? (s.current ? t('yourTurn') : s.firstTrick ? t('first') : t('yourLead')) : lastAction[0] ?? '';
        text(ctx, info, W / 2, 585, 16, msgT > 0 ? palette.warn : '#F8FAFC', 'center', 700);
        if (done) {
          const order = ranking(s), places = t('place').split('|');
          overlay(ctx, W, H, t('winner', { p: name(order[0]!) }), isBest ? t('newBest', { score: Math.max(0, total) }) : t('next'));
          order.forEach((p, i) => text(ctx, `${places[i]}: ${name(p)} (${s.hands[p]!.length})`, W / 2, H / 2 + 70 + i * 26, 16, p === 0 ? palette.warn : '#F8FAFC', 'center', 700));
        }
      },
    };
  },
});
