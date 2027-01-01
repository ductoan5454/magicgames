import { Game, createI18n, drawButton, hit, overlay, palette, roundRect, text, type Button, type Scene } from '@magic-games/game-engine';
import { N, createGame, findPath, freeCount, moveGem, type LinesState } from './logic';

const W = 600, H = 800, CELL = 62, BX = (W - N * CELL) / 2, BY = 150;
const t = createI18n({
  en: { next: 'Next', help: 'Tap a gem, then an empty cell. Line up 5 of a colour', noPath: 'No free path there', free: 'Free {n}' },
  vi: { next: 'Sắp ra', help: 'Chạm một viên ngọc rồi chạm ô trống. Xếp 5 viên cùng màu', noPath: 'Không có đường đi tới ô đó', free: 'Còn trống {n}' },
});
const GEMS = ['', '#EF4444', '#3B82F6', '#22C55E', '#FACC15', '#A855F7', '#06B6D4', '#F97316'];
const SHAPES = ['', '●', '◆', '▲', '★', '■', '✦', '⬟'];

function gem(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, c: number, alpha = 1) {
  ctx.globalAlpha = alpha;
  const g = ctx.createRadialGradient(cx - r * 0.35, cy - r * 0.4, r * 0.1, cx, cy, r);
  g.addColorStop(0, '#FFFFFF'); g.addColorStop(0.25, GEMS[c]!); g.addColorStop(1, 'rgba(0,0,0,0.55)');
  ctx.fillStyle = GEMS[c]!; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
  text(ctx, SHAPES[c]!, cx, cy + 1, r * 0.8, 'rgba(15,23,42,0.45)', 'center', 800);
  ctx.globalAlpha = 1;
}

