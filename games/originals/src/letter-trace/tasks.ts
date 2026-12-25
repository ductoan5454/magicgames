import { createI18n } from '@magic-games/game-engine';
import { picture, type Picture } from '../../lib/kidart';
import { LANG, star, type Api, type Ctx, type Task } from '../../lib/kids';
import { soundOf } from '../../lib/letters';
import { fit, label } from '../../lib/ui';
import { GLYPHS, SETS, SHAPES, Tracer, pickColour, type Stroke } from './logic';

export const t = createI18n({
  en: { title: 'Trace and Write', how: 'Follow the star with your finger', l0: 'Lines and shapes', l1: 'Numbers 0–9', l2: 'Letters A–I', l3: 'Letters J–R', l4: 'Letters S–Z', num: 'Write the number {x}', let: 'Write the letter {x}', slope: 'Draw the slope', zigzag: 'Draw the zigzag', wave: 'Draw the wave', circle: 'Draw the circle', square: 'Draw the square', triangle: 'Draw the triangle', heart: 'Draw the heart', star: 'Draw the star' },
  vi: { title: 'Bé Tập Viết', how: 'Đưa ngón tay đi theo ngôi sao', l0: 'Nét và hình', l1: 'Số 0 đến 9', l2: 'Chữ A đến G', l3: 'Chữ H đến P', l4: 'Chữ Q đến Y', num: 'Viết số {x}', let: 'Viết chữ {x}', slope: 'Vẽ nét xiên', zigzag: 'Vẽ nét gấp khúc', wave: 'Vẽ làn sóng', circle: 'Vẽ hình tròn', square: 'Vẽ hình vuông', triangle: 'Vẽ hình tam giác', heart: 'Vẽ hình trái tim', star: 'Vẽ ngôi sao' },
});
/** A word that starts with the letter, shown when the letter is finished. */
export const WORDS: Record<'vi' | 'en', Record<string, [string, Picture]>> = {
  vi: { B: ['bò', 'cow'], C: ['cá', 'fish'], D: ['diều', 'kite'], Ê: ['ếch', 'frog'], G: ['gà', 'chicken'], H: ['hoa', 'flower'], L: ['lá', 'leaf'], M: ['mèo', 'cat'], N: ['nhà', 'house'], O: ['ong', 'bee'], Ô: ['ô', 'umbrella'], R: ['rùa', 'turtle'], S: ['sao', 'star'], T: ['thỏ', 'rabbit'], V: ['voi', 'elephant'], X: ['xe', 'car'] },
  en: { A: ['apple', 'apple'], B: ['ball', 'ball'], C: ['cat', 'cat'], D: ['dog', 'dog'], E: ['egg', 'egg'], F: ['fish', 'fish'], G: ['grapes', 'grapes'], H: ['house', 'house'], K: ['key', 'key'], L: ['leaf', 'leaf'], M: ['moon', 'moon'], N: ['newspaper', 'newspaper'], O: ['orange', 'orange'], P: ['pig', 'pig'], R: ['rabbit', 'rabbit'], S: ['sun', 'sun'], T: ['tree', 'tree'], U: ['umbrella', 'umbrella'] },
};
function line(ctx: Ctx, s: Stroke, upTo: number, color: string, width: number, dash?: number[]): void {
  ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineCap = ctx.lineJoin = 'round'; ctx.setLineDash(dash ?? []); ctx.beginPath(); for (let i = 0; i <= Math.min(upTo, s.length - 1); i++) ctx.lineTo(s[i]!.x, s[i]!.y); ctx.stroke(); ctx.setLineDash([]);
}
export function drawGlyph(ctx: Ctx, g: Stroke[], color: string, width = 19): void { for (const s of g) line(ctx, s, 1e9, color, width); }

