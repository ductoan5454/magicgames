import { roundRect } from '@magic-games/game-engine';
import type { Kind, Relic, SkillId, Tile } from './logic';

type Ctx = CanvasRenderingContext2D;
const el = (c: Ctx, fill: string, x: number, y: number, rx: number, ry: number, rot = 0) => { c.fillStyle = fill; c.beginPath(); c.ellipse(x, y, rx, ry, rot, 0, 7); c.fill(); };
const poly = (c: Ctx, fill: string, ...p: number[]) => { c.fillStyle = fill; c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i]!, p[i + 1]!); c.closePath(); c.fill(); };
const line = (c: Ctx, color: string, w: number, ...p: number[]) => { c.strokeStyle = color; c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i]!, p[i + 1]!); c.stroke(); };
const glow = (c: Ctx, x: number, y: number, r: number, rgb: string, a: number) => { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(${rgb},${a})`); g.addColorStop(1, `rgba(${rgb},0)`); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); };

/** Night sky, mountains and the foot of the watchtower, drawn once per window size. */
export function backdrop(c: Ctx, w: number, h: number): void {
  const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#0E1230'); g.addColorStop(0.45, '#2B2452'); g.addColorStop(0.75, '#4B2F55'); g.addColorStop(1, '#1A1530'); c.fillStyle = g; c.fillRect(0, 0, w, h);
  for (let i = 0; i < 90; i++) el(c, `rgba(255,240,214,${0.15 + (i % 6) * 0.09})`, (i * 137.5) % w, (i * 71.3) % (h * 0.55), 0.8 + (i % 3) * 0.5, 0.8 + (i % 3) * 0.5);
  glow(c, w * 0.82, h * 0.13, 130, '233,214,190', 0.35); el(c, '#F2E3C6', w * 0.82, h * 0.13, 30, 30); el(c, '#2A2450', w * 0.82 + 13, h * 0.13 - 7, 26, 26);
  for (const [base, amp, color] of [[0.42, 60, '#231F48'], [0.52, 46, '#1C1A3C'], [0.63, 34, '#151430']] as const) { c.fillStyle = color; c.beginPath(); c.moveTo(0, h); for (let x = 0; x <= w + 20; x += 20) c.lineTo(x, h * base - Math.abs(Math.sin(x * 0.011 + base * 40)) * amp - Math.abs(Math.sin(x * 0.029 + base * 9)) * amp * 0.45); c.lineTo(w + 20, h); c.fill(); }
}
export function drawTile(c: Ctx, t: Tile, x: number, y: number, z: number, seed: number): void {
  const r = z / 2 - 2;
  c.fillStyle = '#171631'; roundRect(c, x - r, y - r + 4, r * 2, r * 2, 9); c.fill();
  if (t === 2) { const g = c.createLinearGradient(0, y - r, 0, y + r); g.addColorStop(0, '#05050F'); g.addColorStop(1, '#17133A'); c.fillStyle = g; roundRect(c, x - r, y - r, r * 2, r * 2 + 3, 9); c.fill(); c.strokeStyle = '#3E3A66'; c.lineWidth = 2; c.stroke(); for (let i = 0; i < 4; i++) poly(c, '#2C2850', x - r + 5 + i * r * 0.48, y - r + 1, x - r + 5 + (i + 0.8) * r * 0.48, y - r + 1, x - r + 5 + (i + 0.35) * r * 0.48, y - r + 7 + ((seed + i) % 3) * 4); return; }
  const g = c.createLinearGradient(0, y - r, 0, y + r); const hue = seed % 3; g.addColorStop(0, ['#6D6A92', '#67668F', '#73709A'][hue]!); g.addColorStop(1, ['#4F4C76', '#4B4A73', '#54517C'][hue]!); c.fillStyle = g; roundRect(c, x - r, y - r, r * 2, r * 2, 9); c.fill();
  c.strokeStyle = 'rgba(255,255,255,0.14)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x - r + 8, y - r + 1.5); c.lineTo(x + r - 8, y - r + 1.5); c.stroke();
  if (seed % 4 === 1) line(c, 'rgba(24,22,52,0.35)', 1.6, x - r * 0.6, y + r * 0.2, x - r * 0.2, y + r * 0.42, x - r * 0.1, y + r * 0.75); if (seed % 5 === 2) for (const k of [0, 1, 2]) el(c, 'rgba(122,170,120,0.4)', x + r * 0.5 + k * 4, y - r * 0.6 + (k % 2) * 5, 3.4, 2.4);
  if (t === 1) { const s = z / 74; el(c, 'rgba(8,8,24,0.4)', x, y + 22 * s, 27 * s, 10 * s); c.fillStyle = '#3B3862'; roundRect(c, x - 23 * s, y - 32 * s, 46 * s, 56 * s, 9 * s); c.fill(); c.fillStyle = '#8784AE'; roundRect(c, x - 23 * s, y - 40 * s, 46 * s, 26 * s, 9 * s); c.fill(); c.fillStyle = '#A5A2C8'; roundRect(c, x - 17 * s, y - 37 * s, 34 * s, 15 * s, 6 * s); c.fill(); line(c, '#2B2850', 2 * s, x - 20 * s, y + 4 * s, x + 20 * s, y + 4 * s); line(c, '#2B2850', 2 * s, x + 4 * s, y - 13 * s, x + 4 * s, y + 4 * s); line(c, '#2B2850', 2 * s, x - 7 * s, y + 4 * s, x - 7 * s, y + 23 * s); }
  if (t === 3) { const s = z / 74; for (const [a, b, k] of [[-17, 14, 0], [0, 18, 1], [17, 12, 2], [-9, -4, 3], [10, -7, 4]] as const) { line(c, '#2E5A3A', 5 * s, x + a * s, y + b * s, x + (a + (k % 2 ? 7 : -7)) * s, y + (b - 17) * s); line(c, '#69A45B', 2 * s, x + a * s, y + b * s, x + (a + (k % 2 ? 7 : -7)) * s, y + (b - 17) * s); poly(c, '#FF9B8A', x + (a + (k % 2 ? 7 : -7)) * s, y + (b - 25) * s, x + (a + (k % 2 ? 11 : -3)) * s, y + (b - 14) * s, x + (a + (k % 2 ? 3 : -11)) * s, y + (b - 14) * s); } }
}
const eyes = (c: Ctx, x: number, y: number, gap: number, r: number, color: string) => { for (const k of [-1, 1]) { el(c, color, x + k * gap, y, r, r * 1.15); el(c, '#1A1024', x + k * gap, y + r * 0.2, r * 0.45, r * 0.6); } };

/** Units are drawn in a box of about 60×80 around the feet at (0, 0); face is -1 or 1. */
export function drawUnit(c: Ctx, kind: Kind, x: number, y: number, z: number, clock: number, o: { face?: number; white?: number; ice?: boolean; alpha?: number; squash?: number } = {}): void {
  const s = z / 74, bob = Math.sin(clock * 3.2 + x * 0.05) * 1.4;
  c.save(); c.globalAlpha *= o.alpha ?? 1; c.translate(x, y + 20 * s); c.scale(s * (o.face ?? 1) * (1 + (o.squash ?? 0)), s * (1 - (o.squash ?? 0)));
  el(c, 'rgba(8,6,24,0.42)', 0, 2, kind === 'bell' || kind === 'queen' ? 29 : 21, 7);
  if (o.white) c.filter = `brightness(${1 + o.white * 2.2})`; else if (o.ice) c.filter = 'saturate(0.35) brightness(1.25)';
  if (kind === 'hearth') {
    poly(c, '#3E2B25', -25, 0, -17, -20, 17, -20, 25, 0); poly(c, '#6B4A38', -21, -3, -15, -19, 15, -19, 21, -3); c.fillStyle = '#A06B45'; roundRect(c, -23, -29, 46, 12, 5); c.fill(); c.fillStyle = '#D79B5C'; roundRect(c, -20, -29, 40, 5, 2.5); c.fill();
    glow(c, 0, -46, 52, '255,180,80', 0.5 + Math.sin(clock * 9) * 0.06); const f = (k: number) => Math.sin(clock * 8 + k) * 3;
    for (const [w, h, col] of [[17, 46, '#FF7A2E'], [12, 34, '#FFB43A'], [6.5, 21, '#FFF2B0']] as const) { c.fillStyle = col; c.beginPath(); c.moveTo(-w, -30); c.bezierCurveTo(-w * 1.3, -30 - h * 0.45, -w * 0.2 + f(w), -30 - h * 0.6, f(w) * 0.8, -30 - h); c.bezierCurveTo(w * 0.35 + f(w), -30 - h * 0.6, w * 1.3, -30 - h * 0.4, w, -30); c.fill(); }
  } else if (kind === 'hero') {
    c.translate(0, bob); glow(c, 22, -48, 26, '120,225,255', 0.55); line(c, '#8A5A36', 4, 21, 0, 21, -42); poly(c, '#7DE3FF', 21, -58, 28, -48, 21, -38, 14, -48); poly(c, '#E6FBFF', 21, -55, 24.5, -48, 21, -44, 18, -48);
    poly(c, '#1F5FA8', -17, 0, -13, -29, 13, -29, 17, 0); poly(c, '#2F81D6', -13, 0, -10, -29, 6, -29, 9, 0); c.fillStyle = '#F6C445'; c.fillRect(-14, -13, 28, 4); el(c, '#F6CDA5', 18, -24, 4.5, 4.5); el(c, '#1F5FA8', -16, -19, 5, 8, 0.3);
    el(c, '#2468B8', 0, -40, 18, 17); poly(c, '#2468B8', -14, -48, -20, -61, 2, -55); el(c, '#F9D7B2', 3, -38, 12.5, 11.5); el(c, '#6B3F22', 0, -45.5, 12, 5.5, -0.15); for (const k of [-1.5, 8]) el(c, '#2A1B22', k, -37, 1.9, 2.8); el(c, 'rgba(240,110,110,0.45)', 11, -32.5, 3, 2); line(c, '#7A3B2C', 1.6, 1.5, -31.5, 4, -30.5, 6.5, -31.5);
  } else if (kind === 'raider') {
    c.translate(0, bob); line(c, '#DCE4F2', 5, 21, -18, 27, -37); line(c, '#7A4A2A', 5, 19, -13, 21, -18); el(c, '#8E2F43', 0, -19, 18, 19); el(c, '#B8465A', -3, -22, 13, 14); poly(c, '#6B1F33', -17, -26, -23, -46, -5, -36); poly(c, '#6B1F33', 17, -26, 23, -46, 5, -36); eyes(c, 2, -24, 6.5, 4.6, '#FFE27A'); line(c, '#35101C', 2.4, -5, -12, -1, -15, 3, -12, 7, -15, 10, -12);
  } else if (kind === 'archer') {
    c.translate(0, bob); poly(c, '#235744', -15, 0, -11, -30, 11, -30, 15, 0); el(c, '#2F7A5C', 0, -34, 16, 16); poly(c, '#2F7A5C', -14, -41, 0, -62, 14, -41); el(c, '#142B25', 2, -32, 10.5, 9.5); eyes(c, 3, -33, 4.6, 3.2, '#A9FF9E'); c.strokeStyle = '#C98B4A'; c.lineWidth = 4; c.beginPath(); c.arc(12, -20, 17, -1.25, 1.25); c.stroke(); line(c, '#EDE7D8', 1.4, 17.5, -36, 14, -20, 17.5, -4); line(c, '#EDE7D8', 2, 4, -20, 31, -20); poly(c, '#EDE7D8', 35, -20, 28, -24, 28, -16);
  } else if (kind === 'bomber') {
    c.translate(0, bob * 0.5); el(c, '#A85418', 0, -17, 23, 18); el(c, '#D9772B', -3, -20, 18, 14); el(c, '#F0A050', -3, -11, 11, 8); eyes(c, 2, -26, 6, 4.2, '#FFF4C9'); line(c, '#4A1E08', 2.4, -3, -16, 8, -16); el(c, '#23263B', 10, -46, 12, 12); el(c, '#5A607F', 6, -50, 4, 3); line(c, '#C9A063', 2.6, 16, -56, 21, -63); el(c, '#FFD35A', 22, -65, 3.5 + Math.sin(clock * 20), 3.5); line(c, '#A85418', 7, -14, -28, -3, -38); line(c, '#A85418', 7, 17, -26, 18, -37);
  } else if (kind === 'boar') {
    c.translate(0, bob * 0.6); for (const k of [-15, -6, 7, 15]) { c.fillStyle = '#3A2530'; c.fillRect(k - 3, -9, 6, 10); } el(c, '#5C3B48', -3, -20, 24, 15); poly(c, '#33202B', -23, -27, -16, -41, -8, -32, -2, -44, 5, -32); el(c, '#734B59', 15, -21, 13, 12); el(c, '#C98592', 26, -18, 5, 6); el(c, '#4A2434', 27, -20, 1.2, 1.6); el(c, '#4A2434', 27, -16, 1.2, 1.6); poly(c, '#FFF3DA', 17, -12, 27, -9, 28, -21, 23, -13); el(c, '#FF7A5C', 15, -25, 3.4, 3.4); el(c, '#1A1024', 16, -25, 1.5, 1.8); poly(c, '#5C3B48', 5, -29, 7, -41, 14, -31);
  } else if (kind === 'guard') {
    c.translate(0, bob * 0.5); poly(c, '#434B6C', -17, 0, -15, -30, 15, -30, 17, 0); el(c, '#6B7599', 0, -37, 15, 15); c.fillStyle = '#29304C'; c.fillRect(-11, -41, 24, 7); eyes(c, 3, -37.5, 5, 2.6, '#8AD8FF'); poly(c, '#D2495A', -4, -50, 0, -66, 6, -50); c.fillStyle = '#8D97BC'; roundRect(c, 3, -31, 25, 31, 7); c.fill(); c.fillStyle = '#C6CEE8'; roundRect(c, 6, -28, 19, 24, 5); c.fill(); poly(c, '#D2495A', 15.5, -25, 22, -16, 15.5, -7, 9, -16);
  } else if (kind === 'caller') {
    c.translate(0, bob * 1.6 - 3); poly(c, '#4B2E83', -18, 2, -8, -36, 8, -36, 18, 2, 9, -4, 0, 3, -9, -4); poly(c, '#6B47B3', -8, 0, -4, -36, 6, -36, 8, 0); el(c, '#EDE6F7', 1, -43, 12, 13); el(c, '#2B1748', -3.5, -43, 3.3, 4.6); el(c, '#2B1748', 6, -43, 3.3, 4.6); el(c, '#D78BFF', -3.5, -43, 1.4, 1.8); el(c, '#D78BFF', 6, -43, 1.4, 1.8); for (const k of [-1, 1]) line(c, '#CDBFA8', 4, k * 9, -51, k * 19, -59, k * 16, -70); glow(c, 24, -32, 16, '205,130,255', 0.8); el(c, '#E9C6FF', 24, -32, 5, 5);
  } else if (kind === 'bell') {
    c.translate(0, bob * 0.4); line(c, '#5B4326', 9, -15, 0, -15, -9); line(c, '#5B4326', 9, 15, 0, 15, -9); c.fillStyle = '#8A6422'; c.beginPath(); c.moveTo(-31, -8); c.bezierCurveTo(-22, -26, -25, -68, 0, -70); c.bezierCurveTo(25, -68, 22, -26, 31, -8); c.fill(); c.fillStyle = '#C7963A'; c.beginPath(); c.moveTo(-24, -11); c.bezierCurveTo(-17, -28, -19, -62, -2, -64); c.bezierCurveTo(12, -62, 10, -26, 15, -11); c.fill(); c.fillStyle = '#5E4214'; roundRect(c, -33, -13, 66, 9, 4); c.fill(); eyes(c, 1, -40, 9, 6.5, '#FF8E5A'); line(c, '#3F2A0A', 3, -10, -24, -4, -27, 2, -24, 8, -27, 13, -24); el(c, '#5E4214', 0, -74, 7, 6);
  } else {
    c.translate(0, bob - 2); for (const k of [-1, 1]) { c.save(); c.scale(k, 1); c.rotate(Math.sin(clock * 2.4) * 0.06); poly(c, '#2A1A44', 6, -38, 30, -64, 37, -44, 32, -40, 36, -26, 28, -27, 29, -12, 10, -16); poly(c, '#4A2E72', 8, -36, 28, -57, 31, -43, 25, -32, 12, -22); c.restore(); }
    poly(c, '#371C59', -20, 2, -9, -42, 9, -42, 20, 2); poly(c, '#7A2F6B', -7, 2, -4, -40, 5, -40, 8, 2); el(c, '#E9D9EE', 1, -50, 11.5, 12.5); poly(c, '#1D1030', -13, -52, -10, -66, 12, -66, 14, -52, 6, -58, -4, -58); poly(c, '#FFCB47', -12, -63, -14, -78, -6, -70, 1, -82, 8, -70, 16, -78, 13, -63); el(c, '#E03E6B', 1, -68, 2.6, 3); eyes(c, 2, -49, 5, 3.4, '#FF5C8A'); line(c, '#8E1F48', 2, -2, -42, 6, -42);
  }
  c.restore();
  if (o.ice) { c.save(); c.globalAlpha *= 0.45; c.fillStyle = '#BFF0FF'; roundRect(c, x - 25 * s, y - 38 * s, 50 * s, 62 * s, 10); c.fill(); c.globalAlpha *= 1.6; c.strokeStyle = '#EFFFFF'; c.lineWidth = 2; c.stroke(); c.restore(); }
}
export function heart(c: Ctx, x: number, y: number, r: number, color: string): void {
  c.fillStyle = color; c.beginPath(); c.moveTo(x, y + r * 0.95); c.bezierCurveTo(x - r * 1.5, y - r * 0.1, x - r * 0.8, y - r * 1.15, x, y - r * 0.35); c.bezierCurveTo(x + r * 0.8, y - r * 1.15, x + r * 1.5, y - r * 0.1, x, y + r * 0.95); c.fill();
}
export function flame(c: Ctx, x: number, y: number, r: number, color: string): void {
  c.fillStyle = color; c.beginPath(); c.moveTo(x, y - r * 1.15); c.bezierCurveTo(x + r * 1.3, y - r * 0.1, x + r * 0.85, y + r, x, y + r); c.bezierCurveTo(x - r * 0.95, y + r, x - r * 1.05, y - r * 0.05, x, y - r * 1.15); c.fill();
}
/** Skill and relic symbols, all in a circle of radius r. */
export function icon(c: Ctx, id: SkillId | Relic | 'heal' | 'fuel', x: number, y: number, r: number, color = '#fff'): void {
  c.save(); c.translate(x, y); c.scale(r / 20, r / 20); const L = (w: number, ...p: number[]) => line(c, color, w, ...p), P = (...p: number[]) => poly(c, color, ...p);
  const ring = (q: number, a = 0, b = 7) => { c.strokeStyle = color; c.lineWidth = 3.4; c.lineCap = 'round'; c.beginPath(); c.arc(0, 0, q, a, b); c.stroke(); };
  switch (id) {
    case 'strike': L(5, -11, 11, 9, -9); P(14, -15, 5, -12, 12, -5); L(4, -13, 2, -2, 13); break;
    case 'hook': L(4, -14, 12, 0, -2); c.strokeStyle = color; c.lineWidth = 4; c.beginPath(); c.arc(5, -8, 8, 2.3, 6.6); c.stroke(); P(13, -13, 17, -3, 8, -5); break;
    case 'dash': L(4, -15, -8, -3, -8); L(4, -17, 0, -2, 0); L(4, -15, 8, -3, 8); P(17, 0, 2, -12, 2, 12); break;
    case 'bolt': P(4, -17, -11, 3, -1, 3, -5, 17, 11, -4, 1, -4); break;
    case 'quake': ring(5); ring(11, 0.4, 2.7); ring(11, 3.5, 5.9); ring(17, 0.7, 2.4); ring(17, 3.8, 5.6); break;
    case 'swap': L(4, -14, -6, 9, -6); P(17, -6, 7, -13, 7, 1); L(4, 14, 7, -9, 7); P(-17, 7, -7, 0, -7, 14); break;
    case 'frost': for (let k = 0; k < 3; k++) { const a = (k * Math.PI) / 3, u = Math.cos(a) * 16, v = Math.sin(a) * 16; L(3.4, -u, -v, u, v); } for (let k = 0; k < 6; k++) { const a = (k * Math.PI) / 3; el(c, color, Math.cos(a) * 16, Math.sin(a) * 16, 3, 3); } break;
    case 'vault': c.strokeStyle = color; c.lineWidth = 4; c.beginPath(); c.arc(0, 6, 13, Math.PI, 5.6); c.stroke(); P(16, 7, 5, 0, 17, -6); el(c, color, -13, 12, 4, 3); break;
    case 'twist': ring(13, -0.6, 3.9); P(17, -13, 15, 2, 3, -6); el(c, color, 0, 0, 4, 4); break;
    case 'ward': P(0, -17, 14, -11, 12, 5, 0, 17, -12, 5, -14, -11); poly(c, 'rgba(20,20,50,0.55)', 0, -10, 8, -7, 7, 3, 0, 10); break;
    case 'crash': P(-16, -5, -4, -3, -6, -15, 2, -5, 12, -13, 8, -1, 17, 5, 6, 6, 5, 16, -2, 7, -12, 13, -8, 3); break;
    case 'stride': P(-8, -15, 3, -15, 4, 2, 15, 8, 15, 14, -8, 14); L(3, -16, -6, -12, -6); L(3, -17, 2, -12, 2); break;
    case 'reaper': L(4, -8, 16, 5, -13); c.strokeStyle = color; c.lineWidth = 5; c.beginPath(); c.arc(-3, 0, 14, 4.9, 6.6); c.stroke(); break;
    case 'mender': case 'heal': heart(c, 0, 0, 15, color); poly(c, 'rgba(20,20,50,0.6)', -2, -7, 2, -7, 2, -2, 7, -2, 7, 2, 2, 2, 2, 7, -2, 7, -2, 2, -7, 2, -7, -2, -2, -2); break;
    case 'spark': for (let k = 0; k < 8; k++) { const a = (k * Math.PI) / 4, q = k % 2 ? 11 : 17; L(3, Math.cos(a) * 7, Math.sin(a) * 7, Math.cos(a) * q, Math.sin(a) * q); } el(c, color, 0, 0, 5, 5); break;
    case 'roots': L(5, 0, -15, 0, 4); L(4, 0, 0, -12, 14); L(4, 0, 0, 12, 14); L(4, 0, 2, 0, 16); L(3, 0, -9, 9, -15); L(3, 0, -7, -9, -13); break;
    case 'fuel': flame(c, 0, 0, 16, color); break;
  }
  c.restore();
}
