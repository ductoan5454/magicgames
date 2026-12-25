import { createI18n, hit, roundRect, text } from '@magic-games/game-engine';
import { picture } from '../../lib/kidart';
import { LANG, type Api, type Box, type Ctx, type Task } from '../../lib/kids';
import { chunky, fit, label, pill } from '../../lib/ui';
import { MAX_COINS, sale } from './logic';

export const t = createI18n({
  en: { title: 'Market Day', how: 'Pay the right price with play coins', l0: 'Buy one thing', l1: 'Buy two things', l2: 'Fill the basket', l3: 'Give change', pay1: 'Pay for it with coins', pay: 'Add the prices and pay', change: 'You got {x}. Give the change', ok: 'Done', got: 'Customer paid' },
  vi: { title: 'Bé Đi Chợ', how: 'Trả đúng tiền bằng đồng xu đồ chơi', l0: 'Mua một món', l1: 'Mua hai món', l2: 'Mua đầy giỏ', l3: 'Trả lại tiền thừa', pay1: 'Trả tiền cho món này', pay: 'Cộng giá rồi trả tiền', change: 'Khách đưa {x}. Trả lại bao nhiêu?', ok: 'Xong', got: 'Khách đưa' },
});
/** Vietnamese prices are in thousands of đồng; elsewhere the coins have no currency. */
export const money = (n: number): string => LANG === 'vi' ? (n ? `${n}.000đ` : '0đ') : String(n);
const spoken = (n: number): string => LANG === 'vi' ? `${n} nghìn đồng` : `${n} coins`;
const COIN: Record<number, [string, string, number]> = { 1: ['#D6A27A', '#9A6237', 0.76], 2: ['#CBD5E1', '#7C8CA3', 0.82], 5: ['#FBBF24', '#B45309', 0.88], 10: ['#4ADE80', '#15803D', 0.94], 20: ['#C084FC', '#7E22CE', 1], 50: ['#F87171', '#B91C1C', 1] };
/** A play coin: round, scalloped and starry on purpose, so it looks like no real money. */
export function coin(ctx: Ctx, v: number, x: number, y: number, size: number): void {
  const [c, d, k] = COIN[v]!, r = size / 2 * k; ctx.fillStyle = d; for (let i = 0; i < 12; i++) { ctx.beginPath(); ctx.arc(x + Math.cos(i * Math.PI / 6) * r * 0.86, y + r * 0.07 + Math.sin(i * Math.PI / 6) * r * 0.86, r * 0.24, 0, 7); ctx.fill(); }
  ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, r * 0.93, 0, 7); ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = r * 0.07; ctx.beginPath(); ctx.arc(x, y, r * 0.76, 0, 7); ctx.stroke();
  if (LANG === 'vi') { label(ctx, String(v), x, y - r * 0.12, r * 0.82, '#fff', 'center', d); label(ctx, 'nghìn', x, y + r * 0.44, r * 0.3, '#fff', 'center', d); } else label(ctx, String(v), x, y + 1, r * 1, '#fff', 'center', d);
}
export function awning(ctx: Ctx, b: Box): void {
  ctx.fillStyle = '#B45309'; roundRect(ctx, b.x, b.y + b.h - 26, b.w, 26, 8); ctx.fill(); ctx.fillStyle = '#FEF3C7'; ctx.fillRect(b.x + 10, b.y + 20, b.w - 20, b.h - 46); ctx.fillStyle = '#92400E'; ctx.fillRect(b.x + 6, b.y + 10, 9, b.h - 12); ctx.fillRect(b.x + b.w - 15, b.y + 10, 9, b.h - 12);
  const n = Math.max(6, Math.round(b.w / 62)), s = b.w / n; for (let i = 0; i < n; i++) { ctx.fillStyle = i % 2 ? '#fff' : '#EF4444'; ctx.beginPath(); ctx.roundRect(b.x + i * s, b.y, s + 0.5, 36, [i ? 0 : 12, i === n - 1 ? 12 : 0, s * 0.45, s * 0.45]); ctx.fill(); }
}
export function make(level: number, _index: number, api: Api): Task {
  const q = sale(level, api.rng), tray: number[] = []; let slots: Box[] = [], laid: Box[] = [], ok: Box = { x: 0, y: 0, w: 0, h: 0 }, focus = 0; const total = () => tray.reduce((a, b) => a + b, 0);
  const add = (v: number) => { if (tray.length >= MAX_COINS) return; tray.push(v); api.good(tray.length); api.say(spoken(total())); }, back = (i: number) => { if (i in tray) { tray.splice(i, 1); api.good(0); } }, check = () => { if (total() === q.goal) api.done(); else api.oops(); };
  return {
    prompt: q.given ? t('change', { x: money(q.given) }) : t(level === 0 ? 'pay1' : 'pay'),
    voice: { words: q.given ? t('change', { x: spoken(q.given) }) : `${t(level === 0 ? 'pay1' : 'pay')}. ${q.goods.map((g) => spoken(g.price)).join(', ')}` },
    key(k) { const m = /^(?:Digit|Numpad)([1-5])$/.exec(k); if (m && q.coins[Number(m[1]) - 1]) add(q.coins[Number(m[1]) - 1]!); if (k === 'Backspace') back(tray.length - 1); },
    dir(d) { focus = (focus + (d === 'left' || d === 'up' ? q.coins.length : 1)) % (q.coins.length + 1); }, action() { if (focus < q.coins.length) add(q.coins[focus]!); else check(); },
    pointer(p) { if (p.kind !== 'down') return; const on = (b: Box) => hit(b, p.x, p.y); if (on(ok)) { check(); return; } const c = slots.findIndex(on); if (c >= 0) add(q.coins[c]!); else back(laid.findIndex(on)); },
    draw(ctx, a, look) {
      const h1 = (a.h - 76) * 0.42, h2 = (a.h - 76) * 0.31, h3 = a.h - 76 - h1 - h2, stall = { ...a, h: h1 }; awning(ctx, stall); const n = q.goods.length + (q.given ? 1 : 0), s = Math.min(h1 - 82, a.w / n * 0.66, 170);
      q.goods.forEach((g, i) => { const x = a.x + a.w * (i + 0.5) / n, y = a.y + h1 - 32 - s / 2; picture(ctx, g.pic, x, y + (look.done ? -Math.abs(Math.sin(look.clock * 8 + i)) * 10 : 0), s); pill(ctx, money(g.price), x, a.y + h1 - 13, { size: Math.min(23, a.w / n * 0.13), bg: '#fff', fg: '#B91C1C', align: 'center' }); });
      if (q.given) { const x = a.x + a.w * (n - 0.5) / n; coin(ctx, q.given, x, a.y + h1 - 32 - s / 2, s * 0.95); text(ctx, t('got'), x, a.y + h1 - 12, fit(ctx, t('got'), a.w / n - 30, 20), '#fff', 'center', 800); }
      const tb = { x: a.x, y: a.y + h1 + 10, w: a.w, h: h2 - 12 }; ctx.fillStyle = '#0F766E'; roundRect(ctx, tb.x, tb.y, tb.w, tb.h, 22); ctx.fill(); ctx.strokeStyle = look.done ? '#FDE047' : '#5EEAD4'; ctx.lineWidth = 4; ctx.stroke();
      const cols = Math.max(5, Math.min(MAX_COINS, Math.floor((tb.w - 150) / 62))), rows = Math.ceil(MAX_COINS / cols), cs = Math.min((tb.w - 150) / cols, (tb.h - 8) / rows, 92); laid = tray.map((_, i) => ({ x: tb.x + 10 + (i % cols) * cs, y: tb.y + (tb.h - rows * cs) / 2 + Math.floor(i / cols) * cs, w: cs, h: cs })); laid.forEach((b, i) => coin(ctx, tray[i]!, b.x + cs / 2, b.y + cs / 2, cs * 0.94));
      const sum = money(total()); label(ctx, sum, tb.x + tb.w - 72, tb.y + tb.h / 2, fit(ctx, sum, 124, 40), look.done ? '#FDE047' : '#fff');
      const m = q.coins.length, cw = Math.min((a.w - 10) / m, h3, 118); slots = q.coins.map((_, i) => ({ x: a.x + a.w / 2 + (i - m / 2) * cw, y: a.y + h1 + h2 + (h3 - cw) / 2, w: cw, h: cw })); slots.forEach((b, i) => { if (look.keys && i === focus) { ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.beginPath(); ctx.arc(b.x + cw / 2, b.y + cw / 2, cw * 0.53, 0, 7); ctx.fill(); } coin(ctx, q.coins[i]!, b.x + cw / 2, b.y + cw / 2, cw * 0.94); });
      ok = { x: a.x + a.w / 2 - 120, y: a.y + a.h - 68, w: 240, h: 60 }; chunky(ctx, { ...ok, label: t('ok') }, look.keys && focus === m ? '#16A34A' : '#F97316', look.keys && focus === m ? '#166534' : '#C2410C');
    },
  };
}
