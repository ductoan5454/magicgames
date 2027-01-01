import { Game, createI18n, createRng, drawButton, hit, roundRect, text, type Scene } from '@magic-games/game-engine';
import { PYR, RECYCLES, cleared, drawCard, hasMove, newDeal, pyrFree, rowOf, startOf, stockTop, tap, undo, wasteTop, type Card, type Ref, type State } from './logic';

const W = 600, H = 1000, CW = 72, CH = 100, GX = 4, RY = 54, TOPY = 150;
const RANKS = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'], SUITS = ['♠', '♥', '♣', '♦'];
const t = createI18n({
  en: { title: 'Pyramid 13', help: 'Pair cards that add up to 13. Kings go alone.', drawB: 'Draw', newB: 'New deal', stock: 'Stock', waste: 'Waste', passes: 'Recycles left: {n}', won: 'Pyramid cleared!', stuck: 'No moves left', removed: '{n} cards removed' },
  vi: { title: 'Pyramid 13', help: 'Ghép hai lá có tổng bằng 13. Lá K tự bỏ một mình.', drawB: 'Rút bài', newB: 'Ván mới', stock: 'Nọc', waste: 'Bài lật', passes: 'Còn {n} lần xào lại', won: 'Đã dọn sạch kim tự tháp!', stuck: 'Hết nước đi', removed: 'Đã bỏ {n} lá' },
});
const pos = (i: number) => { const r = rowOf(i), k = i - startOf(r); return { x: W / 2 - ((r + 1) * (CW + GX) - GX) / 2 + k * (CW + GX), y: TOPY + r * RY }; };

function card(ctx: CanvasRenderingContext2D, c: Card, x: number, y: number, state: 'free' | 'blocked' | 'sel') {
  ctx.fillStyle = 'rgba(0,0,0,0.3)'; roundRect(ctx, x + 1, y + 2, CW, CH, 8); ctx.fill();
  ctx.fillStyle = state === 'sel' ? '#FEF9C3' : '#F8FAFC'; roundRect(ctx, x, y, CW, CH, 8); ctx.fill();
  ctx.strokeStyle = state === 'sel' ? '#EAB308' : '#94A3B8'; ctx.lineWidth = state === 'sel' ? 3 : 1; roundRect(ctx, x, y, CW, CH, 8); ctx.stroke();
  const col = c.suit % 2 ? '#DC2626' : '#0F172A';
  text(ctx, RANKS[c.rank]!, x + 7, y + 22, 20, col, 'left', 900);
  text(ctx, SUITS[c.suit]!, x + CW - 7, y + 22, 18, col, 'right', 700);
  text(ctx, SUITS[c.suit]!, x + CW / 2, y + CH / 2 + 26, 36, col, 'center', 700);
  if (state === 'blocked') { ctx.fillStyle = 'rgba(15,23,42,0.28)'; roundRect(ctx, x, y, CW, CH, 8); ctx.fill(); }
}

