import { hit, roundRect, text, type Button } from '@magic-games/game-engine';
import { bust, type Look, type Mood } from './portrait';

/** One line of story text: English, Vietnamese. */
export type L = readonly [en: string, vi: string];
export interface Say { who?: string; t: L; mood?: Mood; run?: () => void }
export interface Choice { t: L; go: () => Line[] | void }
export interface Ask { ask: Choice[]; who?: string; t: L; mood?: Mood }
export type Line = Say | Ask;
export interface Cast { [id: string]: { name: L; look: Look; color: string } }

/** say('vera:sad', 'English', 'Tiếng Việt'): a speaker id with an optional mood; '' is the narrator. */
export function say(who: string, en: string, vi: string, run?: () => void): Say {
  const [id, mood] = who.split(':');
  return { who: id || undefined, mood: (mood as Mood) || 'calm', t: [en, vi], run };
}
export function ask(who: string, en: string, vi: string, choices: Choice[]): Ask {
  const [id, mood] = who.split(':');
  return { who: id || undefined, mood: (mood as Mood) || 'calm', t: [en, vi], ask: choices };
}

type Ctx = CanvasRenderingContext2D;
export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
export function wrap(ctx: Ctx, s: string, w: number, size: number, weight = 600): string[] {
  ctx.font = `${weight} ${size}px ${FONT}`;
  const out: string[] = [];
  let line = '';
  for (const word of s.split(' ')) {
    const next = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(next).width > w) { out.push(line); line = word; } else line = next;
  }
  if (line) out.push(line);
  return out;
}

/** Conversation player: typewriter text, portraits and choices. The queue is plain data, so tests can play it without a screen. */
export class Talk {
  private queue: Line[] = [];
  private done: (() => void) | null = null;
  private shown = 0;
  private started = 0;
  private buttons: Button[] = [];
  private pick = -1;
  constructor(private readonly cast: Cast, private readonly vi: boolean, private readonly blip: (who?: string) => void = () => {}) {}

  get active(): boolean { return this.queue.length > 0; }
  get line(): Line | undefined { return this.queue[0]; }
  str(l: L): string { return l[this.vi ? 1 : 0]; }

  /** Plays the lines, then calls done. Started during another conversation, it follows it. */
  start(lines: Line[], done?: () => void): void {
    const before = this.done, idle = !this.active;
    this.queue.push(...lines);
    if (done) this.done = before ? () => { before(); done(); } : done;
    if (idle) this.enter();
    if (!this.active) this.finish();
  }
  private enter(): void {
    this.shown = 0; this.started = 0; this.pick = -1; this.buttons = [];
    const l = this.queue[0];
    if (l && !('ask' in l)) l.run?.();
  }
  private finish(): void { const d = this.done; this.done = null; d?.(); }
  private get ready(): boolean { return !this.line || this.shown >= this.str(this.line.t).length; }

  next(): void {
    const l = this.line;
    if (!l) return;
    if (!this.ready) { this.shown = 1e6; return; }
    if ('ask' in l) return;
    this.queue.shift();
    if (this.active) this.enter(); else this.finish();
  }
  choose(i: number): void {
    const l = this.line;
    if (!l || !('ask' in l) || !l.ask[i]) return;
    this.queue.shift();
    const more = l.ask[i]!.go();
    if (more) this.queue.unshift(...more);
    if (this.active) this.enter(); else this.finish();
  }
  update(dt: number): void {
    const l = this.line;
    if (!l) return;
    this.started += dt;
    const before = Math.floor(this.shown / 3);
    this.shown += dt * 58;
    if (!this.ready && Math.floor(this.shown / 3) !== before) this.blip(l.who);
  }
  tap(x: number, y: number): void {
    const l = this.line;
    if (l && 'ask' in l && this.ready) {
      const i = this.buttons.findIndex((b) => hit(b, x, y));
      if (i >= 0) this.choose(i);
      return;
    }
    this.next();
  }
  key(dir: 'up' | 'down' | 'left' | 'right' | 'ok'): void {
    const l = this.line;
    if (!l) return;
    if ('ask' in l && this.ready) {
      const n = l.ask.length;
      if (dir === 'ok') { if (this.pick >= 0) this.choose(this.pick); else this.pick = 0; } else this.pick = this.pick < 0 ? 0 : (this.pick + (dir === 'up' || dir === 'left' ? n - 1 : 1)) % n;
    } else if (dir === 'ok') this.next();
  }

