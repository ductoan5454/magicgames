import { Game, createI18n, overlay, text, type Scene } from '@magic-games/game-engine';
import { createBoard, place, unlockAt, type Board, type Cell } from './logic';

const W = 600, H = 800, CX = 300, CY = 372, S = 42, LAYER = 5;
const COLORS = ['#F43F5E', '#3B82F6', '#FACC15', '#22C55E', '#A855F7', '#F97316', '#06B6D4'];
const t = createI18n({
  en: { help: 'Pick a stack below, then tap an empty cell', cleared: 'Cleared {n}', next: 'New colour at {n}', combo: 'Combo x{n}!', full: 'The board is full' },
  vi: { help: 'Chọn một chồng ở dưới rồi chạm vào ô trống', cleared: 'Đã xóa {n}', next: 'Màu mới ở {n}', combo: 'Liên hoàn x{n}!', full: 'Bàn cờ đã đầy' },
});

const pos = (q: number, r: number) => ({ x: CX + S * Math.sqrt(3) * (q + r / 2), y: CY + S * 1.5 * r });
const trayPos = (i: number) => ({ x: 150 + i * 150, y: 720 });

function hexPath(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, squash = 1) {
  ctx.beginPath();
  for (let i = 0; i < 6; i++) { const a = Math.PI / 6 + (i * Math.PI) / 3; const px = x + s * Math.cos(a), py = y + s * Math.sin(a) * squash; if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py); }
  ctx.closePath();
}

function drawStack(ctx: CanvasRenderingContext2D, x: number, y: number, stack: number[], scale = 1, lift = 0) {
  const s = (S - 3) * scale, layer = LAYER * scale;
  stack.forEach((c, i) => {
    const yy = y - i * layer - lift;
    hexPath(ctx, x, yy + layer * 0.6, s, 0.62); ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fill();
    hexPath(ctx, x, yy, s, 0.62); ctx.fillStyle = COLORS[c]!; ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1.5; ctx.stroke();
  });
  if (stack.length > 1) text(ctx, String(stack.length), x, y - (stack.length - 1) * layer - lift + 1, 15 * scale, 'rgba(255,255,255,0.9)', 'center', 900);
}

