import { roundRect } from '@magic-games/game-engine';

type Ctx = CanvasRenderingContext2D;
const el = (c: Ctx, fill: string, x: number, y: number, rx: number, ry = rx, rot = 0) => { c.fillStyle = fill; c.beginPath(); c.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), rot, 0, 7); c.fill(); };
const box = (c: Ctx, fill: string, x: number, y: number, w: number, h: number, r: number) => { c.fillStyle = fill; roundRect(c, x, y, w, h, r); c.fill(); };
export const COLOR = ['#FF8A3D', '#3FA9F5', '#5DC36A'], DEEP = ['#B24E12', '#1766A6', '#2B7A3A'];
/** The live figure is brass; echoes are glass in their own tint. */
export const TINT = ['#59D9E8', '#C49BFF', '#FFC94D'];

export function gear(c: Ctx, x: number, y: number, r: number, teeth: number, a: number, fill: string, hole?: string): void {
  c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = fill; c.beginPath();
  for (let i = 0; i < teeth; i++) { const s = (i / teeth) * 6.283, w = 6.283 / teeth; c.lineTo(Math.cos(s) * r * 0.82, Math.sin(s) * r * 0.82); c.lineTo(Math.cos(s + w * 0.15) * r, Math.sin(s + w * 0.15) * r); c.lineTo(Math.cos(s + w * 0.45) * r, Math.sin(s + w * 0.45) * r); c.lineTo(Math.cos(s + w * 0.6) * r * 0.82, Math.sin(s + w * 0.6) * r * 0.82); }
  c.closePath(); c.fill(); if (hole) { el(c, hole, 0, 0, r * 0.3); for (let i = 0; i < 5; i++) el(c, hole, Math.cos(i * 1.2566) * r * 0.55, Math.sin(i * 1.2566) * r * 0.55, r * 0.13); } c.restore();
}
export function backdrop(c: Ctx, w: number, h: number, clock: number): void {
  const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#17404A'); g.addColorStop(0.55, '#12323D'); g.addColorStop(1, '#0C222C'); c.fillStyle = g; c.fillRect(0, 0, w, h);
  const wheels: [number, number, number, number, number][] = [[0.06, 0.2, 120, 16, 1], [0.95, 0.12, 90, 12, -1.3], [0.98, 0.62, 150, 20, 0.8], [0.02, 0.78, 100, 14, -1.1], [0.3, 1, 130, 18, 0.9], [0.72, 0.98, 80, 12, -1.5]];
  for (const [x, y, r, n, v] of wheels) gear(c, w * x, h * y, r, n, clock * 0.12 * v, 'rgba(255,214,140,0.055)', '#12323D');
}
/** Shape that belongs to a colour, so the puzzle also works without telling colours apart. */
export function sign(c: Ctx, k: number, x: number, y: number, r: number, fill: string): void {
  c.fillStyle = fill; c.beginPath(); if (k === 0) c.arc(x, y, r * 0.92, 0, 7); else if (k === 1) { c.moveTo(x, y - r); c.lineTo(x + r, y + r * 0.8); c.lineTo(x - r, y + r * 0.8); } else c.rect(x - r * 0.85, y - r * 0.85, r * 1.7, r * 1.7); c.closePath(); c.fill();
}
export function floor(c: Ctx, x: number, y: number, z: number, odd: boolean): void { const r = z / 2; c.fillStyle = odd ? '#EAD9B5' : '#F3E6C8'; c.fillRect(x - r, y - r, z + 0.6, z + 0.6); c.strokeStyle = 'rgba(140,100,50,0.16)'; c.lineWidth = 1; c.strokeRect(x - r + 3, y - r + 3, z - 6, z - 6); }
export function wall(c: Ctx, x: number, y: number, z: number, below: boolean): void {
  const r = z / 2; c.fillStyle = '#8B5A2B'; c.fillRect(x - r, y - r, z + 0.6, z + 0.6); const lift = z * 0.13; c.fillStyle = '#C08A45'; c.fillRect(x - r, y - r - lift, z + 0.6, below ? z : z + 0.6); c.fillStyle = 'rgba(255,240,200,0.22)'; c.fillRect(x - r, y - r - lift, z + 0.6, 3);
  if (below) { c.fillStyle = '#74481F'; c.fillRect(x - r, y + r - lift, z + 0.6, lift); c.fillStyle = 'rgba(0,0,0,0.12)'; c.fillRect(x - r, y + r, z + 0.6, 6); } for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) el(c, '#8B5A2B', x + a * r * 0.72, y - lift + b * r * 0.72, z * 0.04);
}
export function plate(c: Ctx, k: number, x: number, y: number, z: number, down: boolean): void { const r = z * 0.35, d = down ? 0 : 5; y -= z * 0.05; box(c, DEEP[k]!, x - r, y - r + 3, r * 2, r * 2, 9); box(c, COLOR[k]!, x - r, y - r + 3 - d, r * 2, r * 2 - (down ? 0 : 1), 9); if (down) { c.strokeStyle = '#FFF8DC'; c.lineWidth = 3; roundRect(c, x - r, y - r + 3, r * 2, r * 2, 9); c.stroke(); } sign(c, k, x, y + 3 - d, z * 0.15, 'rgba(255,255,255,0.88)'); }
/** up: 1 shut, 0 sunk into the floor. cross marks the opposite kind of door. */
export function door(c: Ctx, k: number, x: number, y: number, z: number, up: number, cross: boolean): void {
  const r = z * 0.44, deep = k < 0 ? '#5B3C7A' : DEEP[k]!, col = k < 0 ? '#9A6CC9' : COLOR[k]!; c.strokeStyle = deep; c.lineWidth = 3; c.setLineDash([6, 5]); roundRect(c, x - r, y - r, r * 2, r * 2, 6); c.stroke(); c.setLineDash([]);
  if (up < 0.05) { c.globalAlpha *= 0.6; if (k >= 0) sign(c, k, x, y, z * 0.09, deep); c.globalAlpha /= 0.6; return; }
  const h = z * 0.95 * up; box(c, 'rgba(0,0,0,0.16)', x - r, y + r - 6, r * 2, 10, 5); for (let i = 0; i < 4; i++) { const bx = x - r + 2 + (i * (r * 2 - 4)) / 4, bw = (r * 2 - 4) / 4 - 3; box(c, deep, bx, y + r - h, bw, h, 4); box(c, col, bx, y + r - h - 3, bw * 0.72, h, 4); } box(c, deep, x - r, y + r - h * 0.62, r * 2, z * 0.24 * up, 4);
  if (up > 0.5) { if (k >= 0) { el(c, '#FFF6DE', x, y + r - h * 0.5, z * 0.17); sign(c, k, x, y + r - h * 0.5, z * 0.1, deep); } else { el(c, '#FFF6DE', x, y + r - h * 0.5, z * 0.17); c.strokeStyle = deep; c.lineWidth = 4; c.beginPath(); c.moveTo(x - 4, y + r - h * 0.5 + 5); c.lineTo(x + 5, y + r - h * 0.5 - 6); c.stroke(); } if (cross) { c.strokeStyle = '#C22D3A'; c.lineWidth = 4; c.lineCap = 'round'; const q = z * 0.13, yy = y + r - h * 0.5; c.beginPath(); c.moveTo(x - q, yy - q); c.lineTo(x + q, yy + q); c.stroke(); } }
}
export function lever(c: Ctx, x: number, y: number, z: number, on: boolean): void { box(c, '#5B3C7A', x - z * 0.27, y + z * 0.08, z * 0.54, z * 0.2, 6); const a = on ? 0.7 : -0.7, ex = x + Math.sin(a) * z * 0.38, ey = y + z * 0.1 - Math.cos(a) * z * 0.38; c.strokeStyle = '#6E5A46'; c.lineWidth = 6; c.lineCap = 'round'; c.beginPath(); c.moveTo(x, y + z * 0.12); c.lineTo(ex, ey); c.stroke(); el(c, on ? '#C9A2F2' : '#9A6CC9', ex, ey, z * 0.12); el(c, 'rgba(255,255,255,0.6)', ex - 2, ey - 3, z * 0.04); }
export function arrowTile(c: Ctx, d: number, x: number, y: number, z: number, clock: number): void { c.save(); c.translate(x, y); c.rotate((d * Math.PI) / 2); for (let i = 0; i < 2; i++) { const q = ((clock * 0.8 + i * 0.5) % 1) - 0.5; c.globalAlpha = 0.75 - Math.abs(q) * 1.1; c.strokeStyle = '#9A5B1E'; c.lineWidth = z * 0.1; c.lineCap = c.lineJoin = 'round'; c.beginPath(); c.moveTo(-z * 0.2, -q * z * 0.6 + z * 0.09); c.lineTo(0, -q * z * 0.6 - z * 0.09); c.lineTo(z * 0.2, -q * z * 0.6 + z * 0.09); c.stroke(); } c.restore(); }
export function crystal(c: Ctx, x: number, y: number, z: number, clock: number): void { const b = Math.sin(clock * 3) * 3, r = z * 0.2; el(c, 'rgba(90,60,20,0.2)', x, y + z * 0.24, r * 0.8, r * 0.3); c.fillStyle = '#E2477E'; c.beginPath(); c.moveTo(x, y - r * 1.4 + b); c.lineTo(x + r, y - r * 0.2 + b); c.lineTo(x, y + r * 1.1 + b); c.lineTo(x - r, y - r * 0.2 + b); c.fill(); c.fillStyle = '#FF8DB4'; c.beginPath(); c.moveTo(x, y - r * 1.4 + b); c.lineTo(x + r * 0.3, y - r * 0.2 + b); c.lineTo(x, y + r * 1.1 + b); c.lineTo(x - r, y - r * 0.2 + b); c.fill(); }
export function gate(c: Ctx, x: number, y: number, z: number, clock: number, ready: boolean): void { y -= z * 0.06; const r = z * 0.4; const g = c.createRadialGradient(x, y - 4, 2, x, y - 4, r * 1.7); g.addColorStop(0, ready ? 'rgba(80,235,190,0.75)' : 'rgba(150,150,150,0.4)'); g.addColorStop(1, 'rgba(80,235,190,0)'); c.fillStyle = g; c.fillRect(x - r * 1.7, y - r * 1.7 - 4, r * 3.4, r * 3.4); gear(c, x, y, r, 12, clock * 0.8, ready ? '#1F9F7D' : '#8D8672'); el(c, ready ? '#CFFFEF' : '#D8D2C2', x, y, r * 0.58); c.strokeStyle = ready ? '#1F9F7D' : '#8D8672'; c.lineWidth = 4; c.lineCap = 'round'; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(clock * 2) * r * 0.42, y + Math.sin(clock * 2) * r * 0.42); c.moveTo(x, y); c.lineTo(x + Math.cos(clock * 0.4) * r * 0.28, y + Math.sin(clock * 0.4) * r * 0.28); c.stroke(); }
/** Wind-up figure. ghost: tint of an echo, or null for the live one. */
export function figure(c: Ctx, x: number, y: number, z: number, clock: number, face: number, ghost: string | null, hop: number): void {
  const s = z / 64; c.save(); c.translate(x, y + 18 * s - hop); c.scale(s, s); if (ghost) c.globalAlpha *= 0.82;
  const body = ghost ?? '#D9483B', dark = ghost ? 'rgba(20,50,70,0.55)' : '#8E231E', metal = ghost ? '#EAFBFF' : '#F6D9A0', side = face === 3 ? -1 : 1, away = face === 0;
  el(c, 'rgba(60,35,10,0.28)', 0, 2 + hop / s, 16, 5);
  const key = () => { c.save(); c.translate(-side * 15, -20); c.scale(Math.cos(clock * 5), 1); c.strokeStyle = ghost ?? '#C99A3C'; c.lineWidth = 4; c.beginPath(); c.ellipse(0, -6, 6, 5, 0, 0, 7); c.ellipse(0, 6, 6, 5, 0, 0, 7); c.stroke(); c.restore(); box(c, ghost ?? '#C99A3C', -side * 15 - 3, -22, 8, 4, 1); };
  if (!away) key(); box(c, dark, -10, -6, 8, 8, 3); box(c, dark, 2, -6, 8, 8, 3); box(c, body, -13, -28, 26, 24, 8); box(c, 'rgba(255,255,255,0.25)', -10, -26, 7, 17, 4); if (!away) { el(c, metal, side * 2, -15, 5.5); gear(c, side * 2, -15, 4.4, 8, clock * 3, dark); }
  box(c, metal, -15, -50, 30, 24, 10); box(c, body, -11, -56, 22, 8, 4); el(c, body, 0, -59, 3.5);
  if (!away) for (const k of [-1, 1]) { el(c, '#23323F', side * 3 + k * 6, -38, 3, 3.8); el(c, '#fff', side * 3 + k * 6 + 1, -39.5, 1.1); } if (!away) { c.strokeStyle = '#23323F'; c.lineWidth = 1.8; c.beginPath(); c.arc(side * 3, -33.5, 3.4, 0.3, 2.8); c.stroke(); }
  if (away) key(); c.restore();
}