  /** Draws the dialogue panel at the bottom of the w × h screen. */
  draw(ctx: Ctx, w: number, h: number): void {
    const l = this.line;
    if (!l) return;
    const person = l.who ? this.cast[l.who] : undefined, pw = Math.min(w - 24, 860), x = (w - pw) / 2, size = 23, lh = 31;
    const lines = wrap(ctx, this.str(l.t), pw - 48, size), ph = Math.max(3, lines.length) * lh + 58, y = h - ph - 14;
    const talking = !this.ready, slide = 1 - Math.pow(1 - Math.min(1, this.started * 5), 3);
    if (person) {
      ctx.save(); ctx.beginPath(); ctx.rect(0, 0, w, y + 12); ctx.clip();
      const wide = w > h * 1.15, s = Math.min(wide ? 1.75 : 1.6, (y - 70) / 175);
      bust(ctx, wide ? x + 160 * Math.min(1, s) : w / 2, y + 14, Math.max(0.7, s), person.look, l.mood ?? 'calm', talking ? Math.abs(Math.sin(this.started * 16)) : 0, this.started);
      ctx.restore();
    }
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.5)'; ctx.shadowBlur = 24; ctx.shadowOffsetY = 6;
    ctx.fillStyle = 'rgba(13,17,35,0.95)'; roundRect(ctx, x, y, pw, ph, 22); ctx.fill(); ctx.restore();
    ctx.strokeStyle = person?.color ?? '#64748B'; ctx.lineWidth = 3; roundRect(ctx, x + 1.5, y + 1.5, pw - 3, ph - 3, 21); ctx.stroke();
    if (person) {
      const name = this.str(person.name); ctx.font = `900 21px ${FONT}`;
      const nw = ctx.measureText(name).width + 36;
      ctx.fillStyle = person.color; roundRect(ctx, x + 20, y - 21, nw, 40, 14); ctx.fill();
      text(ctx, name, x + 20 + nw / 2, y, 21, '#0B1020', 'center', 900);
    }
    let left = Math.floor(this.shown);
    lines.forEach((s, i) => { if (left > 0) text(ctx, s.slice(0, left), x + 24, y + 42 + i * lh, size, person ? '#F8FAFC' : '#CBD5E1', 'left', 600); left -= s.length + 1; });
    if (!this.ready) return;
    if (!('ask' in l)) { const b = Math.sin(this.started * 6) * 3; ctx.fillStyle = person?.color ?? '#94A3B8'; ctx.beginPath(); ctx.moveTo(x + pw - 40, y + ph - 26 + b); ctx.lineTo(x + pw - 22, y + ph - 26 + b); ctx.lineTo(x + pw - 31, y + ph - 14 + b); ctx.fill(); return; }
    const rows = l.ask.map((c) => wrap(ctx, this.str(c.t), Math.min(pw, 640) - 60, 21, 800)), bw = Math.min(pw, 640), bx = (w - bw) / 2, hs = rows.map((r) => r.length * 26 + 28);
    let by = y - 34 - hs.reduce((a, b) => a + b + 12, 0);
    ctx.fillStyle = 'rgba(2,6,23,0.45)'; ctx.fillRect(0, 0, w, y - 24);
    this.buttons = l.ask.map((c, i) => {
      const b = { x: bx, y: by, w: bw, h: hs[i]!, label: this.str(c.t) }; by += hs[i]! + 12;
      ctx.fillStyle = i === this.pick ? '#FDE68A' : '#F8FAFC'; roundRect(ctx, b.x, b.y, b.w, b.h, 18); ctx.fill();
      ctx.fillStyle = person?.color ?? '#7C3AED'; roundRect(ctx, b.x + 10, b.y + 10, 7, b.h - 20, 4); ctx.fill();
      rows[i]!.forEach((r, k) => text(ctx, r, b.x + b.w / 2, b.y + 27 + k * 26, 21, '#0F172A', 'center', 800));
      return b;
    });
  }
}
