import { Game, createI18n, palette, text, overlay, roundRect, type Scene } from '@magic-games/game-engine';
import { canPlace, createGarden, place, shapeSize, type GardenState, type Piece } from './logic';

/** In-game text: this game's own lines; Score, Best, Level and the like come from the engine in every portal language. */
const tr = createI18n({
  en: {"streak": "Bloom streak ×{n}", "goal": "Fill a whole row or column to make it bloom", "help": "Drag a bed onto the plot · or tap one, then tap a spot", "full": "No room left · {score} points", "again2": "Tap to plant a new garden", "lines": "{n} lines! +{p}"},
  vi: {"streak": "Chuỗi nở hoa ×{n}", "goal": "Lấp kín cả hàng hoặc cột để hoa nở", "help": "Kéo luống hoa vào vườn · hoặc chạm luống rồi chạm vị trí", "full": "Hết chỗ trồng · {score} điểm", "again2": "Chạm để trồng khu vườn mới", "lines": "{n} hàng! +{p}"},
});


const W = 640, H = 920, N = 8, CELL = 66, X0 = (W - CELL * N) / 2, Y0 = 150;
const TRAY_Y = Y0 + CELL * N + 40, TRAY_H = 150, MINI = 30;
const BED = ['', '#F472B6', '#FB923C', '#FACC15', '#4ADE80', '#38BDF8', '#A78BFA'];

function drawBed(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, color: number, alpha = 1): void {
  ctx.globalAlpha = alpha;
  ctx.fillStyle = '#3F2A1D'; roundRect(ctx, x + 1, y + 1, size - 2, size - 2, size * 0.16); ctx.fill(); // soil edge
  ctx.fillStyle = BED[color]!; roundRect(ctx, x + 3, y + 3, size - 6, size - 6, size * 0.14); ctx.fill();
  // A small four-petal bloom marks every bed.
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  const cx = x + size / 2, cy = y + size / 2, pr = size * 0.11;
  for (const [dx, dy] of [[0, -1], [1, 0], [0, 1], [-1, 0]] as const) { ctx.beginPath(); ctx.arc(cx + dx * pr * 1.3, cy + dy * pr * 1.3, pr, 0, Math.PI * 2); ctx.fill(); }
  ctx.fillStyle = 'rgba(63,42,29,0.7)'; ctx.beginPath(); ctx.arc(cx, cy, pr * 0.8, 0, Math.PI * 2); ctx.fill();
  ctx.globalAlpha = 1;
}

