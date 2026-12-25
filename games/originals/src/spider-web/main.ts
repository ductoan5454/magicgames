import { Game, createI18n, drawButton, hit, overlay, roundRect, text, type Button, type Scene } from '@magic-games/game-engine';
import { bestTarget, canDeal, canPlace, clone, deal, dealRow, hint, move, runStart, won, type Card, type State } from './logic';

const W = 720, H = 1000, PAD = 8, GAP = 6, CW = (W - PAD * 2 - GAP * 9) / 10, CH = 92, TOP = 130;
const t = createI18n({
  en: { suits: '{n} suit', suitsN: '{n} suits', deals: '{n} deals left', emptyCol: 'Fill every column before dealing', solved: 'All runs cleared!', help: 'Tap a card to move its run, or drag it. Build King to Ace in one suit.', moves: '{n} moves' },
  vi: { suits: '{n} chất', suitsN: '{n} chất', deals: 'Còn {n} lượt chia', emptyCol: 'Lấp hết cột trống rồi mới chia bài', solved: 'Đã dọn sạch các dây bài!', help: 'Chạm lá bài để chuyển cả dây, hoặc kéo thả. Xếp từ K xuống A cùng chất.', moves: '{n} nước' },
});
const RANKS = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
const SUITS = ['♠', '♥', '♣', '♦'], RED = [false, true, false, true];
const colX = (i: number) => PAD + i * (CW + GAP);

function cardAt(ctx: CanvasRenderingContext2D, c: Card, x: number, y: number, glow = false) {
  ctx.fillStyle = 'rgba(0,0,0,0.3)'; roundRect(ctx, x + 1, y + 2, CW, CH, 7); ctx.fill();
  if (!c.up) {
    const g = ctx.createLinearGradient(x, y, x + CW, y + CH); g.addColorStop(0, '#4C1D95'); g.addColorStop(1, '#1E1B4B');
    ctx.fillStyle = g; roundRect(ctx, x, y, CW, CH, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(196,181,253,0.45)'; ctx.lineWidth = 1.5; roundRect(ctx, x + 4, y + 4, CW - 8, CH - 8, 5); ctx.stroke();
    // A little web on the back.
    ctx.strokeStyle = 'rgba(196,181,253,0.35)'; ctx.lineWidth = 1; const cx = x + CW / 2, cy = y + 22;
    for (let k = 0; k < 6; k++) { const a = (k * Math.PI) / 3; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a) * 14, cy + Math.sin(a) * 14); ctx.stroke(); }
    ctx.beginPath(); ctx.arc(cx, cy, 7, 0, 7); ctx.stroke();
    return;
  }
  ctx.fillStyle = glow ? '#FEF9C3' : '#F8FAFC'; roundRect(ctx, x, y, CW, CH, 7); ctx.fill();
  ctx.strokeStyle = glow ? '#EAB308' : '#CBD5E1'; ctx.lineWidth = glow ? 3 : 1; roundRect(ctx, x, y, CW, CH, 7); ctx.stroke();
  const col = RED[c.suit] ? '#DC2626' : '#0F172A';
  text(ctx, RANKS[c.rank]!, x + 6, y + 21, 18, col, 'left', 900);
  text(ctx, SUITS[c.suit]!, x + CW - 6, y + 21, 17, col, 'right', 700);
  text(ctx, SUITS[c.suit]!, x + CW / 2, y + CH / 2 + 22, 34, col, 'center', 700);
}

