import { Game, createI18n, palette, text, overlay, roundRect, drawButton, hit, type Scene, type Button } from '@magic-games/game-engine';
import {
  autoFinishStep, autoTarget, canAutoFinish, canMove, clone, deal, drawFromStock, finalScore, move, pickUp,
  type Card, type Loc, type SolitaireState,
} from './logic';

/** In-game text: this game's own lines; Score, Best, Level and the like come from the engine in every portal language. */
const tr = createI18n({
  en: {"timeMoves": "{t}s · {n} moves", "solvedIn": "Solved in {n}s!", "deal": "tap to deal again", "help": "Tap a card to move it · drag to choose · tap the deck to draw", "new": "New"},
  vi: {"timeMoves": "{t} giây · {n} lượt", "solvedIn": "Giải xong trong {n} giây!", "deal": "chạm để chia ván mới", "help": "Chạm lá bài để di chuyển · kéo để chọn chỗ · chạm bộ bài để rút", "new": "Ván mới"},
});

const W = 720, H = 1000, PAD = 12, CW = 92, CH = 128, TOP = 72, TAB_Y = 222;
const GAP = (W - PAD * 2 - CW * 7) / 6;
const RANKS = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
const SUITS = ['♠', '♥', '♦', '♣'];
const colX = (i: number) => PAD + i * (CW + GAP);
const isRedSuit = (s: number) => s === 1 || s === 2;

type Slot = { kind: 'stock' } | { kind: 'loc'; loc: Loc };

