import { createI18n, hit, roundRect, text } from '@magic-games/game-engine';
import { picture } from '../../lib/kidart';
import { Choices, row, split, wordFace, type Api, type Box, type Ctx, type Task } from '../../lib/kids';
import { chunky, fit, label } from '../../lib/ui';
import { ask, type Fruit } from './logic';

export const t = createI18n({
  en: {
    title: 'Number Picnic', how: 'Count the fruit and feed the rabbit', l0: 'Count to 5', l1: 'Count to 10', l2: 'Count to 20', l3: 'Adding', l4: 'Taking away',
    count: 'How many are there?', give: 'Give the rabbit {n}', more: 'Which plate has more?', less: 'Which plate has fewer?', add: 'How many altogether?', take: 'How many are left?', ok: 'Done', sum: '{a} plus {b}. How many altogether?', minus: '{a} take away {b}. How many are left?',
  },
  vi: {
    title: 'Đếm Quả Cùng Thỏ', how: 'Đếm quả và mời bạn thỏ ăn', l0: 'Đếm đến 5', l1: 'Đếm đến 10', l2: 'Đếm đến 20', l3: 'Tập cộng', l4: 'Tập trừ',
    count: 'Có bao nhiêu quả?', give: 'Cho bạn thỏ {n} quả', more: 'Đĩa nào nhiều hơn?', less: 'Đĩa nào ít hơn?', add: 'Tất cả có bao nhiêu quả?', take: 'Còn lại bao nhiêu quả?', ok: 'Xong', sum: '{a} cộng {b}. Tất cả có bao nhiêu quả?', minus: '{a} bớt {b}. Còn lại bao nhiêu quả?',
  },
});

/** Rows of five, the way children learn to see ten. */
export function spots(b: Box, n: number, per = 5, cap = 130): { x: number; y: number; s: number }[] {
  const cols = Math.min(per, n), rows = Math.ceil(n / per), s = Math.min(b.w / cols, b.h / rows, cap);
  return Array.from({ length: n }, (_, i) => ({ x: b.x + b.w / 2 + ((i % per) - (cols - 1) / 2) * s, y: b.y + b.h / 2 + (Math.floor(i / per) - (rows - 1) / 2) * s, s: s * 0.84 }));
}
const cloth = (ctx: Ctx, b: Box): void => {
  ctx.save(); roundRect(ctx, b.x, b.y, b.w, b.h, 26); ctx.fillStyle = '#FFF7ED'; ctx.fill(); ctx.clip(); ctx.fillStyle = 'rgba(244,63,94,0.13)';
  for (let x = b.x; x < b.x + b.w; x += 56) ctx.fillRect(x, b.y, 28, b.h); for (let y = b.y; y < b.y + b.h; y += 56) ctx.fillRect(b.x, y, b.w, 28); ctx.restore();
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 5; roundRect(ctx, b.x, b.y, b.w, b.h, 26); ctx.stroke();
};
const plate = (ctx: Ctx, x: number, y: number, rx: number, ry: number): void => { for (const [k, c] of [[1, '#CBD5E1'], [0.97, '#FFFFFF'], [0.8, '#E8EEF7']] as const) { ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(x, y + (k === 1 ? 6 : 0), rx * k, ry * k, 0, 0, 7); ctx.fill(); } };
const inset = (b: Box, m: number): Box => ({ x: b.x + m, y: b.y + m, w: b.w - m * 2, h: b.h - m * 2 });

function answers(api: Api, choices: number[], n: number): Choices { return new Choices(choices.length, choices.indexOf(n), api, wordFace(choices.map(String), 72), () => { api.done(); }); }

