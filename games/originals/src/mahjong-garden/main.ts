import { Game, createI18n, drawButton, hit, overlay, roundRect, text, type Scene } from '@magic-games/game-engine';
import { LAYOUTS, alive, cleared, deal, findPair, free, remove, reshuffle, undo, type Board, type Tile } from './logic';

const W = 600, H = 860;
const t = createI18n({
  en: { left: '{n} tiles', next: 'Tap for the next garden', cleared: 'Garden cleared!', stuck: 'No pairs left. Shuffle!', time: '{t}', meadow: 'Meadow', bridge: 'Bridge', lotus: 'Lotus', fortress: 'Fortress', stairs: 'Stairs', tip: 'Match two free tiles with the same picture' },
  vi: { left: 'Còn {n} quân', next: 'Chạm để sang khu vườn tiếp theo', cleared: 'Dọn sạch khu vườn!', stuck: 'Hết cặp để ghép. Hãy xáo trộn!', time: '{t}', meadow: 'Đồng Cỏ', bridge: 'Cây Cầu', lotus: 'Hoa Sen', fortress: 'Pháo Đài', stairs: 'Bậc Thang', tip: 'Ghép hai quân trống cạnh có cùng hình' },
});

const ORDER = [0, 1, 3, 2, 4];
const TW = 52, TH = 66, LIFT = 7;
const SUIT = ['#DC2626', '#16A34A', '#2563EB'];

function pip(ctx: CanvasRenderingContext2D, n: number, cx: number, cy: number, color: string, kind: 'dot' | 'bar') {
  const cols = n <= 3 ? 1 : n <= 6 ? 2 : 3, rows = Math.ceil(n / cols);
  for (let i = 0; i < n; i++) {
    const c = i % cols, r = Math.floor(i / cols);
    const x = cx + (c - (cols - 1) / 2) * 13, y = cy + (r - (rows - 1) / 2) * (kind === 'bar' ? 17 : 14);
    ctx.fillStyle = i === 0 && n === 1 ? '#F59E0B' : color;
    if (kind === 'dot') { ctx.beginPath(); ctx.arc(x, y, n === 1 ? 11 : 5, 0, 7); ctx.fill(); }
    else { roundRect(ctx, x - 3.5, y - 7, 7, 14, 3); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.fillRect(x - 3.5, y - 1, 7, 2); }
  }
}

function symbol(ctx: CanvasRenderingContext2D, k: number, x: number, y: number) {
  ctx.save(); ctx.translate(x, y);
  const P = (fn: () => void, c: string) => { ctx.fillStyle = c; ctx.beginPath(); fn(); ctx.fill(); };
  switch (k) {
    case 0: P(() => ctx.arc(0, 0, 10, 0, 7), '#F59E0B'); for (let i = 0; i < 8; i++) { ctx.save(); ctx.rotate((i * Math.PI) / 4); ctx.fillRect(13, -2, 6, 4); ctx.restore(); } break; // sun
    case 1: P(() => ctx.arc(0, 0, 14, 0, 7), '#6366F1'); P(() => ctx.arc(6, -4, 12, 0, 7), '#FFFBEB'); break; // moon
    case 2: P(() => { ctx.arc(-7, 2, 8, 0, 7); ctx.arc(3, -3, 10, 0, 7); ctx.arc(10, 4, 7, 0, 7); }, '#0EA5E9'); break; // cloud
    case 3: P(() => { ctx.ellipse(0, 0, 8, 16, 0.6, 0, 7); }, '#16A34A'); ctx.strokeStyle = '#14532D'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-8, 12); ctx.lineTo(8, -12); ctx.stroke(); break; // leaf
    case 4: P(() => { ctx.ellipse(-2, 0, 13, 8, 0, 0, 7); ctx.moveTo(10, 0); ctx.lineTo(18, -8); ctx.lineTo(18, 8); }, '#F97316'); P(() => ctx.arc(-8, -2, 2, 0, 7), '#1F2937'); break; // fish
    case 5: P(() => roundRect(ctx, -10, -13, 20, 26, 8), '#DC2626'); ctx.fillStyle = '#FDE68A'; ctx.fillRect(-10, -2, 20, 4); ctx.fillStyle = '#1F2937'; ctx.fillRect(-4, -18, 8, 5); ctx.fillRect(-4, 13, 8, 5); break; // lantern
    case 6: P(() => { ctx.moveTo(0, 12); ctx.arc(0, 12, 22, -Math.PI * 0.8, -Math.PI * 0.2); }, '#DB2777'); ctx.strokeStyle = '#FCE7F3'; ctx.lineWidth = 1.5; for (let i = 0; i < 5; i++) { const a = -Math.PI * 0.8 + (i * Math.PI * 0.6) / 4; ctx.beginPath(); ctx.moveTo(0, 12); ctx.lineTo(Math.cos(a) * 22, 12 + Math.sin(a) * 22); ctx.stroke(); } break; // fan
    case 7: P(() => { ctx.moveTo(0, -14); ctx.lineTo(12, -3); ctx.lineTo(0, 14); ctx.lineTo(-12, -3); }, '#0891B2'); P(() => { ctx.moveTo(0, -14); ctx.lineTo(5, -3); ctx.lineTo(-5, -3); }, '#A5F3FC'); break; // gem
    default: for (let i = 0; i < 5; i++) { ctx.save(); ctx.rotate((i * Math.PI * 2) / 5); P(() => ctx.ellipse(0, -8, 5, 8, 0, 0, 7), '#EC4899'); ctx.restore(); } P(() => ctx.arc(0, 0, 4, 0, 7), '#FDE047'); // blossom
  }
  ctx.restore();
}