export function make(level: number, index: number, api: Api): Task {
  const ch = SETS[LANG][level]![index]!, strokes = GLYPHS[ch]!, tr = new Tracer(strokes), color = pickColour(api.rng), shape = SHAPES.includes(ch), word = WORDS[LANG][ch];
  let view = { x: 0, y: 0, k: 1 }, held: number | null = null, told = false; const sparks: { x: number; y: number; t: number }[] = [];
  const prompt = shape ? t(ch) : t(level === 1 ? 'num' : 'let', { x: ch });
  const after = (r: 'stroke' | 'slip' | null) => {
    if (r === 'slip' && tr.slips >= 3 && !told) { told = true; api.oops(); }
    if (r !== 'stroke') return; const s = strokes[tr.stroke - 1]!, end = s[s.length - 1]!; for (let i = 0; i < 6; i++) sparks.push({ x: end.x, y: end.y, t: i * 0.02 });
    if (tr.done) { api.done(); if (!shape) api.say(word ? `${soundOf(ch)}. ${word[0]}` : soundOf(ch)); } else api.good(tr.stroke * 2);
  };
  return {
    prompt, hold: word ? 2.1 : 1.5, voice: { words: level > 1 ? t('let', { x: soundOf(ch) }) : prompt },
    action() { after(tr.advance(8)); },
    pointer(p) {
      const x = (p.x - view.x) / view.k, y = (p.y - view.y) / view.k, id = p.pointerId ?? 0;
      if (p.kind === 'down' && held === null) { held = id; after(tr.move(x, y)); } else if (p.kind === 'move' && held === id) after(tr.move(x, y)); else if (p.kind === 'release' && held === id) { held = null; tr.lift(); }
    },
    update(dt) { for (let i = sparks.length - 1; i >= 0; i--) if ((sparks[i]!.t += dt) > 0.6) sparks.splice(i, 1); },
    draw(ctx, a, look) {
      const top = shape ? 8 : -36, H = 146 - top + 6, k = Math.min(a.h / H, a.w / 150), side = look.done && !!word && a.w > a.h * 1.2; view = { x: a.x + a.w / 2 - 50 * k - (side ? a.w * 0.16 : 0), y: a.y + (a.h - H * k) / 2 - top * k + 3 * k, k };
      ctx.fillStyle = '#FFFDF5'; ctx.beginPath(); ctx.roundRect(view.x - 24 * k, view.y + (top - 2) * k, 148 * k, (H - 1) * k, 26); ctx.fill();
      ctx.save(); ctx.translate(view.x, view.y); ctx.scale(k, k);
      if (!shape) { line(ctx, [{ x: -16, y: 8 }, { x: 116, y: 8 }], 1, '#BFDBFE', 1); line(ctx, [{ x: -16, y: 70 }, { x: 116, y: 70 }], 1, '#FECACA', 1, [4, 5]); line(ctx, [{ x: -16, y: 132 }, { x: 116, y: 132 }], 1, '#BFDBFE', 1); }
      drawGlyph(ctx, strokes, '#E2E8F0', 22); strokes.forEach((s, i) => { if (i < tr.stroke) line(ctx, s, 1e9, color, 19); else line(ctx, s, 1e9, '#fff', 2, [4, 7]); });
      const s = strokes[tr.stroke];
      if (s) {
        if (tr.at > 0) line(ctx, s, tr.at, color, 19);
        const p = s[tr.at]!, q = s[Math.min(s.length - 1, tr.at + 5)]!, dir = Math.atan2(q.y - p.y, q.x - p.x);
        const hop = (look.clock * 22) % 26, g = s[Math.min(s.length - 1, tr.at + Math.floor(hop))]!; ctx.globalAlpha = held === null ? 1 - hop / 26 : 0; ctx.fillStyle = color; ctx.beginPath(); ctx.arc(g.x, g.y, 5, 0, 7); ctx.fill(); ctx.globalAlpha = 1;
        star(ctx, p.x, p.y, 10 + Math.sin(look.clock * 5), '#FDE047'); ctx.save(); ctx.translate(p.x + Math.cos(dir) * 19, p.y + Math.sin(dir) * 19); ctx.rotate(dir); ctx.fillStyle = '#F97316'; ctx.beginPath(); ctx.moveTo(7, 0); ctx.lineTo(-4, -6); ctx.lineTo(-4, 6); ctx.fill(); ctx.restore();
        if (strokes.length > 1) label(ctx, String(tr.stroke + 1), p.x, p.y + 0.6, 9, '#7C2D12', 'center', 'rgba(0,0,0,0)');
      }
      sparks.forEach((p, i) => { ctx.globalAlpha = 1 - p.t / 0.6; star(ctx, p.x + Math.cos(i * 1.047) * p.t * 60, p.y + Math.sin(i * 1.047) * p.t * 60, 4, '#FDE047'); ctx.globalAlpha = 1; }); ctx.restore();
      if (look.done && word) { const s1 = Math.min(a.w * 0.3, a.h * 0.42, 230), x = side ? a.x + a.w * 0.8 : a.x + a.w - s1 * 0.55, y = side ? a.y + a.h * 0.42 : a.y + a.h - s1 * 0.95; ctx.fillStyle = 'rgba(255,255,255,0.95)'; ctx.beginPath(); ctx.arc(x, y + s1 * 0.12, s1 * 0.72, 0, 7); ctx.fill(); picture(ctx, word[1], x, y, s1 * 0.8); label(ctx, word[0], x, y + s1 * 0.58, fit(ctx, word[0], s1 * 1.1, s1 * 0.24), '#fff', 'center', color); }
    },
  };
}