export function make(level: number, index: number, api: Api): Task {
  const q = ask(level, index, api.rng);
  if (q.kind === 'give') return give(q.fruit, q.n, q.pool, api);
  if (q.kind === 'compare') {
    const c = new Choices(2, q.right, api, (ctx, i, b) => { plate(ctx, b.x + b.w / 2, b.y + b.h / 2, b.w * 0.45, b.h * 0.42); for (const s of spots({ x: b.x + b.w * 0.17, y: b.y + b.h * 0.19, w: b.w * 0.66, h: b.h * 0.62 }, q.plates[i]!, 4)) picture(ctx, q.fruit, s.x, s.y, s.s); });
    return { prompt: t(q.more ? 'more' : 'less'), pointer: (p) => c.pointer(p), key: (k) => c.key(k), dir: (d) => c.dir(d), action: () => c.action(), update: (dt) => c.update(dt), draw(ctx, a, look) { c.draw(ctx, a.w > a.h ? row(inset(a, 8), 2, 420, 380) : [{ ...a, h: a.h / 2 - 14 }, { ...a, y: a.y + a.h / 2 + 4, h: a.h / 2 - 14 }], look); } };
  }
  const c = answers(api, q.choices, q.n), counted: number[] = []; let at: { x: number; y: number; s: number }[] = [];
  const total = q.kind === 'count' ? q.n : q.kind === 'add' ? q.a + q.b : q.a, gone = q.kind === 'take' ? q.b : 0;
  return {
    prompt: t(q.kind), voice: q.kind === 'add' ? { words: t('sum', { a: q.a, b: q.b }) } : q.kind === 'take' ? { words: t('minus', { a: q.a, b: q.b }) } : undefined,
    pointer(p) {
      if (p.kind === 'down') { const i = at.findIndex((s) => Math.hypot(s.x - p.x, s.y - p.y) < s.s * 0.58); if (i >= 0 && i < total - gone) { if (!counted.includes(i)) { counted.push(i); api.good(counted.length); api.say(String(counted.length)); } return; } }
      c.pointer(p);
    },
    key: (k) => c.key(k), dir: (d) => c.dir(d), action: () => c.action(), update: (dt) => c.update(dt),
    draw(ctx, a, look) {
      const [top, bottom] = split(a, 0.68), b = { ...top, h: top.h - 14 }; cloth(ctx, b);
      const math = q.kind === 'add' || q.kind === 'take' ? 64 : 0, inner = inset({ ...b, h: b.h - math }, 14);
      if (q.kind === 'add') { const half = inner.w / 2, l = { ...inner, w: half - 26 }, r = { ...l, x: inner.x + half + 26 }, cap = Math.min(spots(l, q.a, 3)[0]!.s, spots(r, q.b, 3)[0]!.s) / 0.84; at = [...spots(l, q.a, 3, cap), ...spots(r, q.b, 3, cap)]; label(ctx, '+', b.x + b.w / 2, inner.y + inner.h / 2, 60, '#F97316', 'center', '#fff'); } else at = spots(inner, total);
      if (math) { const s = q.kind === 'add' ? `${q.a} + ${q.b} = ${look.done ? q.n : '?'}` : q.kind === 'take' ? `${q.a} − ${q.b} = ${look.done ? q.n : '?'}` : ''; label(ctx, s, b.x + b.w / 2, b.y + b.h - 40, 46, '#1E293B', 'center', '#fff'); }
      at.forEach((s, i) => {
        const eaten = i >= total - gone, n = counted.indexOf(i); ctx.save(); if (eaten) ctx.globalAlpha *= 0.28; picture(ctx, q.fruit, s.x, s.y + (look.done ? Math.sin(look.clock * 9 + i) * 5 : 0), s.s); ctx.restore();
        if (eaten) { ctx.strokeStyle = '#EF4444'; ctx.lineWidth = 7; ctx.lineCap = 'round'; const r = s.s * 0.3; ctx.beginPath(); ctx.moveTo(s.x - r, s.y - r); ctx.lineTo(s.x + r, s.y + r); ctx.moveTo(s.x + r, s.y - r); ctx.lineTo(s.x - r, s.y + r); ctx.stroke(); }
        if (n >= 0) label(ctx, String(n + 1), s.x, s.y + 4, s.s * 0.46);
      });
      c.draw(ctx, row(bottom, 3, 200, 130), look);
    },
  };
}
function give(fruit: Fruit, n: number, pool: number, api: Api): Task {
  const on = Array<boolean>(pool).fill(false); let at: { x: number; y: number; s: number }[] = [], ok: Box = { x: 0, y: 0, w: 0, h: 0 }, solved = false; const given = () => on.filter(Boolean).length;
  const toggle = (i: number) => { if (i < 0 || solved) return; on[i] = !on[i]; api.good(given()); api.say(String(given())); };
  const check = () => { if (given() === n) { solved = true; api.done(); } else api.oops(); };
  return {
    prompt: t('give', { n }), key(k) { if (k === 'Backspace') toggle(on.lastIndexOf(true)); }, dir(d) { toggle(d === 'right' || d === 'up' ? on.indexOf(false) : on.lastIndexOf(true)); }, action: check,
    pointer(p) { if (p.kind !== 'down') return; if (hit(ok, p.x, p.y)) { check(); return; } toggle(at.findIndex((s) => Math.hypot(s.x - p.x, s.y - p.y) < s.s * 0.6)); },
    draw(ctx, a, look) {
      const [top, low] = split({ ...a, h: a.h - 78 }, 0.52), basket = { ...low, y: low.y + 10, h: low.h - 14 }, s0 = Math.min(top.h * 0.9, a.w * 0.36), rx = a.x + s0 * 0.5;
      picture(ctx, 'rabbit', rx, top.y + top.h / 2 + (look.done ? -Math.abs(Math.sin(look.clock * 8)) * 16 : 0), s0); const px = a.x + s0 + 8, pw = a.w - s0 - 8; plate(ctx, px + pw / 2, top.y + top.h * 0.52, pw / 2, top.h * 0.45);
      cloth(ctx, basket); const home = spots(inset(basket, 10), pool, basket.w > 700 ? 8 : 5), dish = spots({ x: px + pw * 0.14, y: top.y + top.h * 0.16, w: pw * 0.72, h: top.h * 0.7 }, Math.max(given(), 4), given() > 10 ? 6 : 5); let k = 0;
      at = home.map((h, i) => on[i] ? { ...dish[k++]!, s: dish[0]!.s } : h); at.forEach((s) => picture(ctx, fruit, s.x, s.y, s.s));
      const c = given(); ctx.fillStyle = look.done ? '#22C55E' : '#1E293B'; ctx.beginPath(); ctx.arc(a.x + a.w - 30, top.y + 28, 29, 0, 7); ctx.fill(); text(ctx, String(c), a.x + a.w - 30, top.y + 30, fit(ctx, String(c), 44, 34), '#fff', 'center', 900);
      ok = { x: a.x + a.w / 2 - 120, y: a.y + a.h - 68, w: 240, h: 60 }; chunky(ctx, { ...ok, label: t('ok') }, '#22C55E', '#15803D');
    },
  };
}
