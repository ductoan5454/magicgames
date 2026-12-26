import { Game, createI18n, palette, text, overlay, roundRect, type Scene } from '@magic-games/game-engine';
import { cellCenter, COLORS, createBubbles, LOSE_ROW, place, R, ROW_H, SHOTS_PER_DROP, swap, traceShot, VIEW_W, type BubbleState, type ShotResult } from './logic';

const W = VIEW_W, H = 700, SHOOT_Y = H - 70, SHOOT_X = W / 2;
const MIN_A = 0.18, MAX_A = Math.PI - 0.18;
const t = createI18n({
  en: { title: 'Bubble Spell', aim: 'Aim and release to cast · tap the spare orb to swap', drop: 'Ceiling drops in {n}' },
  vi: { title: 'Bubble Spell', aim: 'Ngắm rồi thả để bắn · chạm quả dự phòng để đổi', drop: 'Trần hạ sau {n} lượt' },
});

/** Glossy orb with a faint glyph so colours are also told apart by shape. */
function orb(ctx: CanvasRenderingContext2D, x: number, y: number, color: number, r = R - 1, alpha = 1) {
  ctx.globalAlpha = alpha;
  const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.15, x, y, r);
  g.addColorStop(0, '#ffffff'); g.addColorStop(0.25, COLORS[color]!); g.addColorStop(1, shade(COLORS[color]!));
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 2; ctx.beginPath();
  const k = r * 0.32;
  switch (color) {
    case 0: ctx.moveTo(x, y - k); ctx.lineTo(x + k, y + k); ctx.lineTo(x - k, y + k); ctx.closePath(); break;
    case 1: ctx.rect(x - k, y - k, k * 2, k * 2); break;
    case 2: ctx.arc(x, y, k, 0, Math.PI * 2); break;
    case 3: ctx.moveTo(x - k, y); ctx.lineTo(x + k, y); ctx.moveTo(x, y - k); ctx.lineTo(x, y + k); break;
    case 4: ctx.moveTo(x, y - k); ctx.lineTo(x + k, y); ctx.lineTo(x, y + k); ctx.lineTo(x - k, y); ctx.closePath(); break;
    default: ctx.moveTo(x - k, y - k); ctx.lineTo(x + k, y + k); ctx.moveTo(x + k, y - k); ctx.lineTo(x - k, y + k);
  }
  ctx.stroke();
  ctx.globalAlpha = 1;
}
function shade(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  const f = (v: number) => Math.round(v * 0.45);
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
}

