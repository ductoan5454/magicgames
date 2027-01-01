type C = CanvasRenderingContext2D;
/** Eighteen shop goods drawn in a 60 × 84 box whose bottom centre is the origin. */
const body = (x: C, w: number, h: number, a: string, b: string, r = 8, y = 0) => { const g = x.createLinearGradient(-w / 2, 0, w / 2, 0); g.addColorStop(0, b); g.addColorStop(0.3, a); g.addColorStop(0.55, a); g.addColorStop(1, b); x.fillStyle = g; x.beginPath(); x.roundRect(-w / 2, y - h, w, h, r); x.fill(); x.fillStyle = 'rgba(255,255,255,0.35)'; x.beginPath(); x.roundRect(-w / 2 + w * 0.14, y - h + 6, w * 0.13, h - 14, 4); x.fill(); };
const band = (x: C, w: number, y: number, h: number, c: string) => { x.fillStyle = c; x.fillRect(-w / 2, y, w, h); };
const dot = (x: C, a: number, b: number, r: number, c: string) => { x.fillStyle = c; x.beginPath(); x.arc(a, b, r, 0, 7); x.fill(); };
const oval = (x: C, a: number, b: number, rx: number, ry: number, c: string, rot = 0) => { x.fillStyle = c; x.beginPath(); x.ellipse(a, b, rx, ry, rot, 0, 7); x.fill(); };
const poly = (x: C, c: string, ...p: number[]) => { x.fillStyle = c; x.beginPath(); for (let i = 0; i < p.length; i += 2) x.lineTo(p[i]!, p[i + 1]!); x.closePath(); x.fill(); };
const bottle = (x: C, a: string, b: string, cap: string) => { x.fillStyle = b; x.beginPath(); x.roundRect(-7, -76, 14, 26, 3); x.fill(); body(x, 36, 56, a, b, 10); x.fillStyle = cap; x.beginPath(); x.roundRect(-9, -82, 18, 11, 3); x.fill(); };
const DRAW: ((x: C) => void)[] = [
  (x) => { bottle(x, '#EF4444', '#991B1B', '#FDE047'); band(x, 36, -38, 20, '#FFF7ED'); dot(x, 0, -28, 7, '#EF4444'); },
  (x) => { bottle(x, '#4ADE80', '#15803D', '#F8FAFC'); band(x, 36, -38, 20, '#FEF9C3'); oval(x, 0, -28, 8, 5, '#FACC15', -0.4); },
  (x) => { body(x, 42, 62, '#60A5FA', '#1D4ED8', 6); band(x, 42, -62, 5, '#CBD5E1'); band(x, 42, -5, 5, '#94A3B8'); poly(x, '#fff', 4, -50, -9, -28, 0, -28, -4, -12, 10, -34, 1, -34); },
  (x) => { body(x, 42, 62, '#F472B6', '#9D174D', 6); band(x, 42, -62, 5, '#E2E8F0'); band(x, 42, -5, 5, '#94A3B8'); dot(x, -5, -28, 7, '#7F1D1D'); dot(x, 7, -25, 7, '#991B1B'); x.strokeStyle = '#166534'; x.lineWidth = 2.5; x.beginPath(); x.moveTo(-5, -35); x.quadraticCurveTo(0, -48, 6, -46); x.lineTo(7, -32); x.stroke(); },
  (x) => { body(x, 44, 58, '#F8FAFC', '#CBD5E1', 4); poly(x, '#E2E8F0', -22, -56, 22, -56, 12, -78, -12, -78); band(x, 26, -84, 8, '#38BDF8'); band(x, 44, -26, 14, '#38BDF8'); oval(x, 0, -38, 9, 6, '#1E293B'); dot(x, -3, -39, 1.6, '#fff'); },
  (x) => { body(x, 50, 72, '#FACC15', '#CA8A04', 4); dot(x, 0, -44, 16, '#FFFBEB'); for (let i = 0; i < 6; i++) dot(x, Math.cos(i) * 8, -44 + Math.sin(i) * 8, 3.6, ['#FB923C', '#EF4444', '#A16207'][i % 3]!); band(x, 50, -20, 12, '#DC2626'); },
  (x) => { body(x, 46, 46, '#FDBA74', '#C2410C', 12); oval(x, 0, -47, 23, 7, '#7C2D12'); body(x, 42, 12, '#FDE68A', '#B45309', 5, -46); band(x, 34, -30, 17, '#FFF7ED'); dot(x, 0, -21, 5, '#F59E0B'); },
  (x) => { body(x, 46, 46, '#C084FC', '#6B21A8', 12); body(x, 42, 12, '#F0ABFC', '#A21CAF', 5, -46); band(x, 34, -31, 19, '#FAF5FF'); for (const [a, b] of [[-5, -26], [5, -26], [0, -19]]) dot(x, a!, b!, 4.5, '#7C3AED'); },
  (x) => { dot(x, 0, -28, 27, '#EF4444'); oval(x, -10, -38, 6, 10, 'rgba(255,255,255,0.45)', 0.5); x.strokeStyle = '#78350F'; x.lineWidth = 4; x.beginPath(); x.moveTo(0, -52); x.quadraticCurveTo(2, -62, 7, -66); x.stroke(); oval(x, 13, -59, 10, 5, '#4ADE80', -0.4); },
  (x) => { dot(x, 0, -27, 26, '#FB923C'); dot(x, 0, -27, 21, '#FDBA74'); oval(x, -9, -37, 6, 9, 'rgba(255,255,255,0.45)', 0.5); oval(x, 4, -55, 10, 5, '#22C55E', -0.3); dot(x, 8, -18, 1.5, '#EA580C'); dot(x, 0, -12, 1.5, '#EA580C'); },
  (x) => { x.save(); x.translate(0, -36); x.rotate(0.25); oval(x, 0, 6, 20, 28, '#7E22CE'); oval(x, -7, 0, 5, 15, 'rgba(255,255,255,0.35)'); poly(x, '#22C55E', -13, -18, -4, -26, -3, -36, 4, -36, 5, -25, 14, -17, 5, -14, 0, -9, -6, -14); x.restore(); },
  (x) => { poly(x, '#FCD34D', -28, 0, 28, 0, 0, -58); poly(x, '#FBBF24', -28, 0, 28, 0, 24, -9, -24, -9); poly(x, '#D97706', -28, 0, 28, 0, 28, 5, -28, 5); for (const [a, b] of [[-9, -20], [9, -16], [0, -36]]) dot(x, a!, b!, 6, '#DC2626'); dot(x, -1, -13, 3, '#15803D'); },
  (x) => { poly(x, '#FBCFE8', -21, -34, 21, -34, 15, 0, -15, 0); for (let i = -2; i < 3; i++) { x.strokeStyle = '#EC4899'; x.lineWidth = 2; x.beginPath(); x.moveTo(i * 8.5, -34); x.lineTo(i * 6, 0); x.stroke(); } oval(x, 0, -38, 26, 13, '#F9A8D4'); oval(x, 0, -50, 18, 11, '#FBCFE8'); oval(x, 0, -59, 10, 8, '#FDF2F8'); dot(x, 0, -69, 6, '#EF4444'); },
  (x) => { dot(x, 0, -28, 28, '#D97706'); dot(x, 0, -29, 26, '#F472B6'); dot(x, 0, -28, 9, '#92400E'); dot(x, 0, -27, 8, '#FFF7ED'); for (let i = 0; i < 9; i++) { x.save(); x.translate(Math.cos(i * 0.7) * 17, -28 + Math.sin(i * 0.7) * 17); x.rotate(i); x.fillStyle = ['#FDE047', '#38BDF8', '#fff'][i % 3]!; x.fillRect(-3.5, -1.3, 7, 2.6); x.restore(); } },
  (x) => { dot(x, -17, -57, 9, '#92400E'); dot(x, 17, -57, 9, '#92400E'); oval(x, 0, -17, 20, 18, '#B45309'); dot(x, 0, -42, 21, '#B45309'); oval(x, 0, -36, 10, 8, '#FDE68A'); dot(x, 0, -40, 3.4, '#1E293B'); dot(x, -8, -47, 2.8, '#1E293B'); dot(x, 8, -47, 2.8, '#1E293B'); oval(x, 0, -14, 10, 10, '#FDE68A'); },
  (x) => { body(x, 38, 40, '#22D3EE', '#0E7490', 8); x.strokeStyle = '#0E7490'; x.lineWidth = 6; x.beginPath(); x.arc(22, -21, 9, -1.4, 1.4); x.stroke(); poly(x, '#fff', 0, -12, -10, -23, -5, -29, 0, -25, 5, -29, 10, -23); x.strokeStyle = 'rgba(255,255,255,0.8)'; x.lineWidth = 3; for (const k of [-7, 5]) { x.beginPath(); x.moveTo(k, -46); x.bezierCurveTo(k - 6, -54, k + 7, -58, k, -68); x.stroke(); } },
  (x) => { poly(x, '#C2410C', -20, -30, 20, -30, 15, 0, -15, 0); band(x, 46, -36, 9, '#EA580C'); oval(x, 0, -55, 11, 21, '#22C55E'); oval(x, -14, -46, 7, 13, '#4ADE80', -0.7); oval(x, 14, -48, 7, 13, '#4ADE80', 0.7); x.strokeStyle = 'rgba(255,255,255,0.7)'; x.lineWidth = 1.6; for (const k of [-5, 0, 5]) { x.beginPath(); x.moveTo(k, -70); x.lineTo(k, -42); x.stroke(); } dot(x, 0, -75, 5, '#F472B6'); },
  (x) => { body(x, 54, 50, '#818CF8', '#3730A3', 6); band(x, 11, -50, 50, '#FDE047'); band(x, 54, -31, 10, '#FDE047'); oval(x, -10, -57, 11, 7, '#FACC15', 0.4); oval(x, 10, -57, 11, 7, '#FACC15', -0.4); dot(x, 0, -54, 5, '#EAB308'); },
];
const cache = new Map<number, HTMLCanvasElement>();
export function drawGood(ctx: C, kind: number, x: number, y: number, s: number, shade = false): void {
  let c = cache.get(kind);
  if (!c) { c = document.createElement('canvas'); c.width = 204; c.height = 276; const g = c.getContext('2d')!; g.scale(3, 3); g.translate(34, 87); DRAW[kind]!(g); cache.set(kind, c); }
  if (!shade) { ctx.fillStyle = 'rgba(70,30,10,0.28)'; ctx.beginPath(); ctx.ellipse(x, y, 25 * s, 5 * s, 0, 0, 7); ctx.fill(); }
  if (shade) { ctx.save(); ctx.globalAlpha *= 0.42; ctx.filter = 'brightness(0.35)'; }
  ctx.drawImage(c, x - 34 * s, y - 87 * s, 68 * s, 92 * s);
  if (shade) ctx.restore();
}
