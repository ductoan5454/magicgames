import { createI18n, hit, roundRect } from '@magic-games/game-engine';
import { picture } from '../../lib/kidart';
import { LANG, row, split, type Api, type Box, type Ctx, type Task } from '../../lib/kids';
import { soundOf } from '../../lib/letters';
import { label } from '../../lib/ui';
import { LESSONS, deck, tilesFor, type Word } from './logic';

export const t = createI18n({
  en: { title: 'Letter Wagons', how: 'Load the letters and send the train off', l0: '3-letter words', l1: '4-letter words', l2: 'Long words', prompt: 'Spell the word', enPrompt: 'Spell the word' },
  vi: { title: 'Đoàn Tàu Ghép Chữ', how: 'Xếp chữ lên toa cho tàu chạy', l0: 'Từ ngắn', l1: 'Từ có dấu', l2: 'Từ dài', l3: 'Tiếng Anh: từ 3 chữ cái', l4: 'Tiếng Anh: từ 4–5 chữ cái', prompt: 'Ghép chữ theo tranh', enPrompt: 'Tiếng Anh của “{x}” là gì?' },
});
export const ROUND = 8;
const COL = ['#F43F5E', '#3B82F6', '#22C55E', '#F59E0B', '#A855F7', '#06B6D4'];
let words: Word[] = [], last: Word | undefined;

