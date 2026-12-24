export type Mood = 'calm' | 'smile' | 'sad' | 'angry' | 'shock';
export interface Look {
  skin: string; hair: string; coat: string; trim: string; eyes?: string;
  style: 'short' | 'bob' | 'bun' | 'bald' | 'long' | 'braids';
  hat?: 'cap' | 'beret' | 'hood' | 'crown' | 'scarf'; hatColor?: string;
  beard?: string; glasses?: boolean; old?: boolean; blush?: string;
  /** Draw something other than a person (animals, spirits). Origin: chest centre, y up is negative. */
  custom?: (ctx: CanvasRenderingContext2D, mood: Mood, mouth: number, blink: boolean, clock: number) => void;
}
type Ctx = CanvasRenderingContext2D;
export function oval(ctx: Ctx, x: number, y: number, rx: number, ry: number, fill: string, rot = 0): void {
  ctx.fillStyle = fill; ctx.beginPath(); ctx.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), rot, 0, Math.PI * 2); ctx.fill();
}
/** Filled path from an SVG path string, cached. */
const paths = new Map<string, Path2D>();
export function shape(ctx: Ctx, d: string, fill: string, stroke?: string, width = 3): void {
  let p = paths.get(d);
  if (!p) paths.set(d, p = new Path2D(d));
  if (fill) { ctx.fillStyle = fill; ctx.fill(p); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = width; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.stroke(p); }
}
export function face(ctx: Ctx, mood: Mood, mouth: number, blink: boolean, eyes: string, brow: string): void {
  for (const s of [-1, 1]) {
    if (blink) { ctx.strokeStyle = '#1F1720'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(s * 17, -100, 7, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke(); } else {
      const ry = mood === 'shock' ? 11 : 9;
      oval(ctx, s * 17, -100, 8.5, ry, '#FFFFFF'); oval(ctx, s * 16.5, -99, 5.6, mood === 'shock' ? 5 : 7, eyes); oval(ctx, s * 16.5, -99, 2.8, 3.6, '#120D16'); oval(ctx, s * 16.5 + 2.2, -102.5, 1.9, 1.9, '#FFFFFF');
      ctx.strokeStyle = '#1F1720'; ctx.lineWidth = 2.8; ctx.beginPath(); ctx.ellipse(s * 17, -100, 9, ry + 0.5, 0, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
    }
    const inner = mood === 'angry' ? 6 : mood === 'sad' ? -6 : 0, up = mood === 'shock' ? -6 : mood === 'smile' ? -2 : 0;
    ctx.strokeStyle = brow; ctx.lineWidth = 4.5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(s * 8, -116 + inner + up); ctx.quadraticCurveTo(s * 18, -121 + up, s * 27, -115 - inner * 0.35 + up); ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(80,30,30,0.45)'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(-1, -92); ctx.quadraticCurveTo(5, -84, -2, -83); ctx.stroke();
  if (mouth > 0.25 || mood === 'shock') { oval(ctx, 0, -70, 7, 3 + 5 * Math.max(mouth, mood === 'shock' ? 0.8 : 0), '#5B1A25'); oval(ctx, 0, -66.5, 4, 2, '#E27A7A'); } else {
    ctx.strokeStyle = '#6B2430'; ctx.lineWidth = 3; ctx.beginPath();
    const c = mood === 'smile' ? 9 : mood === 'calm' ? 2 : -6;
    ctx.moveTo(-10, -70 - c * 0.3); ctx.quadraticCurveTo(0, -70 + c, 10, -70 - c * 0.3); ctx.stroke();
  }
}
/** Head-and-shoulders portrait; (x, y) is the bottom centre, about 190 units tall at scale 1. */
export function bust(ctx: Ctx, x: number, y: number, s: number, k: Look, mood: Mood = 'calm', mouth = 0, clock = 0): void {
  const blink = clock % 3.6 > 3.48;
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  if (k.custom) { k.custom(ctx, mood, mouth, blink, clock); ctx.restore(); return; }
  ctx.translate(0, Math.sin(clock * 2) * 1.2);
  if (k.style === 'long') shape(ctx, 'M-50 -110 C-62 -60 -66 -20 -54 10 L54 10 C66 -20 62 -60 50 -110 Z', k.hair);
  if (k.style === 'bob') shape(ctx, 'M-50 -115 C-60 -75 -54 -52 -40 -46 L40 -46 C54 -52 60 -75 50 -115 Z', k.hair);
  if (k.style === 'bun') oval(ctx, 0, -166, 23, 20, k.hair);
  if (k.style === 'braids') for (const e of [-1, 1]) for (let i = 0; i < 4; i++) oval(ctx, e * (47 + i * 2), -78 + i * 19, 11, 12, k.hair);
  shape(ctx, 'M-84 16 C-82 -28 -52 -36 -20 -44 L20 -44 C52 -36 82 -28 84 16 Z', k.coat);
  shape(ctx, 'M20 -44 C52 -36 82 -28 84 16 L40 16 Z', 'rgba(0,0,0,0.13)');
  shape(ctx, 'M-15 -64 L15 -64 L17 -40 C8 -26 -8 -26 -17 -40 Z', k.skin); shape(ctx, 'M-15 -58 C-6 -44 8 -44 15 -58 L16 -50 C8 -40 -8 -40 -16 -50 Z', 'rgba(70,20,30,0.25)');
  shape(ctx, 'M-22 -46 L0 -22 L-12 6 L-38 -36 Z M22 -46 L0 -22 L12 6 L38 -36 Z', k.trim);
  oval(ctx, -41, -97, 8, 11, k.skin); oval(ctx, 41, -97, 8, 11, k.skin);
  shape(ctx, 'M-42 -108 C-44 -150 44 -150 42 -108 C42 -76 24 -54 0 -52 C-24 -54 -42 -76 -42 -108 Z', k.skin);
  shape(ctx, 'M14 -142 C36 -138 43 -122 42 -108 C42 -76 24 -54 0 -52 C26 -66 34 -100 14 -142 Z', 'rgba(90,30,50,0.12)');
  oval(ctx, -26, -83, 8, 5, k.blush ?? 'rgba(244,114,114,0.28)'); oval(ctx, 26, -83, 8, 5, k.blush ?? 'rgba(244,114,114,0.28)');
  if (k.old) { ctx.strokeStyle = 'rgba(90,40,40,0.35)'; ctx.lineWidth = 2; for (const e of [-1, 1]) { ctx.beginPath(); ctx.moveTo(e * 14, -80); ctx.quadraticCurveTo(e * 20, -72, e * 18, -64); ctx.moveTo(e * 28, -90); ctx.lineTo(e * 34, -87); ctx.stroke(); } }
  if (k.beard) shape(ctx, 'M-42 -100 C-44 -66 -28 -34 0 -30 C28 -34 44 -66 42 -100 C36 -84 26 -78 14 -79 C6 -81 -6 -81 -14 -79 C-26 -78 -36 -84 -42 -100 Z', k.beard);
  face(ctx, mood, mouth, blink, k.eyes ?? '#5B3A29', k.beard ?? k.hair);
  if (k.style === 'short') shape(ctx, 'M-46 -100 C-52 -150 -22 -164 6 -160 C38 -160 52 -138 45 -100 C41 -112 38 -120 32 -126 C16 -120 -8 -122 -22 -132 C-34 -124 -42 -114 -46 -100 Z', k.hair);
  else if (k.style === 'bald') { shape(ctx, 'M-46 -90 C-50 -110 -44 -122 -38 -126 C-38 -112 -40 -100 -40 -90 Z M46 -90 C50 -110 44 -122 38 -126 C38 -112 40 -100 40 -90 Z', k.hair); oval(ctx, -14, -138, 12, 5, 'rgba(255,255,255,0.25)', -0.4); } else shape(ctx, 'M-50 -88 C-60 -150 -28 -168 2 -166 C36 -166 58 -146 50 -88 C46 -102 42 -116 30 -132 C14 -118 -16 -116 -36 -124 C-42 -112 -46 -100 -50 -88 Z', k.hair);
  if (k.style !== 'bald') shape(ctx, 'M-30 -146 C-18 -156 2 -160 18 -155', '', 'rgba(255,255,255,0.22)', 6);
  if (k.glasses) { ctx.strokeStyle = '#D4A73A'; ctx.lineWidth = 3; ctx.fillStyle = 'rgba(186,230,253,0.18)'; for (const e of [-1, 1]) { ctx.beginPath(); ctx.arc(e * 17, -99, 13.5, 0, 7); ctx.fill(); ctx.stroke(); } ctx.beginPath(); ctx.moveTo(-4, -101); ctx.lineTo(4, -101); ctx.moveTo(30, -101); ctx.lineTo(41, -104); ctx.moveTo(-30, -101); ctx.lineTo(-41, -104); ctx.stroke(); }
  const hc = k.hatColor ?? '#1E3A5F';
  if (k.hat === 'cap') { shape(ctx, 'M-52 -128 C-60 -178 60 -178 52 -128 Z', hc); shape(ctx, 'M-54 -132 L54 -132 L52 -118 C20 -128 -20 -128 -52 -118 Z', '#0F172A'); shape(ctx, 'M-46 -121 C-24 -106 24 -106 46 -121 C20 -130 -20 -130 -46 -121 Z', '#111827'); oval(ctx, 0, -145, 8, 8, '#FBBF24'); }
  if (k.hat === 'beret') { shape(ctx, 'M-54 -132 C-70 -170 -10 -190 34 -174 C72 -160 62 -132 46 -130 C10 -146 -26 -142 -54 -132 Z', hc); oval(ctx, 2, -180, 5, 6, hc); shape(ctx, 'M-46 -146 C-36 -164 -10 -172 14 -168', '', 'rgba(255,255,255,0.18)', 6); }
  if (k.hat === 'hood') { shape(ctx, 'M-58 -40 C-76 -190 76 -190 58 -40 C52 -60 48 -90 44 -112 C36 -148 -36 -148 -44 -112 C-48 -90 -52 -60 -58 -40 Z', hc); shape(ctx, 'M-52 -52 C-66 -172 66 -172 52 -52', '', 'rgba(255,255,255,0.16)', 4); }
  if (k.hat === 'crown') shape(ctx, 'M-44 -136 L-54 -186 L-28 -158 L-14 -200 L0 -160 L14 -200 L28 -158 L54 -186 L44 -136 C16 -148 -16 -148 -44 -136 Z', hc, 'rgba(255,255,255,0.7)', 2.5);
  if (k.hat === 'scarf') { shape(ctx, 'M-36 -56 C-20 -38 20 -38 36 -56 L42 -34 C20 -18 -20 -18 -42 -34 Z', hc); shape(ctx, 'M12 -32 L34 -30 L38 14 L18 14 Z', hc); shape(ctx, 'M18 2 L38 2 M17 -8 L37 -8', '', 'rgba(255,255,255,0.35)', 3); }
  ctx.restore();
}
