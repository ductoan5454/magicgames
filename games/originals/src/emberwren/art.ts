import { createRng } from '@magic-games/game-engine';
import { oval, shape } from '../../lib/portrait';
import { MAPS, type FoeKind, type MapId } from './story';

type Ctx = CanvasRenderingContext2D;
export const T = 60;
export function glow(ctx: Ctx, x: number, y: number, r: number, color: string, a = 1): void {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, color); g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.save(); ctx.globalAlpha *= a; ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2); ctx.restore();
}
/** Blends two #rrggbb colours. */
export function mix(a: string, b: string, k: number): string { const p = (s: string, i: number) => parseInt(s.slice(1 + i * 2, 3 + i * 2), 16); return `rgb(${[0, 1, 2].map((i) => Math.round(p(a, i) + (p(b, i) - p(a, i)) * k)).join(',')})`; }
function canvas(w: number, h: number, s: number, draw: (c: Ctx) => void): HTMLCanvasElement { const c = document.createElement('canvas'); c.width = Math.ceil(w * s); c.height = Math.ceil(h * s); const g = c.getContext('2d')!; g.scale(s, s); draw(g); return c; }
const memo = new Map<string, HTMLCanvasElement>();
const once = (k: string, make: () => HTMLCanvasElement) => { let c = memo.get(k); if (!c) memo.set(k, c = make()); return c; };

