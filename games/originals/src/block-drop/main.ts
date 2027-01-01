import { Game, createI18n, hit, overlay, palette, roundRect, text, type Button, type Direction, type Scene } from '@magic-games/game-engine';
import { COLS, ROWS, cells, createGame, ghostY, gravity, hardDrop, holdPiece, move, rotate, shapeCells, softDrop, step, type DropState } from './logic';

const W = 600, H = 800, CELL = 34, BX = 24, BY = 92;
const t = createI18n({
  en: { next: 'Next', hold: 'Hold', lines: 'Lines', help: '← → move · ↑ rotate · Space drop · C hold', helpTouch: 'Swipe or use the buttons below', combo: 'Combo ×{n}', clear: ['', 'Row clear', '2 rows!', '3 rows!'].join('|') },
  vi: { next: 'Tiếp theo', hold: 'Giữ', lines: 'Hàng', help: '← → di chuyển · ↑ xoay · Space thả · C giữ', helpTouch: 'Vuốt hoặc dùng các nút bên dưới', combo: 'Combo ×{n}', clear: ['', '1 hàng', '2 hàng', '3 hàng!'].join('|') },
});
// Gem colours, one per shape.
const GEMS = ['#22D3EE', '#FACC15', '#C084FC', '#4ADE80', '#F87171', '#60A5FA', '#FB923C'];

function gem(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, c: string, alpha = 1) {
  ctx.globalAlpha = alpha;
  ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x + s / 2, y + s / 2, s * 0.47, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.2)'; ctx.beginPath(); ctx.arc(x + s / 2, y + s / 2, s * 0.47, 0.35, 2.8); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.28)'; ctx.beginPath(); for (let i = 0; i < 6; i++) ctx.lineTo(x + s / 2 + Math.cos(i * Math.PI / 3) * s * 0.27, y + s / 2 + Math.sin(i * Math.PI / 3) * s * 0.27); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.beginPath(); ctx.arc(x + s * 0.34, y + s * 0.3, s * 0.08, 0, 7); ctx.fill();
  ctx.globalAlpha = 1;
}

