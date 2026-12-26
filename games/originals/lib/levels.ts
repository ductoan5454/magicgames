import { hit, roundRect, text, type Button, type Game } from '@magic-games/game-engine';
import { chunky, fit, label } from './ui';

type Ctx = CanvasRenderingContext2D;
/** Immediate-mode buttons: rebuilt while drawing, tested on the next press. */
export class Zones {
  private list: { b: { x: number; y: number; w: number; h: number }; f: () => void }[] = [];
  clear(): void { this.list = []; }
  add(b: { x: number; y: number; w: number; h: number }, f: () => void): void { this.list.push({ b, f }); }
  button(ctx: Ctx, b: Button, color: string, shade: string, f: () => void, on = true): void { ctx.save(); if (!on) ctx.globalAlpha *= 0.45; chunky(ctx, b, color, shade); ctx.restore(); if (on) this.add(b, f); }
  press(x: number, y: number): boolean { for (let i = this.list.length - 1; i >= 0; i--) if (hit(this.list[i]!.b, x, y)) { this.list[i]!.f(); return true; } return false; }
}
/** Stars and best score per level, kept in the player's save. */
export class Progress {
  stars: number[]; best: number[];
  constructor(private readonly game: Game, readonly count: number) { this.stars = game.getData<number[]>('stars') ?? []; this.best = game.getData<number[]>('bests') ?? []; }
  get open(): number { return Math.min(this.count, this.stars.filter((s) => s > 0).length + 1); }
  get total(): number { return this.best.reduce((a, b) => a + (b || 0), 0); }
  get starSum(): number { return this.stars.reduce((a, b) => a + (b || 0), 0); }
  finish(level: number, stars: number, score: number): boolean {
    const first = !this.stars[level - 1]; this.stars[level - 1] = Math.max(stars, this.stars[level - 1] ?? 0); this.best[level - 1] = Math.max(score, this.best[level - 1] ?? 0);
    for (let i = 0; i < level; i++) { this.stars[i] ??= 0; this.best[i] ??= 0; }
    this.game.setData('stars', this.stars); this.game.setData('bests', this.best); this.game.recordScore(this.total); return first;
  }
}
export function star(ctx: Ctx, x: number, y: number, r: number, on: boolean): void {
  ctx.save(); ctx.translate(x, y); ctx.beginPath(); for (let i = 0; i < 10; i++) { const q = i % 2 ? r * 0.5 : r, a = -Math.PI / 2 + i * Math.PI / 5; ctx.lineTo(Math.cos(a) * q, Math.sin(a) * q); } ctx.closePath(); ctx.lineJoin = 'round'; ctx.lineWidth = r * 0.3; ctx.strokeStyle = on ? '#C2780C' : 'rgba(30,41,59,0.45)'; ctx.stroke(); ctx.fillStyle = on ? '#FFC93C' : '#AEB9CC'; ctx.fill(); if (on) { ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.beginPath(); ctx.arc(-r * 0.2, -r * 0.25, r * 0.17, 0, 7); ctx.fill(); } ctx.restore();
}
export interface MapLook { title: string; accent: string; shade: string; path: string; play: string }
/** Level picker: twenty stops on a winding path, page by page. */
export function levelMap(ctx: Ctx, w: number, h: number, z: Zones, p: Progress, page: number, clock: number, look: MapLook, go: (level: number) => void, turn: (page: number) => void): void {
  const PER = 20, pages = Math.ceil(p.count / PER), mw = Math.min(w - 40, 560), x0 = (w - mw) / 2, top = 178, rowH = Math.min(150, (h - top - 150) / 4), at = (k: number) => { const r = Math.floor(k / 4), c = r % 2 ? 3 - k % 4 : k % 4; return { x: x0 + mw * (0.125 + c * 0.25), y: top + rowH * (4 - r) + Math.sin(k * 1.7) * 9 }; };
  label(ctx, look.title, w / 2, 58, fit(ctx, look.title, Math.min(w - 50, 560), 58), '#fff', 'center', look.shade);
  star(ctx, w / 2 - 44, 112, 14, true); text(ctx, `${p.starSum} / ${p.count * 3}`, w / 2 - 22, 113, 21, '#fff', 'left', 900);
  ctx.lineCap = ctx.lineJoin = 'round'; for (const [lw, c] of [[24, 'rgba(0,0,0,0.13)'], [16, look.path]] as const) { ctx.strokeStyle = c; ctx.lineWidth = lw; ctx.beginPath(); for (let k = 0; k < PER; k++) { const q = at(k); ctx.lineTo(q.x, q.y); } ctx.stroke(); }
  for (let k = 0; k < PER; k++) {
    const n = page * PER + k + 1; if (n > p.count) break; const q = at(k), open = n <= p.open, cur = n === p.open, r = 27 + (cur ? 3 + Math.sin(clock * 4) * 2 : 0), s = p.stars[n - 1] ?? 0;
    if (cur) { ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.beginPath(); ctx.arc(q.x, q.y, r + 9, 0, 7); ctx.fill(); }
    ctx.fillStyle = open ? look.shade : '#64748B'; ctx.beginPath(); ctx.arc(q.x, q.y + 5, r, 0, 7); ctx.fill(); ctx.fillStyle = open ? (cur ? '#FFFFFF' : look.accent) : '#A7B4C8'; ctx.beginPath(); ctx.arc(q.x, q.y, r, 0, 7); ctx.fill();
    text(ctx, String(n), q.x, q.y + 1, 24, open ? (cur ? look.shade : '#fff') : '#64748B', 'center', 900); if (s) for (let i = 0; i < 3; i++) star(ctx, q.x - 17 + i * 17, q.y + 33 + (i === 1 ? 3 : 0), 8, i < s);
    if (open) z.add({ x: q.x - 36, y: q.y - 36, w: 72, h: 78 }, () => go(n));
  }
  const by = h - 82; z.button(ctx, { x: w / 2 - 110, y: by, w: 220, h: 58, label: `${look.play} ${p.open}` }, '#22B573', '#12784A', () => go(p.open));
  if (page > 0) z.button(ctx, { x: w / 2 - 190, y: by, w: 62, h: 58, label: '‹' }, look.accent, look.shade, () => turn(page - 1)); if (page < pages - 1) z.button(ctx, { x: w / 2 + 128, y: by, w: 62, h: 58, label: '›' }, look.accent, look.shade, () => turn(page + 1));
}
export function endCard(ctx: Ctx, w: number, h: number, z: Zones, o: { title: string; stars: number; lines: string[]; since: number; main: string; other: string; accent: string; shade: string; go: () => void; back: () => void }): void {
  const e = 1 - Math.pow(1 - Math.min(1, o.since * 2.5), 3), cw = Math.min(430, w - 36), ch = 300 + o.lines.length * 28, x = (w - cw) / 2, y = (h - ch) / 2 + (1 - e) * 60;
  ctx.save(); ctx.globalAlpha = e; ctx.fillStyle = 'rgba(15,20,45,0.5)'; ctx.fillRect(0, 0, w, h); ctx.fillStyle = '#FFFDF8'; roundRect(ctx, x, y, cw, ch, 30); ctx.fill();
  for (let i = 0; i < 3; i++) { const t = Math.max(0, Math.min(1, (o.since - 0.25 - i * 0.18) * 5)); star(ctx, w / 2 + (i - 1) * 78, y + 62 - (i === 1 ? 12 : 0), 30 * (i < o.stars ? 0.7 + 0.3 * t + Math.sin(t * Math.PI) * 0.25 : 1), i < o.stars && t > 0); }
  text(ctx, o.title, w / 2, y + 128, fit(ctx, o.title, cw - 40, 34), '#1E2544', 'center', 900); o.lines.forEach((l, i) => text(ctx, l, w / 2, y + 166 + i * 28, fit(ctx, l, cw - 40, 19), '#5B6785', 'center', 700));
  if (o.since > 0.35) { z.button(ctx, { x: x + 36, y: y + ch - 132, w: cw - 72, h: 56, label: o.main }, o.accent, o.shade, o.go); z.button(ctx, { x: x + 36, y: y + ch - 64, w: cw - 72, h: 44, label: o.other }, '#7C8BA8', '#53607C', o.back); } ctx.restore();
}
export class Sparks {
  private list: { x: number; y: number; vx: number; vy: number; t: number; c: string; r: number }[] = [];
  private words: { x: number; y: number; s: string; t: number; z: number; c: string }[] = [];
  burst(x: number, y: number, c: string, n = 6, v = 170): void { if (this.list.length > 260) return; for (let i = 0; i < n; i++) { const a = Math.random() * 6.3, k = v * (0.4 + Math.random() * 0.8); this.list.push({ x, y, vx: Math.cos(a) * k, vy: Math.sin(a) * k - 60, t: 0, c, r: 3 + Math.random() * 4 }); } }
  say(x: number, y: number, s: string, z = 24, c = '#fff'): void { this.words.push({ x, y, s, t: 0, z, c }); }
  update(dt: number): void { for (const p of this.list) { p.t += dt * 1.8; p.vy += 520 * dt; p.x += p.vx * dt; p.y += p.vy * dt; } this.list = this.list.filter((p) => p.t < 1); for (const q of this.words) q.t += dt; this.words = this.words.filter((q) => q.t < 1.1); }
  draw(ctx: Ctx): void { for (const p of this.list) { ctx.globalAlpha = 1 - p.t; ctx.fillStyle = p.c; ctx.beginPath(); ctx.arc(p.x, p.y, p.r * (1 - p.t * 0.5), 0, 7); ctx.fill(); } for (const q of this.words) { ctx.globalAlpha = Math.min(1, (1.1 - q.t) * 3); label(ctx, q.s, q.x, q.y - q.t * 46, q.z * Math.min(1, 0.5 + q.t * 5), q.c); } ctx.globalAlpha = 1; }
}
