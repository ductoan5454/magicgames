import { createI18n, hit, roundRect } from '@magic-games/game-engine';
import { picture, type Picture } from '../../lib/kidart';
import { type Api, type Box, type Ctx, type Task } from '../../lib/kids';
import { label } from '../../lib/ui';
import { puzzle, run, type Bot, type Op, type Step } from './logic';

export const t = createI18n({
  en: { title: 'Robot Star Path', how: 'Plan the moves, then press play', l0: 'First steps', l1: 'Around the garden', l2: 'Turn and go', l3: 'Repeat cards', one: 'Bring the robot to the star', two: 'Collect both stars', rep: 'Use a repeat card: ×3 repeats the next card' },
  vi: { title: 'Robot Nhặt Sao', how: 'Xếp lệnh trước rồi bấm chạy', l0: 'Bước đầu tiên', l1: 'Vòng quanh vườn', l2: 'Rẽ và đi thẳng', l3: 'Thẻ lặp lại', one: 'Đưa robot tới ngôi sao', two: 'Nhặt đủ hai ngôi sao', rep: 'Dùng thẻ lặp: ×3 làm thẻ kế tiếp 3 lần' },
});
const HUE: Record<Op, [string, string]> = { U: ['#3B82F6', '#1D4ED8'], D: ['#3B82F6', '#1D4ED8'], L: ['#3B82F6', '#1D4ED8'], R: ['#3B82F6', '#1D4ED8'], F: ['#22C55E', '#15803D'], TL: ['#F59E0B', '#B45309'], TR: ['#F59E0B', '#B45309'], x3: ['#EC4899', '#9D174D'], x4: ['#A855F7', '#6B21A8'] };
export function command(ctx: Ctx, op: Op, b: Box, lit = false): void {
  const [c, d] = HUE[op], r = Math.min(b.w, b.h) * 0.24, x = b.x + b.w / 2, y = b.y + b.h / 2; ctx.fillStyle = d; roundRect(ctx, b.x, b.y + 5, b.w, b.h, r); ctx.fill(); ctx.fillStyle = c; roundRect(ctx, b.x, b.y, b.w, b.h, r); ctx.fill(); if (lit) { ctx.strokeStyle = '#FDE047'; ctx.lineWidth = 6; ctx.stroke(); }
  if (op === 'x3' || op === 'x4') { label(ctx, op === 'x3' ? '×3' : '×4', x, y + 1, Math.min(b.w, b.h) * 0.52, '#fff', 'center', d); return; }
  const s = Math.min(b.w, b.h) / 100; ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.strokeStyle = '#fff'; ctx.lineWidth = 13; ctx.lineCap = ctx.lineJoin = 'round'; ctx.beginPath();
  if (op === 'TL' || op === 'TR') { if (op === 'TL') ctx.scale(-1, 1); ctx.moveTo(-20, 28); ctx.lineTo(-20, 4); ctx.quadraticCurveTo(-20, -14, 0, -14); ctx.lineTo(24, -14); ctx.moveTo(10, -30); ctx.lineTo(27, -14); ctx.lineTo(10, 2); } else { ctx.rotate({ U: 0, R: 1, D: 2, L: 3, F: 0 }[op] * Math.PI / 2); ctx.moveTo(0, 28); ctx.lineTo(0, -24); ctx.moveTo(-21, -6); ctx.lineTo(0, -28); ctx.lineTo(21, -6); }
  ctx.stroke(); ctx.restore();
}
/** The robot, seen from the front, with a pointer on the side it faces. */
export function robot(ctx: Ctx, x: number, y: number, s: number, dir: number, happy: boolean, showDir: boolean): void {
  ctx.save(); ctx.translate(x, y); ctx.scale(s / 100, s / 100); const b = (a: number, c: number, w: number, h: number, f: string, r: number) => { ctx.fillStyle = f; roundRect(ctx, a, c, w, h, r); ctx.fill(); };
  if (showDir) { ctx.save(); ctx.rotate(dir * Math.PI / 2); ctx.fillStyle = '#F97316'; ctx.beginPath(); ctx.moveTo(0, -61); ctx.lineTo(17, -42); ctx.lineTo(-17, -42); ctx.fill(); ctx.restore(); }
  b(-3, -46, 6, 14, '#64748B', 2); ctx.fillStyle = '#EF4444'; ctx.beginPath(); ctx.arc(0, -46, 6, 0, 7); ctx.fill(); b(-46, -8, 14, 30, '#94A3B8', 7); b(32, -8, 14, 30, '#94A3B8', 7); b(-22, 30, 16, 14, '#475569', 5); b(6, 30, 16, 14, '#475569', 5); b(-32, -34, 64, 68, '#38BDF8', 16); b(-32, 12, 64, 22, '#0EA5E9', 12); b(-25, -25, 50, 30, '#0F2A47', 11);
  ctx.strokeStyle = ctx.fillStyle = '#7CF5C4'; ctx.lineWidth = 4.5; ctx.lineCap = 'round'; if (happy) for (const k of [-11, 11]) { ctx.beginPath(); ctx.arc(k, -9, 5.5, Math.PI, 0); ctx.stroke(); } else for (const k of [-11, 11]) { ctx.beginPath(); ctx.arc(k, -12, 4.8, 0, 7); ctx.fill(); } ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, -6, 6, 0.4, 2.7); ctx.stroke(); ctx.fillStyle = '#FDE047'; ctx.beginPath(); ctx.arc(0, 22, 5, 0, 7); ctx.fill(); ctx.restore();
}
const BLOCKS: Picture[] = ['tree', 'flower', 'house'];
export function make(level: number, index: number, api: Api): Task {
  const q = puzzle(level, index, api.rng), prog: Op[] = [], got = new Set<number>(); let bot: Bot = q.start, prev: Bot = q.start, steps: Step[] = [], at = -1, clock = 0, dizzy = 0, won = false, focus = 0, slots: Box[] = [], keys: Box[] = [], play: Box = { x: 0, y: 0, w: 0, h: 0 }, erase = { ...play }; const PACE = 0.38;
  const busy = () => at >= 0 || dizzy > 0, add = (o: Op) => { if (!busy() && prog.length < q.slots) { prog.push(o); api.good(prog.length); } }, drop = (i: number) => { if (!busy() && i in prog) { prog.splice(i, 1); api.good(0); } };
  const go = () => { if (busy() || !prog.length) return; steps = run(q, prog).steps; if (!steps.length) { api.oops(); return; } bot = prev = q.start; got.clear(); at = 0; clock = 0; apply(); };
  const apply = () => { const s = steps[at]!; prev = bot; bot = s.bot; };
  const fail = () => { at = -1; dizzy = 0.9; api.oops(); };
  const home = () => { bot = prev = q.start; got.clear(); };
  return {
    prompt: t(level === 3 && index < 3 ? 'rep' : q.stars.length > 1 ? 'two' : 'one'), action() { if (focus < q.ops.length) add(q.ops[focus]!); else go(); }, 
    key(k) { if (k === 'Backspace') drop(prog.length - 1); else if (k === 'KeyR') go(); else { const m = /^(?:Digit|Numpad)([1-6])$/.exec(k), arrow = ({ ArrowUp: ['U', 'F'], ArrowDown: ['D'], ArrowLeft: ['L', 'TL'], ArrowRight: ['R', 'TR'] } as Record<string, Op[]>)[k]?.find((o) => q.ops.includes(o)); if (arrow) { focus = q.ops.length; add(arrow); } else if (m && q.ops[Number(m[1]) - 1]) { focus = q.ops.length; add(q.ops[Number(m[1]) - 1]!); } } },
    pointer(p) { if (p.kind !== 'down') return; const on = (b: Box) => hit(b, p.x, p.y); if (on(play)) go(); else if (on(erase)) drop(prog.length - 1); else { const i = keys.findIndex(on); if (i >= 0) add(q.ops[i]!); else drop(slots.findIndex(on)); } },
    update(dt) {
      if (dizzy > 0 && (dizzy -= dt) <= 0) home();
      if (at < 0 || won) return; clock += dt; if (clock < PACE) return; clock = 0; const s = steps[at]!; if (s.got >= 0) { got.add(s.got); api.good(8); }
      if (got.size === q.stars.length) { won = true; prev = bot; api.done(); return; } if (s.crash || at + 1 >= steps.length) { prev = bot; fail(); return; } at++; apply(); api.good(at % 5);
    },
    draw(ctx, a, look) {
      const wide = a.w > a.h * 1.35, g = Math.min(wide ? a.h : a.h * 0.56, wide ? a.w * 0.5 : a.w), gx = wide ? a.x + (a.w * 0.5 - g) / 2 : a.x + (a.w - g) / 2, c = (g - 16) / q.n, ox = gx + 8, oy = a.y + 8;
      ctx.fillStyle = '#3F7D3A'; roundRect(ctx, gx, a.y, g, g, 22); ctx.fill(); for (let i = 0; i < q.n * q.n; i++) { ctx.fillStyle = (i % q.n + Math.floor(i / q.n)) % 2 ? '#A8E07A' : '#BDEB92'; roundRect(ctx, ox + (i % q.n) * c + 1.5, oy + Math.floor(i / q.n) * c + 1.5, c - 3, c - 3, 10); ctx.fill(); }
      const mid = (i: number) => [ox + (i % q.n + 0.5) * c, oy + (Math.floor(i / q.n) + 0.5) * c] as const; q.blocks.forEach((b, i) => { const [x, y] = mid(b); picture(ctx, BLOCKS[i % 3]!, x, y, c * 0.86); }); q.stars.forEach((s) => { if (got.has(s)) return; const [x, y] = mid(s); picture(ctx, 'star', x, y + Math.sin(look.clock * 4) * 3, c * 0.8); });
      const s = at >= 0 ? steps[at] : undefined, k = won || !s ? 1 : Math.min(1, clock / (PACE * 0.8)), bump = s?.crash ? Math.sin(k * Math.PI) * 0.3 : 0, dirs = [[0, -1], [1, 0], [0, 1], [-1, 0]][bot.d]!; let turn = bot.d - prev.d; if (turn > 2) turn -= 4; if (turn < -2) turn += 4;
      robot(ctx, ox + (prev.x + (bot.x - prev.x) * k + 0.5 + dirs[0]! * bump) * c + (dizzy > 0 ? Math.sin(dizzy * 40) * 5 : 0), oy + (prev.y + (bot.y - prev.y) * k + 0.5 + dirs[1]! * bump) * c - (won ? Math.abs(Math.sin(look.clock * 9)) * c * 0.15 : 0), c * 0.8, level === 2 ? prev.d + turn * k : bot.d, won, level === 2);
      const r: Box = wide ? { x: a.x + a.w * 0.5 + 14, y: a.y, w: a.w * 0.5 - 14, h: a.h } : { x: a.x, y: a.y + g + 12, w: a.w, h: a.h - g - 12 }, per = Math.min(q.slots, 6), rows = Math.ceil(q.slots / per), sh = Math.min(r.w / per, r.h * 0.5 / rows, 84);
      ctx.fillStyle = 'rgba(15,23,42,0.5)'; roundRect(ctx, r.x, r.y, r.w, rows * sh + 12, 18); ctx.fill(); slots = Array.from({ length: q.slots }, (_, i) => ({ x: r.x + (r.w - per * sh) / 2 + (i % per) * sh + 4, y: r.y + 6 + Math.floor(i / per) * sh + 3, w: sh - 8, h: sh - 11 }));
      slots.forEach((b, i) => { if (i < prog.length) command(ctx, prog[i]!, b, s?.from === i && !won); else { ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 3; ctx.setLineDash([7, 7]); roundRect(ctx, b.x, b.y, b.w, b.h, 14); ctx.stroke(); ctx.setLineDash([]); } });
      const y1 = r.y + rows * sh + 24, left = r.y + r.h - y1, bh = Math.min(76, left * 0.44), n = q.ops.length, kw = Math.min((r.w - (n - 1) * 10) / n, left - bh - 24, 104); keys = q.ops.map((_, i) => ({ x: r.x + (r.w - n * kw - (n - 1) * 10) / 2 + i * (kw + 10), y: y1 + (left - bh - 14 - kw) / 2, w: kw, h: kw })); keys.forEach((b, i) => command(ctx, q.ops[i]!, b, look.keys && focus === i));
      const w1 = Math.min(r.w, 380), px = r.x + (r.w - w1) / 2; erase = { x: px, y: r.y + r.h - bh - 6, w: w1 * 0.3, h: bh }; play = { x: px + w1 * 0.3 + 12, y: erase.y, w: w1 * 0.7 - 12, h: bh };
      for (const [b, c1, c2] of [[erase, '#94A3B8', '#64748B'], [play, prog.length && !busy() ? '#22C55E' : '#86A892', '#15803D']] as const) { ctx.fillStyle = c2; roundRect(ctx, b.x, b.y + 6, b.w, b.h, 18); ctx.fill(); ctx.fillStyle = c1; roundRect(ctx, b.x, b.y, b.w, b.h, 18); ctx.fill(); }
      if (look.keys && focus === n) { ctx.strokeStyle = '#FDE047'; ctx.lineWidth = 6; ctx.stroke(); } ctx.fillStyle = ctx.strokeStyle = '#fff'; const cx = play.x + play.w / 2, cy = play.y + bh / 2, q1 = bh * 0.27; ctx.lineJoin = 'round'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(cx - q1 * 0.8, cy - q1); ctx.lineTo(cx + q1, cy); ctx.lineTo(cx - q1 * 0.8, cy + q1); ctx.closePath(); ctx.fill(); ctx.stroke();
      const ex = erase.x + erase.w / 2; ctx.beginPath(); ctx.moveTo(ex - q1 * 1.4, cy); ctx.lineTo(ex - q1 * 0.5, cy - q1); ctx.lineTo(ex + q1 * 1.3, cy - q1); ctx.lineTo(ex + q1 * 1.3, cy + q1); ctx.lineTo(ex - q1 * 0.5, cy + q1); ctx.closePath(); ctx.stroke(); ctx.beginPath(); ctx.moveTo(ex - q1 * 0.1, cy - q1 * 0.4); ctx.lineTo(ex + q1 * 0.7, cy + q1 * 0.4); ctx.moveTo(ex + q1 * 0.7, cy - q1 * 0.4); ctx.lineTo(ex - q1 * 0.1, cy + q1 * 0.4); ctx.stroke();
    },
  };
}
