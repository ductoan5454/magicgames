import { createI18n, hit } from '@magic-games/game-engine';
import { picture, type Picture } from '../../lib/kidart';
import { Choices, LANG, row, split, wordFace, type Api, type Box, type Ctx, type Look, type Task } from '../../lib/kids';
import { chunky, label } from '../../lib/ui';
import { DAY, STEPS, digital, lesson, turn, wrap } from './logic';

export const t = createI18n({
  en: { title: 'Tower Time', how: 'Read the clock and turn the hands', l0: 'Full hours', l1: 'Half past', l2: 'Quarters', l3: 'Every 5 minutes', read: 'What time is it?', set: 'Turn the hands to {x}', ok: 'Check' },
  vi: { title: 'Bé Học Xem Đồng Hồ', how: 'Xem giờ và vặn kim đồng hồ', l0: 'Giờ đúng', l1: 'Giờ rưỡi', l2: 'Mỗi 15 phút', l3: 'Mỗi 5 phút', read: 'Đồng hồ chỉ mấy giờ?', set: 'Vặn kim đến {x}', ok: 'Kiểm tra' },
});
export function inWords(m: number): string {
  const h = Math.floor(wrap(m) / 60) || 12, q = wrap(m) % 60;
  if (LANG === 'vi') return q === 0 ? `${h} giờ` : q === 30 ? `${h} giờ rưỡi` : `${h} giờ ${q} phút`;
  return q === 0 ? `${h} o’clock` : digital(m);
}
/** What the town is doing at each hour; night hours from 7 to 6, day hours from 7 to 6. */
const DOING: Picture[] = ['bed', 'bird', 'sock', 'moon', 'star', 'moon', 'chicken', 'bread', 'bus', 'book', 'ball', 'milk', 'corn', 'bed', 'book', 'apple', 'kite', 'ball', 'dog', 'fish', 'cake', 'book', 'bed', 'moon'];
export const town = { hour: 9 };

