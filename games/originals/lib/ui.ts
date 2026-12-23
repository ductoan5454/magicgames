import { roundRect, text, type Button } from '@magic-games/game-engine';

type Ctx = CanvasRenderingContext2D;
/** Text with a dark outline, readable over any scene. */
export function label(ctx: Ctx, s: string, x: number, y: number, size: number, color = '#fff', align: CanvasTextAlign = 'center', outline = 'rgba(15,23,42,0.75)'): void {
  ctx.font = `900 ${size}px system-ui, -apple-system, "Segoe UI", sans-serif`;
  ctx.textAlign = align; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  ctx.lineWidth = Math.max(3, size * 0.18); ctx.strokeStyle = outline; ctx.strokeText(s, x, y);
  ctx.fillStyle = color; ctx.fillText(s, x, y);
}
/** Largest size (up to max) at which s fits into w. */
export function fit(ctx: Ctx, s: string, w: number, max: number): number {
  ctx.font = `900 ${max}px system-ui, -apple-system, "Segoe UI", sans-serif`;
  return Math.min(max, max * w / Math.max(1, ctx.measureText(s).width));
}
/** Word-wrapped paragraph; returns the y after the last line. */
export function paragraph(ctx: Ctx, s: string, x: number, y: number, w: number, size: number, color: string, weight = 600): number {
  ctx.font = `${weight} ${size}px system-ui, -apple-system, "Segoe UI", sans-serif`;
  let line = '';
  const out: string[] = [];
  for (const word of s.split(' ')) { const n = line ? `${line} ${word}` : word; if (line && ctx.measureText(n).width > w) { out.push(line); line = word; } else line = n; }
  if (line) out.push(line);
  for (const l of out) { text(ctx, l, x, y, size, color, 'center', weight); y += size * 1.35; }
  return y;
}
/** Chunky "3D" button. */
export function chunky(ctx: Ctx, b: Button, color: string, shade: string, fg = '#fff'): void {
  ctx.fillStyle = shade; roundRect(ctx, b.x, b.y + 6, b.w, b.h, 18); ctx.fill();
  ctx.fillStyle = color; roundRect(ctx, b.x, b.y, b.w, b.h, 18); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.22)'; roundRect(ctx, b.x + 6, b.y + 5, b.w - 12, b.h * 0.36, 12); ctx.fill();
  text(ctx, b.label, b.x + b.w / 2, b.y + b.h / 2 + 1, fit(ctx, b.label, b.w - 28, Math.min(28, b.h * 0.46)), fg, 'center', 900);
}
export function pill(ctx: Ctx, s: string, x: number, y: number, o: { size?: number; bg?: string; fg?: string; align?: 'left' | 'center' | 'right'; icon?: (cx: number, cy: number, r: number) => void } = {}): void {
  const size = o.size ?? 24, h = size * 1.7;
  ctx.font = `900 ${size}px system-ui, -apple-system, "Segoe UI", sans-serif`;
  const iw = o.icon ? size * 1.3 : 0, w = ctx.measureText(s).width + size * 1.2 + iw;
  const left = o.align === 'right' ? x - w : o.align === 'center' ? x - w / 2 : x;
  ctx.fillStyle = o.bg ?? 'rgba(15,23,42,0.6)'; roundRect(ctx, left, y - h / 2, w, h, h / 2); ctx.fill();
  o.icon?.(left + size * 1.05, y, size * 0.5);
  text(ctx, s, left + size * 0.6 + iw, y + 1, size, o.fg ?? '#fff', 'left', 900);
}
export const coinIcon = (ctx: Ctx) => (x: number, y: number, r: number): void => {
  ctx.fillStyle = '#B45309'; ctx.beginPath(); ctx.arc(x, y + 1.5, r, 0, 7); ctx.fill();
  ctx.fillStyle = '#FBBF24'; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
  ctx.fillStyle = '#FDE68A'; ctx.beginPath(); ctx.arc(x - r * 0.2, y - r * 0.2, r * 0.45, 0, 7); ctx.fill();
};
export interface CardInfo { title: string; accent: string; shade: string; lines?: string[]; stats?: [string, string][]; button: string; badge?: string }
/** Centred menu card used by start and end screens; returns its main button for hit tests. */
export function card(ctx: Ctx, w: number, h: number, c: CardInfo, appear = 1): Button {
  const e = 1 - Math.pow(1 - Math.min(1, appear), 3), cw = Math.min(460, w - 40);
  const ch = 180 + (c.lines?.length ?? 0) * 34 + (c.stats ? 96 : 0) + (c.badge ? 40 : 0), x = (w - cw) / 2, y = (h - ch) / 2 + (1 - e) * 60;
  ctx.save(); ctx.globalAlpha = e;
  ctx.fillStyle = 'rgba(2,6,23,0.35)'; ctx.fillRect(0, 0, w, h);
  ctx.shadowColor = 'rgba(2,6,23,0.45)'; ctx.shadowBlur = 30; ctx.shadowOffsetY = 12;
  ctx.fillStyle = '#FFFFFF'; roundRect(ctx, x, y, cw, ch, 30); ctx.fill(); ctx.shadowColor = 'transparent';
  let yy = y + 56;
  text(ctx, c.title, w / 2, yy, fit(ctx, c.title, cw - 50, 42), '#0F172A', 'center', 900); yy += 42;
  if (c.badge) { pill(ctx, c.badge, w / 2, yy, { size: 18, bg: '#FEF3C7', fg: '#B45309', align: 'center' }); yy += 40; }
  if (c.stats) {
    const n = c.stats.length, sw = (cw - 48 - (n - 1) * 10) / n;
    c.stats.forEach(([k, v], i) => {
      const sx = x + 24 + i * (sw + 10);
      ctx.fillStyle = '#F1F5F9'; roundRect(ctx, sx, yy - 10, sw, 82, 18); ctx.fill();
      text(ctx, k, sx + sw / 2, yy + 12, fit(ctx, k, sw - 12, 15), '#64748B', 'center', 700); text(ctx, v, sx + sw / 2, yy + 44, fit(ctx, v, sw - 16, 32), '#0F172A', 'center', 900);
    });
    yy += 96;
  }
  for (const l of c.lines ?? []) { text(ctx, l, w / 2, yy + 4, fit(ctx, l, cw - 50, 19), '#475569', 'center', 600); yy += 34; }
  const b = { x: x + 40, y: y + ch - 88, w: cw - 80, h: 60, label: c.button };
  chunky(ctx, b, c.accent, c.shade); ctx.restore();
  return b;
}
