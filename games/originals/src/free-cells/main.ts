import { Game, createI18n, drawButton, hit, roundRect, text, type Button, type Scene } from '@magic-games/game-engine';
import { autoPlay, bestMove, clone, deal, hint, move, runStart, solve, won, type Card, type Loc, type State } from './logic';

const W = 720, H = 1000, PAD = 8, GAP = 6, CW = (W - PAD * 2 - GAP * 7) / 8, CH = 112, SLOT_Y = 76, TOP = 216;
const t = createI18n({
  en: { help: 'Tap a card to move it, or drag. Build down in alternating colours, Ace to King home.', moves: '{n} moves', solved: 'Solved!', stuck: 'No helpful moves found. Try Undo.', deal: 'Deal #{n}' },
  vi: { help: 'Chạm lá bài để chuyển, hoặc kéo thả. Xếp giảm dần xen kẽ màu, đưa A đến K về đích.', moves: '{n} nước', solved: 'Đã giải xong!', stuck: 'Không tìm được nước đi tốt. Hãy thử Hoàn tác.', deal: 'Ván #{n}' },
});
const RANKS = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
const SUITS = ['♠', '♥', '♣', '♦'];
const slotX = (i: number) => PAD + i * (CW + GAP);

function cardAt(ctx: CanvasRenderingContext2D, c: Card, x: number, y: number, glow = false) {
  ctx.fillStyle = 'rgba(0,0,0,0.3)'; roundRect(ctx, x + 1, y + 2, CW, CH, 8); ctx.fill();
  ctx.fillStyle = glow ? '#FEF9C3' : '#F8FAFC'; roundRect(ctx, x, y, CW, CH, 8); ctx.fill();
  ctx.strokeStyle = glow ? '#EAB308' : '#CBD5E1'; ctx.lineWidth = glow ? 3 : 1; roundRect(ctx, x, y, CW, CH, 8); ctx.stroke();
  const col = c.suit === 1 || c.suit === 3 ? '#DC2626' : '#0F172A';
  text(ctx, RANKS[c.rank]!, x + 7, y + 24, 21, col, 'left', 900);
  text(ctx, SUITS[c.suit]!, x + CW - 7, y + 24, 20, col, 'right', 700);
  text(ctx, SUITS[c.suit]!, x + CW / 2, y + CH / 2 + 30, 42, col, 'center', 700);
}