export function face(ctx: Ctx, x: number, y: number, r: number, m: number, minutes: boolean, held: 'hour' | 'minute' | null = null): void {
  const disc = (q: number, c: string, dy = 0) => { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y + dy, q, 0, 7); ctx.fill(); };
  disc(r, '#92400E', r * 0.05); disc(r, '#F59E0B'); disc(r * 0.9, '#FFFDF5');
  for (let i = 0; i < 60; i++) { const a = i * Math.PI / 30, big = i % 5 === 0; ctx.strokeStyle = big ? '#475569' : '#CBD5E1'; ctx.lineWidth = r * (big ? 0.022 : 0.012); ctx.beginPath(); ctx.moveTo(x + Math.sin(a) * r * 0.88, y - Math.cos(a) * r * 0.88); ctx.lineTo(x + Math.sin(a) * r * (big ? 0.81 : 0.84), y - Math.cos(a) * r * (big ? 0.81 : 0.84)); ctx.stroke(); }
  for (let i = 1; i <= 12; i++) { const a = i * Math.PI / 6; label(ctx, String(i), x + Math.sin(a) * r * 0.68, y - Math.cos(a) * r * 0.68 + 1, r * 0.17, '#B91C1C', 'center', '#FFFDF5'); if (minutes) label(ctx, String(i * 5 % 60).padStart(2, '0'), x + Math.sin(a) * r * 0.95, y - Math.cos(a) * r * 0.95, r * 0.075, '#1D4ED8', 'center', '#FFFDF5'); }
  const hand = (a: number, len: number, w: number, c: string, on: boolean) => { const tx = x + Math.sin(a) * len, ty = y - Math.cos(a) * len; ctx.lineCap = 'round'; if (on) { ctx.strokeStyle = 'rgba(253,224,71,0.85)'; ctx.lineWidth = w * 2; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(tx, ty); ctx.stroke(); } ctx.strokeStyle = ctx.fillStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(tx, ty); ctx.stroke(); ctx.save(); ctx.translate(tx, ty); ctx.rotate(a); ctx.beginPath(); ctx.moveTo(0, -w * 1.7); ctx.lineTo(w * 1.1, w * 0.4); ctx.lineTo(-w * 1.1, w * 0.4); ctx.fill(); ctx.restore(); };
  hand(m / DAY * Math.PI * 2, r * 0.4, r * 0.085, '#DC2626', held === 'hour'); hand((m % 60) / 60 * Math.PI * 2, r * 0.64, r * 0.055, '#2563EB', held === 'minute'); disc(r * 0.07, '#1E293B');
}
function tower(ctx: Ctx, b: Box): { x: number; y: number; r: number } {
  const r = Math.min(b.w * 0.42, b.h * 0.42), x = b.x + b.w / 2, y = b.y + b.h - r * 1.12; ctx.fillStyle = '#C2410C'; ctx.beginPath(); ctx.roundRect(x - r * 1.12, y - r * 1.02, r * 2.24, b.y + b.h - y + r * 1.02, 22); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.12)'; for (let i = 0; i < 6; i++) for (let k = 0; k < 4; k++) ctx.fillRect(x - r * 1.04 + (k + (i % 2) / 2) * r * 0.52, y - r * 0.92 + i * r * 0.35, r * 0.42, r * 0.06);
  ctx.fillStyle = '#7C2D12'; ctx.beginPath(); ctx.moveTo(x - r * 1.28, y - r); ctx.lineTo(x, y - r * 1.36); ctx.lineTo(x + r * 1.28, y - r); ctx.fill(); return { x, y, r };
}
export function make(level: number, index: number, api: Api): Task {
  const q = lesson(level, index, api.rng); town.hour = Math.floor(q.at / 60) + (api.rng() < 0.5 && q.at >= 360 || q.at < 360 ? (q.at >= 360 ? 0 : 12) : 12);
  const deco = (ctx: Ctx, c: { x: number; y: number; r: number }, a: Box) => { const s = Math.min(130, (a.w - c.r * 2.5) / 2 - 8); if (s > 50) { picture(ctx, DOING[town.hour % 24]!, c.x + c.r * 1.2 + s * 0.6, c.y + c.r * 0.5, s); picture(ctx, 'tree', c.x - c.r * 1.2 - s * 0.6, c.y + c.r * 0.6, s); } };
  if (q.kind === 'read') {
    const c = new Choices(q.choices.length, q.choices.indexOf(q.at), api, wordFace(q.choices.map(digital), 58), () => { api.done(); api.say(inWords(q.at)); });
    return { prompt: t('read'), pointer: (p) => c.pointer(p), key: (k) => c.key(k), dir: (d) => c.dir(d), action: () => c.action(), update: (dt) => c.update(dt), draw(ctx, a, look) { const [top, low] = split(a, 0.76), k = tower(ctx, top); deco(ctx, k, a); face(ctx, k.x, k.y, k.r, q.at, level >= 2); c.draw(ctx, row({ ...low, y: low.y + 12, h: low.h - 18 }, 3, 220, 110), look); } };
  }
  return setTask(q.at, q.from, level, api, deco);
}
function setTask(goal: number, from: number, level: number, api: Api, deco: (ctx: Ctx, c: { x: number; y: number; r: number }, a: Box) => void): Task {
  const step = STEPS[level]!; let raw = from, held: 'hour' | 'minute' | null = null, last = 0, by = -1, c = { x: 0, y: 0, r: 1 }, ok: Box = { x: 0, y: 0, w: 0, h: 0 }, tick = from; const now = () => wrap(Math.round(raw / step) * step);
  const check = () => { if (now() === goal) { raw = goal; api.done(); } else api.oops(); }, moved = () => { if (now() !== tick) { tick = now(); api.good(Math.floor(tick / 60)); } };
  return {
    prompt: t('set', { x: inWords(goal) }), action: check, dir(d) { raw = now() + (d === 'right' || d === 'up' ? step : -step); moved(); },
    pointer(p) {
      const a = Math.atan2(p.x - c.x, c.y - p.y), d = Math.hypot(p.x - c.x, p.y - c.y);
      if (p.kind === 'down') { if (hit(ok, p.x, p.y)) { check(); return; } if (d > c.r * 1.05) return; const m = Math.abs(turn(a, (now() % 60) / 60 * Math.PI * 2)), h = Math.abs(turn(a, now() / DAY * Math.PI * 2)); if (held) return; by = p.pointerId ?? 0; held = d < c.r * 0.52 && h < m ? 'hour' : 'minute'; last = a; } else if (p.kind === 'move' && held && by === (p.pointerId ?? 0)) { raw += turn(last, a) / (Math.PI * 2) * (held === 'minute' ? 60 : DAY); last = a; moved(); } else if (p.kind === 'release' && by === (p.pointerId ?? 0)) { held = null; raw = now(); }
    },
    draw(ctx, a, look: Look) {
      c = tower(ctx, { ...a, h: a.h - 84 }); deco(ctx, c, a); face(ctx, c.x, c.y, c.r, held ? wrap(raw) : now(), level >= 2, held);
      ok = { x: a.x + a.w / 2 - 130, y: a.y + a.h - 68, w: 260, h: 60 }; chunky(ctx, { ...ok, label: look.done ? digital(goal) : t('ok') }, '#22C55E', '#15803D');
    },
  };
}