function face(ctx: CanvasRenderingContext2D, f: number, x: number, y: number) {
  const cx = x + TW / 2, cy = y + TH / 2;
  if (f < 9) pip(ctx, f + 1, cx, cy, SUIT[0]!, 'dot');
  else if (f < 18) pip(ctx, f - 8, cx, cy, SUIT[1]!, 'bar');
  else if (f < 27) {
    text(ctx, String(f - 17), cx, cy + 8, 28, SUIT[2]!, 'center', 900);
    ctx.fillStyle = '#F59E0B'; ctx.beginPath(); ctx.arc(cx + 14, cy - 18, 4, 0, 7); ctx.fill();
  } else symbol(ctx, f - 27, cx, cy);
}

new Game({
  id: 'mahjong-garden', title: 'Mahjong Garden', width: W, height: H,
  capabilities: { gamepad: false, keyboard: false },
  createScene(game): Scene {
    let level = game.getData<number>('level') ?? 1;
    const layoutOf = (n: number) => LAYOUTS[ORDER[(n - 1) % ORDER.length]!]!;
    let b: Board = deal(layoutOf(level), level * 7919 + 13);
    let sel: Tile | null = null, hint: [Tile, Tile] | null = null, hintT = 0, time = 0, started = false, won = false, pairs = 0, isBest = false;
    let shake: { id: number; t: number } | null = null;
    let fx: Array<{ x: number; y: number; t: number }> = [];

    const geom = () => {
      const ps = b.tiles; const minX = Math.min(...ps.map((p) => p.x)), maxX = Math.max(...ps.map((p) => p.x)) + 2, minY = Math.min(...ps.map((p) => p.y)), maxY = Math.max(...ps.map((p) => p.y)) + 2;
      const w = ((maxX - minX) / 2) * TW + 8, h = ((maxY - minY) / 2) * TH + 8;
      const sc = Math.min(570 / w, 610 / h, 1.4);
      return { sc, ox: (W - w * sc) / 2 - (minX / 2) * TW * sc + 6 * sc, oy: 120 + (620 - h * sc) / 2 - (minY / 2) * TH * sc + 6 * sc };
    };
    /** Tile corner in board space (before scaling). */
    const at = (tl: Tile) => ({ x: (tl.x / 2) * TW - tl.z * LIFT, y: (tl.y / 2) * TH - tl.z * LIFT });
    const order = () => [...b.tiles].sort((a, c) => a.z - c.z || a.y - c.y || a.x - c.x);

    const btns = {
      hint: { x: 20, y: H - 84, w: 130, h: 56, label: t('hint') },
      undo: { x: 165, y: H - 84, w: 130, h: 56, label: t('undo') },
      shuffle: { x: 310, y: H - 84, w: 130, h: 56, label: t('shuffle') },
      fresh: { x: 455, y: H - 84, w: 125, h: 56, label: t('newGame') },
    };
    const newDeal = (seed = level * 7919 + 13 + Math.floor(Math.random() * 1000)) => { b = deal(layoutOf(level), seed); sel = null; hint = null; time = 0; won = false; pairs = 0; isBest = false; };

    return {
      onPointer(p) {
        if (p.kind !== 'up') return;
        if (won) { level++; game.setData('level', level); newDeal(level * 7919 + 13); return; }
        if (hit(btns.hint, p.x, p.y)) { hint = findPair(b); hintT = 1.6; if (hint) b.hints++; return; }
        if (hit(btns.undo, p.x, p.y)) { if (undo(b)) { pairs = Math.max(0, pairs - 1); game.sound.tone(330, 60, 'sine', 0.05); } sel = null; return; }
        if (hit(btns.shuffle, p.x, p.y)) { reshuffle(b, Date.now() & 0xffff); sel = null; game.sound.chord([392, 523], 120); return; }
        if (hit(btns.fresh, p.x, p.y)) { newDeal(); return; }
        const list = order().reverse(), gm = geom(), bx = (p.x - gm.ox) / gm.sc, by = (p.y - gm.oy) / gm.sc;
        const tl = list.find((o) => { if (o.gone) return false; const a = at(o); return bx >= a.x && bx <= a.x + TW && by >= a.y && by <= a.y + TH; });
        if (!tl) { sel = null; return; }
        if (!started) { started = true; game.sdk.gameStart(); }
        if (!free(b, tl)) { shake = { id: tl.id, t: 0.25 }; game.sound.tone(120, 80, 'square', 0.04); return; }
        if (!sel || sel === tl) { sel = sel === tl ? null : tl; game.sound.tone(660, 40, 'triangle', 0.05); return; }
        if (remove(b, sel, tl)) {
          for (const o of [sel, tl]) { const a = at(o); fx.push({ x: a.x + TW / 2, y: a.y + TH / 2, t: 0.4 }); }
          pairs++; sel = null; hint = null; game.sound.chord([784, 1047], 110);
          if (cleared(b)) {
            won = true; const s = pairs * 10 + Math.max(0, 600 - Math.floor(time)) + level * 20 - b.shuffles * 30;
            isBest = game.recordScore(s); game.sdk.gameOver(s); game.sound.chord([523, 659, 784, 1047], 500);
          }
        } else { sel = tl; game.sound.tone(660, 40, 'triangle', 0.05); }
      },
      update(dt) {
        if (started && !won) time += dt;
        hintT = Math.max(0, hintT - dt); if (hintT === 0) hint = null;
        if (shake && (shake.t -= dt) <= 0) shake = null;
        fx = fx.filter((f) => (f.t -= dt) > 0);
      },
      render(ctx) {
        const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#14532D'); g.addColorStop(1, '#052E16'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = 'rgba(255,255,255,0.04)'; for (let i = 0; i < 14; i++) { ctx.beginPath(); ctx.arc((i * 173) % W, 120 + ((i * 311) % 640), 30 + (i % 4) * 14, 0, 7); ctx.fill(); }
        const lay = layoutOf(level);
        text(ctx, `${t('level', { n: level })} · ${t(lay.id)}`, 20, 42, 20, '#DCFCE7', 'left', 800);
        text(ctx, t('left', { n: alive(b).length }), W - 20, 42, 17, '#BBF7D0', 'right', 700);
        const m = Math.floor(time / 60), s = String(Math.floor(time % 60)).padStart(2, '0');
        text(ctx, `${m}:${s}`, W / 2, 80, 22, '#F0FDF4', 'center', 800);
        const free0 = new Set(alive(b).filter((o) => free(b, o)).map((o) => o.id));
        const gm = geom(); ctx.save(); ctx.translate(gm.ox, gm.oy); ctx.scale(gm.sc, gm.sc);
        for (const tl of order()) {
          if (tl.gone) continue;
          const a = at(tl); let x = a.x; const y = a.y;
          if (shake?.id === tl.id) x += Math.sin(shake.t * 80) * 4;
          // Tile body with a side and bottom edge for depth.
          ctx.fillStyle = 'rgba(0,0,0,0.3)'; roundRect(ctx, x + 4, y + 5, TW, TH, 8); ctx.fill();
          ctx.fillStyle = '#A16207'; roundRect(ctx, x + 2, y + 3, TW, TH, 8); ctx.fill();
          const isSel = sel === tl, isHint = hint && (hint[0] === tl || hint[1] === tl);
          ctx.fillStyle = isSel ? '#FEF08A' : isHint && Math.floor(hintT * 6) % 2 ? '#BBF7D0' : '#FFFBEB'; roundRect(ctx, x, y, TW - 1, TH - 1, 8); ctx.fill();
          ctx.strokeStyle = isSel ? '#CA8A04' : 'rgba(120,53,15,0.35)'; ctx.lineWidth = isSel ? 3 : 1.5; roundRect(ctx, x, y, TW - 1, TH - 1, 8); ctx.stroke();
          face(ctx, tl.face, x - 0.5, y - 0.5);
          if (!free0.has(tl.id)) { ctx.fillStyle = 'rgba(20,40,20,0.28)'; roundRect(ctx, x, y, TW - 1, TH - 1, 8); ctx.fill(); }
        }
        for (const f of fx) { ctx.strokeStyle = `rgba(253,224,71,${f.t * 2.5})`; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(f.x, f.y, Math.max(1, 40 - f.t * 60), 0, 7); ctx.stroke(); }
        ctx.restore();
        for (const k of ['hint', 'undo', 'shuffle', 'fresh'] as const) drawButton(ctx, btns[k], k === 'shuffle' ? '#0F766E' : '#166534');
        if (!started) text(ctx, t('tip'), W / 2, 108, 15, '#BBF7D0', 'center', 600);
        if (!won && alive(b).length && !findPair(b)) { ctx.fillStyle = 'rgba(0,0,0,0.6)'; roundRect(ctx, 60, H - 150, W - 120, 46, 14); ctx.fill(); text(ctx, t('stuck'), W / 2, H - 120, 18, '#FDE68A', 'center', 800); }
        if (won) {
          const sc = pairs * 10 + Math.max(0, 600 - Math.floor(time)) + level * 20 - b.shuffles * 30;
          overlay(ctx, W, H, t('cleared'), isBest ? t('newBest', { score: sc }) : t('scoreN', { score: sc }));
          text(ctx, `${m}:${s}`, W / 2, H / 2 + 56, 18, '#CBD5E1');
          text(ctx, t('next'), W / 2, H / 2 + 90, 15, '#94A3B8');
        }
      },
    };
  },
});