new Game({
  id: 'pyramid-13', title: 'Pyramid 13', width: W, height: H,
  capabilities: { gamepad: false, keyboard: false },
  createScene(game): Scene {
    const rng = createRng(Date.now() >>> 0);
    let s: State = newDeal(rng), started = false, endT = 0, reported = false;
    const SX = 130, WX = 250, PY = 600;
    const drawBtn = { x: 380, y: PY + 20, w: 170, h: 64, label: t('drawB') };
    const undoBtn = { x: 40, y: 900, w: 240, h: 64, label: t('undo') }, newBtn = { x: 320, y: 900, w: 240, h: 64, label: t('newB') };
    const reset = () => { s = newDeal(rng); endT = 0; reported = false; };
    const after = (r: string) => {
      if (r === 'remove') game.sound.chord([660, 880], 120); else if (r === 'select') game.sound.tone(500, 30, 'triangle', 0.03);
      if (!started) { started = true; game.sdk.gameStart(); }
    };
    return {
      onPointer(p) {
        if (p.kind !== 'down') return;
        if (hit(newBtn, p.x, p.y)) { reset(); return; }
        if (hit(undoBtn, p.x, p.y)) { undo(s); endT = 0; reported = false; return; }
        if (cleared(s)) return;
        if (hit(drawBtn, p.x, p.y)) { if (drawCard(s)) game.sound.tone(380, 40, 'triangle', 0.04); return; }
        if (hit({ x: SX, y: PY, w: CW, h: CH }, p.x, p.y)) return after(tap(s, { pile: 'stock' }));
        if (hit({ x: WX, y: PY, w: CW, h: CH }, p.x, p.y)) return after(tap(s, { pile: 'waste' }));
        for (let i = PYR - 1; i >= 0; i--) {
          if (s.pyrGone[i]) continue;
          const q = pos(i);
          if (hit({ x: q.x, y: q.y, w: CW, h: CH }, p.x, p.y)) { if (pyrFree(s.pyrGone, i)) after(tap(s, { pile: 'pyr', i } as Ref)); return; }
        }
        s.sel = null;
      },
      update(dt) {
        const done = cleared(s), stuck = !done && !hasMove(s);
        if (done || stuck) {
          endT += dt;
          if (!reported) {
            reported = true;
            const pts = s.removed * 5 + (done ? 200 + (RECYCLES - s.pass) * 50 : 0);
            if (done) game.sound.chord([523, 659, 784, 1047], 420);
            game.recordScore(pts); game.sdk.gameOver(pts);
          }
        }
      },
      render(ctx) {
        const g = ctx.createRadialGradient(W / 2, 400, 50, W / 2, 400, 700); g.addColorStop(0, '#166534'); g.addColorStop(1, '#052E16');
        ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
        text(ctx, t('title'), 24, 44, 28, '#FEF3C7', 'left', 800);
        text(ctx, t('removed', { n: s.removed }), W - 24, 44, 18, '#BBF7D0', 'right', 700);
        text(ctx, t('help'), W / 2, 100, 17, '#D9F99D', 'center', 600);
        const sel = s.sel;
        for (let i = 0; i < PYR; i++) {
          if (s.pyrGone[i]) continue;
          const q = pos(i), free = pyrFree(s.pyrGone, i);
          card(ctx, s.pyr[i]!, q.x, q.y, sel && sel.pile === 'pyr' && sel.i === i ? 'sel' : free ? 'free' : 'blocked');
        }
        // stock + waste
        const st = stockTop(s), w = wasteTop(s);
        const slot = (x: number, label: string) => { roundRect(ctx, x, PY, CW, CH, 8); ctx.strokeStyle = 'rgba(255,255,255,0.3)'; ctx.lineWidth = 2; ctx.stroke(); text(ctx, label, x + CW / 2, PY + CH + 22, 14, '#BBF7D0', 'center', 600); };
        slot(SX, t('stock')); slot(WX, t('waste'));
        if (st >= 0) card(ctx, s.stock[st]!, SX, PY, sel?.pile === 'stock' ? 'sel' : 'free');
        if (w >= 0) card(ctx, s.stock[w]!, WX, PY, sel?.pile === 'waste' ? 'sel' : 'free');
        const left = s.stockGone.filter((x, k) => !x && k >= s.ptr).length;
        text(ctx, String(left), SX - 14, PY + CH / 2 + 6, 18, '#F8FAFC', 'right', 700);
        drawButton(ctx, drawBtn, st >= 0 || (s.pass < RECYCLES && w >= 0) ? '#2563EB' : '#475569');
        text(ctx, t('passes', { n: RECYCLES - s.pass }), drawBtn.x + drawBtn.w / 2, PY + 112, 14, '#BBF7D0', 'center', 600);
        drawButton(ctx, undoBtn, '#334155'); drawButton(ctx, newBtn, '#15803D');
        const done = cleared(s), stuck = !done && !hasMove(s);
        if ((done || stuck) && endT > 0.3) {
          roundRect(ctx, 60, 330, 480, 170, 24); ctx.fillStyle = 'rgba(2,6,23,0.85)'; ctx.fill();
          text(ctx, done ? t('won') : t('stuck'), W / 2, 395, 32, done ? '#86EFAC' : '#FCA5A5', 'center', 800);
          text(ctx, t('removed', { n: s.removed }), W / 2, 445, 20, '#E2E8F0', 'center', 600);
        }
      },
    };
  },
});
