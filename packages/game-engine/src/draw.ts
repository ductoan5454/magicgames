export const palette = {
  bg: '#0B1020', panel: '#151B33', panel2: '#1E2547', primary: '#7C3AED', secondary: '#06B6D4',
  success: '#22C55E', danger: '#EF4444', warn: '#F59E0B', text: '#F8FAFC', muted: '#94A3B8',
};
export function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}
export function text(ctx: CanvasRenderingContext2D, s: string, x: number, y: number, size = 20, color = palette.text, align: CanvasTextAlign = 'center', weight = 600): void {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px system-ui, -apple-system, "Segoe UI", sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(s, x, y);
}
export interface Button { x: number; y: number; w: number; h: number; label: string }
export function drawButton(ctx: CanvasRenderingContext2D, b: Button, color = palette.primary): void {
  ctx.fillStyle = color;
  roundRect(ctx, b.x, b.y, b.w, b.h, 12);
  ctx.fill();
  text(ctx, b.label, b.x + b.w / 2, b.y + b.h / 2, Math.min(22, b.h * 0.42));
}
export function hit(b: { x: number; y: number; w: number; h: number }, px: number, py: number): boolean {
  return px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h;
}
/** Semi-transparent overlay with a title and optional subtitle. */
export function overlay(ctx: CanvasRenderingContext2D, w: number, h: number, title: string, subtitle?: string): void {
  ctx.fillStyle = 'rgba(11,16,32,0.78)';
  ctx.fillRect(0, 0, w, h);
  text(ctx, title, w / 2, h / 2 - 22, 34, palette.text, 'center', 800);
  if (subtitle) text(ctx, subtitle, w / 2, h / 2 + 22, 18, palette.muted, 'center', 500);
}
