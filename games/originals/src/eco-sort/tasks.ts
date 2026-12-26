import { createI18n, hit, roundRect, text } from '@magic-games/game-engine';
import { picture } from '../../lib/kidart';
import { type Api, type Box, type Ctx, type Task } from '../../lib/kids';
import { fit, label } from '../../lib/ui';
import { BINS, round, type Bin } from './logic';

export const t = createI18n({
  en: {
    title: 'Green Park Sorters', how: 'Drag each thing to the right bin', l0: '2 bins', l1: '3 bins', l2: '4 bins', recycle: 'Recycling', food: 'Food waste', other: 'Other waste', hazard: 'Hazardous', ask: 'Where does it go: {x}?',
    bottle: 'plastic bottle', can: 'drink can', newspaper: 'old newspaper', box: 'cardboard box', jar: 'glass jar', milk: 'milk carton', peel: 'banana peel', core: 'apple core', bone: 'fish bone', shell: 'eggshell', veg: 'wilted cabbage', bread: 'stale bread', tissue: 'used tissue', brush: 'old toothbrush', wrapper: 'sweet wrapper', plate: 'broken plate', battery: 'used battery', bulb: 'burnt-out bulb', spray: 'spray can',
    'recycle-why': 'Clean paper, plastic, metal and glass can be made into new things.', 'food-why': 'Food scraps can rot into compost that feeds plants.', 'other-why': 'This cannot be recycled or composted, so it goes with other waste.', 'hazard-why': 'This can harm people and soil. Ask a grown-up to hand it in.', end: 'The park is clean and green again, thanks to you!',
  },
  vi: {
    title: 'Bé Phân Loại Rác', how: 'Kéo từng món rác vào đúng thùng', l0: '2 thùng rác', l1: '3 thùng rác', l2: '4 thùng rác', recycle: 'Tái chế', food: 'Thực phẩm', other: 'Rác khác', hazard: 'Nguy hại', ask: 'Bỏ vào thùng nào: {x}?',
    bottle: 'chai nhựa', can: 'lon nước', newspaper: 'báo cũ', box: 'hộp các tông', jar: 'lọ thuỷ tinh', milk: 'vỏ hộp sữa', peel: 'vỏ chuối', core: 'lõi táo', bone: 'xương cá', shell: 'vỏ trứng', veg: 'rau héo', bread: 'bánh mì cũ', tissue: 'khăn giấy bẩn', brush: 'bàn chải cũ', wrapper: 'vỏ kẹo', plate: 'đĩa vỡ', battery: 'pin cũ', bulb: 'bóng đèn hỏng', spray: 'bình xịt',
    'recycle-why': 'Giấy, nhựa, kim loại và thuỷ tinh sạch có thể làm thành đồ mới.', 'food-why': 'Thức ăn thừa có thể ủ thành phân bón cho cây.', 'other-why': 'Món này không tái chế, không ủ phân được nên bỏ vào rác khác.', 'hazard-why': 'Món này có thể gây hại. Bé nhờ người lớn mang đi thu gom nhé.', end: 'Công viên đã sạch và xanh trở lại, cảm ơn bé!',
  },
});
export const ROUND = 10;
const COL: Record<Bin, [string, string]> = { recycle: ['#3B82F6', '#1D4ED8'], food: ['#22C55E', '#15803D'], other: ['#94A3B8', '#475569'], hazard: ['#EF4444', '#991B1B'] };
export function bin(ctx: Ctx, kind: Bin, b: Box, open: number): void {
  const [c, d] = COL[kind], x = b.x + b.w / 2, top = b.y + b.h * 0.2, w = b.w * 0.86, h = b.h * 0.78; ctx.fillStyle = d; ctx.beginPath(); ctx.moveTo(x - w / 2, top); ctx.lineTo(x + w / 2, top); ctx.lineTo(x + w * 0.42, top + h); ctx.lineTo(x - w * 0.42, top + h); ctx.fill(); ctx.fillStyle = c; ctx.beginPath(); ctx.roundRect(x - w * 0.45, top, w * 0.9, h - 5, [0, 0, 16, 16]); ctx.fill();
  ctx.save(); ctx.translate(x - w * 0.52, top); ctx.rotate(-open * 0.55); ctx.fillStyle = d; roundRect(ctx, 0, -b.h * 0.1, w * 1.04, b.h * 0.12, 8); ctx.fill(); roundRect(ctx, w * 0.4, -b.h * 0.15, w * 0.24, b.h * 0.07, 5); ctx.fill(); ctx.restore();
  const s = Math.min(w, h) * 0.5, y = top + h * 0.38; ctx.save(); ctx.translate(x, y); ctx.scale(s / 100, s / 100); ctx.strokeStyle = ctx.fillStyle = '#fff'; ctx.lineWidth = 11; ctx.lineCap = ctx.lineJoin = 'round';
  if (kind === 'recycle') for (let i = 0; i < 3; i++) { ctx.save(); ctx.rotate(i * Math.PI * 2 / 3); ctx.beginPath(); ctx.arc(0, 0, 36, -2.3, -0.85); ctx.stroke(); ctx.beginPath(); ctx.moveTo(32, -44); ctx.lineTo(37, -12); ctx.lineTo(8, -24); ctx.fill(); ctx.restore(); }
  else if (kind === 'food') { ctx.fill(new Path2D('M0 -18 C-14 -34 -44 -26 -42 8 C-40 36 -16 48 0 40 C16 48 40 36 42 8 C44 -26 14 -34 0 -18Z')); ctx.stroke(new Path2D('M0 -20 Q0 -36 10 -46')); }
  else if (kind === 'other') { ctx.stroke(new Path2D('M-26 -24 L-20 42 H20 L26 -24 M-36 -26 H36 M-12 -40 H12')); } else { ctx.stroke(new Path2D('M0 -42 L46 38 H-46Z M0 -12 V8')); ctx.beginPath(); ctx.arc(0, 24, 6, 0, 7); ctx.fill(); }
  ctx.restore(); label(ctx, t(kind), x, top + h * 0.82, fit(ctx, t(kind), w * 0.76, 24), '#fff', 'center', d);
}
let list: ReturnType<typeof round> = [];
export function make(level: number, index: number, api: Api): Task {
  if (index === 0 || list.length <= index) list = round(level, ROUND, api.rng);
  const it = list[index]!, kinds = BINS[level]!; let boxes: Box[] = [], x = 0, y = 0, held: number | null = null, dx = 0, dy = 0, home = { x: 0, y: 0, s: 100 }, fly = -1, wrong = -1, shake = 0, focus = 0, fresh = true;
  const drop = (i: number) => { if (fly >= 0 || i < 0 || i >= kinds.length) return; if (kinds[i] === it.bin) { fly = 0; api.done(); api.say(t(`${it.bin}-why`)); } else { wrong = i; shake = 0.45; api.oops(); } };
  return {
    prompt: t('ask', { x: t(it.pic) }), hold: 3.2, key(k) { const m = /^(?:Digit|Numpad)([1-4])$/.exec(k); if (m) drop(Number(m[1]) - 1); }, dir(d) { focus = (focus + (d === 'left' || d === 'up' ? kinds.length - 1 : 1)) % kinds.length; }, action() { drop(focus); },
    pointer(p) {
      const id = p.pointerId ?? 0, over = boxes.findIndex((b) => hit(b, p.x, p.y));
      if (p.kind === 'down' && held === null) { if (Math.hypot(p.x - x, p.y - y) < home.s * 0.7) { held = id; dx = x - p.x; dy = y - p.y; } else drop(over); }
      else if (p.kind === 'move' && held === id) { x = p.x + dx; y = p.y + dy; } else if (p.kind === 'release' && held === id) { held = null; drop(over); }
    },
    update(dt) { shake = Math.max(0, shake - dt); if (fly >= 0) fly = Math.min(1, fly + dt * 2.6); else if (held === null) { x += (home.x - x) * Math.min(1, dt * 9); y += (home.y - y) * Math.min(1, dt * 9); } },
    draw(ctx, a, look) {
      const n = kinds.length, bw = Math.min((a.w - (n - 1) * 8) / n, 190), bh = Math.min(bw * 1.3, a.h * 0.46); boxes = kinds.map((_, i) => ({ x: a.x + (a.w - n * bw - (n - 1) * 8) / 2 + i * (bw + 8), y: a.y + a.h - bh, w: bw, h: bh }));
      home = { x: a.x + a.w / 2, y: a.y + (a.h - bh) * 0.5, s: Math.min((a.h - bh) * 0.8, 190) }; if (fresh) { x = home.x; y = home.y; fresh = false; }
      ctx.fillStyle = 'rgba(255,255,255,0.4)'; ctx.beginPath(); ctx.arc(home.x, home.y, home.s * 0.62, 0, 7); ctx.fill(); const target = boxes[kinds.indexOf(it.bin)]!;
      const item = () => { const e = Math.max(0, fly), px = x + (target.x + target.w / 2 - x) * e, py = y + (target.y + target.h * 0.4 - y) * e - Math.sin(e * Math.PI) * 60; if (e < 1) picture(ctx, it.pic, px, py + (held === null && fly < 0 ? Math.sin(look.clock * 3) * 4 : 0), home.s * (1 - e * 0.6), e * 5); };
      const near = held !== null ? boxes.findIndex((b) => Math.abs(x - b.x - b.w / 2) < b.w / 2 && y > b.y - 60) : -1;
      boxes.forEach((b, i) => { ctx.save(); if (i === wrong) ctx.translate(Math.sin(shake * 45) * shake * 24, 0); bin(ctx, kinds[i]!, b, i === near || (fly >= 0 && fly < 1 && kinds[i] === it.bin) ? 1 : 0); if (look.keys && i === focus) { ctx.strokeStyle = '#FDE047'; ctx.lineWidth = 6; roundRect(ctx, b.x, b.y, b.w, b.h, 16); ctx.stroke(); } ctx.restore(); }); item();
      if (look.done) { const words = t(`${it.bin}-why`), w = Math.min(a.w, 620), lines = two(ctx, words, w - 50, 21), h = lines.length * 28 + 34, py = home.y; ctx.fillStyle = '#ECFDF5'; roundRect(ctx, a.x + (a.w - w) / 2, py - h / 2, w, h, 22); ctx.fill(); lines.forEach((l, i) => text(ctx, l, a.x + a.w / 2, py + (i - (lines.length - 1) / 2) * 28, 21, '#065F46', 'center', 800)); }
    },
  };
}
function two(ctx: Ctx, s: string, w: number, size: number): string[] { ctx.font = `800 ${size}px system-ui, -apple-system, "Segoe UI", sans-serif`; const out: string[] = []; let line = ''; for (const q of s.split(' ')) { const n = line ? `${line} ${q}` : q; if (line && ctx.measureText(n).width > w) { out.push(line); line = q; } else line = n; } return [...out, line]; }