new Game({
  id: 'free-cells', title: 'Free Cells Solitaire', width: W, height: H,
  capabilities: { gamepad: false, keyboard: false },
  singleTouch: true,
  createScene(game): Scene {
    // Only deal games the solver can finish, so every deal is winnable.
    const fresh = () => { for (let k = 0; k < 20; k++) { const n = (Math.random() * 1e6) | 0; const d = deal(n); if (solve(d, 15000)) return { n, d }; } const n = 1; return { n, d: deal(n) }; };
    let { n: dealNo, d: s } = fresh();
    let hist: State[] = [], started = false, finished = false, time = 0, toast: { s: string; t: number } | null = null;
    let hl: { from: Loc; to: Loc; t: number } | null = null;
    let drag: { from: Loc; count: number; cards: Card[]; x: number; y: number; ox: number; oy: number; moved: boolean; index?: number } | null = null;
    const newBtn: Button = { x: PAD, y: 12, w: 130, h: 48, label: t('newGame') };
    const undoBtn: Button = { x: PAD + 140, y: 12, w: 130, h: 48, label: t('undo') };
    const hintBtn: Button = { x: PAD + 280, y: 12, w: 130, h: 48, label: t('hint') };

    const step = () => {
      let n = s.cols.reduce((m, c) => Math.max(m, c.length), 0);
      return Math.min(32, Math.max(18, (H - TOP - CH - 30) / Math.max(1, n - 1)));
    };
    const colY = (k: number) => TOP + k * step();
    const doMove = (from: Loc, to: Loc, count: number) => {
      const before = clone(s);
      if (!move(s, from, to, count)) return false;
      hist.push(before); if (hist.length > 300) hist.shift();
      if (!started) { started = true; game.sdk.gameStart(); }
      const auto = autoPlay(s);
      game.sound.tone(to.kind === 'found' || auto ? 760 : 520, 45, 'triangle', 0.06);
      if (won(s) && !finished) {
        finished = true;
        const sc = Math.max(100, 3000 - s.moves * 10 - Math.round(time));
        game.recordScore(sc); game.sdk.gameOver(sc); game.sound.chord([523, 659, 784, 1047], 320);
      }
      return true;
    };
    const locAt = (x: number, y: number): { loc: Loc; index?: number } | null => {
      const i = Math.floor((x - PAD) / (CW + GAP)); if (i < 0 || i > 7) return null;
      if (y >= SLOT_Y && y <= SLOT_Y + CH) return i < 4 ? { loc: { kind: 'cell', i } } : { loc: { kind: 'found', i: i - 4 } };
      if (y >= TOP) {
        const col = s.cols[i]!;
        if (!col.length) return { loc: { kind: 'col', i } };
        let k = Math.floor((y - TOP) / step()); k = Math.min(k, col.length - 1);
        if (y > colY(col.length - 1) + CH) return { loc: { kind: 'col', i }, index: col.length };
        return { loc: { kind: 'col', i }, index: k };
      }
      return null;
    };

    return {
      onPointer(p) {
        if (p.kind === 'up') {
          if (hit(newBtn, p.x, p.y)) { const f = fresh(); dealNo = f.n; s = f.d; hist = []; finished = false; time = 0; started = false; drag = null; return; }
          if (hit(undoBtn, p.x, p.y)) { const prev = hist.pop(); if (prev) { s = prev; finished = false; } return; }
          if (hit(hintBtn, p.x, p.y)) { const h = hint(s); if (h) hl = { from: h.from, to: h.to, t: 1.6 }; else toast = { s: t('stuck'), t: 2.2 }; return; }
        }
        if (finished) { if (p.kind === 'up' && p.y > 300) { const f = fresh(); dealNo = f.n; s = f.d; hist = []; finished = false; time = 0; started = false; } return; }
        if (p.kind === 'down') {
          const at = locAt(p.x, p.y); if (!at) return;
          if (at.loc.kind === 'cell') { const c = s.cells[at.loc.i]; if (c) drag = { from: at.loc, count: 1, cards: [c], x: p.x, y: p.y, ox: p.x - slotX(at.loc.i), oy: p.y - SLOT_Y, moved: false }; }
          else if (at.loc.kind === 'col' && at.index !== undefined && at.index < s.cols[at.loc.i]!.length) {
            const col = s.cols[at.loc.i]!, rs = runStart(col);
            const k = Math.max(at.index, rs);
            if (at.index >= rs) drag = { from: at.loc, count: col.length - k, cards: col.slice(k), x: p.x, y: p.y, ox: p.x - slotX(at.loc.i), oy: p.y - colY(k), moved: false, index: k };
          }
        }
        if (p.kind === 'move' && drag) { if (Math.hypot(p.x - drag.x, p.y - drag.y) > 8) drag.moved = true; drag.x = p.x; drag.y = p.y; }
        if (p.kind === 'release' && drag) {
          const d = drag; drag = null;
          if (!d.moved) {
            const b = bestMove(s, d.from, d.index);
            if (b) doMove(d.from, b.to, b.count === d.count || d.from.kind === 'cell' ? b.count : b.count);
            else game.sound.tone(160, 60, 'square', 0.04);
            return;
          }
          const cx = d.x - d.ox + CW / 2;
          const i = Math.floor((cx - PAD) / (CW + GAP));
          if (i < 0 || i > 7) return;
          const top = d.y - d.oy;
          let to: Loc;
          if (top < TOP - 40) to = i < 4 ? { kind: 'cell', i } : { kind: 'found', i: d.cards[0]!.suit };
          else to = { kind: 'col', i };
          if (!doMove(d.from, to, d.count)) game.sound.tone(160, 60, 'square', 0.04);
        }
      },
      update(dt) {
        if (started && !finished) time += dt;
        if (hl && (hl.t -= dt) <= 0) hl = null;
        if (toast && (toast.t -= dt) <= 0) toast = null;
      },
      render(ctx) {
        const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#0F5132'); g.addColorStop(1, '#073B24');
        ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
        drawButton(ctx, newBtn, '#15803D'); drawButton(ctx, undoBtn, '#166534'); drawButton(ctx, hintBtn, '#0F766E');
        text(ctx, `${t('moves', { n: s.moves })} · ${Math.floor(time / 60)}:${String(Math.floor(time % 60)).padStart(2, '0')}`, W - PAD - 4, 34, 16, '#DCFCE7', 'right', 700);
        text(ctx, t('deal', { n: dealNo }), W - PAD - 4, 56, 13, '#86EFAC', 'right', 600);
        // Free cells and foundations
        for (let i = 0; i < 8; i++) {
          const x = slotX(i);
          ctx.strokeStyle = 'rgba(220,252,231,0.35)'; ctx.lineWidth = 2; roundRect(ctx, x, SLOT_Y, CW, CH, 8); ctx.stroke();
          if (i >= 4) text(ctx, SUITS[i - 4]!, x + CW / 2, SLOT_Y + CH / 2 + 14, 40, 'rgba(220,252,231,0.25)', 'center', 700);
        }
        const isDragged = (loc: Loc, k?: number) => drag?.moved && drag.from.kind === loc.kind && drag.from.i === loc.i && (k === undefined || k >= (drag.index ?? 0));
        const glowAt = (loc: Loc) => !!hl && ((hl.from.kind === loc.kind && hl.from.i === loc.i) || (hl.to.kind === loc.kind && hl.to.i === loc.i));
        s.cells.forEach((c, i) => { if (c && !isDragged({ kind: 'cell', i })) cardAt(ctx, c, slotX(i), SLOT_Y, glowAt({ kind: 'cell', i })); });
        s.found.forEach((r, i) => { if (r) cardAt(ctx, { rank: r, suit: i }, slotX(4 + i), SLOT_Y, glowAt({ kind: 'found', i })); else if (glowAt({ kind: 'found', i })) { ctx.strokeStyle = '#FACC15'; ctx.lineWidth = 3; roundRect(ctx, slotX(4 + i), SLOT_Y, CW, CH, 8); ctx.stroke(); } });
        // Columns
        s.cols.forEach((col, i) => {
          const x = slotX(i);
          if (!col.length) { ctx.strokeStyle = glowAt({ kind: 'col', i }) ? '#FACC15' : 'rgba(220,252,231,0.2)'; ctx.lineWidth = 2; roundRect(ctx, x, TOP, CW, CH, 8); ctx.stroke(); }
          col.forEach((c, k) => { if (!isDragged({ kind: 'col', i }, k)) cardAt(ctx, c, x, colY(k), k === col.length - 1 && glowAt({ kind: 'col', i })); });
        });
        if (drag?.moved) drag.cards.forEach((c, k) => cardAt(ctx, c, drag!.x - drag!.ox, drag!.y - drag!.oy + k * step(), true));
        if (!started) text(ctx, t('help'), W / 2, H - 24, 16, '#DCFCE7', 'center', 600);
        if (toast) text(ctx, toast.s, W / 2, H - 24, 17, '#FDE68A', 'center', 700);
        if (finished) {
          ctx.fillStyle = 'rgba(2,6,23,0.7)'; ctx.fillRect(0, 0, W, H);
          text(ctx, t('solved'), W / 2, 440, 54, '#FDE68A', 'center', 800);
          text(ctx, `${t('moves', { n: s.moves })} · ${t('best')}: ${game.best}`, W / 2, 500, 22, '#E2E8F0', 'center', 600);
          text(ctx, t('again'), W / 2, 560, 18, '#CBD5E1', 'center', 600);
        }
      },
    };
  },
});
