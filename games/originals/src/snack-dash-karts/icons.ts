import type { Item } from './items';

/** Item pictures, drawn around the origin in a box of about 100 units. */
export function drawItem(c: CanvasRenderingContext2D, k: Item, x: number, y: number, size: number): void {
  c.save(); c.translate(x, y); c.scale(size / 100, size / 100); c.lineJoin = c.lineCap = 'round';
  const disc = (cx: number, cy: number, r: number, f: string) => { c.fillStyle = f; c.beginPath(); c.arc(cx, cy, r, 0, 7); c.fill(); };
  if (k === 'chili') {
    c.fillStyle = '#EF4444'; c.beginPath(); c.moveTo(-14, -30); c.bezierCurveTo(26, -44, 48, -10, 22, 18); c.bezierCurveTo(6, 36, -22, 44, -44, 40); c.bezierCurveTo(-14, 26, -26, 0, -14, -30); c.fill();
    c.strokeStyle = 'rgba(255,255,255,0.7)'; c.lineWidth = 6; c.beginPath(); c.moveTo(14, -22); c.quadraticCurveTo(24, -6, 10, 10); c.stroke(); c.strokeStyle = '#16A34A'; c.lineWidth = 11; c.beginPath(); c.moveTo(-12, -28); c.quadraticCurveTo(10, -40, 24, -28); c.moveTo(4, -34); c.quadraticCurveTo(2, -48, -10, -50); c.stroke();
  } else if (k === 'jam') { c.fillStyle = '#A21CAF'; c.beginPath(); c.ellipse(0, 16, 46, 24, 0, 0, 7); c.fill(); disc(-22, 0, 17, '#C026D3'); disc(8, -8, 22, '#C026D3'); disc(30, 8, 13, '#C026D3'); disc(0, -16, 7, '#F5D0FE'); disc(-26, -6, 5, '#F5D0FE'); } else if (k === 'gum') {
    disc(0, 0, 34, '#22C55E'); c.strokeStyle = '#fff'; c.lineWidth = 9; c.beginPath(); c.arc(-16, 0, 36, -0.9, 0.9); c.stroke(); c.beginPath(); c.arc(20, 0, 36, 2.2, 4.05); c.stroke(); disc(-12, -14, 7, 'rgba(255,255,255,0.85)'); c.strokeStyle = '#BBF7D0'; c.lineWidth = 7; c.beginPath(); c.moveTo(-48, 14); c.lineTo(-38, 14); c.moveTo(-52, -6); c.lineTo(-40, -6); c.stroke();
  } else if (k === 'bubble') { const g = c.createRadialGradient(-10, -14, 4, 0, 0, 42); g.addColorStop(0, 'rgba(255,255,255,0.95)'); g.addColorStop(0.5, 'rgba(125,211,252,0.55)'); g.addColorStop(1, 'rgba(56,189,248,0.95)'); c.fillStyle = g; c.beginPath(); c.arc(0, 0, 42, 0, 7); c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 7; c.beginPath(); c.arc(0, 0, 30, 3.5, 4.6); c.stroke(); } else if (k === 'magnet') {
    c.lineCap = 'butt'; c.strokeStyle = '#F43F5E'; c.lineWidth = 22; c.beginPath(); c.moveTo(-26, 34); c.lineTo(-26, -6); c.arc(0, -6, 26, Math.PI, 0); c.lineTo(26, 34); c.stroke(); c.strokeStyle = '#F8FAFC'; c.beginPath(); c.moveTo(-26, 20); c.lineTo(-26, 40); c.moveTo(26, 20); c.lineTo(26, 40); c.stroke();
  } else { c.fillStyle = '#06B6D4'; c.beginPath(); c.moveTo(-24, -20); c.lineTo(24, -20); c.lineTo(17, 44); c.lineTo(-17, 44); c.closePath(); c.fill(); c.fillStyle = '#fff'; c.fillRect(-21, 2, 42, 14); disc(-20, -26, 12, '#ECFEFF'); disc(0, -34, 15, '#ECFEFF'); disc(20, -26, 12, '#ECFEFF'); disc(-10, -50, 5, '#A5F3FC'); disc(16, -50, 6, '#A5F3FC'); }
  c.restore();
}