new Game({
  id: 'block-garden', title: 'Block Garden', width: W, height: H,
  capabilities: { gamepad: false },
  singleTouch: true,
  createScene(game): Scene {
    let g: GardenState = createGarden(Date.now() & 0xffffffff);
    let started = false;
    let drag: { slot: number; x: number; y: number; touch: boolean } | null = null;
    let chosen = -1; // tray slot picked by tap or keyboard
    let ghost = { r: 3, c: 3 }; // keyboard placement position
    let blooms: Array<{ i: number; t: number }> = [];
    let popups: Array<{ x: number; y: number; text: string; t: number }> = [];

    const slotRect = (k: number) => ({ x: 20 + k * 200, y: TRAY_Y, w: 200, h: TRAY_H });
    const reset = () => { g = createGarden(Date.now() & 0xffffffff); started = false; drag = null; chosen = -1; blooms = []; };

    /** Board anchor (top-left cell) for a piece whose centre is at (x, y). */
    const anchorFor = (p: Piece, x: number, y: number) => {
      const { rows, cols } = shapeSize(p.shape);
      return { r: Math.round((y - Y0) / CELL - rows / 2), c: Math.round((x - X0) / CELL - cols / 2) };
    };
    const dragCenter = () => (drag ? { x: drag.x, y: drag.y - (drag.touch ? 90 : 0) } : null);

    const tryPlace = (slot: number, r: number, c: number): boolean => {
      const res = place(g, slot, r, c);
      if (!res) { game.sound.tone(180, 60, 'triangle', 0.06); return false; }
      if (!started) { started = true; game.sdk.gameStart(); }
      chosen = -1;
      res.cleared.forEach((i) => blooms.push({ i, t: 0 }));
      const lines = res.rows.length + res.cols.length;
      if (lines) {
        popups.push({ x: W / 2, y: Y0 - 20, text: lines > 1 ? tr('lines', { n: lines, p: res.gained }) : `+${res.gained}`, t: 0 });
        game.sound.chord(lines > 1 ? [523, 659, 784, 1046] : [523, 659, 784]);
      } else game.sound.tone(330, 50, 'triangle', 0.1);
      if (g.over) { game.recordScore(g.score); game.sdk.gameOver(g.score); game.sound.tone(160, 400, 'sawtooth', 0.12, 50); }
      return true;
    };

    const drawPiece = (ctx: CanvasRenderingContext2D, p: Piece, cx: number, cy: number, size: number, alpha = 1) => {
      const { rows, cols } = shapeSize(p.shape);
      const x0 = cx - (cols * size) / 2, y0 = cy - (rows * size) / 2;
      p.shape.forEach(([r, c]) => drawBed(ctx, x0 + c * size, y0 + r * size, size, p.color, alpha));
    };

    return {
      onPointer(p) {
        // A finger the system took away sends no 'up'; finish an open drag on the 'release' that always follows.
        if (p.kind === 'release') { if (drag) this.onPointer!({ ...p, kind: 'up' }); return; }
        if (g.over) { if (p.kind === 'up') reset(); return; }
        if (p.kind === 'down') {
          const k = [0, 1, 2].find((i) => { const r = slotRect(i); return p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h; });
          if (k !== undefined && g.tray[k]) drag = { slot: k, x: p.x, y: p.y, touch: p.pointerType !== 'mouse' };
          return;
        }
        if (p.kind === 'move') { if (drag) { drag.x = p.x; drag.y = p.y; } return; }
        if (p.kind !== 'up') return;
        if (drag) {
          const d = drag, piece = g.tray[d.slot]!, c = dragCenter()!;
          drag = null;
          const r = slotRect(d.slot);
          if (p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h) { chosen = chosen === d.slot ? -1 : d.slot; return; } // a tap selects
          const a = anchorFor(piece, c.x, c.y);
          tryPlace(d.slot, a.r, a.c);
          return;
        }
        if (chosen >= 0 && g.tray[chosen]) {
          const a = anchorFor(g.tray[chosen]!, p.x, p.y);
          tryPlace(chosen, a.r, a.c);
        }
      },
      onDirection(d) {
        if (drag) return;
        if (d === 'left') ghost.c = Math.max(-2, ghost.c - 1);
        if (d === 'right') ghost.c = Math.min(N - 1, ghost.c + 1);
        if (d === 'up') ghost.r = Math.max(-2, ghost.r - 1);
        if (d === 'down') ghost.r = Math.min(N - 1, ghost.r + 1);
      },
      onAction() {
        if (g.over) { reset(); return; }
        if (chosen < 0 || !g.tray[chosen]) { chosen = g.tray.findIndex(Boolean); return; }
        tryPlace(chosen, ghost.r, ghost.c);
      },
      onKey(code) {
        const k = ['Digit1', 'Digit2', 'Digit3'].indexOf(code);
        if (k >= 0 && g.tray[k]) chosen = k;
        if (code === 'Tab') { const order = [1, 2, 3].map((d) => (chosen + d + 3) % 3).filter((i) => g.tray[i]); if (order.length) chosen = order[0]!; }
        if (code === 'Escape') chosen = -1;
      },
      update(dt) {
        blooms = blooms.filter((b) => (b.t += dt) < 0.45);
        popups = popups.filter((q) => (q.t += dt) < 1.1);
      },
      render(ctx) {
        text(ctx, tr('scoreN', { score: g.score }), X0, 40, 26, palette.text, 'left', 800);
        text(ctx, `${tr('best')} ${Math.max(game.best, g.score)}`, W - X0, 40, 18, palette.muted, 'right');
        if (g.streak > 1) text(ctx, tr('streak', { n: g.streak }), W - X0, 72, 18, palette.warn, 'right', 700);
        text(ctx, tr('goal'), X0, 72, 15, palette.muted, 'left');

        ctx.fillStyle = '#14361F'; roundRect(ctx, X0 - 10, Y0 - 10, CELL * N + 20, CELL * N + 20, 16); ctx.fill();
        for (let i = 0; i < N * N; i++) {
          const x = X0 + (i % N) * CELL, y = Y0 + Math.floor(i / N) * CELL;
          if (g.grid[i]) drawBed(ctx, x, y, CELL, g.grid[i]!);
          else { ctx.fillStyle = (Math.floor(i / N) + i) % 2 ? '#1C4A2A' : '#1A4427'; roundRect(ctx, x + 2, y + 2, CELL - 4, CELL - 4, 8); ctx.fill(); }
        }
        // Ghost preview: where the dragged or chosen piece would land, and which lines would bloom.
        const active = drag ? g.tray[drag.slot] : chosen >= 0 ? g.tray[chosen] : null;
        if (active && !g.over) {
          const c = dragCenter();
          const a = c ? anchorFor(active, c.x, c.y) : ghost;
          const ok = canPlace(g, active.shape, a.r, a.c);
          if (ok) {
            const filled = new Set(active.shape.map(([dr, dc]) => (a.r + dr) * N + a.c + dc));
            const full = (idx: (k: number) => number) => [...Array(N)].every((_, k) => g.grid[idx(k)] || filled.has(idx(k)));
            for (let i = 0; i < N; i++) {
              if (full((k) => i * N + k)) { ctx.fillStyle = 'rgba(250,204,21,0.18)'; ctx.fillRect(X0, Y0 + i * CELL, CELL * N, CELL); }
              if (full((k) => k * N + i)) { ctx.fillStyle = 'rgba(250,204,21,0.18)'; ctx.fillRect(X0 + i * CELL, Y0, CELL, CELL * N); }
            }
          }
          if (ok || !drag) active.shape.forEach(([dr, dc]) => {
            const rr = a.r + dr, cc = a.c + dc;
            if (rr < 0 || cc < 0 || rr >= N || cc >= N) return;
            if (ok) drawBed(ctx, X0 + cc * CELL, Y0 + rr * CELL, CELL, active.color, 0.4);
            else { ctx.strokeStyle = 'rgba(239,68,68,0.7)'; ctx.lineWidth = 2; roundRect(ctx, X0 + cc * CELL + 4, Y0 + rr * CELL + 4, CELL - 8, CELL - 8, 8); ctx.stroke(); }
          });
        }
        blooms.forEach((b) => {
          const x = X0 + (b.i % N) * CELL + CELL / 2, y = Y0 + Math.floor(b.i / N) * CELL + CELL / 2, k = b.t / 0.45;
          ctx.fillStyle = `rgba(254,240,138,${1 - k})`; ctx.beginPath(); ctx.arc(x, y, CELL * (0.2 + k * 0.5), 0, Math.PI * 2); ctx.fill();
        });

        for (let k = 0; k < 3; k++) {
          const r = slotRect(k), p = g.tray[k];
          ctx.fillStyle = k === chosen ? 'rgba(124,58,237,0.35)' : palette.panel; roundRect(ctx, r.x + 6, r.y, r.w - 12, r.h, 14); ctx.fill();
          if (!p || drag?.slot === k) continue;
          const fits = !g.over && [...Array(N * N)].some((_, i) => canPlace(g, p.shape, Math.floor(i / N), i % N));
          drawPiece(ctx, p, r.x + r.w / 2, r.y + r.h / 2, MINI, fits ? 1 : 0.35);
        }
        if (drag && g.tray[drag.slot]) { const c = dragCenter()!; drawPiece(ctx, g.tray[drag.slot]!, c.x, c.y, CELL * 0.92, 0.95); }
        popups.forEach((q) => text(ctx, q.text, q.x, q.y - q.t * 30, 24, `rgba(254,240,138,${Math.max(0, 1 - q.t)})`, 'center', 800));
        if (!started) text(ctx, tr('help'), W / 2, H - 16, 15, palette.muted);
        if (g.over) overlay(ctx, W, H, tr('full', { score: g.score }), tr('again2'));
      },
    };
  },
});
