import { roundRect } from '@magic-games/game-engine';

type Ctx = CanvasRenderingContext2D;
export const ROUTE = ['#E8453C', '#1F6FD6', '#F2A516', '#8A4FD0', '#1C9A5B', '#E2609F', '#5B4632'];
const INK = '#17394A';
export const KIND = ['#3FAE5A', '#F6B52E', '#3C8FE0', '#EC6FA6', '#D9432F', '#7A5BD0', '#F07B22'];
/** Goods and places: every kind has its own outline, so it reads at any size and without colour. */
export function mark(c: Ctx, k: number, x: number, y: number, r: number, edge = '#fff'): void {
  c.save(); c.translate(x, y); c.lineJoin = 'round'; c.fillStyle = KIND[k]!; c.strokeStyle = edge; c.lineWidth = Math.max(1.6, r * 0.26); c.beginPath();
  if (k === 0) c.arc(0, 0, r * 0.88, 0, 7);
  else if (k === 1) { c.moveTo(0, -r); c.lineTo(r, r * 0.78); c.lineTo(-r, r * 0.78); c.closePath(); }
  else if (k === 2) { c.moveTo(-r * 1.05, -r * 0.65); c.lineTo(-r * 0.4, -r * 0.1); c.quadraticCurveTo(r * 0.35, -r * 1.15, r * 1.1, 0); c.quadraticCurveTo(r * 0.35, r * 1.15, -r * 0.4, r * 0.1); c.lineTo(-r * 1.05, r * 0.65); c.closePath(); }
  else if (k === 3) { for (let i = 0; i < 20; i++) { const a = (i / 20) * 6.283, q = r * (0.72 + 0.34 * Math.cos(a * 5)); c.lineTo(Math.sin(a) * q, -Math.cos(a) * q); } c.closePath(); }
  else if (k === 4) { c.moveTo(0, -r * 1.1); c.lineTo(r * 0.75, -r * 0.25); c.lineTo(r * 0.4, -r * 0.25); c.lineTo(r * 1.05, r * 0.45); c.lineTo(r * 0.6, r * 0.45); c.lineTo(r * 0.6, r); c.lineTo(-r * 0.6, r); c.lineTo(-r * 0.6, r * 0.45); c.lineTo(-r * 1.05, r * 0.45); c.lineTo(-r * 0.4, -r * 0.25); c.lineTo(-r * 0.75, -r * 0.25); c.closePath(); }
  else if (k === 5) c.rect(-r * 0.85, -r * 0.85, r * 1.7, r * 1.7);
  else { for (let i = 0; i < 10; i++) { const q = i % 2 ? r * 0.48 : r * 1.1, a = (i * Math.PI) / 5; c.lineTo(Math.sin(a) * q, -Math.cos(a) * q); } c.closePath(); }
  c.stroke(); c.fill();
  if (r > 11) { c.fillStyle = c.strokeStyle = 'rgba(255,255,255,0.9)'; c.lineWidth = r * 0.12; c.beginPath(); if (k === 0) { for (const [a, b] of [[-0.25, -0.2], [0.25, -0.2], [0, 0.22]] as const) { c.moveTo(a * r + r * 0.1, b * r); c.arc(a * r, b * r, r * 0.1, 0, 7); } c.fill(); } else if (k === 1) { c.arc(0, r * 0.2, r * 0.2, 0, 7); c.fill(); } else if (k === 2) { c.arc(r * 0.5, -r * 0.12, r * 0.12, 0, 7); c.fill(); } else if (k === 3) { c.arc(0, 0, r * 0.24, 0, 7); c.fill(); } else if (k === 4) { c.rect(-r * 0.16, r * 0.5, r * 0.32, r * 0.5); c.fill(); } else if (k === 5) { c.moveTo(0, -r * 0.5); c.lineTo(0, r * 0.5); c.moveTo(-r * 0.5, -r * 0.3); c.lineTo(-r * 0.18, -r * 0.3); c.moveTo(r * 0.18, -r * 0.3); c.lineTo(r * 0.5, -r * 0.3); c.stroke(); } else { c.arc(0, 0, r * 0.2, 0, 7); c.fill(); } }
  c.restore();
}
/** Water, shores and palms. P turns map points into screen points, k is the scale. */
export function river(c: Ctx, w: number, h: number, P: (x: number, y: number) => { x: number; y: number }, k: number, map: number, mw: number, mh: number): void {
  const tones = [['#8EDCD8', '#5CC0CC'], ['#A5DDE6', '#62B4D6'], ['#9ADFC6', '#55BFB4']][map]!, g = c.createLinearGradient(0, 0, w, h); g.addColorStop(0, tones[0]!); g.addColorStop(1, tones[1]!); c.fillStyle = g; c.fillRect(0, 0, w, h);
  const shore = (side: number, out: number, color: string) => { c.fillStyle = color; c.beginPath(); const far = side ? mw + 900 : -900; let q = P(far, -900); c.moveTo(q.x, q.y); for (let y = -900; y <= mh + 900; y += 30) { const x = (side ? mw - 4 : 4) + (side ? -1 : 1) * (out + Math.sin(y * 0.012 + map * 2 + side * 3) * 15 + Math.sin(y * 0.031 + side) * 7); q = P(x, y); c.lineTo(q.x, q.y); } q = P(far, mh + 900); c.lineTo(q.x, q.y); c.fill(); };
  for (const side of [0, 1]) { shore(side, 9, 'rgba(255,255,255,0.35)'); shore(side, 2, '#EBD9A4'); shore(side, -9, '#8CC46A'); shore(side, -34, '#74B359'); }
  for (let i = 0; i < 90; i++) { const side = i % 2, y = -860 + i * 27, off = 46 + ((i * 53) % 260), p = P(side ? mw + off : -off, y), r = (9 + (i % 4) * 2.6) * k; c.fillStyle = 'rgba(40,90,40,0.25)'; c.beginPath(); c.ellipse(p.x + r * 0.3, p.y + r * 0.4, r, r * 0.8, 0, 0, 7); c.fill(); if (i % 3) { c.fillStyle = i % 4 ? '#4E9A4A' : '#5FAE52'; for (let a = 0; a < 6; a++) { c.save(); c.translate(p.x, p.y); c.rotate(a * 1.047 + i); c.beginPath(); c.ellipse(r * 0.62, 0, r * 0.66, r * 0.22, 0, 0, 7); c.fill(); c.restore(); } c.fillStyle = '#7A5230'; c.beginPath(); c.arc(p.x, p.y, r * 0.18, 0, 7); c.fill(); } else { c.fillStyle = '#C8663F'; roundRect(c, p.x - r * 0.7, p.y - r * 0.5, r * 1.4, r, 2); c.fill(); c.fillStyle = '#E58A5B'; c.fillRect(p.x - r * 0.7, p.y - r * 0.5, r * 1.4, r * 0.5); } }
}
export function bank(c: Ctx, x: number, y: number, r: number, dry: number, seed: number): void {
  const blob = (q: number, fill: string) => { c.fillStyle = fill; c.beginPath(); for (let i = 0; i <= 40; i++) { const a = (i / 40) * 6.283, z = q * (1 + Math.sin(a * 3 + seed) * 0.09 + Math.sin(a * 5 + seed * 2) * 0.05); c.lineTo(x + Math.cos(a) * z, y + Math.sin(a) * z); } c.fill(); };
  blob(r, 'rgba(255,255,255,0.16)'); blob(r * 0.93, `rgba(236,214,150,${0.2 + dry * 0.75})`); if (dry > 0.35) { blob(r * 0.72, `rgba(250,234,184,${(dry - 0.35) * 1.3})`); c.fillStyle = `rgba(190,150,90,${dry * 0.6})`; for (let i = 0; i < 9; i++) { const a = i * 2.4 + seed, q = r * (0.2 + (i % 4) * 0.15); c.beginPath(); c.ellipse(x + Math.cos(a) * q, y + Math.sin(a) * q, 3.4, 1.8, a, 0, 7); c.fill(); } }
}
export function dock(c: Ctx, kind: number, x: number, y: number, k: number, big: boolean, grow: number, clock: number): void {
  const s = k * grow, r = (big ? 27 : 21) * s; c.fillStyle = 'rgba(10,60,80,0.22)'; c.beginPath(); c.ellipse(x + 2, y + 4 * s, r * 1.12, r, 0, 0, 7); c.fill(); if (big) { c.strokeStyle = '#8A5A30'; c.lineWidth = 5 * s; c.beginPath(); c.arc(x, y, r + 3 * s, 0, 7); c.stroke(); }
  c.fillStyle = '#A9713F'; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.fillStyle = '#FFF6E0'; c.beginPath(); c.arc(x, y - 1.5 * s, r - 3 * s, 0, 7); c.fill(); c.strokeStyle = 'rgba(169,113,63,0.3)'; c.lineWidth = 1.2; for (const q of [-0.45, 0, 0.45]) { c.beginPath(); c.moveTo(x - r * 0.72, y + r * q); c.lineTo(x + r * 0.72, y + r * q); c.stroke(); }
  mark(c, kind, x, y - 1.5 * s + Math.sin(clock * 2 + x) * 0.6, (big ? 14 : 12.5) * s, INK);
}
export function boat(c: Ctx, x: number, y: number, k: number, ang: number, color: string, load: number[], seats: number): void {
  const len = (21 + (seats - 6) * 1.6) * k, wid = 10.5 * k; c.save(); c.translate(x, y); c.rotate(ang); c.fillStyle = 'rgba(255,255,255,0.35)'; c.beginPath(); c.moveTo(-len * 1.6, -wid * 0.9); c.lineTo(-len * 0.5, 0); c.lineTo(-len * 1.6, wid * 0.9); c.lineTo(-len * 1.25, 0); c.fill();
  const hull = (l: number, w: number) => { c.beginPath(); c.moveTo(l, 0); c.quadraticCurveTo(l * 0.55, -w, -l * 0.75, -w * 0.86); c.quadraticCurveTo(-l * 0.95, 0, -l * 0.75, w * 0.86); c.quadraticCurveTo(l * 0.55, w, l, 0); c.fill(); }; c.fillStyle = 'rgba(10,50,70,0.25)'; c.translate(1, 3 * k); hull(len, wid); c.translate(-1, -3 * k); c.fillStyle = INK; hull(len, wid); c.fillStyle = color; hull(len - 2.4 * k, wid - 2.2 * k); c.fillStyle = 'rgba(255,255,255,0.22)'; c.beginPath(); c.ellipse(-len * 0.1, -wid * 0.35, len * 0.5, wid * 0.22, 0, 0, 7); c.fill();
  for (const q of [-1, 1]) { c.fillStyle = '#fff'; c.beginPath(); c.arc(len * 0.7, q * wid * 0.22, 1.7 * k, 0, 7); c.fill(); }
  const per = Math.ceil(seats / 2), cell = (len * 1.25) / per; load.forEach((g, i) => { const col = Math.floor(i / 2), px = -len * 0.68 + (col + 0.5) * cell, py = (i % 2 ? 1 : -1) * wid * 0.38; c.save(); c.translate(px, py); c.rotate(-ang); mark(c, g, 0, 0, 3.9 * k, '#fff'); c.restore(); }); c.restore();
}
export function gift(c: Ctx, id: string, x: number, y: number, r: number): void {
  c.save(); c.translate(x, y); c.scale(r / 30, r / 30); c.lineCap = c.lineJoin = 'round';
  if (id === 'route') { c.strokeStyle = '#1C9A5B'; c.lineWidth = 8; c.beginPath(); c.moveTo(-20, 14); c.lineTo(-4, -10); c.lineTo(20, -4); c.stroke(); for (const [a, b] of [[-20, 14], [-4, -10], [20, -4]] as const) { c.fillStyle = '#FFF6E0'; c.strokeStyle = INK; c.lineWidth = 3; c.beginPath(); c.arc(a, b, 7, 0, 7); c.fill(); c.stroke(); } }
  else if (id === 'boats') boat(c, 0, 0, 1.15, -0.4, '#E8453C', [0, 1, 2], 6);
  else if (id === 'hull') { boat(c, 0, 6, 1.1, 0, '#1F6FD6', [0, 1, 2, 3, 0, 1, 2, 0], 8); c.fillStyle = '#1C9A5B'; c.font = '900 20px system-ui'; c.textAlign = 'center'; c.fillText('+2', 0, -10); }
  else if (id === 'motor') { for (let i = 0; i < 3; i++) { c.save(); c.rotate((i * 6.283) / 3); c.fillStyle = '#5E7F92'; c.beginPath(); c.ellipse(13, 0, 13, 7, 0.5, 0, 7); c.fill(); c.restore(); } c.fillStyle = INK; c.beginPath(); c.arc(0, 0, 6, 0, 7); c.fill(); }
  else if (id === 'pilot') { c.fillStyle = '#E8453C'; c.beginPath(); c.moveTo(-10, 16); c.lineTo(-5, -14); c.lineTo(5, -14); c.lineTo(10, 16); c.fill(); c.fillStyle = '#fff'; c.fillRect(-8, -2, 16, 7); c.fillStyle = '#FFD34D'; c.beginPath(); c.arc(0, -19, 6, 0, 7); c.fill(); c.strokeStyle = '#3C8FE0'; c.lineWidth = 4; c.beginPath(); c.moveTo(-22, 20); c.quadraticCurveTo(-11, 13, 0, 20); c.quadraticCurveTo(11, 27, 22, 20); c.stroke(); }
  else dock(c, 0, 0, 0, 1, true, 1, 0);
  c.restore();
}