new Game({
  id: 'block-drop', title: 'Block Drop', width: W, height: H,
  capabilities: { gamepad: true },
  createScene(game): Scene {
    let s: DropState = createGame((Date.now() & 0xffffffff) >>> 0);
    let started = false, ended = false, isBest = false, fall = 0, lockDelay = 0, flash = 0, flashText = '';
    let pointerDown = false, heldBtn: string | null = null, heldBy = -1, repeat = 0;
    const bw = (W - 48 - 5 * 8) / 6;
    const btns: Array<Button & { id: string }> = ['left', 'rot', 'right', 'soft', 'drop', 'hold'].map((id, i) => ({
      id, x: 24 + i * (bw + 8), y: BY + ROWS * CELL + 16, w: bw, h: 70,
      label: { left: '◀', rot: '⟳', right: '▶', soft: '▼', drop: '⤓', hold: t('hold') }[id]!,
    }));
    const begin = () => { if (!started) { started = true; game.sdk.gameStart(); } };
    const after = (cleared: number) => {
      if (cleared) {
        flash = 1; flashText = t('clear').split('|')[cleared] ?? '';
        if (s.combo > 0) flashText += '  ' + t('combo', { n: s.combo });
        game.sound.chord(cleared >= 3 ? [523, 659, 784, 1046] : [440 + cleared * 60, 660 + cleared * 60], 120);
      } else game.sound.tone(140, 50, 'triangle', 0.08);
      if (s.over && !ended) {
        ended = true; isBest = game.recordScore(s.score); game.sdk.gameOver(s.score);
        game.sound.tone(220, 500, 'sawtooth', 0.14, 60);
      }
    };
    const act = (id: string) => {
      if (ended) return;
      begin();
      if (id === 'left') { if (move(s, -1)) { lockDelay = 0; game.sound.tone(300, 20, 'sine', 0.04); } }
      if (id === 'right') { if (move(s, 1)) { lockDelay = 0; game.sound.tone(300, 20, 'sine', 0.04); } }
      if (id === 'rot') { if (rotate(s, 1)) { lockDelay = 0; game.sound.tone(520, 30, 'sine', 0.05); } }
      if (id === 'ccw') { if (rotate(s, -1)) { lockDelay = 0; game.sound.tone(480, 30, 'sine', 0.05); } }
      if (id === 'soft') { if (softDrop(s)) fall = 0; }
      if (id === 'drop') { after(hardDrop(s)); fall = 0; lockDelay = 0; }
      if (id === 'hold') { if (holdPiece(s)) { fall = 0; game.sound.tone(660, 40, 'triangle', 0.06); } }
    };
    const restart = () => { s = createGame((Date.now() & 0xffffffff) >>> 0); ended = false; isBest = false; started = true; fall = 0; game.sdk.gameStart(); };
    const drawMini = (k: number | null, x: number, y: number, label: string, dim = false) => {
      ctx0(label, x, y);
      if (k === null) return;
      const cs = shapeCells(k), minX = Math.min(...cs.map((c) => c[0])), maxX = Math.max(...cs.map((c) => c[0])), minY = Math.min(...cs.map((c) => c[1])), maxY = Math.max(...cs.map((c) => c[1]));
      const sz = 22, ox = x + (100 - (maxX - minX + 1) * sz) / 2, oy = y + 18 + (56 - (maxY - minY + 1) * sz) / 2;
      cs.forEach(([cx, cy]) => gem(game.ctx, ox + (cx - minX) * sz, oy + (cy - minY) * sz, sz, GEMS[k]!, dim ? 0.4 : 1));
    };
    const ctx0 = (label: string, x: number, y: number) => {
      const ctx = game.ctx;
      ctx.fillStyle = palette.panel; roundRect(ctx, x, y, 100, 82, 12); ctx.fill();
      text(ctx, label, x + 50, y + 12, 13, palette.muted, 'center', 700);
    };
    return {
      onPointer(p) {
        if (p.kind === 'down') {
          pointerDown = true;
          if (ended) { restart(); return; }
          const b = btns.find((b) => hit(b, p.x, p.y));
          if (b) { act(b.id); heldBtn = b.id; heldBy = p.pointerId ?? 0; repeat = -0.2; }
        }
        if (p.kind === 'release') { pointerDown = game.touching > 0; if (heldBy === (p.pointerId ?? 0)) heldBtn = null; }
        if (p.kind === 'up' && !heldBtn && p.y < BY + ROWS * CELL && !ended) {
          // a tap on the board rotates (swipes are handled in onDirection)
        }
      },
      onDirection(d: Direction) {
        if (ended) return;
        if (pointerDown) {
          // swipe on the board
          if (heldBtn) return;
          if (d === 'left') act('left'); else if (d === 'right') act('right'); else if (d === 'down') act('drop'); else act('hold');
          return;
        }
        if (d === 'left') act('left'); else if (d === 'right') act('right'); else if (d === 'down') act('soft'); else act('rot');
      },
      onAction() { if (ended) { restart(); return; } act('drop'); },
      onKey(code) {
        if (code === 'KeyX') act('rot');
        if (code === 'KeyZ' || code === 'ControlLeft') act('ccw');
        if (code === 'KeyC' || code === 'ShiftLeft' || code === 'ShiftRight') act('hold');
      },
      update(dt) {
        if (flash > 0) flash = Math.max(0, flash - dt * 1.2);
        if (heldBtn && ['left', 'right', 'soft'].includes(heldBtn)) {
          repeat += dt;
          while (repeat > 0.06) { repeat -= 0.06; act(heldBtn); }
        }
        if (!started || ended) return;
        fall += dt;
        const g = gravity(s.level);
        const grounded = ghostY(s) === s.cur.y;
        if (grounded) {
          lockDelay += dt;
          if (lockDelay > 0.5) { lockDelay = 0; fall = 0; const before = s.lines; step(s); after(s.lines - before); }
        } else {
          while (fall >= g) { fall -= g; if (ghostY(s) === s.cur.y) break; step(s); }
        }
      },
      render(ctx) {
        text(ctx, t('scoreN', { score: s.score }), BX, 34, 26, palette.text, 'left', 800);
        text(ctx, `${t('best')}: ${game.best}`, BX, 66, 15, palette.muted, 'left');
        text(ctx, t('level', { n: s.level }), W - 24, 34, 20, palette.warn, 'right', 800);
        text(ctx, `${t('lines')}: ${s.lines}`, W - 24, 64, 15, palette.muted, 'right');
        // board
        ctx.fillStyle = '#0E1430'; roundRect(ctx, BX - 4, BY - 4, COLS * CELL + 8, ROWS * CELL + 8, 10); ctx.fill();
        ctx.strokeStyle = 'rgba(148,163,184,0.08)'; ctx.lineWidth = 1;
        for (let x = 1; x < COLS; x++) { ctx.beginPath(); ctx.moveTo(BX + x * CELL, BY); ctx.lineTo(BX + x * CELL, BY + ROWS * CELL); ctx.stroke(); }
        for (let y = 1; y < ROWS; y++) { ctx.beginPath(); ctx.moveTo(BX, BY + y * CELL); ctx.lineTo(BX + COLS * CELL, BY + y * CELL); ctx.stroke(); }
        s.board.forEach((v, i) => { if (v) gem(ctx, BX + (i % COLS) * CELL, BY + Math.floor(i / COLS) * CELL, CELL, GEMS[v - 1]!); });
        if (!s.over) {
          // Landing beam: soft light from each column of the piece down to where it will rest.
          const drop = ghostY(s) - s.cur.y, low = new Map<number, number>();
          cells(s.cur).forEach(([x, y]) => low.set(x, Math.max(low.get(x) ?? -9, y)));
          low.forEach((y, x) => {
            const y0 = BY + Math.max(0, y + 1) * CELL, y1 = BY + (y + drop + 1) * CELL;
            if (y1 <= y0) return;
            const g = ctx.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, 'rgba(255,255,255,0.02)'); g.addColorStop(1, 'rgba(255,255,255,0.2)');
            ctx.fillStyle = g; ctx.fillRect(BX + x * CELL + 3, y0, CELL - 6, y1 - y0);
            ctx.fillStyle = GEMS[s.cur.k]!; ctx.fillRect(BX + x * CELL + 3, y1 - 3, CELL - 6, 3);
          });
          cells(s.cur).forEach(([x, y]) => { if (y >= 0) gem(ctx, BX + x * CELL, BY + y * CELL, CELL, GEMS[s.cur.k]!); });
        }
        // side panel
        const SX = BX + COLS * CELL + 22;
        drawMini(s.hold, SX, BY, t('hold'), !s.canHold);
        ctx0(t('next'), SX + 110, BY);
        const nk = s.queue[0]!; { const cs = shapeCells(nk), minX = Math.min(...cs.map((c) => c[0])), maxX = Math.max(...cs.map((c) => c[0])), minY = Math.min(...cs.map((c) => c[1])), maxY = Math.max(...cs.map((c) => c[1])); const sz = 22; cs.forEach(([cx, cy]) => gem(ctx, SX + 110 + (100 - (maxX - minX + 1) * sz) / 2 + (cx - minX) * sz, BY + 18 + (56 - (maxY - minY + 1) * sz) / 2 + (cy - minY) * sz, sz, GEMS[nk]!)); }
        for (let i = 1; i < 4; i++) {
          const k = s.queue[i]!, cs = shapeCells(k), sz = 14;
          const minX = Math.min(...cs.map((c) => c[0])), minY = Math.min(...cs.map((c) => c[1]));
          cs.forEach(([cx, cy]) => gem(ctx, SX + 140 + (cx - minX) * sz, BY + 100 + (i - 1) * 50 + (cy - minY) * sz, sz, GEMS[k]!, 0.8));
        }
        if (flash > 0 && flashText) { ctx.globalAlpha = Math.min(1, flash * 2); text(ctx, flashText, BX + COLS * CELL / 2, BY + 200, 30, palette.warn, 'center', 900); ctx.globalAlpha = 1; }
        if (!started) {
          ctx.fillStyle = 'rgba(11,16,32,0.75)'; roundRect(ctx, BX + 10, BY + 230, COLS * CELL - 20, 130, 12); ctx.fill();
          text(ctx, t('start'), BX + COLS * CELL / 2, BY + 262, 15, palette.text, 'center', 700);
          text(ctx, t('helpTouch'), BX + COLS * CELL / 2, BY + 300, 14, palette.muted);
          text(ctx, t('help'), BX + COLS * CELL / 2, BY + 330, 13, palette.muted);
        }
        btns.forEach((b) => {
          ctx.fillStyle = heldBtn === b.id ? palette.primary : palette.panel2; roundRect(ctx, b.x, b.y, b.w, b.h, 14); ctx.fill();
          text(ctx, b.label, b.x + b.w / 2, b.y + b.h / 2 + 1, b.id === 'hold' ? 17 : 28, palette.text, 'center', 800);
        });
        if (ended) overlay(ctx, W, H, t('gameOver'), isBest ? t('newBest', { score: s.score }) : `${t('scoreN', { score: s.score })} · ${t('again')}`);
      },
    };
  },
});