const COLD: Record<MapId, [string, string, string]> = { village: ['#DCE8F7', '#C9D9EE', '#B3C4DE'], wood: ['#C6D8EC', '#B2C7E0', '#9FB4D0'], lake: ['#D5E6F5', '#BFD5EA', '#A9BFD9'], spire: ['#A9BEDF', '#98AED3', '#7F96C0'] };
export function ground(m: MapId, warm: boolean): HTMLCanvasElement {
  return once(`g:${m}:${warm}`, () => {
    const rows = MAPS[m].rows, W = rows[0]!.length, H = rows.length, c = warm ? ['#8CC665', '#7AB757', '#D9B77E'] as const : COLD[m];
    return canvas(W * T, H * T, 1.25, (g) => {
      const r = createRng(m.length * 77 + 5);
      g.fillStyle = c[0]; g.fillRect(0, 0, W * T, H * T);
      for (let i = 0; i < W * H * 1.2; i++) oval(g, r() * W * T, r() * H * T, 20 + r() * 46, 10 + r() * 20, i % 2 ? c[1] : warm ? '#97D06F' : '#EDF4FC');
      const paint = (test: (ch: string) => boolean, fill: string, grow: number) => { g.fillStyle = fill; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (test(rows[y]![x]!)) { g.beginPath(); g.roundRect(x * T - grow, y * T - grow, T + grow * 2, T + grow * 2, 24); g.fill(); const right = test(rows[y]![x + 1] ?? ''), down = test(rows[y + 1]?.[x] ?? ''); if (right) g.fillRect(x * T + T / 2, y * T - grow, T, T + grow * 2); if (down) g.fillRect(x * T - grow, y * T + T / 2, T + grow * 2, T); if (right && down && test(rows[y + 1]?.[x + 1] ?? '')) g.fillRect(x * T + 30, y * T + 30, T, T); } };
      const road = (ch: string) => '=SEi'.includes(ch) || (m !== 'spire' && ch === 'F');
      paint(road, warm ? '#B98F58' : mix(c[2], '#8DA3C8', 0.55), 2); paint(road, c[2], -5);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (road(rows[y]![x]!)) for (let k = 0; k < 4; k++) oval(g, x * T + 10 + r() * 40, y * T + 10 + r() * 40, 3 + r() * 4, 2 + r() * 2, warm ? 'rgba(120,80,40,0.25)' : 'rgba(90,115,155,0.28)');
      const water = (ch: string) => ch === 'w';
      paint(water, warm ? '#E5CF9A' : '#EFF7FF', 12); paint(water, warm ? '#3BA7C9' : '#93C5E6', 0);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (water(rows[y]![x]!)) { g.strokeStyle = warm ? 'rgba(255,255,255,0.45)' : 'rgba(255,255,255,0.8)'; g.lineWidth = 2; g.beginPath(); const a = x * T + r() * 30, b = y * T + r() * 50; if (warm) { g.moveTo(a, b); g.quadraticCurveTo(a + 9, b - 6, a + 18, b); g.quadraticCurveTo(a + 27, b + 6, a + 36, b); } else { g.moveTo(a, b); g.lineTo(a + 20 * r(), b + 18); g.lineTo(a + 34, b + 10 + 20 * r()); } g.stroke(); }
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (rows[y]![x] === ',') for (let k = 0; k < 5; k++) { const a = x * T + 8 + r() * 44, b = y * T + 12 + r() * 40; if (warm) { oval(g, a, b, 5, 5, ['#F472B6', '#FDE047', '#FFFFFF', '#C084FC'][k % 4]!); oval(g, a, b, 2, 2, '#F59E0B'); } else { g.strokeStyle = '#8FA9CB'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(a - 5, b - 9); g.lineTo(a, b); g.lineTo(a + 5, b - 11); g.stroke(); } }
    });
  });
}
function pine(g: Ctx, warm: boolean, v: number): void {
  oval(g, 45, 112, 32, 9, 'rgba(20,40,80,0.25)'); shape(g, 'M39 92 h12 v20 h-12 Z', '#6B4A34');
  const a = warm ? ['#2F8F4E', '#3BA55D', '#4FBF72'][v % 3]! : ['#2E5D73', '#35677F', '#2A5468'][v % 3]!, d = warm ? '#24743E' : '#224A5E';
  for (const [y, w] of [[100, 38], [74, 31], [48, 23]] as const) { g.fillStyle = a; g.beginPath(); g.moveTo(45, y - 46); g.quadraticCurveTo(45 + w * 0.6, y - 12, 45 + w, y); g.quadraticCurveTo(45, y + 10, 45 - w, y); g.quadraticCurveTo(45 - w * 0.6, y - 12, 45, y - 46); g.fill(); g.fillStyle = d; g.globalAlpha = 0.45; g.beginPath(); g.moveTo(45, y - 46); g.quadraticCurveTo(45 + w * 0.6, y - 12, 45 + w, y); g.quadraticCurveTo(56, y + 7, 45, y + 5); g.fill(); g.globalAlpha = 1;
    if (!warm) { g.fillStyle = '#F4F9FF'; g.beginPath(); g.moveTo(45, y - 47); g.quadraticCurveTo(45 + w * 0.45, y - 20, 45 + w * 0.62, y - 14); g.quadraticCurveTo(50, y - 20, 42, y - 12); g.quadraticCurveTo(36, y - 20, 45 - w * 0.6, y - 13); g.quadraticCurveTo(45 - w * 0.4, y - 22, 45, y - 47); g.fill(); } }
}
function crystal(g: Ctx, v: number): void { oval(g, 45, 110, 36, 10, 'rgba(10,20,60,0.3)'); const h = [84, 100, 70][v % 3]!; shape(g, `M12 108 L20 70 L34 60 L44 108 Z`, '#6F8FC4'); shape(g, `M28 110 L36 ${110 - h} L52 ${100 - h} L64 ${114 - h} L70 110 Z`, '#8FB2E3'); shape(g, `M52 ${100 - h} L64 ${114 - h} L70 110 L50 110 Z`, '#5C7DB8'); shape(g, `M36 ${110 - h} L52 ${100 - h} L48 110 L40 110 Z`, 'rgba(255,255,255,0.35)'); shape(g, 'M62 110 L68 78 L80 84 L82 110 Z', '#7DA0D6'); }
export function tree(m: MapId, warm: boolean, v: number): HTMLCanvasElement { return once(`t:${m === 'spire'}:${warm}:${v % 3}`, () => canvas(90, 122, 1.5, (g) => m === 'spire' ? crystal(g, v) : pine(g, warm, v))); }
export function house(warm: boolean, v: number): HTMLCanvasElement {
  return once(`h:${warm}:${v}`, () => canvas(200, 190, 1.5, (g) => {
    oval(g, 100, 176, 92, 12, 'rgba(20,40,80,0.25)'); shape(g, 'M24 92 H176 V176 H24 Z', ['#C98F63', '#B7736B', '#9C8BB5'][v % 3]!); for (let i = 0; i < 4; i++) shape(g, `M24 ${108 + i * 20} H176`, '', 'rgba(60,30,20,0.18)', 2);
    shape(g, 'M8 100 L46 32 H154 L192 100 Z', ['#8B3E3A', '#3F5F8A', '#5B4B7A'][v % 3]!); shape(g, 'M126 42 V10 H148 V58 Z', '#7A5A4A');
    if (!warm) shape(g, 'M2 102 L44 26 H156 L198 102 C188 112 180 98 168 104 C156 112 146 96 132 103 C116 112 104 97 90 104 C76 112 64 97 50 103 C36 112 22 98 2 102 Z M122 12 C122 2 152 2 152 12 V18 H122 Z', '#F4F9FF'); 
    shape(g, 'M84 176 V132 C84 118 116 118 116 132 V176 Z', '#5B3420'); oval(g, 109, 152, 3, 3, '#FDE68A');
    for (const x of [40, 132]) { shape(g, `M${x} 124 h30 v28 h-30 Z`, warm ? '#FEF3C7' : '#F6C453', '#5B3420', 4); shape(g, `M${x + 15} 124 v28 M${x} 138 h30`, '', '#5B3420', 3); }
  }));
}
export function hearth(ctx: Ctx, x: number, y: number, lit: boolean, big: boolean, t: number): void {
  ctx.save(); ctx.translate(x, y); if (big) ctx.scale(2, 2); else ctx.scale(1.15, 1.15);
  oval(ctx, 0, 14, 38, 13, 'rgba(20,30,60,0.35)'); shape(ctx, 'M-34 14 L-26 -14 H26 L34 14 Z', '#77839B'); shape(ctx, 'M4 -14 H26 L34 14 H8 Z', '#5C6780'); oval(ctx, 0, -14, 27, 9, '#3A4358'); oval(ctx, 0, -14, 20, 6, lit ? '#FDBA74' : '#1E2536'); shape(ctx, 'M-14 -2 L-6 6 L2 -2 L10 6', '', '#A8B4CC', 2.5);
  if (lit) { flame(ctx, 0, -14, 1.1, t); ctx.restore(); glow(ctx, x, y - 20, big ? 320 : 230, 'rgba(251,146,60,0.55)', 0.9 + Math.sin(t * 9) * 0.08); } else { shape(ctx, 'M-14 -14 L-4 -34 L4 -20 L12 -30 L18 -14 Z', '#BFE1F5'); ctx.restore(); }
}
export function flame(ctx: Ctx, x: number, y: number, s: number, t: number): void {
  ctx.save(); ctx.translate(x, y); ctx.scale(s * (1 + Math.sin(t * 13) * 0.05), s * (1 + Math.sin(t * 11 + 1) * 0.09));
  shape(ctx, 'M-17 0 C-24 -22 -8 -26 -7 -46 C6 -36 6 -28 10 -24 C13 -30 13 -34 12 -38 C25 -22 24 -8 17 0 C10 6 -10 6 -17 0 Z', '#F97316'); shape(ctx, 'M-10 0 C-13 -14 -3 -18 -2 -30 C8 -20 13 -9 9 0 C5 4 -6 4 -10 0 Z', '#FDE047'); ctx.restore();
}
export interface Dress { skin: string; hair: string; coat: string; scarf?: string; hat?: string; beard?: string; crown?: string; tall?: number }
export const DRESS: Record<string, Dress> = {
  wren: { skin: '#F0C3A0', hair: '#5B2E1D', coat: '#C2503A', scarf: '#DC2626' }, bram: { skin: '#D9A47E', hair: '#E2E8F0', coat: '#4B5A7A', beard: '#E2E8F0' }, oda: { skin: '#E7B896', hair: '#CBD5E1', coat: '#7B4B94' }, pip: { skin: '#F2C9A8', hair: '#D9A441', coat: '#3F7F5F', scarf: '#F2B632', tall: 0.8 },
  rook: { skin: '#A86F4B', hair: '#1F1720', coat: '#6B4A34', hat: '#5B4B36' }, tobb: { skin: '#D9A47E', hair: '#6B7280', coat: '#1E5F74', beard: '#8D9AA8', hat: '#24507A' }, sister: { skin: '#F0C3A0', hair: '#5B2E1D', coat: '#3B6CA8', tall: 1.15 },
};
/** Little person; (x, y) is at the feet, about 70 units tall. face: -1 left, 1 right; back: seen from behind. */
export function chibi(ctx: Ctx, x: number, y: number, s: number, d: Dress, face: number, back: boolean, step: number, t: number): void {
  const k = s * (d.tall ?? 1), bob = Math.abs(Math.sin(step)) * 3 + Math.sin(t * 2.5) * 0.8;
  ctx.save(); ctx.translate(x, y); ctx.scale(k, k); oval(ctx, 0, 0, 17, 6, 'rgba(20,30,70,0.3)'); ctx.scale(face < 0 ? -1 : 1, 1);
  for (const e of [-1, 1]) { const l = Math.sin(step + (e > 0 ? Math.PI : 0)) * 5; oval(ctx, e * 6 + l * 0.5, -4 - Math.max(0, l) * 0.6, 6, 6, '#3A2A2A'); }
  ctx.translate(0, -bob);
  shape(ctx, 'M-15 -6 C-17 -22 -11 -32 0 -32 C11 -32 17 -22 15 -6 C8 -2 -8 -2 -15 -6 Z', d.coat); shape(ctx, 'M3 -32 C12 -31 17 -22 15 -6 C12 -4 8 -3 5 -3 C9 -14 8 -24 3 -32 Z', 'rgba(0,0,0,0.14)');
  if (d.coat === '#3B6CA8' || d === DRESS.oda || d === DRESS.wren || d === DRESS.sister) oval(ctx, 0, -38, 23, 21, d.hair);
  oval(ctx, 0, -46, 20, 19, d.skin);
  if (!back) {
    const b = t % 3.4 > 3.28; for (const e of [-1, 1]) if (b) { ctx.strokeStyle = '#2A1A20'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(4 + e * 7 - 3, -44); ctx.lineTo(4 + e * 7 + 3, -44); ctx.stroke(); } else { oval(ctx, 4 + e * 7, -44, 3, 4.6, '#2A1A20'); oval(ctx, 5 + e * 7, -46, 1.2, 1.5, '#fff'); }
    oval(ctx, 4 - 13, -38, 3.6, 2.2, 'rgba(244,114,114,0.4)'); oval(ctx, 4 + 13, -38, 3.6, 2.2, 'rgba(244,114,114,0.4)');
    if (d.beard) shape(ctx, 'M-14 -42 C-14 -24 16 -20 21 -42 C14 -36 -4 -36 -14 -42 Z', d.beard);
  }
  if (back) oval(ctx, 0, -48, 21, 20, d.hair); else shape(ctx, 'M-21 -42 C-27 -66 -8 -70 2 -69 C18 -70 26 -56 20 -44 C16 -52 10 -56 2 -57 C-8 -56 -16 -52 -21 -42 Z', d.hair);
  if (d.hat) { shape(ctx, 'M-22 -52 C-22 -74 22 -74 22 -52 C8 -58 -8 -58 -22 -52 Z', d.hat); shape(ctx, 'M-23 -52 C-8 -59 8 -59 23 -52 L23 -47 C8 -54 -8 -54 -23 -47 Z', 'rgba(255,255,255,0.3)'); }
  if (d.crown) shape(ctx, 'M-16 -62 L-20 -84 L-9 -74 L0 -90 L9 -74 L20 -84 L16 -62 Z', d.crown);
  if (d.scarf) { shape(ctx, 'M-15 -32 C-6 -25 8 -25 16 -32 L17 -25 C7 -18 -7 -18 -16 -25 Z', d.scarf); const w = Math.sin(t * 5 + step) * 4; ctx.fillStyle = d.scarf; ctx.beginPath(); ctx.moveTo(-10, -28); ctx.quadraticCurveTo(-24, -26 + w, -34, -20 + w * 1.6); ctx.lineTo(-31, -12 + w * 1.6); ctx.quadraticCurveTo(-20, -18 + w, -9, -20); ctx.fill(); }
  ctx.restore();
}
/** Cinder on the ground, running after Wren. */
export function cinder(ctx: Ctx, x: number, y: number, s: number, face: number, t: number, run: boolean): void {
  glow(ctx, x, y - 12 * s, 70 * s, 'rgba(251,146,60,0.55)');
  ctx.save(); ctx.translate(x, y - (run ? Math.abs(Math.sin(t * 13)) * 5 * s : 0)); ctx.scale((face < 0 ? -1 : 1) * s, s);
  const w = Math.sin(t * 8) * 4; ctx.fillStyle = '#F97316'; ctx.beginPath(); ctx.moveTo(-10, -8); ctx.quadraticCurveTo(-32, -8 + w, -30, -28 + w); ctx.quadraticCurveTo(-20, -20, -8, -14); ctx.fill(); oval(ctx, -29, -25 + w, 4, 6, '#FDE68A', 0.3);
  oval(ctx, 0, -10, 13, 8, '#EA580C'); for (const a of [-8, -3, 5, 9]) oval(ctx, a + (run ? Math.sin(t * 13 + a) * 3 : 0), -2, 2.6, 4, '#7C2D12');
  shape(ctx, 'M4 -24 L6 -38 L13 -28 Z M15 -28 L22 -37 L22 -22 Z', '#C2410C'); oval(ctx, 13, -20, 11, 9.5, '#F97316'); shape(ctx, 'M6 -18 C12 -10 20 -12 28 -16 C22 -18 14 -20 6 -18 Z', '#FFF7ED'); oval(ctx, 27, -17, 2, 1.7, '#431407'); oval(ctx, 16, -22, 1.9, 2.5, '#431407'); shape(ctx, 'M9 -28 C7 -36 13 -36 12 -44 C18 -38 19 -32 16 -28 Z', '#FACC15'); ctx.restore();
}
/** Enemies, drawn about 130 units tall with the feet at (x, y); warm 0..1 melts the frost out of their colours. */
export function foe(ctx: Ctx, k: FoeKind, x: number, y: number, s: number, t: number, warm: number, hurt = 0): void {
  const c = (a: string, b: string) => mix(a, b, warm), eye = mix('#E0F7FF', '#3B1F14', warm), breathe = Math.sin(t * 2.2) * 2;
  ctx.save(); ctx.translate(x + Math.sin(hurt * 60) * hurt * 14, y); ctx.scale(s, s); oval(ctx, 0, 0, k === 'serpent' || k === 'stag' ? 84 : 44, 12, 'rgba(10,20,60,0.3)');
  if (k === 'frostling') {
    const h = Math.abs(Math.sin(t * 3)) * 8; ctx.translate(0, -h); shape(ctx, 'M-36 -10 C-46 -46 -26 -78 0 -96 C26 -78 46 -46 36 -10 C22 2 -22 2 -36 -10 Z', c('#9FD8F5', '#7DD3C0'), c('#5FA8D3', '#3E9C8A'), 3); shape(ctx, 'M-24 -22 C-30 -46 -18 -66 -4 -78 C-12 -58 -14 -40 -10 -20 Z', 'rgba(255,255,255,0.45)');
    for (const a of [-1, 1]) { oval(ctx, a * 12, -40, 6, 8, '#1E3A5F'); oval(ctx, a * 12 + 2, -43, 2, 3, '#fff'); shape(ctx, a < 0 ? 'M-30 -62 L-46 -84 L-20 -74 Z' : 'M30 -62 L46 -84 L20 -74 Z', c('#CFEDFB', '#A7E8D8')); }
    ctx.strokeStyle = '#1E3A5F'; ctx.lineWidth = 3; ctx.beginPath(); if (warm > 0.4) ctx.arc(0, -30, 7, 0.1 * Math.PI, 0.9 * Math.PI); else { ctx.moveTo(-6, -24); ctx.lineTo(0, -28); ctx.lineTo(6, -24); } ctx.stroke();
  }
  if (k === 'owl') {
    ctx.translate(0, -18 + Math.sin(t * 3) * 7); const f = Math.sin(t * 6) * 0.25; for (const a of [-1, 1]) { ctx.save(); ctx.translate(a * 26, -58); ctx.scale(a, 1); ctx.rotate(-0.3 + f); shape(ctx, 'M0 -8 C26 -26 54 -18 70 6 L54 8 L56 22 L40 18 L38 32 L22 24 L4 26 Z', c('#7FA6CF', '#8A6343')); ctx.restore(); }
    shape(ctx, 'M-32 -30 C-38 -84 -24 -106 0 -106 C24 -106 38 -84 32 -30 C20 -4 -20 -4 -32 -30 Z', c('#A9C9E8', '#A87C55')); shape(ctx, 'M-18 -26 C-22 -54 22 -54 18 -26 C10 -12 -10 -12 -18 -26 Z', c('#E2F1FC', '#EAD2B0')); shape(ctx, 'M-28 -92 L-34 -122 L-10 -104 Z M28 -92 L34 -122 L10 -104 Z', c('#7FA6CF', '#8A6343'));
    for (const a of [-1, 1]) { oval(ctx, a * 14, -78, 14, 14, c('#E2F1FC', '#F5E3C5')); oval(ctx, a * 14, -78, 8, 8, c('#38BDF8', '#F59E0B')); oval(ctx, a * 14, -78, warm > 0.5 ? 5 : 2.6, 6, '#0B1530'); } shape(ctx, 'M-5 -68 L5 -68 L0 -56 Z', c('#5C7BA6', '#D97706'));
  }
  if (k === 'hound') {
    ctx.translate(0, breathe * 0.5); const tail = Math.sin(t * (4 + warm * 10)) * 8; shape(ctx, `M48 -58 C70 -64 74 -86 64 -100`, '', c('#8DB4DC', '#A5713F'), 12); ctx.translate(tail * 0.05, 0);
    for (const a of [-34, -18, 26, 42]) shape(ctx, `M${a - 7} -40 h14 v38 h-14 Z`, c('#7BA3CE', '#8F5F33')); shape(ctx, 'M-46 -34 C-52 -72 -20 -82 10 -78 C44 -76 62 -58 54 -34 C30 -24 -20 -22 -46 -34 Z', c('#9CC3E8', '#B9814A')); if (warm < 0.8) for (const a of [-16, 4, 24]) shape(ctx, `M${a - 9} -74 L${a} -96 L${a + 9} -74 Z`, '#E0F2FE');
    shape(ctx, 'M-70 -66 C-74 -98 -34 -104 -24 -80 C-20 -62 -30 -50 -46 -48 L-78 -50 C-84 -58 -78 -64 -70 -66 Z', c('#B3D4F1', '#C8905A')); shape(ctx, 'M-58 -90 L-62 -114 L-44 -98 Z M-38 -92 L-34 -114 L-26 -88 Z', c('#7BA3CE', '#8F5F33')); oval(ctx, -80, -58, 6, 5, '#14213D'); oval(ctx, -56, -78, 4.5, 5.5, eye); oval(ctx, -56, -78, 2, 3, '#0B1530'); shape(ctx, 'M-34 -56 L-22 -50', '', '#DC2626', 6); oval(ctx, -28, -46, 4, 4, '#FDE047'); if (warm > 0.5) shape(ctx, 'M-72 -50 q4 14 10 0 Z', '#F472B6'); else shape(ctx, 'M-76 -50 l3 8 l4 -8 l4 8 l4 -8 Z', '#fff');
  }
  if (k === 'knight') {
    ctx.translate(0, breathe); shape(ctx, 'M-26 -2 V-40 H-6 V-2 Z M6 -2 V-40 H26 V-2 Z', '#5F7EAE'); shape(ctx, 'M-36 -40 C-40 -80 -24 -92 0 -92 C24 -92 40 -80 36 -40 C20 -30 -20 -30 -36 -40 Z', c('#8FB0DC', '#A9B4C8'), '#3F5C8C', 3); shape(ctx, 'M-52 -88 C-52 -104 -26 -100 -26 -84 L-34 -66 L-50 -70 Z M52 -88 C52 -104 26 -100 26 -84 L34 -66 L50 -70 Z', '#C4DAF3'); shape(ctx, 'M-22 -90 V-120 C-22 -140 22 -140 22 -120 V-90 C10 -84 -10 -84 -22 -90 Z', '#A9C4E8', '#3F5C8C', 3); shape(ctx, 'M-16 -114 H16 V-104 H4 V-92 H-4 V-104 H-16 Z', '#0B1530'); for (const a of [-1, 1]) oval(ctx, a * 9, -109, 3.4, 3, mix('#7DD3FC', '#FDE68A', warm)); shape(ctx, 'M0 -136 C-4 -160 -26 -160 -34 -146 C-22 -148 -12 -142 -6 -132 Z', c('#E0F2FE', '#DC2626')); shape(ctx, 'M58 -8 L52 -128 L60 -146 L68 -128 L66 -8 Z', '#E0F2FE', '#5F7EAE', 2); shape(ctx, 'M44 -48 H80 V-40 H44 Z', '#5F7EAE');
  }
  if (k === 'stag') {
    ctx.translate(0, breathe); for (const a of [-52, -30, 34, 54]) shape(ctx, `M${a - 7} -56 L${a + 7} -56 L${a + 5} 0 H${a - 5} Z`, c('#6E93BF', '#6B4A34')); shape(ctx, 'M-66 -52 C-74 -104 -30 -112 10 -106 C54 -104 78 -86 70 -52 C40 -38 -34 -36 -66 -52 Z', c('#8FB6DD', '#8A5F3F')); shape(ctx, 'M-60 -80 C-80 -110 -92 -132 -84 -160 L-48 -156 C-44 -126 -34 -104 -20 -88 Z', c('#A5C8E9', '#9C6E49')); shape(ctx, 'M-86 -182 C-104 -176 -124 -158 -122 -146 C-112 -138 -86 -142 -66 -150 C-46 -160 -54 -188 -86 -182 Z', c('#B8D7F2', '#A87C55')); shape(ctx, 'M-80 -150 C-86 -118 -66 -100 -56 -90 C-56 -112 -62 -136 -80 -150 Z', '#F4F9FF');
    const ant = c('#E3F3FF', '#7A5A3A'); for (const e of [0, 1]) shape(ctx, e ? 'M-60 -180 C-50 -214 -20 -214 -12 -246 M-44 -206 C-40 -226 -46 -236 -40 -250 M-26 -218 C-12 -220 -2 -214 6 -226' : 'M-80 -184 C-90 -216 -118 -218 -120 -250 M-92 -208 C-92 -230 -84 -238 -90 -254 M-108 -222 C-124 -224 -134 -218 -142 -230', '', ant, 9);
    if (warm > 0.2) for (let i = 0; i < 12 * warm; i++) { const p = [[-12, -246], [-120, -250], [-40, -250], [-90, -254], [6, -226], [-142, -230], [-26, -218], [-108, -222], [-44, -206], [-92, -208], [-60, -190], [-80, -196]][i]!; oval(ctx, p[0]!, p[1]!, 11, 8, i % 3 ? '#4FBF72' : '#F9A8D4', i); }
    oval(ctx, -118, -150, 6, 5, '#14213D'); oval(ctx, -86, -164, 5, 6, eye); oval(ctx, -87, -164, 2.4, 3.6, '#0B1530');
  }
  if (k === 'serpent') {
    const w = Math.sin(t * 1.8) * 8, body = c('#7FC4E8', '#2BA39B'), hi = c('#D6F0FF', '#A7F3D0'); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (const [col, lw, o] of [[c('#4C8DBB', '#1B7A74'), 44, 0], [body, 36, 0], [hi, 10, -9]] as const) { ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.beginPath(); ctx.moveTo(96, -14 + o * 0.6); ctx.bezierCurveTo(70, -90, 10, -84 + o, 14, -26 + o * 0.6); ctx.stroke(); ctx.beginPath(); ctx.moveTo(-66 + o, -14); ctx.bezierCurveTo(-94 + o, -90, 4 + o + w, -100, -22 + o + w, -176); ctx.stroke(); }
    ctx.translate(w, 0); shape(ctx, 'M-2 -178 C10 -222 -34 -240 -66 -222 C-92 -206 -104 -190 -96 -180 C-80 -170 -44 -164 -22 -160 C-10 -160 -4 -166 -2 -178 Z', body, c('#4C8DBB', '#1B7A74'), 3); shape(ctx, 'M-94 -182 C-76 -176 -52 -172 -30 -174', '', '#164E63', 3); shape(ctx, 'M-20 -222 L2 -254 L4 -214 L34 -226 L12 -196 L36 -184 L4 -176 Z', c('#E0F6FF', '#F9A8D4')); oval(ctx, -54, -202, 8, 9, eye); oval(ctx, -56, -202, 3.4, 6, '#0B1530'); oval(ctx, -88, -194, 2.5, 2, '#0B1530');
  }
  if (k === 'queen') {
    ctx.translate(0, -14 + Math.sin(t * 1.6) * 5); const dress = c('#4A7FC1', '#3B6CA8'), hair = c('#EAF4FF', '#5B2E1D'); const w = Math.sin(t * 1.8) * 8;
    ctx.fillStyle = hair; ctx.beginPath(); ctx.moveTo(-20, -168); ctx.bezierCurveTo(-60, -130, -48 - w, -60, -74 - w, -24); ctx.bezierCurveTo(-30, -40, 30, -40, 74 - w, -24); ctx.bezierCurveTo(48 - w, -60, 60, -130, 20, -168); ctx.fill();
    shape(ctx, 'M-18 -118 C-26 -80 -60 -30 -66 8 C-30 -4 -12 10 0 2 C12 10 30 -4 66 8 C60 -30 26 -80 18 -118 Z', dress); shape(ctx, 'M4 -118 C16 -60 30 -20 28 2 C40 -2 54 2 66 8 C60 -30 26 -80 18 -118 Z', 'rgba(10,20,60,0.2)'); for (let i = 0; i < 9; i++) oval(ctx, -40 + i * 10, -14 - (i * 37 % 60), 2.5, 2.5, '#E0F2FE');
    shape(ctx, 'M-18 -112 C-44 -92 -58 -76 -66 -88 M18 -112 C44 -100 56 -112 64 -134', '', c('#D6E4F5', '#F0C3A0'), 9); shape(ctx, 'M-22 -122 C-8 -108 8 -108 22 -122 L16 -102 L0 -92 L-16 -102 Z', '#E0F2FE'); oval(ctx, 0, -146, 22, 24, c('#D6E4F5', '#F0C3A0')); shape(ctx, 'M-24 -140 C-30 -178 30 -178 24 -140 C18 -158 8 -162 0 -164 C-8 -162 -18 -158 -24 -140 Z', hair);
    for (const a of [-1, 1]) { oval(ctx, a * 9, -144, 3.4, 5, mix('#0EA5E9', '#5B3420', warm)); shape(ctx, a < 0 ? 'M-15 -153 L-5 -151' : 'M15 -153 L5 -151', '', hair, 2.5); } shape(ctx, warm > 0.7 ? 'M-5 -132 Q0 -128 5 -132' : 'M-5 -131 H5', '', '#7C3A4A', 2.5); if (warm < 1) shape(ctx, 'M-20 -164 L-28 -196 L-12 -180 L0 -206 L12 -180 L28 -196 L20 -164 Z', '#BAE6FD', '#fff', 2); glow(ctx, 66, -140, 40, 'rgba(125,211,252,0.7)');
  }
  ctx.restore();
}
/** Painted backdrop for battles, the title and the endings. */
export function vista(ctx: Ctx, w: number, h: number, m: MapId, t: number, warm: number): void {
  const sky: Record<MapId, [string, string]> = { village: ['#24386B', '#8FA8D4'], wood: ['#182C52', '#6A8DBB'], lake: ['#1D3566', '#9CC0E4'], spire: ['#161B47', '#6B6FB5'] };
  const g = ctx.createLinearGradient(0, 0, 0, h * 0.72); g.addColorStop(0, mix(sky[m][0], '#4F8FD0', warm)); g.addColorStop(1, mix(sky[m][1], '#FCE3B0', warm)); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  const r = createRng(m.length * 31); if (warm < 0.6) for (let i = 0; i < 50; i++) oval(ctx, r() * w, r() * h * 0.4, 1 + r(), 1 + r(), `rgba(255,255,255,${(0.7 - warm) * (0.4 + 0.6 * Math.abs(Math.sin(t + i)))})`);
  const hy = h * 0.56; 
  for (const [k, col, n] of [[0.32, mix('#5F78AE', '#9DB8D9', warm), 4], [0.2, mix('#4A6297', '#7FA8A0', warm), 6]] as const) for (let i = 0; i <= n; i++) { const x = (i + (k > 0.3 ? 0.2 : 0.6)) * w / n - 40, mh = h * k * (0.7 + r() * 0.5), mw = w / n * 0.95; ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(x - mw, hy); ctx.lineTo(x, hy - mh); ctx.lineTo(x + mw, hy); ctx.fill(); ctx.fillStyle = mix('#E6F0FF', '#F8FAFC', warm); ctx.globalAlpha = 0.85; ctx.beginPath(); ctx.moveTo(x, hy - mh); ctx.lineTo(x - mw * 0.27, hy - mh * 0.73); ctx.lineTo(x - mw * 0.08, hy - mh * 0.78); ctx.lineTo(x + mw * 0.06, hy - mh * 0.68); ctx.lineTo(x + mw * 0.27, hy - mh * 0.73); ctx.fill(); ctx.globalAlpha = 1; }
  const f = ctx.createLinearGradient(0, hy - 10, 0, h); f.addColorStop(0, mix(COLD[m][0], '#93CB6B', warm)); f.addColorStop(1, mix('#8CA6CE', '#5E9E4A', warm)); ctx.fillStyle = f; ctx.beginPath(); ctx.moveTo(0, hy + 10); ctx.quadraticCurveTo(w * 0.3, hy - 22, w * 0.6, hy + 4); ctx.quadraticCurveTo(w * 0.85, hy + 18, w, hy - 6); ctx.lineTo(w, h); ctx.lineTo(0, h); ctx.fill();
  if (m === 'lake') { oval(ctx, w * 0.5, hy + h * 0.06, w * 0.42, h * 0.035, mix('#A9D3EE', '#3BA7C9', warm)); }
  for (let i = 0; i < 9; i++) { const x = (i < 5 ? i * w * 0.075 : w - (i - 5) * w * 0.08) - 30, s = 0.9 + r() * 0.7; ctx.drawImage(tree(m, warm > 0.5, i), x - 20, hy + 26 - 110 * s + (i % 2) * 14, 90 * s, 122 * s); }
}
export function snow(ctx: Ctx, w: number, h: number, t: number, a: number, ox = 0, oy = 0): void {
  if (a <= 0.02) return; ctx.fillStyle = `rgba(255,255,255,${0.85 * a})`; ctx.beginPath();
  for (let i = 0; i < 80; i++) { const z = 0.5 + (i % 5) * 0.2, x = (((i * 131.7 + Math.sin(t + i) * 18 + t * 12 * z - ox * z) % w) + w) % w, y = (((i * 77.3 + t * 55 * z - oy * z) % h) + h) % h, r = 1.4 + z * 1.8; ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, 7); } ctx.fill();
}