new Game({
  id: 'spider-web', title: 'Spider Web Solitaire', width: W, height: H,
  capabilities: { gamepad: false, keyboard: false },
  singleTouch: true,
  createScene(game): Scene {
    let suits = (game.getData<number>('suits') ?? 1) as 1 | 2 | 4;
    let s: State = deal(Date.now() & 0x7fffffff, suits), hist: State[] = [], started = false, finished = false, isBest = false, time = 0;
    let drag: { c: number; from: number; x: number; y: number; ox: number; oy: number; moved: boolean } | null = null;
    let flash: { c: number; t: number } | null = null, hintMv: { c: number; from: number; to: number; t: number } | null = null, toast: { s: string; t: number } | null = null;
    const newBtn: Button = { x: PAD, y: 14, w: 110, h: 44, label: t('newGame') };
    const undoBtn: Button = { x: PAD + 118, y: 14, w: 110, h: 44, label: t('undo') };
    const hintBtn: Button = { x: PAD + 236, y: 14, w: 110, h: 44, label: t('hint') };
    const suitBtns: Array<Button & { n: 1 | 2 | 4 }> = ([1, 2, 4] as const).map((n, i) => ({ n, x: W - PAD - (3 - i) * 116, y: 14, w: 110, h: 44, label: n === 1 ? t('suits', { n }) : t('suitsN', { n }) }));
    const stockBox = { x: W - PAD - CW - 20, y: H - CH - 18, w: CW + 20, h: CH };
    const reset = () => { s = deal(Date.now() & 0x7fffffff, suits); hist = []; started = false; finished = false; isBest = false; time = 0; drag = null; };

    // Vertical offset of each card in a column, squeezed so tall columns still fit above the stock.
    const offsets = (col: Card[]) => {
      const raw = col.map((c) => (c.up ? 28 : 11));
      const need = raw.slice(0, -1).reduce((a, b) => a + b, 0), room = H - TOP - CH - 130;
      const k = need > room ? room / need : 1;
      let y = TOP; return col.map((_, i) => { const at = y; y += raw[i]! * k; return at; });
    };
    const pickAt = (x: number, y: number): { c: number; from: number } | null => {
      const c = Math.floor((x - PAD) / (CW + GAP));
      if (c < 0 || c > 9 || x > colX(c) + CW) return null;
      const col = s.cols[c]!, ys = offsets(col);
      for (let i = col.length - 1; i >= 0; i--) if (y >= ys[i]! && y <= ys[i]! + CH) return { c, from: i };
      return null;
    };
    const doMove = (c: number, from: number, to: number) => {
      const before = clone(s), done0 = s.done;
      if (!move(s, c, from, to)) return false;
      hist.push(before); if (hist.length > 200) hist.shift();
      if (!started) { started = true; game.sdk.gameStart(); }
      game.sound.tone(520, 40, 'triangle', 0.05);
      if (s.done > done0) game.sound.chord([523, 659, 784, 1047], 300);
      if (won(s) && !finished) { finished = true; const sc = s.score + suits * 300 + Math.max(0, 900 - Math.floor(time)); isBest = game.recordScore(sc); game.sdk.gameOver(sc); }
      return true;
    };

    return {
      onPointer(p) {
        if (finished) { if (p.kind === 'up') reset(); return; }
        if (p.kind === 'down') {
          const pk = pickAt(p.x, p.y);
          if (pk && runStart(s.cols[pk.c]!, pk.from) >= 0) { const ys = offsets(s.cols[pk.c]!); drag = { ...pk, x: p.x, y: p.y, ox: p.x - colX(pk.c), oy: p.y - ys[pk.from]!, moved: false }; }
          return;
        }
        if (p.kind === 'move' && drag) { if (Math.hypot(p.x - drag.x, p.y - drag.y) > 8) drag.moved = true; drag.x = p.x; drag.y = p.y; return; }
        if (p.kind !== 'up') return;
        if (drag) {
          const d = drag; drag = null;
          if (d.moved) {
            const to = Math.max(0, Math.min(9, Math.floor((p.x - d.ox + CW / 2 - PAD) / (CW + GAP))));
            if (to === d.c || !doMove(d.c, d.from, to)) { flash = { c: d.c, t: 0.3 }; }
            return;
          }
          const to = bestTarget(s, d.c, d.from);
          if (to < 0 || !doMove(d.c, d.from, to)) { flash = { c: d.c, t: 0.3 }; game.sound.tone(140, 80, 'square', 0.04); }
          return;
        }
        if (hit(newBtn, p.x, p.y)) { reset(); return; }
        if (hit(undoBtn, p.x, p.y)) { const prev = hist.pop(); if (prev) { s = prev; s.score = Math.max(0, s.score - 5); } return; }
        if (hit(hintBtn, p.x, p.y)) { const h = hint(s); if (h) hintMv = { ...h, t: 1.4 }; else toast = { s: canDeal(s) ? t('deals', { n: s.stock.length / 10 }) : t('noMoves'), t: 1.4 }; return; }
        const sb = suitBtns.find((b) => hit(b, p.x, p.y));
        if (sb) { suits = sb.n; game.setData('suits', suits); reset(); return; }
        if (hit(stockBox, p.x, p.y)) {
          if (!s.stock.length) return;
          if (!canDeal(s)) { toast = { s: t('emptyCol'), t: 1.6 }; return; }
          hist.push(clone(s)); dealRow(s); if (!started) { started = true; game.sdk.gameStart(); }
          game.sound.tone(300, 120, 'sine', 0.05, 500);
        }
      },
      update(dt) {
        if (started && !finished) time += dt;
        if (flash && (flash.t -= dt) <= 0) flash = null;
        if (hintMv && (hintMv.t -= dt) <= 0) hintMv = null;
        if (toast && (toast.t -= dt) <= 0) toast = null;
      },
      render(ctx) {
        const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#14532D'); g.addColorStop(1, '#052E16'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
        drawButton(ctx, newBtn, '#166534'); drawButton(ctx, undoBtn, '#166534'); drawButton(ctx, hintBtn, '#0F766E');
        suitBtns.forEach((b) => drawButton(ctx, b, b.n === suits ? '#7C3AED' : '#365314'));
        const m = Math.floor(time / 60), sec = String(Math.floor(time % 60)).padStart(2, '0');
        text(ctx, `${t('scoreN', { score: s.score })} · ${t('moves', { n: s.moves })} · ${m}:${sec}`, W / 2, 92, 17, '#DCFCE7', 'center', 700);
        for (let c = 0; c < 10; c++) {
          const col = s.cols[c]!, ys = offsets(col), x = colX(c) + (flash?.c === c ? Math.sin(flash.t * 60) * 4 : 0);
          ctx.strokeStyle = 'rgba(255,255,255,0.18)'; ctx.lineWidth = 2; roundRect(ctx, colX(c), TOP, CW, CH, 7); ctx.stroke();
          const hidden = drag && drag.moved && drag.c === c ? drag.from : col.length;
          for (let i = 0; i < hidden; i++) {
            const glow = !!hintMv && ((hintMv.c === c && i >= hintMv.from) || (hintMv.to === c && i === col.length - 1)) && Math.floor(hintMv.t * 5) % 2 === 0;
            cardAt(ctx, col[i]!, x, ys[i]!, glow);
          }
          if (hintMv && hintMv.to === c && !col.length) { ctx.strokeStyle = '#EAB308'; ctx.lineWidth = 3; roundRect(ctx, colX(c), TOP, CW, CH, 7); ctx.stroke(); }
        }
        if (drag && drag.moved) {
          const col = s.cols[drag.c]!;
          const to = Math.max(0, Math.min(9, Math.floor((drag.x - drag.ox + CW / 2 - PAD) / (CW + GAP))));
          const ok = to !== drag.c && canPlace(s, col[drag.from]!, to);
          if (ok) { ctx.strokeStyle = '#FACC15'; ctx.lineWidth = 3; roundRect(ctx, colX(to) - 2, TOP - 2, CW + 4, H - TOP - 140, 9); ctx.stroke(); }
          for (let i = drag.from; i < col.length; i++) cardAt(ctx, col[i]!, drag.x - drag.ox, drag.y - drag.oy + (i - drag.from) * 28);
        }
        // Stock (one pile per remaining deal) and finished runs.
        const deals = s.stock.length / 10;
        for (let i = 0; i < deals; i++) cardAt(ctx, { rank: 1, suit: 0, up: false }, stockBox.x + 20 - i * 5, stockBox.y);
        if (deals) text(ctx, t('deals', { n: deals }), stockBox.x + CW / 2, stockBox.y - 10, 14, '#BBF7D0', 'center', 700);
        for (let i = 0; i < s.done; i++) cardAt(ctx, { rank: 13, suit: i % suits, up: true }, PAD + i * 24, H - CH - 18);
        if (!started) text(ctx, t('help'), W / 2, H - CH - 70, 15, '#DCFCE7', 'center', 600);
        if (toast) { ctx.fillStyle = 'rgba(0,0,0,0.7)'; roundRect(ctx, 100, H / 2 - 30, W - 200, 50, 14); ctx.fill(); text(ctx, toast.s, W / 2, H / 2 + 2, 18, '#FDE68A', 'center', 800); }
        if (finished) { overlay(ctx, W, H, t('solved'), isBest ? t('newBest', { score: game.best }) : t('scoreN', { score: s.score })); text(ctx, t('again'), W / 2, H / 2 + 60, 15, '#CBD5E1'); }
      },
    };
  },
});
