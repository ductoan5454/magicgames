import { createRng } from '@magic-games/game-engine';
import { oval, shape } from '../../lib/portrait';
import type { Place } from './story';

type Ctx = CanvasRenderingContext2D;
export const SW = 800, SH = 500;
function grad(ctx: Ctx, y0: number, y1: number, ...c: string[]): CanvasGradient { const g = ctx.createLinearGradient(0, y0, 0, y1); c.forEach((k, i) => g.addColorStop(i / (c.length - 1), k)); return g; }
function glow(ctx: Ctx, x: number, y: number, r: number, color: string, a = 1): void {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, color); g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.save(); ctx.globalAlpha *= a; ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2); ctx.restore();
}
const box = (ctx: Ctx, x: number, y: number, w: number, h: number, c: string | CanvasGradient) => { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); };
function line(ctx: Ctx, c: string, w: number, ...p: number[]): void { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.beginPath(); for (let i = 0; i < p.length; i += 2) ctx.lineTo(p[i]!, p[i + 1]!); ctx.stroke(); }

function planks(ctx: Ctx, y: number, a: string, b: string, seam: string): void {
  box(ctx, 0, y, SW, SH - y, grad(ctx, y, SH, a, b));
  for (let i = -6; i <= 6; i++) line(ctx, seam, 2, 400 + i * 74, y, 400 + i * 150, SH);
  for (let k = 0, yy = y + 14; yy < SH; k++, yy += 14 + k * 9) for (let i = -6 + (k % 2); i < 6; i += 2) { const f = (yy - y) / (SH - y), s = 74 + 76 * f; line(ctx, seam, 2, 400 + i * s, yy, 400 + (i + 1) * s, yy); }
}
function lamp(ctx: Ctx): void {
  box(ctx, 0, 0, SW, SH, grad(ctx, 0, SH, '#0B1530', '#1B2A4E', '#26365C'));
  const r = createRng(4);
  for (let i = 0; i < 60; i++) oval(ctx, r() * SW, r() * 170, 0.7 + r(), 0.7 + r(), 'rgba(226,232,240,0.6)');
  oval(ctx, 640, 92, 36, 36, '#F3EBD0'); oval(ctx, 654, 84, 34, 34, '#152344');
  shape(ctx, 'M0 255 Q200 235 400 252 T800 245 V400 H0 Z', '#101C3A');
  for (let i = 0; i < 30; i++) line(ctx, 'rgba(148,180,230,0.22)', 2, 480 + r() * 300, 260 + r() * 70, 520 + r() * 300, 262 + r() * 70);
  // Window frames of the lantern room.
  box(ctx, 0, 0, SW, 34, '#3B2A2A'); box(ctx, 0, 30, SW, 7, '#B98A45');
  for (const x of [0, 188, 600, 782]) { box(ctx, x, 34, 20, 300, '#4A3431'); box(ctx, x + 3, 34, 4, 300, '#7A5647'); }
  line(ctx, '#5B4038', 6, 0, 150, SW, 150);
  box(ctx, 0, 318, SW, 40, '#50372F'); box(ctx, 0, 314, SW, 8, '#B98A45');
  planks(ctx, 356, '#5C4033', '#32221F', 'rgba(20,10,12,0.45)');
  // Plaque.
  shape(ctx, 'M66 140 h84 a8 8 0 0 1 8 8 v52 a8 8 0 0 1 -8 8 h-84 a8 8 0 0 1 -8 -8 v-52 a8 8 0 0 1 8 -8 Z', '#C99A48', '#6E4D1C', 4);
  ctx.fillStyle = '#4A3210'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = '800 15px Georgia, serif'; ctx.fillText('FOGBELL', 108, 160); ctx.font = '900 24px Georgia, serif'; ctx.fillText('1874', 108, 186);
  // Desk.
  box(ctx, 28, 318, 160, 16, '#8A5A34'); box(ctx, 36, 334, 144, 74, '#6B4226'); box(ctx, 36, 408, 14, 54, '#53331D'); box(ctx, 166, 408, 14, 54, '#53331D');
  shape(ctx, 'M48 344 h120 v50 h-120 Z', '#7C4E2D', '#3E2413', 3);
  for (let i = 0; i < 4; i++) { box(ctx, 72 + i * 19, 358, 16, 22, '#E8C878'); box(ctx, 72 + i * 19, 358, 16, 5, '#B98A45'); }
  shape(ctx, 'M52 318 l50 -8 l28 8 Z', '#F1E3C8'); line(ctx, '#334155', 4, 140, 316, 162, 286); shape(ctx, 'M138 304 h16 v14 h-16 Z', '#334155');
  // Pedestal and great lens.
  shape(ctx, 'M340 470 L356 380 H444 L460 470 Z', '#3D4A5C', '#1E293B', 4); box(ctx, 322, 466, 156, 14, '#2A3444'); box(ctx, 372, 342, 56, 42, '#56657A');
  shape(ctx, 'M286 330 H514 L500 350 H300 Z', '#D3A24C', '#7A5518', 3);
  shape(ctx, 'M400 62 C300 78 286 160 292 330 H508 C514 160 500 78 400 62 Z', 'rgba(160,205,235,0.32)', '#D3A24C', 7);
  for (const k of [0, 1, 2, 3]) { ctx.strokeStyle = `rgba(214,238,255,${0.5 - k * 0.08})`; ctx.lineWidth = 6; ctx.beginPath(); ctx.ellipse(400, 212, 34 + k * 20, 44 + k * 26, 0, 0, 7); ctx.stroke(); }
  for (const x of [340, 460]) line(ctx, '#C08F3C', 4, x, 84, x, 330);
  oval(ctx, 400, 212, 30, 40, '#A8CBD8'); shape(ctx, 'M400 172 L424 206 L400 252 L376 206 Z', '#D5E9EF', '#7FA3B4', 2); shape(ctx, 'M400 172 L406 206 L400 252 L376 206 Z', 'rgba(255,255,255,0.45)');
  for (let i = 0; i < 9; i++) oval(ctx, 386 + r() * 28, 196 + r() * 36, 2, 2, 'rgba(90,120,135,0.7)');
  shape(ctx, 'M400 62 L384 40 H416 Z', '#D3A24C');
  oval(ctx, 306, 318, 8, 11, '#6D28D9', 0.3); oval(ctx, 306, 318, 4, 7, '#A78BFA', 0.3);
  // Valve.
  ctx.strokeStyle = '#C2410C'; ctx.lineWidth = 8; ctx.beginPath(); ctx.arc(445, 405, 19, 0, 7); ctx.stroke(); line(ctx, '#C2410C', 6, 428, 405, 462, 405); line(ctx, '#C2410C', 6, 445, 388, 445, 422); oval(ctx, 445, 405, 6, 6, '#FDBA74'); line(ctx, '#64748B', 10, 400, 384, 400, 440);
  // Fallen clock.
  oval(ctx, 242, 476, 40, 8, 'rgba(0,0,0,0.35)'); oval(ctx, 238, 448, 31, 31, '#7C4E2D'); oval(ctx, 238, 448, 25, 25, '#F5EBD3');
  for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; oval(ctx, 238 + Math.cos(a) * 20, 448 + Math.sin(a) * 20, 1.6, 1.6, '#3E2413'); }
  line(ctx, '#1F2937', 3.5, 238, 448, 230, 435); line(ctx, '#1F2937', 2.5, 238, 448, 222, 456); line(ctx, 'rgba(60,60,80,0.7)', 1.5, 244, 426, 240, 444, 252, 452, 249, 470);
}
function inn(ctx: Ctx): void {
  box(ctx, 0, 0, SW, 360, grad(ctx, 0, 360, '#3B2230', '#6B3A36')); 
  for (let x = 20; x < SW; x += 50) { box(ctx, x, 40, 3, 320, 'rgba(0,0,0,0.12)'); for (let y = 66; y < 330; y += 44) oval(ctx, x + 26, y, 5, 7, 'rgba(251,191,36,0.08)'); }
  box(ctx, 0, 0, SW, 30, '#2A1712'); for (const x of [90, 400, 690]) box(ctx, x, 0, 26, 52, '#3C2218');
  planks(ctx, 356, '#7A4B30', '#40251C', 'rgba(25,10,8,0.4)');
  // Window with rain.
  box(ctx, 634, 86, 124, 150, '#3C2218'); box(ctx, 644, 96, 104, 130, grad(ctx, 96, 226, '#14213F', '#2C416B')); line(ctx, '#3C2218', 8, 696, 96, 696, 226); line(ctx, '#3C2218', 8, 644, 160, 748, 160);
  shape(ctx, 'M622 74 H770 V92 H622 Z', '#5B3420'); shape(ctx, 'M626 90 C650 140 640 200 624 244 H648 C658 190 660 130 652 90 Z M766 90 C742 140 752 200 768 244 H744 C734 190 732 130 740 90 Z', '#A33B3B');
  // Shelves with bottles behind the counter.
  for (const y of [120, 186]) { box(ctx, 56, y, 260, 9, '#8A5433'); for (let i = 0; i < 9; i++) { const c = ['#3F7F5F', '#A3532F', '#4B6CB7', '#C08A2E', '#7B4B94'][(i + (y > 150 ? 2 : 0)) % 5]!, x = 70 + i * 27, h = 32 + (i * 7 + y) % 14; shape(ctx, `M${x} ${y} v-${h - 12} q0 -5 4 -6 v-8 h6 v8 q4 1 4 6 v${h - 12} Z`, c); box(ctx, x + 2, y - h + 14, 3, h - 18, 'rgba(255,255,255,0.3)'); } }
  // Fireplace.
  shape(ctx, 'M432 176 H604 V204 H594 V372 H442 V204 H432 Z', '#8C7468'); for (let y = 208; y < 366; y += 22) for (let x = 446 + ((y / 22) % 2) * 14; x < 588; x += 30) if (x < 462 || x > 562) box(ctx, x, y, 26, 18, 'rgba(60,35,35,0.28)');
  box(ctx, 424, 168, 188, 14, '#5B3420'); shape(ctx, 'M466 372 V276 Q518 226 570 276 V372 Z', '#1C0E10');
  shape(ctx, 'M488 362 l60 -12 l3 9 l-58 14 Z M488 350 l3 -9 l62 18 l-3 10 Z', '#5B3420'); shape(ctx, 'M540 366 l22 -9 l8 12 l-20 8 Z', '#F1E3C8', '#3B1F14', 2);
  // Photograph.
  box(ctx, 484, 96, 66, 56, '#C99A48'); box(ctx, 490, 102, 54, 44, '#D8C6A4'); box(ctx, 490, 130, 54, 16, '#8FA3A0'); for (const x of [510, 526]) { oval(ctx, x, 119, 5, 5.5, '#5B3F28'); shape(ctx, `M${x - 7} 134 q0 -10 7 -10 q7 0 7 10 Z`, x < 520 ? '#A3532F' : '#3F5F7F'); } shape(ctx, 'M498 131 H538 L530 141 H505 Z', '#4B3018');
  // Boots.
  oval(ctx, 432, 452, 42, 8, 'rgba(120,180,220,0.35)'); for (const x of [410, 436]) { shape(ctx, `M${x} 394 h20 v38 q18 4 16 18 h-38 Z`, '#2C3E50', '#17212B', 2); box(ctx, x, 394, 20, 7, '#D9A441'); box(ctx, x - 2, 446, 38, 6, '#A3432A'); }
  oval(ctx, 640, 424, 130, 20, 'rgba(163,59,59,0.35)');
}
/** Drawn over Vera so she stands behind the counter. */
function counter(ctx: Ctx): void {
  shape(ctx, 'M20 346 H392 V462 H20 Z', '#6B3B22'); box(ctx, 10, 336, 392, 18, '#A5673D'); box(ctx, 10, 336, 392, 5, '#D08E5A');
  for (let i = 0; i < 5; i++) shape(ctx, `M${36 + i * 71} 368 h56 v78 h-56 Z`, 'rgba(0,0,0,0.14)', 'rgba(255,200,150,0.12)', 2);
  shape(ctx, 'M300 336 L308 318 L336 326 L364 318 L372 336 Z', '#F5EBD3', '#7A5A3A', 2); line(ctx, '#7A5A3A', 2, 336, 326, 336, 336); for (let i = 0; i < 3; i++) { line(ctx, i === 1 ? '#7C3AED' : '#64748B', 1.6, 344, 324 + i * 3.4, 360, 321 + i * 3.6); line(ctx, '#64748B', 1.4, 312, 322 + i * 3.4, 328, 326 + i * 3.4); }
  shape(ctx, 'M70 336 v-26 h22 v26 Z', '#D9A441', '#7A5518', 2); box(ctx, 92, 314, 7, 14, '#D9A441'); oval(ctx, 81, 310, 13, 5, '#FFF7E0');
}
function pier(ctx: Ctx): void {
  box(ctx, 0, 0, SW, SH, grad(ctx, 0, 330, '#0A1230', '#1D2F5A', '#3F5A86'));
  const r = createRng(9);
  for (let i = 0; i < 70; i++) oval(ctx, r() * SW, r() * 190, 0.6 + r(), 0.6 + r(), 'rgba(226,232,240,0.6)');
  // Headland with the dark lighthouse.
  shape(ctx, 'M560 262 C610 214 660 196 730 192 L800 186 V280 H560 Z', '#14203F'); shape(ctx, 'M700 194 L708 84 H738 L746 194 Z', '#2A3A60'); shape(ctx, 'M702 172 L704 142 H742 L744 172 Z M706 116 L707 98 H739 L740 116 Z', '#7C3B4B'); box(ctx, 700, 78, 46, 7, '#1B294B'); box(ctx, 708, 56, 30, 22, '#0F1A36'); shape(ctx, 'M704 56 L723 36 L742 56 Z', '#7C3B4B');
  box(ctx, 0, 262, SW, 240, grad(ctx, 262, 500, '#1B335F', '#0D1B3A'));
  for (let i = 0; i < 60; i++) { const y = 270 + r() * 200, x = 300 + r() * 500; line(ctx, 'rgba(160,195,240,0.16)', 2, x, y, x + 20 + r() * 40, y); }
  // Fishing boat.
  shape(ctx, 'M560 300 C566 356 600 372 640 372 H752 C780 350 790 320 794 292 L770 304 H590 Z', '#8C3B34', '#3E1716', 3); shape(ctx, 'M566 316 C620 330 730 330 790 306 L792 296 L770 304 H590 L560 300 Z', '#F1E3C8'); box(ctx, 650, 244, 74, 60, '#E5D9BE'); box(ctx, 642, 236, 90, 12, '#2F5D62'); box(ctx, 662, 258, 22, 22, '#FDE68A'); box(ctx, 694, 258, 22, 22, '#FDE68A'); line(ctx, '#5B3A28', 6, 620, 304, 620, 168); line(ctx, '#94A3B8', 2, 620, 172, 734, 238); line(ctx, '#94A3B8', 2, 620, 172, 572, 300);
  ctx.fillStyle = '#F8FAFC'; ctx.font = '800 15px Georgia, serif'; ctx.textAlign = 'center'; ctx.fillText('VERA II', 690, 345);
  // Boathouse.
  shape(ctx, 'M-10 116 L116 40 L250 116 V430 H-10 Z', '#4B3A3A'); for (let x = 6; x < 250; x += 24) line(ctx, 'rgba(0,0,0,0.22)', 2, x, 112, x, 430); shape(ctx, 'M-20 126 L116 34 L264 126 L254 138 L116 56 L-10 138 Z', '#2C2330');
  shape(ctx, 'M30 236 H180 V430 H30 Z', '#6B4A34', '#2A1A14', 5); line(ctx, '#3E281B', 8, 34, 250, 176, 416); line(ctx, '#3E281B', 8, 176, 250, 34, 416); line(ctx, '#3E281B', 4, 105, 236, 105, 430);
  shape(ctx, 'M88 336 h34 v30 h-34 Z', '#D3A24C', '#6E4D1C', 3); ctx.strokeStyle = '#CBD5E1'; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(105, 336, 11, Math.PI, 0); ctx.stroke(); for (let i = 0; i < 4; i++) box(ctx, 91 + i * 7.4, 344, 5.5, 14, ['#EF4444', '#3B82F6', '#FACC15', '#F8FAFC'][i]!);
  // Flag chart.
  shape(ctx, 'M140 126 h100 v72 h-100 Z', '#E9DDC2', '#5B3A28', 4); FLAG_ORDER.forEach((f, i) => { const x = 150 + (i % 3) * 29, y = 134 + Math.floor(i / 3) * 31; flag(ctx, f, x, y, 23, 15); });
  // Pier and tide board.
  shape(ctx, 'M0 422 H800 V500 H0 Z', '#5F4634'); for (let x = 0; x < 800; x += 46) line(ctx, 'rgba(20,10,8,0.45)', 3, x, 422, x - 20, 500); box(ctx, 0, 418, 800, 8, '#8A6A4E'); for (const x of [480, 640, 780]) { box(ctx, x, 380, 18, 60, '#3E2B21'); oval(ctx, x + 9, 380, 9, 4, '#7A5A42'); }
  box(ctx, 294, 300, 12, 124, '#4B3527'); shape(ctx, 'M262 232 h76 v76 h-76 Z', '#24507A', '#4B3527', 5); ctx.strokeStyle = '#BAE6FD'; ctx.lineWidth = 3; ctx.beginPath(); for (let x = 268; x <= 332; x += 4) ctx.lineTo(x, 270 + Math.cos((x - 268) / 64 * Math.PI * 2) * 20); ctx.stroke(); line(ctx, 'rgba(255,255,255,0.35)', 1.5, 268, 270, 332, 270);
  // Crate.
  oval(ctx, 576, 462, 62, 9, 'rgba(0,0,0,0.4)'); shape(ctx, 'M526 378 H626 V460 H526 Z', '#A97B4B', '#4B3018', 4); line(ctx, '#7A5430', 9, 530, 384, 622, 455); line(ctx, '#C6965F', 7, 526, 382, 626, 382); line(ctx, '#C6965F', 7, 526, 456, 626, 456); oval(ctx, 576, 414, 12, 12, '#6D28D9'); oval(ctx, 576, 414, 7, 7, '#8B5CF6');
}
function boat(ctx: Ctx): void {
  box(ctx, 0, 0, SW, SH, grad(ctx, 0, SH, '#2A1E22', '#46322C')); for (let x = 0; x < SW; x += 40) line(ctx, 'rgba(0,0,0,0.3)', 3, x, 0, x, 380);
  shape(ctx, 'M0 0 L400 -60 L800 0 V26 L400 -20 L0 26 Z', '#1C1214'); for (const x of [120, 660]) box(ctx, x, 0, 26, 380, '#5B4030');
  planks(ctx, 380, '#5C4436', '#2D1F1C', 'rgba(10,5,5,0.5)');
  box(ctx, 330, 60, 140, 110, '#3A2820'); box(ctx, 340, 70, 120, 90, grad(ctx, 70, 160, '#33507F', '#E59A6B')); line(ctx, '#3A2820', 8, 400, 70, 400, 160);
  shape(ctx, 'M30 380 C40 330 90 316 250 316 L276 330 C260 372 220 392 180 392 H60 Z', '#2F6B72', '#17353A', 4); line(ctx, '#E5D9BE', 6, 40, 344, 268, 332); line(ctx, '#C6965F', 8, 210, 400, 300, 250); oval(ctx, 306, 240, 12, 26, '#C6965F', 0.5);
  ctx.strokeStyle = '#D9B98A'; ctx.lineWidth = 7; for (const k of [0, 1, 2]) { ctx.beginPath(); ctx.arc(200, 170, 34 - k * 9, 0, 7); ctx.stroke(); } 
  ctx.strokeStyle = 'rgba(203,213,225,0.35)'; ctx.lineWidth = 2; for (let i = 0; i < 9; i++) { ctx.beginPath(); ctx.moveTo(520 + i * 16, 60); ctx.quadraticCurveTo(560 + i * 8, 180, 510 + i * 18, 290); ctx.moveTo(515, 90 + i * 22); ctx.quadraticCurveTo(580, 110 + i * 22, 652, 84 + i * 22); ctx.stroke(); }
  shape(ctx, 'M690 330 h84 v78 h-84 Z', '#8A5E37', '#40280F', 4); oval(ctx, 732, 316, 20, 22, '#BEE3F0'); shape(ctx, 'M732 294 L750 314 L732 340 L714 314 Z', '#E8F6FB', '#8FB8C8', 2); shape(ctx, 'M560 408 h66 l-6 -56 h-54 Z', '#6B7280', '#1F2937', 3);
}
export const FLAG_ORDER = ['A', 'B', 'E', 'G', 'L', 'O'];
/** Invented signal flags; only the chart in the game explains them. */
export function flag(ctx: Ctx, l: string, x: number, y: number, w: number, h: number): void {
  const b = (c: string, fx: number, fy: number, fw: number, fh: number) => box(ctx, x + fx * w, y + fy * h, fw * w, fh * h, c), R = '#DC2626', W = '#F8FAFC', B = '#1D4ED8', Y = '#FACC15';
  if (l === 'A') { b(W, 0, 0, 0.5, 1); b(B, 0.5, 0, 0.5, 1); }
  if (l === 'B') b(R, 0, 0, 1, 1);
  if (l === 'E') { b(B, 0, 0, 1, 0.5); b(R, 0, 0.5, 1, 0.5); }
  if (l === 'G') for (let i = 0; i < 6; i++) b(i % 2 ? B : Y, i / 6, 0, 1 / 6 + 0.01, 1);
  if (l === 'L') { b(Y, 0, 0, 0.5, 0.5); b('#111827', 0.5, 0, 0.5, 0.5); b('#111827', 0, 0.5, 0.5, 0.5); b(Y, 0.5, 0.5, 0.5, 0.5); }
  if (l === 'O') { b(Y, 0, 0, 1, 1); ctx.fillStyle = R; ctx.beginPath(); ctx.moveTo(x + w, y); ctx.lineTo(x + w, y + h); ctx.lineTo(x, y + h); ctx.fill(); }
  ctx.strokeStyle = 'rgba(15,23,42,0.6)'; ctx.lineWidth = Math.max(1, w / 26); ctx.strokeRect(x, y, w, h);
}
const cache = new Map<Place, HTMLCanvasElement>();
const paint: Record<Place, (ctx: Ctx) => void> = { lamp, inn, pier, boat };
export function scene(ctx: Ctx, p: Place): void {
  let c = cache.get(p);
  if (!c) { c = document.createElement('canvas'); c.width = SW * 2; c.height = SH * 2; const g = c.getContext('2d')!; g.scale(2, 2); paint[p](g); cache.set(p, c); }
  ctx.drawImage(c, 0, 0, SW, SH);
}
/** Parts in front of the people, and moving light, rain and fog. */
export function front(ctx: Ctx, p: Place, t: number): void {
  if (p === 'inn') {
    counter(ctx); const f = 1 + Math.sin(t * 9) * 0.06 + Math.sin(t * 23) * 0.04;
    ctx.save(); ctx.translate(518, 356); ctx.scale(f, f); shape(ctx, 'M-28 0 C-34 -34 -10 -36 -8 -66 C10 -48 8 -40 14 -34 C18 -42 18 -46 17 -52 C36 -30 34 -12 26 0 Z', '#F97316'); shape(ctx, 'M-15 0 C-18 -20 -4 -24 -2 -40 C12 -24 18 -12 13 0 Z', '#FDE047'); ctx.restore();
    glow(ctx, 518, 340, 250 * f, 'rgba(251,146,60,0.42)'); glow(ctx, 81, 90, 160, 'rgba(251,191,36,0.16)');
    ctx.save(); ctx.beginPath(); ctx.rect(644, 96, 104, 130); ctx.clip(); rain(ctx, t, 26, 640, 90, 120, 140); ctx.restore();
  }
  if (p === 'lamp') { glow(ctx, 150, 290, 150, 'rgba(251,191,36,0.3)'); glow(ctx, 640, 92, 190, 'rgba(190,210,255,0.2)'); glow(ctx, 400, 212, 70 + Math.sin(t * 2) * 8, 'rgba(186,230,253,0.25)'); }
  if (p === 'pier') { glow(ctx, 684, 270, 130, 'rgba(253,224,71,0.3)'); glow(ctx, 300, 226, 110, 'rgba(253,224,71,0.18)'); rain(ctx, t, 90, 0, 0, SW, SH); fog(ctx, t, 300); }
  if (p === 'boat') { glow(ctx, 732, 316, 150, 'rgba(186,230,253,0.4)'); glow(ctx, 400, 120, 260, 'rgba(251,146,60,0.22)'); }
}
function rain(ctx: Ctx, t: number, n: number, x: number, y: number, w: number, h: number): void {
  ctx.strokeStyle = 'rgba(186,214,255,0.3)'; ctx.lineWidth = 1.5; ctx.beginPath();
  for (let i = 0; i < n; i++) { const px = x + (i * 97.3) % w, py = y + ((i * 53.7 + t * (420 + i % 5 * 40)) % h); ctx.moveTo(px, py); ctx.lineTo(px - 4, py + 16); }
  ctx.stroke();
}
export function fog(ctx: Ctx, t: number, y: number, a = 0.13): void { for (let i = 0; i < 6; i++) { const x = ((i * 210 + t * (9 + i * 2)) % 1200) - 200; ctx.save(); ctx.translate(x, y + (i % 3) * 26); ctx.scale(1, 0.22); const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 190); g.addColorStop(0, `rgba(203,213,235,${a})`); g.addColorStop(1, 'rgba(203,213,235,0)'); ctx.fillStyle = g; ctx.fillRect(-190, -190, 380, 380); ctx.restore(); } }