export function make(level: number, index: number, api: Api): Task {
  if (index === 0 || !words[index]) { words = deck(LESSONS[LANG][level]!, ROUND, api.rng); if (words[0] === last) words.push(words.shift()!); }
  const w = words[index]!; last = w; return spell(w, level, api);
}
export function spell(w: Word, level: number, api: Api): Task {
  const letters = [...w.word], easy = level === 0 || (LANG === 'vi' && level === 3), tiles = tilesFor(w, Math.min(letters.length > 5 ? 3 : 4, Math.max(2, 7 - letters.length)), api.rng), used = tiles.map(() => false);
  let at = 0, shake = 0, bad = -1, focus = 0, go = 0, boxes: Box[] = []; const foreign = LANG === 'vi' && w.lang === 'en';
  const put = (i: number) => {
    if (i < 0 || used[i] || at >= letters.length) return;
    if (tiles[i] !== letters[at]) { bad = i; shake = 0.45; api.oops(); return; }
    used[i] = true; at++; if (at === letters.length) { api.done(); api.say(w.word, w.lang); } else { api.good(at * 2); if (w.lang === LANG) api.say(soundOf(tiles[i]!)); }
  };
  return {
    prompt: t(foreign ? 'enPrompt' : 'prompt', { x: w.vi ?? '' }), voice: { words: w.word, lang: w.lang }, hold: 2,
    pointer(p) { if (p.kind === 'down') put(boxes.findIndex((b) => hit(b, p.x, p.y))); },
    key(c) { const m = /^Key([A-Z])$/.exec(c); if (m) { const ch = m[1]!.toLowerCase(), i = tiles.findIndex((x, k) => !used[k] && x === ch); if (i >= 0) put(i); } },
    dir(d) { focus = (focus + (d === 'left' || d === 'up' ? tiles.length - 1 : 1)) % tiles.length; }, action() { put(focus); },
    update(dt) { shake = Math.max(0, shake - dt); if (at === letters.length) go += dt; },
    draw(ctx, a, look) {
      const [top, rest] = split(a, 0.42), [mid, low] = split(rest, 0.46), s = Math.min(top.h - 8, 250); ctx.fillStyle = '#FFF1B8'; ctx.beginPath(); ctx.arc(a.x + a.w / 2, top.y + top.h / 2, s * 0.5, 0, 7); ctx.fill(); picture(ctx, w.pic, a.x + a.w / 2, top.y + top.h / 2, s * 0.74);
      const n = letters.length, u = Math.min((a.w - 10) / (n + 1.5), mid.h * 0.72, 116), slide = go > 0.5 ? (go - 0.5) ** 2 * a.w * 2.4 : 0, x0 = a.x + (a.w - u * (n + 1.45)) / 2 + slide, y = mid.y + mid.h - u * 0.34;
      rail(ctx, a, y + u * 0.24, u);
      letters.forEach((c, i) => wagon(ctx, x0 + i * u, y, u, COL[i % 6]!, i < at ? c : easy ? c : '', i < at, i === at && !look.done, look.clock));
      const bob = look.done ? Math.sin(look.clock * 30) * 1.5 : 0; picture(ctx, 'train', x0 + (n + 0.72) * u, y - u * 0.22 + bob, u * 1.36);
      for (let k = 0; k < 4; k++) { const q = (look.clock * 0.8 + k / 4) % 1; ctx.fillStyle = `rgba(255,255,255,${0.7 * (1 - q)})`; ctx.beginPath(); ctx.arc(x0 + (n + 1.02) * u - q * 34 - (look.done ? q * 40 : 0), y - u * 0.7 - q * 46, 6 + q * 14, 0, 7); ctx.fill(); }
      boxes = row({ ...low, y: low.y + 14, h: low.h - 18 }, tiles.length, 104, 92, 12);
      boxes.forEach((b, i) => { if (used[i]) return; ctx.save(); if (i === bad) ctx.translate(Math.sin(shake * 45) * shake * 24, 0); ctx.fillStyle = '#B45309'; roundRect(ctx, b.x, b.y + 6, b.w, b.h, 20); ctx.fill(); ctx.fillStyle = '#FFF7E0'; roundRect(ctx, b.x, b.y, b.w, b.h, 20); ctx.fill(); if (look.keys && i === focus) { ctx.strokeStyle = '#F97316'; ctx.lineWidth = 6; ctx.stroke(); } label(ctx, tiles[i]!, b.x + b.w / 2, b.y + b.h / 2, Math.min(b.h * 0.68, b.w * 0.72), '#1E293B', 'center', 'rgba(0,0,0,0)'); ctx.restore(); });
    },
  };
}
function rail(ctx: Ctx, a: Box, y: number, u: number): void { ctx.fillStyle = '#92400E'; for (let x = -40; x < a.w + 80; x += 34) ctx.fillRect(a.x + x, y + u * 0.02, 18, u * 0.13); ctx.fillStyle = '#64748B'; ctx.fillRect(a.x - 400, y, a.w + 800, 6); }
export function wagon(ctx: Ctx, x: number, y: number, u: number, c: string, ch: string, on: boolean, next: boolean, clock: number): void {
  ctx.fillStyle = '#475569'; ctx.fillRect(x + u * 0.9, y - u * 0.02, u * 0.16, 6); ctx.fillStyle = c; ctx.globalAlpha = 1; roundRect(ctx, x + u * 0.04, y - u * 0.78, u * 0.88, u * 0.86, u * 0.12); ctx.fill();
  ctx.fillStyle = on ? '#fff' : 'rgba(255,255,255,0.55)'; roundRect(ctx, x + u * 0.12, y - u * 0.7, u * 0.72, u * 0.68, u * 0.09); ctx.fill(); if (next) { ctx.strokeStyle = `rgba(253,224,71,${0.6 + 0.4 * Math.sin(clock * 6)})`; ctx.lineWidth = 6; ctx.stroke(); }
  for (const k of [0.25, 0.71]) { ctx.fillStyle = '#1E293B'; ctx.beginPath(); ctx.arc(x + u * k, y + u * 0.12, u * 0.12, 0, 7); ctx.fill(); ctx.fillStyle = '#CBD5E1'; ctx.beginPath(); ctx.arc(x + u * k, y + u * 0.12, u * 0.05, 0, 7); ctx.fill(); }
  if (ch) label(ctx, ch, x + u * 0.48, y - u * 0.36, u * 0.56, on ? '#1E293B' : 'rgba(30,41,59,0.25)', 'center', 'rgba(0,0,0,0)');
}