new Game({
  id: 'bubble-spell', title: 'Bubble Spell', width: W, height: H,
  singleTouch: true,
  createScene(game): Scene {
    let level = 1, total = 0;
    let s: BubbleState = createBubbles(Date.now() & 0xffffffff, level);
    let angle = Math.PI / 2, aiming = false, started = false, isBest = false, clock = 0;
    let flight: { path: Array<{ x: number; y: number }>; i: number; color: number; row: number; col: number } | null = null;
    let effects: Array<{ x: number; y: number; color: number; t: number; vy: number }> = [];
    const keys = new Set<string>();

    const aimAt = (x: number, y: number) => { if (y < SHOOT_Y - 10) angle = Math.min(MAX_A, Math.max(MIN_A, Math.atan2(SHOOT_Y - y, x - SHOOT_X))); };
    const fire = () => {
      if (flight || s.over) return;
      if (!started) { started = true; game.sdk.gameStart(); }
      const shot = traceShot(s, SHOOT_X, SHOOT_Y, angle);
      flight = { ...shot, i: 0, color: s.current };
      game.sound.tone(520, 60, 'triangle', 0.1);
    };
    const land = () => {
      const f = flight!; flight = null;
      // Pops and drops are reported in the grid as it was before any ceiling push.
      const before = { shifted: s.shifted, grid: s.grid.map((row) => [...row]) };
      before.grid[f.row] ??= []; before.grid[f.row]![f.col] = f.color;
      const r: ShotResult = place(s, f.row, f.col);
      for (const [rr, cc] of r.popped) effects.push({ ...cellCenter(before, rr, cc), color: f.color, t: 0.35, vy: 0 });
      for (const [rr, cc] of r.dropped) effects.push({ ...cellCenter(before, rr, cc), color: before.grid[rr]?.[cc] ?? 0, t: 0.8, vy: 80 });
      if (r.popped.length) game.sound.chord(r.dropped.length ? [523, 659, 784, 1046] : [523, 659, 784]);
      else game.sound.tone(180, 70, 'sine', 0.08);
      if (r.pushed) game.sound.tone(90, 220, 'square', 0.12, 50);
      if (s.cleared) { total += s.score; game.sound.chord([392, 523, 659, 784, 1046]); }
      if (s.over) { total += s.score; isBest = game.recordScore(total); game.sdk.gameOver(total); game.sound.tone(110, 500, 'sawtooth', 0.15, 40); }
    };
    const advance = () => {
      if (s.cleared) { level++; s = createBubbles(Date.now() & 0xffffffff, level); return; }
      if (s.over) { level = 1; total = 0; isBest = false; started = false; s = createBubbles(Date.now() & 0xffffffff, level); }
    };
    const spareHit = (x: number, y: number) => Math.hypot(x - (SHOOT_X + 80), y - (SHOOT_Y + 14)) < R * 1.4;

    return {
      onPointer(p) {
        if (s.cleared || s.over) { if (p.kind === 'up') advance(); return; }
        if (p.kind === 'down' && spareHit(p.x, p.y)) { if (!flight) swap(s); return; }
        if (p.kind === 'down') { aiming = true; aimAt(p.x, p.y); }
        if (p.kind === 'move' && (aiming || p.pointerType === 'mouse')) aimAt(p.x, p.y);
        if (p.kind === 'up' && aiming) { aiming = false; fire(); }
        if (p.kind === 'release') aiming = false;
      },
      onKey(code) {
        if (s.cleared || s.over) { if (code === 'Space' || code === 'Enter') advance(); return; }
        if (code === 'Space' || code === 'ArrowUp' || code === 'KeyW') fire();
        if (code === 'KeyX' || code === 'ArrowDown' || code === 'KeyS') swap(s);
        if (code === 'ArrowLeft' || code === 'KeyA' || code === 'ArrowRight' || code === 'KeyD') keys.add(code);
      },
      onKeyUp(code) { keys.delete(code); },
      update(dt) {
        clock += dt;
        const turn = (keys.has('ArrowLeft') || keys.has('KeyA') ? 1 : 0) - (keys.has('ArrowRight') || keys.has('KeyD') ? 1 : 0);
        if (turn) angle = Math.min(MAX_A, Math.max(MIN_A, angle + turn * dt * 1.8));
        if (flight) { flight.i += dt * 1100; if (flight.i >= pathLength(flight.path)) land(); }
        effects = effects.filter((e) => (e.t -= dt) > 0);
        for (const e of effects) { e.vy += 900 * dt; e.y += e.vy * dt; }
      },
      render(ctx) {
        const g = ctx.createLinearGradient(0, 0, 0, H);
        g.addColorStop(0, '#0B0A1F'); g.addColorStop(1, '#1B1145');
        ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
        // Danger line
        const dangerY = R + LOSE_ROW * ROW_H - R;
        ctx.strokeStyle = 'rgba(239,68,68,0.35)'; ctx.setLineDash([8, 8]); ctx.beginPath(); ctx.moveTo(0, dangerY); ctx.lineTo(W, dangerY); ctx.stroke(); ctx.setLineDash([]);
        s.grid.forEach((row, r) => row.forEach((v, c) => { if (v >= 0) { const p = cellCenter(s, r, c); orb(ctx, p.x, p.y, v); } }));
        for (const e of effects) {
          if (e.vy) orb(ctx, e.x, e.y, e.color, R - 2, Math.min(1, e.t * 2));
          else { ctx.strokeStyle = COLORS[e.color]!; ctx.globalAlpha = e.t / 0.35; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(e.x, e.y, R + (0.35 - e.t) * 60, 0, Math.PI * 2); ctx.stroke(); ctx.globalAlpha = 1; }
        }
        // Aim guide: dotted path to the first wall bounce or bubble.
        if (!flight && !s.over && !s.cleared) {
          const tr = traceShot(s, SHOOT_X, SHOOT_Y, angle);
          ctx.fillStyle = 'rgba(255,255,255,0.45)';
          let budget = 380;
          for (let i = 1; i < tr.path.length && budget > 0; i++) {
            const a = tr.path[i - 1]!, b = tr.path[i]!, len = Math.hypot(b.x - a.x, b.y - a.y);
            for (let d = 0; d < len && budget > 0; d += 18, budget -= 18) { ctx.beginPath(); ctx.arc(a.x + ((b.x - a.x) * d) / len, a.y + ((b.y - a.y) * d) / len, 2.5, 0, Math.PI * 2); ctx.fill(); }
          }
        }
        if (flight) { const p = pointAt(flight.path, flight.i); orb(ctx, p.x, p.y, flight.color); }
        // Shooter
        ctx.fillStyle = '#2E1065'; roundRect(ctx, 0, H - 110, W, 110, 0); ctx.fill();
        ctx.save(); ctx.translate(SHOOT_X, SHOOT_Y); ctx.rotate(-angle);
        ctx.fillStyle = '#7C3AED'; roundRect(ctx, 0, -8, 52, 16, 8); ctx.fill(); ctx.restore();
        if (!flight) orb(ctx, SHOOT_X, SHOOT_Y, s.current, R + 2);
        orb(ctx, SHOOT_X + 80, SHOOT_Y + 14, s.next, R - 6);
        text(ctx, t('scoreN', { score: total + s.score }), 14, H - 28, 18, palette.text, 'left', 800);
        text(ctx, `${t('best')} ${Math.max(game.best, total + s.score)}`, 14, H - 54, 14, palette.muted, 'left');
        text(ctx, t('level', { n: level }), W - 14, H - 54, 14, palette.muted, 'right');
        text(ctx, t('drop', { n: SHOTS_PER_DROP - s.misses }), W - 14, H - 28, 14, '#FCA5A5', 'right', 700);
        if (!started) text(ctx, t('aim'), W / 2, dangerY + 26, 14, palette.muted);
        if (s.cleared) overlay(ctx, W, H, t('levelClear'), t('again'));
        if (s.over) overlay(ctx, W, H, isBest ? t('newBest', { score: total }) : t('gameOver'), t('again'));
      },
    };
  },
});

function pathLength(path: Array<{ x: number; y: number }>) { let l = 0; for (let i = 1; i < path.length; i++) l += Math.hypot(path[i]!.x - path[i - 1]!.x, path[i]!.y - path[i - 1]!.y); return l; }
function pointAt(path: Array<{ x: number; y: number }>, dist: number) {
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1]!, b = path[i]!, len = Math.hypot(b.x - a.x, b.y - a.y);
    if (dist <= len) return { x: a.x + ((b.x - a.x) * dist) / len, y: a.y + ((b.y - a.y) * dist) / len };
    dist -= len;
  }
  return path[path.length - 1]!;
}