new Game({
  id: 'gem-lines', title: 'Gem Lines', width: W, height: H,
  capabilities: { gamepad: true },
  createScene(game): Scene {
    let s: LinesState = createGame((Date.now() & 0xffffffff) >>> 0);
    let snapshot: string | null = null;
    let sel = -1, cursor = 40, started = false, ended = false, isBest = false, msg = '', msgT = 0;
    let anim: { path: number[]; color: number; t: number } | null = null;
    let sparkles: Array<{ i: number; c: number; t: number }> = [];
    let pending: (() => void) | null = null;
    const undoBtn: Button = { x: 40, y: H - 84, w: 160, h: 54, label: t('undo') };
    const newBtn: Button = { x: W - 200, y: H - 84, w: 160, h: 54, label: t('newGame') };
    const save = () => JSON.stringify({ board: s.board, next: s.next, score: s.score, moves: s.moves });
    const restart = () => { s = createGame((Date.now() & 0xffffffff) >>> 0); snapshot = null; sel = -1; ended = false; isBest = false; anim = null; sparkles = []; started = false; };
    const finish = () => { if (s.over && !ended) { ended = true; isBest = game.recordScore(s.score); game.sdk.gameOver(s.score); game.sound.tone(200, 500, 'sawtooth', 0.12, 80); } };
    const tapCell = (i: number) => {
      if (anim || ended) return;
      if (!started) { started = true; game.sdk.gameStart(); }
      if (s.board[i]) { sel = sel === i ? -1 : i; game.sound.tone(520, 40, 'sine', 0.06); return; }
      if (sel < 0) return;
      const path = findPath(s.board, sel, i);
      if (!path) { msg = t('noPath'); msgT = 1.6; game.sound.tone(150, 80, 'square', 0.05); return; }
      const before = save(), color = s.board[sel]!, from = sel;
      // animate first, then apply the move
      s.board[from] = 0;
      anim = { path, color, t: 0 };
      sel = -1;
      pending = () => {
        s.board[from] = color;
        snapshot = before;
        const r = moveGem(s, from, i)!;
        if (r.cleared) {
          s.lastCleared.forEach((c) => sparkles.push({ i: c, c: color, t: 0 }));
          game.sound.chord([523, 659, 784, 988].slice(0, Math.min(4, r.cleared - 2)), 110);
        } else {
          if (s.lastCleared.length) s.lastCleared.forEach((c) => sparkles.push({ i: c, c: 0, t: 0 }));
          game.sound.tone(330, 60, 'triangle', 0.07);
        }
        finish();
      };
    };
    const cellAt = (x: number, y: number) => {
      const cx = Math.floor((x - BX) / CELL), cy = Math.floor((y - BY) / CELL);
      return cx >= 0 && cy >= 0 && cx < N && cy < N ? cy * N + cx : -1;
    };
    return {
      onPointer(p) {
        if (p.kind !== 'up') return;
        if (ended) { restart(); return; }
        if (hit(undoBtn, p.x, p.y)) { if (snapshot && !anim) { Object.assign(s, JSON.parse(snapshot)); s.over = false; snapshot = null; sel = -1; } return; }
        if (hit(newBtn, p.x, p.y)) { restart(); return; }
        const i = cellAt(p.x, p.y);
        if (i >= 0) { cursor = i; tapCell(i); }
      },
      onDirection(d) {
        const x = cursor % N, y = Math.floor(cursor / N);
        if (d === 'left' && x > 0) cursor--; if (d === 'right' && x < N - 1) cursor++;
        if (d === 'up' && y > 0) cursor -= N; if (d === 'down' && y < N - 1) cursor += N;
      },
      onAction() { if (ended) { restart(); return; } tapCell(cursor); },
      onKey(code) { if (code === 'KeyU' || code === 'KeyZ') { if (snapshot && !anim) { Object.assign(s, JSON.parse(snapshot)); s.over = false; snapshot = null; sel = -1; } } if (code === 'KeyN') restart(); },
      update(dt) {
        if (msgT > 0) msgT -= dt;
        if (anim) { anim.t += dt * 22; if (anim.t >= anim.path.length - 1) { anim = null; const f = pending; pending = null; f?.(); } }
        sparkles = sparkles.filter((sp) => (sp.t += dt * 2.2) < 1);
      },
      render(ctx) {
        text(ctx, t('scoreN', { score: s.score }), 24, 40, 28, palette.text, 'left', 800);
        text(ctx, `${t('best')}: ${game.best}`, 24, 74, 16, palette.muted, 'left');
        text(ctx, t('free', { n: freeCount(s) }), 24, 104, 15, palette.muted, 'left');
        text(ctx, t('next'), W - 150, 40, 15, palette.muted, 'center', 700);
        ctx.fillStyle = palette.panel; roundRect(ctx, W - 240, 56, 180, 60, 14); ctx.fill();
        s.next.forEach((c, k) => gem(ctx, W - 210 + k * 60, 86, 20, c));
        ctx.fillStyle = '#10163A'; roundRect(ctx, BX - 6, BY - 6, N * CELL + 12, N * CELL + 12, 14); ctx.fill();
        for (let i = 0; i < N * N; i++) {
          const x = BX + (i % N) * CELL, y = BY + Math.floor(i / N) * CELL;
          ctx.fillStyle = (i + Math.floor(i / N)) % 2 ? '#1A2150' : '#1D2558'; roundRect(ctx, x + 2, y + 2, CELL - 4, CELL - 4, 8); ctx.fill();
          if (i === cursor && started) { ctx.strokeStyle = 'rgba(148,163,184,0.6)'; ctx.lineWidth = 2; roundRect(ctx, x + 3, y + 3, CELL - 6, CELL - 6, 8); ctx.stroke(); }
        }
        const now = performance.now() / 1000;
        s.board.forEach((c, i) => {
          if (!c) return;
          const bounce = i === sel ? Math.abs(Math.sin(now * 7)) * 8 : 0;
          gem(ctx, BX + (i % N) * CELL + CELL / 2, BY + Math.floor(i / N) * CELL + CELL / 2 - bounce, CELL * 0.38, c);
        });
        if (anim) {
          const k = Math.min(anim.path.length - 1, Math.floor(anim.t)), f = anim.t - k, a = anim.path[k]!, b = anim.path[Math.min(anim.path.length - 1, k + 1)]!;
          const ax = a % N, ay = Math.floor(a / N), bx = b % N, by = Math.floor(b / N);
          gem(ctx, BX + (ax + (bx - ax) * f) * CELL + CELL / 2, BY + (ay + (by - ay) * f) * CELL + CELL / 2, CELL * 0.38, anim.color);
        }
        sparkles.forEach((sp) => {
          const cx = BX + (sp.i % N) * CELL + CELL / 2, cy = BY + Math.floor(sp.i / N) * CELL + CELL / 2;
          ctx.globalAlpha = 1 - sp.t; ctx.strokeStyle = palette.warn; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.arc(cx, cy, CELL * (0.2 + sp.t * 0.5), 0, Math.PI * 2); ctx.stroke(); ctx.globalAlpha = 1;
        });
        drawButton(ctx, undoBtn, snapshot ? palette.panel2 : palette.panel);
        drawButton(ctx, newBtn, palette.primary);
        if (msgT > 0) text(ctx, msg, W / 2, BY + N * CELL + 24, 16, palette.warn);
        else if (!started) text(ctx, t('help'), W / 2, BY + N * CELL + 24, 15, palette.muted);
        if (ended) overlay(ctx, W, H, t('gameOver'), isBest ? t('newBest', { score: s.score }) : `${t('scoreN', { score: s.score })} · ${t('again')}`);
      },
    };
  },
});