new Game({
  id: 'rune-solitaire', title: 'Rune Solitaire', width: W, height: H,
  capabilities: { gamepad: false },
  singleTouch: true,
  createScene(game): Scene {
    let draw: 1 | 3 = game.getData<number>('draw') === 3 ? 3 : 1;
    let s: SolitaireState = deal(Date.now() & 0xffffffff, draw);
    let history: SolitaireState[] = [];
    let time = 0, started = false, finished = false, autoTimer = 0;
    let selected: Loc | null = null;
    let cursor = 6; // 0 stock, 1 waste, 2-5 foundations, 6-12 tableau
    let press: { loc: Loc | null; x: number; y: number; dragging: boolean } | null = null;
    let drag = { x: 0, y: 0, dx: 0, dy: 0 };

    const newBtn: Button = { x: PAD, y: 14, w: 96, h: 40, label: tr('new') };
    const undoBtn: Button = { x: PAD + 104, y: 14, w: 96, h: 40, label: tr('undo') };
    const drawBtn: Button = { x: PAD + 208, y: 14, w: 120, h: 40, label: '' };

    const reset = () => {
      s = deal(Date.now() & 0xffffffff, draw); history = []; time = 0; started = false; finished = false; selected = null; press = null;
    };
    const begin = () => { if (!started) { started = true; game.sdk.gameStart(); } };
    const snapshot = () => { history.push(clone(s)); if (history.length > 50) history.shift(); };
    const afterChange = () => {
      if (s.won && !finished) {
        finished = true;
        const score = finalScore(s, time);
        game.recordScore(score); game.sdk.gameOver(score); game.sound.chord([523, 659, 784, 1046]);
      }
    };

    /** Tableau card y positions, compressed when a pile would run off the bottom. */
    const pileYs = (i: number): number[] => {
      const pile = s.tableau[i]!;
      const downs = pile.filter((c) => !c.up).length, ups = pile.length - downs;
      let dOff = 16, uOff = 34;
      const need = downs * dOff + Math.max(0, ups - 1) * uOff, avail = H - TAB_Y - CH - PAD;
      if (need > avail) { const f = avail / need; dOff *= f; uOff *= f; }
      const ys: number[] = []; let y = TAB_Y;
      pile.forEach((c) => { ys.push(y); y += c.up ? uOff : dOff; });
      return ys;
    };
    const wasteFan = () => s.waste.slice(-(s.draw === 3 ? 3 : 1));
    const wasteTopX = () => colX(1) + (wasteFan().length - 1) * 24;

    const slotAt = (x: number, y: number): Slot | null => {
      if (y >= TOP && y <= TOP + CH) {
        if (x >= colX(0) && x <= colX(0) + CW) return { kind: 'stock' };
        if (x >= colX(1) && x <= wasteTopX() + CW) return { kind: 'loc', loc: { pile: 'waste' } };
        for (let f = 0; f < 4; f++) if (x >= colX(3 + f) && x <= colX(3 + f) + CW) return { kind: 'loc', loc: { pile: 'foundation', index: f } };
        return null;
      }
      if (y < TAB_Y) return null;
      for (let i = 0; i < 7; i++) {
        if (x < colX(i) || x > colX(i) + CW) continue;
        const ys = pileYs(i);
        if (ys.length === 0) return y <= TAB_Y + CH ? { kind: 'loc', loc: { pile: 'tableau', index: i } } : null;
        if (y > ys[ys.length - 1]! + CH) return null;
        for (let k = ys.length - 1; k >= 0; k--) {
          if (y >= ys[k]! && (k < ys.length - 1 || y <= ys[k]! + CH)) return { kind: 'loc', loc: { pile: 'tableau', index: i, card: k } };
        }
        return null;
      }
      return null;
    };
    /** Drop target by column only: forgiving for drag-and-drop and for taps on a pile. */
    const dropAt = (x: number, y: number): Loc | null => {
      const col = Math.max(0, Math.min(6, Math.floor((x - PAD + GAP / 2) / (CW + GAP))));
      if (y < TAB_Y - 10) return col >= 3 ? { pile: 'foundation', index: col - 3 } : null;
      return { pile: 'tableau', index: col };
    };

    /** Move the selection to `to`; for a tableau source, try the deepest part of the run that fits. */
    const tryMove = (from: Loc, to: Loc): boolean => {
      const candidates: Loc[] = [from];
      if (from.pile === 'tableau') {
        const pile = s.tableau[from.index]!;
        for (let k = (from.card ?? pile.length - 1) + 1; k < pile.length; k++) candidates.push({ pile: 'tableau', index: from.index, card: k });
      }
      const ok = candidates.find((c) => canMove(s, c, to));
      if (!ok) return false;
      begin(); snapshot(); move(s, ok, to);
      game.sound.tone(to.pile === 'foundation' ? 660 : 440, 60, 'triangle', 0.12);
      afterChange();
      return true;
    };
    const autoMove = (from: Loc): boolean => {
      const to = autoTarget(s, from);
      return !!to && tryMove(from, to);
    };
    const drawStock = () => {
      if (s.won) return;
      begin(); snapshot();
      if (drawFromStock(s)) game.sound.tone(520, 35, 'square', 0.06); else history.pop();
      selected = null;
    };
    const undo = () => { const prev = history.pop(); if (prev) { s = prev; selected = null; game.sound.tone(300, 40, 'triangle', 0.08); } };
    const sameLoc = (a: Loc, b: Loc) => a.pile === b.pile && (a as { index?: number }).index === (b as { index?: number }).index;

    const tap = (slot: Slot | null) => {
      if (!slot) { selected = null; return; }
      if (slot.kind === 'stock') { drawStock(); return; }
      const loc = slot.loc;
      if (selected) {
        const sel = selected;
        selected = null;
        if (sameLoc(sel, loc)) { autoMove(sel); return; }
        if (tryMove(sel, loc.pile === 'tableau' ? { pile: 'tableau', index: loc.index } : loc)) return;
      }
      let from: Loc | null = pickUp(s, loc) ? loc : null;
      if (!from && loc.pile === 'tableau' && loc.card !== undefined) {
        // Tapped a card inside a run that cannot move as a whole: use the deepest movable card below it.
        const pile = s.tableau[loc.index]!;
        for (let k = loc.card + 1; k < pile.length && !from; k++) if (pickUp(s, { ...loc, card: k })) from = { ...loc, card: k };
      }
      if (!from) return;
      if (!autoMove(from)) { selected = from; game.sound.tone(240, 40, 'sine', 0.06); }
    };

    const cursorLoc = (): Slot => {
      if (cursor === 0) return { kind: 'stock' };
      if (cursor === 1) return { kind: 'loc', loc: { pile: 'waste' } };
      if (cursor <= 5) return { kind: 'loc', loc: { pile: 'foundation', index: cursor - 2 } };
      const i = cursor - 6, pile = s.tableau[i]!;
      // Keyboard picks the longest movable run in the pile.
      const k = pile.findIndex((_, idx) => !!pickUp(s, { pile: 'tableau', index: i, card: idx }));
      return { kind: 'loc', loc: k >= 0 ? { pile: 'tableau', index: i, card: k } : { pile: 'tableau', index: i } };
    };

    const drawCard = (ctx: CanvasRenderingContext2D, c: Card, x: number, y: number, glow = false) => {
      if (!c.up) {
        ctx.fillStyle = '#4C1D95'; roundRect(ctx, x, y, CW, CH, 9); ctx.fill();
        ctx.strokeStyle = 'rgba(196,181,253,0.55)'; ctx.lineWidth = 2; roundRect(ctx, x + 6, y + 6, CW - 12, CH - 12, 6); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(x + CW / 2, y + 26); ctx.lineTo(x + CW - 22, y + CH / 2); ctx.lineTo(x + CW / 2, y + CH - 26); ctx.lineTo(x + 22, y + CH / 2); ctx.closePath(); ctx.stroke();
        ctx.fillStyle = 'rgba(6,182,212,0.7)'; ctx.beginPath(); ctx.arc(x + CW / 2, y + CH / 2, 6, 0, Math.PI * 2); ctx.fill();
        return;
      }
      ctx.fillStyle = '#F8FAFC'; roundRect(ctx, x, y, CW, CH, 9); ctx.fill();
      ctx.strokeStyle = glow ? palette.warn : '#CBD5E1'; ctx.lineWidth = glow ? 4 : 1.5; roundRect(ctx, x, y, CW, CH, 9); ctx.stroke();
      const col = isRedSuit(c.suit) ? '#DC2626' : '#0F172A';
      text(ctx, RANKS[c.rank]!, x + 8, y + 18, 22, col, 'left', 800);
      text(ctx, SUITS[c.suit]!, x + CW - 8, y + 18, 20, col, 'right', 700);
      text(ctx, SUITS[c.suit]!, x + CW / 2, y + CH / 2 + 14, 46, col, 'center', 700);
      if (c.rank > 10 || c.rank === 1) { ctx.strokeStyle = isRedSuit(c.suit) ? 'rgba(220,38,38,0.35)' : 'rgba(76,29,149,0.35)'; ctx.lineWidth = 2; roundRect(ctx, x + 10, y + 36, CW - 20, CH - 46, 6); ctx.stroke(); }
    };
    const emptySlot = (ctx: CanvasRenderingContext2D, x: number, y: number, label = '') => {
      ctx.strokeStyle = 'rgba(148,163,184,0.45)'; ctx.lineWidth = 2; ctx.setLineDash([6, 6]); roundRect(ctx, x, y, CW, CH, 9); ctx.stroke(); ctx.setLineDash([]);
      if (label) text(ctx, label, x + CW / 2, y + CH / 2, 30, 'rgba(148,163,184,0.5)');
    };
    const isSelected = (loc: Loc, k?: number) => {
      const sel = press?.dragging ? press.loc : selected;
      if (!sel || !sameLoc(sel, loc)) return false;
      if (sel.pile !== 'tableau') return true;
      return k !== undefined && k >= (sel.card ?? s.tableau[sel.index]!.length - 1);
    };

    return {
      onPointer(p) {
        // A finger the system took away sends no 'up'; finish an open drag on the 'release' that always follows.
        if (p.kind === 'release') { if (press) this.onPointer!({ ...p, kind: 'up' }); return; }
        if (p.kind === 'down') {
          if (finished) return;
          const slot = slotAt(p.x, p.y);
          const loc = slot?.kind === 'loc' && pickUp(s, slot.loc) ? slot.loc : null;
          press = { loc, x: p.x, y: p.y, dragging: false };
          if (loc) {
            const ox = loc.pile === 'waste' ? wasteTopX() : colX(loc.pile === 'foundation' ? 3 + loc.index : loc.index);
            const oy = loc.pile === 'tableau' ? pileYs(loc.index)[loc.card ?? s.tableau[loc.index]!.length - 1]! : TOP;
            drag = { x: p.x, y: p.y, dx: p.x - ox, dy: p.y - oy };
          }
          return;
        }
        if (p.kind === 'move') {
          if (press?.loc && (press.dragging || Math.hypot(p.x - press.x, p.y - press.y) > 10)) { press.dragging = true; drag.x = p.x; drag.y = p.y; }
          return;
        }
        if (p.kind !== 'up') return;
        const pr = press; press = null;
        if (finished) { reset(); return; }
        if (hit(newBtn, p.x, p.y)) { reset(); return; }
        if (hit(undoBtn, p.x, p.y)) { undo(); return; }
        if (hit(drawBtn, p.x, p.y)) {
          if (!started) { draw = draw === 1 ? 3 : 1; game.setData('draw', draw); reset(); }
          return;
        }
        if (pr?.dragging && pr.loc) {
          const to = dropAt(p.x - drag.dx + CW / 2, p.y - drag.dy + 20);
          selected = null;
          if (to && !sameLoc(pr.loc, to) && tryMove(pr.loc, to)) return;
          return;
        }
        tap(slotAt(p.x, p.y));
      },
      onDirection(d) {
        if (press) return; // a swipe while dragging cards is not a cursor move
        if (d === 'left') cursor = cursor === 0 ? 0 : cursor === 6 ? 5 : cursor - 1;
        if (d === 'right') cursor = cursor === 12 ? 12 : cursor === 5 ? 6 : cursor + 1;
        if (d === 'down' && cursor <= 5) cursor = 6 + [0, 1, 3, 4, 5, 6][cursor]!;
        if (d === 'up' && cursor >= 6) cursor = [0, 1, 1, 2, 3, 4, 5][cursor - 6]!;
      },
      onAction() {
        if (finished) { reset(); return; }
        tap(cursorLoc());
      },
      onKey(code) {
        if (code === 'KeyD') drawStock();
        if (code === 'KeyU' || code === 'KeyZ' || code === 'Backspace') undo();
        if (code === 'KeyN') reset();
        if (code === 'KeyA') { const c = cursorLoc(); if (c.kind === 'loc') { selected = null; autoMove(c.loc); } }
        if (code === 'Escape') selected = null;
      },
      update(dt) {
        if (started && !s.won) time += dt;
        if (canAutoFinish(s)) {
          autoTimer += dt;
          if (autoTimer > 0.09) { autoTimer = 0; if (autoFinishStep(s)) { game.sound.tone(600 + s.foundations.flat().length * 6, 40, 'triangle', 0.08); afterChange(); } }
        }
      },
      render(ctx) {
        drawButton(ctx, newBtn, palette.panel2);
        drawButton(ctx, undoBtn, history.length ? palette.panel2 : palette.panel);
        drawButton(ctx, { ...drawBtn, label: `Draw ${draw}` }, started ? palette.panel : palette.primary);
        text(ctx, tr('scoreN', { score: s.score }), W - PAD, 26, 20, palette.text, 'right', 700);
        text(ctx, tr('timeMoves', { t: Math.floor(time), n: s.moves }), W - PAD, 50, 15, palette.muted, 'right');

        // Stock
        if (s.stock.length) drawCard(ctx, { suit: 0, rank: 1, up: false }, colX(0), TOP);
        else emptySlot(ctx, colX(0), TOP, s.waste.length ? '↻' : '');
        // Waste fan
        const fan = wasteFan();
        fan.forEach((c, i) => {
          if (press?.dragging && press.loc?.pile === 'waste' && i === fan.length - 1) return;
          drawCard(ctx, c, colX(1) + i * 24, TOP, i === fan.length - 1 && isSelected({ pile: 'waste' }));
        });
        // Foundations
        for (let f = 0; f < 4; f++) {
          const pile = s.foundations[f]!, x = colX(3 + f);
          const dragged = press?.dragging && press.loc?.pile === 'foundation' && press.loc.index === f;
          const shown = dragged ? pile[pile.length - 2] : pile[pile.length - 1];
          if (shown) drawCard(ctx, shown, x, TOP, !dragged && isSelected({ pile: 'foundation', index: f }));
          else emptySlot(ctx, x, TOP, 'A');
        }
        // Tableau
        for (let i = 0; i < 7; i++) {
          const pile = s.tableau[i]!, ys = pileYs(i), x = colX(i);
          if (!pile.length) emptySlot(ctx, x, TAB_Y, 'K');
          const dragFrom = press?.dragging && press.loc?.pile === 'tableau' && press.loc.index === i ? (press.loc.card ?? pile.length - 1) : Infinity;
          pile.forEach((c, k) => { if (k < dragFrom) drawCard(ctx, c, x, ys[k]!, isSelected({ pile: 'tableau', index: i }, k)); });
        }
        // Keyboard cursor
        {
          const cx = cursor <= 1 ? colX(cursor) : cursor <= 5 ? colX(cursor + 1) : colX(cursor - 6);
          const cy = cursor <= 5 ? TOP : TAB_Y;
          ctx.strokeStyle = 'rgba(6,182,212,0.8)'; ctx.lineWidth = 3; roundRect(ctx, cx - 4, cy - 4, CW + 8, cursor <= 5 ? CH + 8 : 10, 10); ctx.stroke();
        }
        // Dragged cards follow the pointer
        if (press?.dragging && press.loc) {
          const cards = pickUp(s, press.loc) ?? [];
          cards.forEach((c, k) => drawCard(ctx, c, drag.x - drag.dx, drag.y - drag.dy + k * 34, true));
        }
        if (s.won) overlay(ctx, W, H, tr('solvedIn', { n: Math.floor(time) }), `${tr('scoreN', { score: finalScore(s, time) })} · ${tr('deal')}`);
        else if (!started) text(ctx, tr('help'), W / 2, H - 16, 15, palette.muted);
      },
    };
  },
});