/** Wide view of the island for the title and ending; the beam sweeps when lit. */
export function island(ctx: Ctx, w: number, h: number, t: number, lit: boolean): void {
  const g = ctx.createLinearGradient(0, 0, 0, h); (lit ? ['#1B2A5C', '#7A4E86', '#F0A271'] : ['#070D22', '#12224A', '#2F4A78']).forEach((c, i) => g.addColorStop(i / 2, c)); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  const r = createRng(12); for (let i = 0; i < 90; i++) oval(ctx, r() * w, r() * h * 0.5, 0.8 + r(), 0.8 + r(), `rgba(226,232,240,${0.3 + 0.4 * Math.abs(Math.sin(t + i))})`);
  const s = Math.min(w / 700, h / 620), lx = w > h ? w * 0.74 : w * 0.7, hy = h * 0.66, top = hy - 330 * s;
  const beam = (a: number, al: number) => { ctx.save(); ctx.translate(lx, top); ctx.rotate(a); const b = ctx.createLinearGradient(0, 0, -w, 0); b.addColorStop(0, `rgba(255,247,205,${al})`); b.addColorStop(1, 'rgba(255,247,205,0)'); ctx.fillStyle = b; ctx.beginPath(); ctx.moveTo(0, -7 * s); ctx.lineTo(-w * 1.1, -110 * s); ctx.lineTo(-w * 1.1, 110 * s); ctx.lineTo(0, 7 * s); ctx.fill(); ctx.restore(); };
  if (lit) beam(-0.16 + Math.sin(t * 0.5) * 0.12, 0.8);
  ctx.fillStyle = lit ? '#3B3B6E' : '#0D1A3A'; ctx.fillRect(0, hy, w, h - hy);
  for (let i = 0; i < 50; i++) { const y = hy + 6 + r() * (h - hy), x = (r() * w + t * 8) % w; line(ctx, lit ? 'rgba(255,205,160,0.3)' : 'rgba(150,185,235,0.16)', 2, x, y, x + 18 + r() * 40, y); }
  ctx.save(); ctx.translate(lx, hy); ctx.scale(s, s);
  shape(ctx, 'M-250 14 C-190 -40 -150 -36 -110 -82 C-70 -116 60 -122 110 -78 C160 -50 210 -20 330 14 Z', lit ? '#2C2A52' : '#0A142E'); shape(ctx, 'M-34 -92 L-22 -300 H22 L34 -92 Z', '#D8D5DF'); shape(ctx, 'M6 -300 H22 L34 -92 H10 Z', 'rgba(20,25,60,0.3)'); shape(ctx, 'M-31 -140 L-28 -190 H28 L31 -140 Z M-26 -230 L-23 -276 H23 L26 -230 Z', '#A3404B'); shape(ctx, 'M-36 -300 H36 V-310 H-36 Z', '#26304F'); shape(ctx, 'M-20 -310 V-346 H20 V-310 Z', lit ? '#FFF7CD' : '#1B2747', '#26304F', 4); shape(ctx, 'M-28 -346 L0 -380 L28 -346 Z', '#A3404B'); oval(ctx, 0, -108, 8, 12, '#1B2747');
  shape(ctx, 'M64 -84 V-120 L90 -142 L118 -120 V-84 Z', '#39425F'); shape(ctx, 'M58 -118 L90 -148 L124 -118 Z', '#6E3140'); box(ctx, 80, -112, 9, 12, '#FDE68A'); box(ctx, 96, -112, 9, 12, '#FDE68A'); ctx.restore();
  if (lit) { glow(ctx, lx, top, 170 * s, 'rgba(255,240,190,0.75)'); const x = w * 0.2 + Math.sin(t * 0.2) * 10; ctx.save(); ctx.translate(x, hy + 46 * s); ctx.scale(s, s); shape(ctx, 'M-80 0 H84 L66 32 H-62 Z', '#1E2746'); box(ctx, -46, -26, 84, 26, '#F1E3C8'); box(ctx, -8, -58, 18, 32, '#A3404B'); for (let i = 0; i < 5; i++) box(ctx, -38 + i * 15, -18, 8, 8, '#FDE68A'); ctx.restore(); } else { ctx.save(); ctx.scale(w / 800, 1); fog(ctx, t, hy, 0.2); ctx.restore(); }
}