new Game({
  id: 'hex-stack', title: 'Hex Stack', width: W, height: H,
  capabilities: { gamepad: false, keyboard: false },
  createScene(game): Scene {
    const seed = () => (Date.now() & 0x7fffffff) >>> 0;
    let b: Board = createBoard(seed());
    let sel = 0, started = false, isBest = false, time = 0;
    let bursts: Array<{ x: number; y: number; c: string; t: number }> = [];
    let banner: { text: string; t: number } | null = null;

    const cellUnder = (x: number, y: number): Cell | undefined => {
      // Nearest cell centre within the hexagon.
      let best: Cell | undefined, bd = 1e9;
      for (const c of b.cells) { const p = pos(c.q, c.r); const d = Math.hypot(x - p.x, y - p.y); if (d < bd) { bd = d; best = c; } }
      return bd < S * 0.95 ? best : undefined;
    };
    return {
      onPointer(p) {
        if (p.kind !== 'up') return;
        if (b.over) { b = createBoard(seed()); sel = 0; isBest = false; return; }
        for (let i = 0; i < 3; i++) { const q = trayPos(i); if (b.tray[i] && Math.hypot(p.x - q.x, p.y - q.y) < 60) { sel = i; game.sound.tone(500, 40, 'sine', 0.05); return; } }
        const c = cellUnder(p.x, p.y);
        if (!c || c.stack.length) return;
        if (!b.tray[sel]) sel = b.tray.findIndex((s) => s);
        if (sel < 0) return;
        if (!started) { started = true; game.sdk.gameStart(); }
        const colorsBefore = b.colors;
        const r = place(b, sel, c.q, c.r);
        if (!r.ok) return;
        game.sound.tone(300, 60, 'triangle', 0.06);
        if (r.moves.length) game.sound.tone(420, 90, 'sine', 0.06, 640);
        r.clears.forEach((cl, i) => { const q = pos(cl.cell.q, cl.cell.r); bursts.push({ x: q.x, y: q.y, c: COLORS[cl.color]!, t: 0.7 + i * 0.1 }); game.sound.chord([523 + i * 60, 659 + i * 60, 784 + i * 60], 160); });
        if (r.clears.length > 1) banner = { text: t('combo', { n: r.clears.length }), t: 1.2 };
        if (b.colors > colorsBefore) game.sound.chord([392, 523, 659, 784], 250);
        sel = b.tray.findIndex((s) => s); if (sel < 0) sel = 0;
        if (b.over) { isBest = game.recordScore(b.score); game.sdk.gameOver(b.score); game.sound.tone(220, 500, 'sawtooth', 0.1, 90); }
      },
      update(dt) {
        time += dt;
        for (const x of bursts) x.t -= dt;
        bursts = bursts.filter((x) => x.t > 0);
        if (banner && (banner.t -= dt) <= 0) banner = null;
      },
      render(ctx) {
        const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#1F2937'); g.addColorStop(1, '#111827'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
        text(ctx, t('scoreN', { score: b.score }), 24, 38, 26, '#F9FAFB', 'left', 900);
        text(ctx, `${t('best')} ${Math.max(game.best, b.score)}`, 24, 68, 15, '#9CA3AF', 'left', 700);
        text(ctx, t('cleared', { n: b.cleared }), W - 24, 38, 18, '#F9FAFB', 'right', 800);
        if (b.colors < 7) text(ctx, t('next', { n: unlockAt(b.colors) }), W - 24, 68, 14, '#9CA3AF', 'right', 600);
        for (let i = 0; i < b.colors; i++) { hexPath(ctx, W / 2 - (b.colors - 1) * 11 + i * 22, 56, 8); ctx.fillStyle = COLORS[i]!; ctx.fill(); }
        // Board: draw back rows first so stacks overlap correctly.
        const cells = [...b.cells].sort((a, c) => a.r - c.r || a.q - c.q);
        for (const c of cells) { const p = pos(c.q, c.r); hexPath(ctx, p.x, p.y, S - 2); ctx.fillStyle = '#374151'; ctx.fill(); ctx.strokeStyle = '#4B5563'; ctx.lineWidth = 2; ctx.stroke(); }
        for (const c of cells) if (c.stack.length) { const p = pos(c.q, c.r); drawStack(ctx, p.x, p.y, c.stack); }
        for (const x of bursts) {
          const k = 1 - x.t / 0.8;
          for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; ctx.globalAlpha = Math.max(0, x.t); ctx.fillStyle = x.c; hexPath(ctx, x.x + Math.cos(a) * k * 70, x.y + Math.sin(a) * k * 50 - k * 30, 7); ctx.fill(); }
          ctx.globalAlpha = 1;
        }
        // Tray.
        ctx.fillStyle = 'rgba(255,255,255,0.04)'; ctx.fillRect(0, 650, W, 150);
        for (let i = 0; i < 3; i++) {
          const s = b.tray[i]; if (!s) continue;
          const q = trayPos(i), on = i === sel;
          if (on) { hexPath(ctx, q.x, q.y + 8, 50, 0.62); ctx.strokeStyle = `rgba(250,204,21,${0.6 + 0.4 * Math.sin(time * 6)})`; ctx.lineWidth = 3; ctx.stroke(); }
          drawStack(ctx, q.x, q.y + 20, s, 0.85, on ? 10 : 0);
        }
        if (!started) text(ctx, t('help'), W / 2, 640, 15, '#D1D5DB', 'center', 600);
        if (banner) text(ctx, banner.text, W / 2, 110, 30, '#FACC15', 'center', 900);
        if (b.over) {
          overlay(ctx, W, H, t('full'), isBest ? t('newBest', { score: b.score }) : t('scoreN', { score: b.score }));
          text(ctx, t('again'), W / 2, H / 2 + 60, 15, '#CBD5E1');
        }
      },
    };
  },
});
