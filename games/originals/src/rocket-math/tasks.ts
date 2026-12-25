import { createI18n, roundRect, type Rng } from '@magic-games/game-engine';
import { Choices, row, split, wordFace, type Api, type Box, type Ctx, type Task } from '../../lib/kids';
import { fit, label } from '../../lib/ui';
import { sum, type Sum } from './logic';

export const t = createI18n({
  en: {
    title: 'Rocket Math', how: 'Right answers power the rocket', l0: 'Adding to 10', l1: 'Plus and minus to 20', l2: 'Plus and minus to 100', l3: 'Times tables', l4: 'Times and divide', prompt: 'What is the answer?', '+': 'plus', '−': 'minus', '×': 'times', '÷': 'divided by',
    f0: 'The Moon: people first walked here in 1969.', f1: 'Mars looks red because its dust is full of rust.', f2: 'Jupiter is the biggest planet in the Solar System.', f3: 'The rings of Saturn are made of ice and rock.', f4: 'Neptune is the planet farthest from the Sun.',
  },
  vi: {
    title: 'Tên Lửa Tính Nhẩm', how: 'Trả lời đúng để tên lửa bay tới hành tinh', l0: 'Cộng trong phạm vi 10', l1: 'Cộng trừ đến 20', l2: 'Cộng trừ đến 100', l3: 'Bảng nhân', l4: 'Nhân và chia', prompt: 'Kết quả là bao nhiêu?', '+': 'cộng', '−': 'trừ', '×': 'nhân', '÷': 'chia',
    f0: 'Mặt Trăng: con người đặt chân lên đây lần đầu năm 1969.', f1: 'Sao Hoả có màu đỏ vì bụi ở đó chứa nhiều sắt gỉ.', f2: 'Sao Mộc là hành tinh lớn nhất trong Hệ Mặt Trời.', f3: 'Vành đai của Sao Thổ làm từ băng và đá.', f4: 'Sao Hải Vương là hành tinh xa Mặt Trời nhất.',
  },
});
export const ROUND = 10;
/** Each level flies to its own place; the fact on the end card is about that place. */
export const factFor = (level: number, _rng?: Rng): string => t(`f${level}`);
export function planet(ctx: Ctx, kind: number, x: number, y: number, r: number): void {
  const [c, d, l] = [['#CBD5E1', '#94A3B8', '#F1F5F9'], ['#F97350', '#C2410C', '#FDBA9A'], ['#E9B98A', '#B9794A', '#FBE3C6'], ['#F2D28B', '#C99A45', '#FCEFC9'], ['#4F7DF3', '#2A4FBF', '#A9C2FF']][kind]!;
  const ring = (a: number, b: number) => { ctx.strokeStyle = '#E7C98F'; ctx.lineWidth = r * 0.2; ctx.beginPath(); ctx.ellipse(x, y, r * 1.75, r * 0.45, -0.3, a, b); ctx.stroke(); }; if (kind === 3) ring(Math.PI, Math.PI * 2);
  ctx.save(); ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.clip(); ctx.fillStyle = c!; ctx.fillRect(x - r, y - r, r * 2, r * 2); ctx.fillStyle = d!;
  if (kind < 2) for (const [a, b, q] of [[-0.35, -0.3, 0.2], [0.35, 0.2, 0.26], [-0.2, 0.5, 0.14], [0.4, -0.5, 0.12]]) { ctx.beginPath(); ctx.arc(x + a! * r, y + b! * r, q! * r, 0, 7); ctx.fill(); } else { for (const [b, q] of [[-0.55, 0.16], [-0.05, 0.24], [0.5, 0.15]]) ctx.fillRect(x - r, y + b! * r, r * 2, q! * r); if (kind === 2) { ctx.fillStyle = '#D9532C'; ctx.beginPath(); ctx.ellipse(x + r * 0.3, y + r * 0.3, r * 0.24, r * 0.14, 0, 0, 7); ctx.fill(); } }
  ctx.fillStyle = l!; ctx.globalAlpha *= 0.35; ctx.beginPath(); ctx.arc(x - r * 0.35, y - r * 0.4, r * 0.45, 0, 7); ctx.fill(); ctx.restore(); if (kind === 3) ring(0, Math.PI);
}
export function rocket(ctx: Ctx, x: number, y: number, s: number, turn: number, flame: number): void {
  ctx.save(); ctx.translate(x, y); ctx.rotate(turn); ctx.scale(s / 100, s / 100); const p = (d: string, c: string) => { ctx.fillStyle = c; ctx.fill(new Path2D(d)); };
  p(`M-13 34 Q0 ${64 + flame * 34} 13 34Z`, '#F97316'); p(`M-7 34 Q0 ${50 + flame * 18} 7 34Z`, '#FDE047'); p('M-18 8 Q-38 20 -34 44 L-14 32Z M18 8 Q38 20 34 44 L14 32Z', '#DC2626'); p('M0 -52 Q28 -24 18 36 H-18 Q-28 -24 0 -52Z', '#F8FAFC'); p('M0 -52 Q14 -38 19 -20 H-19 Q-14 -38 0 -52Z', '#EF4444');
  for (const [r, c] of [[11, '#94A3B8'], [8, '#7DD3FC']] as const) { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(0, -4, r, 0, 7); ctx.fill(); } p('M-18 26 H18 L17 36 H-17Z', '#CBD5E1'); ctx.restore();
}
/** Dots that show the sum, so a child who is stuck can count. */
function dots(ctx: Ctx, q: Sum, b: Box): void {
  const dot = (x: number, y: number, r: number, c: string, out = false) => { ctx.globalAlpha = out ? 0.3 : 1; ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); ctx.globalAlpha = 1; };
  if (q.op === '×' || q.op === '÷') { const cols = q.b, rows = q.op === '×' ? q.a : q.ans, s = Math.min(b.w / cols, b.h / rows, 40); for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) dot(b.x + b.w / 2 + (c - (cols - 1) / 2) * s, b.y + b.h / 2 + (r - (rows - 1) / 2) * s, s * 0.36, r % 2 ? '#F472B6' : '#38BDF8'); return; }
  const n = q.op === '+' ? q.a + q.b : q.a, tens = n > 20, per = tens ? 10 : Math.min(10, n), rows = Math.ceil(n / per), s = Math.min(b.w / per, b.h / rows, 42);
  for (let i = 0; i < n; i++) dot(b.x + b.w / 2 + ((i % per) - (per - 1) / 2) * s, b.y + b.h / 2 + (Math.floor(i / per) - (rows - 1) / 2) * s, s * 0.38, q.op === '+' && i >= q.a ? '#F472B6' : '#38BDF8', q.op === '−' && i >= q.ans);
}
export function make(level: number, index: number, api: Api): Task {
  const q = sum(level, api.rng), inner = { ...api, oops() { help = true; api.oops(); } }, c = new Choices(q.choices.length, q.choices.indexOf(q.ans), inner, wordFace(q.choices.map(String), 60)); let help = false, fly = 0, won = false;
  return {
    prompt: t('prompt'), voice: { words: `${q.a} ${t(q.op)} ${q.b}` }, pointer: (p) => c.pointer(p), key: (k) => c.key(k), dir: (d) => c.dir(d), action: () => c.action(), update(dt) { c.update(dt); if (won) fly = Math.min(1, fly + dt * 1.1); },
    draw(ctx, a, look) {
      won = look.done; const [top, rest] = split(a, 0.26), [mid, low] = split(rest, 0.52), y = top.y + top.h / 2, r = Math.min(top.h * 0.36, 60), x0 = a.x + r, x1 = a.x + a.w - r * (level === 3 ? 1.8 : 1.1), e = fly * fly * (3 - 2 * fly), at = (index + e) / ROUND;
      ctx.setLineDash([3, 14]); ctx.lineCap = 'round'; ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x1 - r, y); ctx.stroke(); ctx.setLineDash([]);
      planet(ctx, level, x1, y, r); rocket(ctx, x0 + (x1 - r * 1.3 - x0) * at, y + Math.sin(look.clock * 3) * 4, r * 1.9, Math.PI / 2, look.done ? 1 : 0.25 + 0.15 * Math.sin(look.clock * 20));
      ctx.fillStyle = 'rgba(15,23,60,0.72)'; roundRect(ctx, a.x + 6, mid.y, a.w - 12, mid.h - 8, 28); ctx.fill(); ctx.strokeStyle = 'rgba(165,180,252,0.6)'; ctx.lineWidth = 3; ctx.stroke();
      const s = `${q.a} ${q.op} ${q.b} = ${look.done ? q.ans : '?'}`, k = help ? 0.36 : 1; label(ctx, s, a.x + a.w / 2, mid.y + (mid.h - 8) * (help ? 0.2 : 0.5), fit(ctx, s, a.w - 60, Math.min(help ? 54 : 104, mid.h * (help ? 0.32 : 0.62) * Math.max(k, 1))), look.done ? '#FDE047' : '#fff');
      if (help) dots(ctx, q, { x: a.x + 30, y: mid.y + mid.h * 0.38, w: a.w - 60, h: mid.h * 0.54 }); c.draw(ctx, row({ ...low, y: low.y + 6, h: low.h - 14 }, 4, 210, 120, 16), look);
    },
  };
}
