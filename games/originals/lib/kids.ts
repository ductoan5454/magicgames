import { Game, createI18n, createRng, hit, roundRect, text, type Direction, type PointerInfo, type Rng, type Scene } from '@magic-games/game-engine';
import { chunky, fit, label } from './ui';
import { canSpeak, hush, speak } from './voice';

/**
 * Shell for the learning games: level list, a short round of tasks, spoken prompts, stars at the end.
 * Nobody loses: a wrong answer gives a gentle sound and another try, and only costs a star.
 */
export type Ctx = CanvasRenderingContext2D;
export interface Box { x: number; y: number; w: number; h: number }
export interface Api {
  readonly rng: Rng;
  /** Small success inside a task (a letter placed, a fruit counted). */
  good(step?: number): void;
  /** A wrong try. The task goes on. */
  oops(): void;
  /** The task is solved. */
  done(): void;
  say(words: string, lang?: string): void;
}
export interface Look { clock: number; done: boolean; keys: boolean }
export interface Task {
  prompt: string;
  /** Spoken instead of the prompt: words, and their language when it is not the interface language. */
  voice?: { words: string; lang?: string };
  /** Seconds the solved task stays on screen, 1.5 when left out. */
  hold?: number;
  draw(ctx: Ctx, a: Box, look: Look): void;
  pointer?(p: PointerInfo, a: Box): void;
  key?(code: string): void;
  dir?(d: Direction): void;
  action?(): void;
  update?(dt: number): void;
}
export interface Level { name: string; count: number }
export interface KidsOptions {
  id: string; title: string; name: string; how: string; accent: string; shade: string;
  levels: Level[];
  /** progress runs from 0 to 1 through the round, for scenes that change as the child gets on. */
  backdrop(ctx: Ctx, w: number, h: number, clock: number, progress: number): void;
  /** Drawn around (0,0) in a box of about 200 × 200. */
  hero(ctx: Ctx, clock: number): void;
  make(level: number, index: number, api: Api): Task;
  /** A line for the end card, such as a fact. */
  ending?(level: number, rng: Rng): string;
}

const W = createI18n({
  en: { choose: 'Choose a level', great: 'Wonderful!', good: 'Well done!', nice: 'Good try!', next: 'Next level', again: 'Play again', firstTry: '{n} of {m} right on the first try', yes: 'Great!|Yes!|Super!|That is right!' },
  vi: { choose: 'Chọn bài học', great: 'Xuất sắc!', good: 'Giỏi lắm!', nice: 'Cố gắng tốt!', next: 'Bài tiếp theo', again: 'Chơi lại', firstTry: 'Đúng ngay lần đầu {n} trên {m} câu', yes: 'Giỏi quá!|Đúng rồi!|Tuyệt vời!|Chính xác!' },
});
/** Language of the lessons: Vietnamese pages teach in Vietnamese, every other language in English. */
export const LANG: 'vi' | 'en' = W.lang === 'vi' ? 'vi' : 'en';

export const starsFor = (firstTry: number, total: number): number => firstTry >= total * 0.9 ? 3 : firstTry >= total * 0.6 ? 2 : 1;

export function star(ctx: Ctx, x: number, y: number, r: number, color: string, edge = '#B45309'): void {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, q = i % 2 ? r * 0.5 : r; ctx.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); }
  ctx.closePath(); ctx.lineJoin = 'round'; ctx.lineWidth = r * 0.24; ctx.strokeStyle = edge; ctx.stroke(); ctx.fillStyle = color; ctx.fill();
}
/** n equal boxes centred in a, in one row, or in two when one row would make them too small. */
export function row(a: Box, n: number, maxW: number, maxH: number, gap = 16): Box[] {
  const per = (a.w - gap * (n - 1)) / n < Math.min(maxW, 110) && n > 2 ? Math.ceil(n / 2) : n, rows = Math.ceil(n / per);
  const w = Math.min(maxW, (a.w - gap * (per - 1)) / per), h = Math.min(maxH, (a.h - gap * (rows - 1)) / rows);
  return Array.from({ length: n }, (_, i) => {
    const r = Math.floor(i / per), inRow = r === rows - 1 ? n - per * r : per;
    return { x: a.x + (a.w - inRow * w - (inRow - 1) * gap) / 2 + (i % per) * (w + gap), y: a.y + (a.h - rows * h - (rows - 1) * gap) / 2 + r * (h + gap), w, h };
  });
}
export const split = (a: Box, top: number): [Box, Box] => [{ ...a, h: a.h * top }, { x: a.x, y: a.y + a.h * top, w: a.w, h: a.h * (1 - top) }];

const CARDS = ['#F97316', '#3B82F6', '#22C55E', '#A855F7'], CARD_SHADES = ['#C2410C', '#1D4ED8', '#15803D', '#7E22CE'];
/** Big answer cards. A wrong card shakes and greys out, so the child can go on trying. */
export class Choices {
  boxes: Box[] = [];
  private readonly tried: boolean[];
  private focus = 0;
  private shake = 0;
  private shaken = -1;
  private solved = false;
  constructor(private readonly n: number, private readonly right: number, private readonly api: Api, private readonly face: (ctx: Ctx, i: number, b: Box) => void, private readonly onRight: () => void = () => api.done()) { this.tried = Array(n).fill(false); }
  pick(i: number): void {
    if (this.solved || i < 0 || i >= this.n || this.tried[i]) return;
    if (i === this.right) { this.solved = true; this.onRight(); } else { this.tried[i] = true; this.shaken = i; this.shake = 0.45; this.api.oops(); }
  }
  pointer(p: PointerInfo): void { if (p.kind === 'down') this.pick(this.boxes.findIndex((b) => hit(b, p.x, p.y))); }
  key(code: string): void { const m = /^(?:Digit|Numpad)([1-9])$/.exec(code); if (m) this.pick(Number(m[1]) - 1); }
  dir(d: Direction): void { this.focus = (this.focus + (d === 'left' || d === 'up' ? this.n - 1 : 1)) % this.n; }
  action(): void { this.pick(this.focus); }
  update(dt: number): void { this.shake = Math.max(0, this.shake - dt); }
  draw(ctx: Ctx, boxes: Box[], look: Look): void {
    this.boxes = boxes;
    boxes.forEach((b, i) => {
      ctx.save();
      if (i === this.shaken) ctx.translate(Math.sin(this.shake * 45) * this.shake * 26, 0);
      if (this.tried[i]) ctx.globalAlpha *= 0.4;
      const win = this.solved && i === this.right;
      if (win) { const k = 1 + Math.sin(look.clock * 12) * 0.03; ctx.translate(b.x + b.w / 2, b.y + b.h / 2); ctx.scale(k, k); ctx.translate(-b.x - b.w / 2, -b.y - b.h / 2); }
      ctx.fillStyle = win ? '#CA8A04' : CARD_SHADES[i % 4]!; roundRect(ctx, b.x, b.y + 7, b.w, b.h, 24); ctx.fill();
      ctx.fillStyle = win ? '#FACC15' : CARDS[i % 4]!; roundRect(ctx, b.x, b.y, b.w, b.h, 24); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.2)'; roundRect(ctx, b.x + 7, b.y + 6, b.w - 14, b.h * 0.3, 16); ctx.fill();
      if (look.keys && i === this.focus && !this.solved) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 6; roundRect(ctx, b.x - 5, b.y - 5, b.w + 10, b.h + 16, 28); ctx.stroke(); }
      this.face(ctx, i, b); ctx.restore();
    });
  }
}
/** Face for Choices: one word or number per card. */
export const wordFace = (words: readonly string[], max = 64) => (ctx: Ctx, i: number, b: Box): void => label(ctx, words[i]!, b.x + b.w / 2, b.y + b.h / 2 + 2, fit(ctx, words[i]!, b.w - 28, Math.min(max, b.h * 0.6)));

export function kidsGame(o: KidsOptions): Game {
  return new Game({
    id: o.id, title: o.title, width: 560, height: 640, fluid: true,
    createScene(game): Scene {
      const rng = createRng(Date.now() >>> 0), won = (i: number) => game.getData<number>(`stars${i}`) ?? 0;
      let phase: 'menu' | 'play' | 'end' = 'menu', level = 0, index = 0, first = 0, missed = false, solved = -1, task: Task | null = null, clock = 0, since = 0, keys = false, focus = 0, got = 0, extra = '', cheer = '', nudge = 0;
      let touching = false; // a drag inside a task must not count as an arrow key
      let rows: Box[] = [], home: Box | null = null, horn: Box | null = null, ends: (Box & { go: () => void })[] = [];
      const bits: { x: number; y: number; vx: number; vy: number; t: number; c: string; r: number }[] = [];
      const loud = () => game.sound.muted ? 0 : Math.min(1, game.sound.volume * 1.6);
      const say = (words: string, lang: string = LANG) => speak(words, lang, loud());
      const sayTask = () => { if (task) say(task.voice?.words ?? task.prompt, task.voice?.lang); };
      const burst = (n: number) => { for (let i = 0; i < n; i++) bits.push({ x: game.width * rng(), y: -20 - rng() * 90, vx: (rng() - 0.5) * 120, vy: 180 + rng() * 260, t: 0, c: ['#F43F5E', '#FACC15', '#22C55E', '#38BDF8', '#A855F7'][i % 5]!, r: rng() * 6 }); };
      const api: Api = {
        rng, say,
        good(step = 0) { game.sound.tone(523 * 2 ** (Math.min(step, 14) / 12), 130, 'triangle', 0.2); },
        oops() { missed = true; nudge = 0.4; game.sound.tone(260, 200, 'sine', 0.16, 190); },
        done() {
          if (solved >= 0) return;
          solved = 0; if (!missed) first++; const words = W('yes').split('|'); cheer = words[Math.floor(rng() * words.length)]!;
          game.sound.chord([523, 659, 784, 1047], 150); burst(26);
        },
      };
      const load = () => { task = o.make(level, index, api); missed = false; solved = -1; since = 0; sayTask(); };
      const start = (l: number) => { level = l; index = first = 0; phase = 'play'; game.sdk.gameStart(); game.sdk.levelStart(level + 1); game.sound.chord([392, 523, 659], 100); load(); };
      const menu = () => { phase = 'menu'; since = 0; task = null; hush(); };
      const finish = () => {
        const n = o.levels[level]!.count, score = first * 100 + (n - first) * 40; phase = 'end'; since = 0; got = starsFor(first, n); extra = o.ending?.(level, rng) ?? '';
        if (got > won(level)) game.setData(`stars${level}`, got);
        game.recordScore(score); game.sdk.gameOver(score); game.sound.chord([523, 659, 784, 1047, 1319], 220); burst(90);
        say(`${W(got === 3 ? 'great' : got === 2 ? 'good' : 'nice')} ${extra}`);
      };
      const area = (): Box => { const w = Math.min(game.width - 28, 1080); return { x: (game.width - w) / 2, y: 146, w, h: game.height - 162 }; };
      const live = () => phase === 'play' && solved < 0 && task && since > 0.15 ? task : null;
      return {
        onKey(c) {
          if (c === 'Tab' || /^(Digit|Numpad)/.test(c)) keys = true;
          if (phase === 'menu') { const m = /^(?:Digit|Numpad)([1-9])$/.exec(c); if (m && o.levels[Number(m[1]) - 1]) start(Number(m[1]) - 1); return; }
          if (c === 'Backspace' && phase === 'end') { menu(); return; }
          live()?.key?.(c);
        },
        onDirection(d) {
          if (touching) return;
          if (phase === 'menu') focus = (focus + (d === 'up' || d === 'left' ? o.levels.length - 1 : 1)) % o.levels.length;
          else if (phase === 'end') focus = (focus + 1) % Math.max(1, ends.length); else live()?.dir?.(d);
        },
        onAction() { keys = true; if (phase === 'menu') start(focus); else if (phase === 'end') { if (since > 0.8) ends[focus]?.go(); } else live()?.action?.(); },
        onPointer(p) {
          if (p.kind === 'down') { keys = false; touching = true; } else if (p.kind === 'release') touching = false;
          if (phase === 'menu') { if (p.kind === 'down') { const i = rows.findIndex((b) => hit(b, p.x, p.y)); if (i >= 0) start(i); } return; }
          if (phase === 'end') { if (p.kind === 'down' && since > 0.8) ends.find((b) => hit(b, p.x, p.y))?.go(); return; }
          if (p.kind === 'down') { if (home && hit(home, p.x, p.y)) { menu(); return; } if (horn && hit(horn, p.x, p.y)) { sayTask(); return; } }
          live()?.pointer?.(p, area());
        },
        update(dt) {
          clock += dt; since += dt; nudge = Math.max(0, nudge - dt);
          for (let i = bits.length - 1; i >= 0; i--) { const b = bits[i]!; b.t += dt; b.x += b.vx * dt; b.y += b.vy * dt; b.r += dt * 5; if (b.y > game.height + 20) bits.splice(i, 1); }
          if (phase !== 'play') return;
          task?.update?.(dt);
          if (solved >= 0 && (solved += dt) > (task?.hold ?? 1.5)) { index++; if (index >= o.levels[level]!.count) finish(); else load(); }
        },
        render(ctx) {
          const w = game.width, h = game.height, n = o.levels[level]!.count;
          o.backdrop(ctx, w, h, clock, phase === 'play' ? (index + (solved >= 0 ? 1 : 0)) / n : phase === 'end' ? 1 : 0.5);
          if (phase === 'menu') {
            const wide = w > h * 1.25, count = o.levels.length, lw = Math.min(460, wide ? w * 0.46 : w - 48), rh = Math.min(74, (h - (wide ? 190 : 330)) / count), lx = wide ? w * 0.72 - lw / 2 : (w - lw) / 2, hs = wide ? Math.min(1.7, w * 0.47 / 320) : Math.min(1.5, (h - 190 - rh * count) / 200);
            const top = wide ? 170 + (h - 190 - rh * count) / 2 : h - 24 - rh * count - Math.max(0, (h - 190 - rh * count - 200 * hs) / 2), title = Math.min(w - 40, 760);
            label(ctx, o.name, w / 2, 56, fit(ctx, o.name, title, 60), '#fff', 'center', o.shade); label(ctx, o.how, w / 2, 106, fit(ctx, o.how, title, 24), '#fff', 'center', 'rgba(15,23,42,0.55)');
            ctx.save(); if (wide) ctx.translate(w * 0.25, h * 0.57); else ctx.translate(w / 2, 136 + (top - 146) / 2); ctx.scale(hs, hs); o.hero(ctx, clock); ctx.restore();
            rows = o.levels.map((_, i) => ({ x: lx, y: top + i * rh, w: lw, h: rh - 12 }));
            rows.forEach((b, i) => {
              ctx.fillStyle = 'rgba(15,23,42,0.28)'; roundRect(ctx, b.x, b.y + 5, b.w, b.h, 22); ctx.fill(); ctx.fillStyle = '#fff'; roundRect(ctx, b.x, b.y, b.w, b.h, 22); ctx.fill();
              if (keys && i === focus) { ctx.strokeStyle = '#FACC15'; ctx.lineWidth = 6; ctx.stroke(); }
              const r = b.h * 0.34, cy = b.y + b.h / 2; ctx.fillStyle = CARDS[i % 4]!; ctx.beginPath(); ctx.arc(b.x + r + 12, cy, r, 0, 7); ctx.fill(); text(ctx, String(i + 1), b.x + r + 12, cy + 1, r * 1.25, '#fff', 'center', 900);
              const nm = o.levels[i]!.name; text(ctx, nm, b.x + r * 2 + 26, cy + 1, fit(ctx, nm, b.w - r * 2 - 150, 24), '#1E293B', 'left', 800);
              for (let s = 0; s < 3; s++) star(ctx, b.x + b.w - 92 + s * 32, cy, 12, s < won(i) ? '#FACC15' : '#E2E8F0', s < won(i) ? '#D97706' : '#CBD5E1');
            });
            return;
          }
          if (phase === 'play' && task) {
            home = { x: 14, y: 14, w: 52, h: 48 }; ctx.fillStyle = 'rgba(15,23,42,0.5)'; roundRect(ctx, home.x, home.y, home.w, home.h, 16); ctx.fill();
            ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(40, 23); ctx.lineTo(57, 38); ctx.lineTo(52, 38); ctx.lineTo(52, 53); ctx.lineTo(28, 53); ctx.lineTo(28, 38); ctx.lineTo(23, 38); ctx.fill();
            const gap = Math.min(34, (w - 180) / n); for (let i = 0; i < n; i++) { ctx.fillStyle = i < index || (i === index && solved >= 0) ? '#FACC15' : i === index ? '#fff' : 'rgba(255,255,255,0.4)'; ctx.strokeStyle = 'rgba(15,23,42,0.35)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(w / 2 + (i - (n - 1) / 2) * gap, 38, i === index ? 12 : 9, 0, 7); ctx.fill(); ctx.stroke(); }
            horn = canSpeak(task.voice?.lang ?? LANG) ? { x: w - 66, y: 14, w: 52, h: 48 } : null;
            if (horn) { const { x, y } = horn; ctx.fillStyle = 'rgba(15,23,42,0.5)'; roundRect(ctx, x, y, 52, 48, 16); ctx.fill(); ctx.fillStyle = ctx.strokeStyle = '#fff'; ctx.beginPath(); ctx.moveTo(x + 11, y + 18); ctx.lineTo(x + 18, y + 18); ctx.lineTo(x + 27, y + 10); ctx.lineTo(x + 27, y + 38); ctx.lineTo(x + 18, y + 30); ctx.lineTo(x + 11, y + 30); ctx.fill(); ctx.lineWidth = 3; ctx.lineCap = 'round'; for (const r of [7, 13]) { ctx.beginPath(); ctx.arc(x + 28, y + 24, r, -0.8, 0.8); ctx.stroke(); } }
            const words = solved >= 0 ? cheer : task.prompt, max = w - 60, size = fit(ctx, words, max - 60, 30), bw = Math.min(max, ctx.measureText(words).width * size / 30 + 64), k = solved >= 0 ? 1 + 0.08 * Math.sin(Math.min(1, solved * 3) * Math.PI) : 1;
            ctx.save(); ctx.translate(w / 2 + Math.sin(nudge * 40) * nudge * 18, 104); ctx.scale(k, k); ctx.fillStyle = 'rgba(15,23,42,0.22)'; roundRect(ctx, -bw / 2, -25, bw, 60, 28); ctx.fill(); ctx.fillStyle = solved >= 0 ? '#22C55E' : '#fff'; roundRect(ctx, -bw / 2, -30, bw, 60, 28); ctx.fill(); text(ctx, words, 0, 1, size, solved >= 0 ? '#fff' : '#1E293B', 'center', 900); ctx.restore();
            ctx.save(); const a = area(), e = 1 - Math.min(1, since * 4); if (e > 0) { ctx.globalAlpha = 1 - e; ctx.translate(0, e * 24); } task.draw(ctx, a, { clock, done: solved >= 0, keys }); ctx.restore();
          }
          const confetti = () => { for (const b of bits) { ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.r); ctx.fillStyle = b.c; ctx.fillRect(-6, -4, 12, 8); ctx.restore(); } };
          if (phase === 'play') confetti();
          if (phase === 'end') {
            ctx.fillStyle = 'rgba(15,23,42,0.45)'; ctx.fillRect(0, 0, w, h); confetti(); const last = level + 1 >= o.levels.length, cw = Math.min(500, w - 36), ch = 380 + (extra ? 74 : 0), x = (w - cw) / 2, y = (h - ch) / 2 + Math.max(0, 1 - since * 3) ** 2 * 80;
            ctx.fillStyle = '#fff'; roundRect(ctx, x, y, cw, ch, 34); ctx.fill();
            for (let s = 0; s < 3; s++) { const q = Math.max(0, Math.min(1, since * 2.4 - s * 0.55)), on = s < got; star(ctx, w / 2 + (s - 1) * 112, y + 82 - (s === 1 ? 14 : 0), 44 * (on ? q * (1.35 - 0.35 * q) : 1) + 0.01, on ? '#FACC15' : '#E2E8F0', on ? '#D97706' : '#CBD5E1'); }
            text(ctx, W(got === 3 ? 'great' : got === 2 ? 'good' : 'nice'), w / 2, y + 166, 42, '#1E293B', 'center', 900); const f = W('firstTry', { n: first, m: n }); text(ctx, f, w / 2, y + 204, fit(ctx, f, cw - 40, 19), '#64748B', 'center', 700);
            if (extra) { ctx.fillStyle = '#FEF3C7'; roundRect(ctx, x + 22, y + 224, cw - 44, 66, 18); ctx.fill(); const parts = wrap(ctx, extra, cw - 76, 18); parts.forEach((l, i) => text(ctx, l, w / 2, y + 257 + (i - (parts.length - 1) / 2) * 24, 18, '#92400E', 'center', 700)); }
            const by = y + ch - 146, main = { x: x + 32, y: by, w: cw - 64, h: 58, go: () => start(last ? level : level + 1) }, half = (cw - 78) / 2;
            ends = [main, ...(last ? [] : [{ x: x + 32, y: by + 76, w: half, h: 50, go: () => start(level) }]), { x: last ? x + 32 : x + 46 + half, y: by + 76, w: last ? cw - 64 : half, h: 50, go: menu }]; focus = Math.min(focus, ends.length - 1);
            const names = last ? [W('again'), W('choose')] : [W('next'), W('again'), W('choose')]; ends.forEach((b, i) => { chunky(ctx, { ...b, label: names[i]! }, i ? '#94A3B8' : o.accent, i ? '#64748B' : o.shade); if (keys && i === focus) { ctx.strokeStyle = '#FACC15'; ctx.lineWidth = 5; roundRect(ctx, b.x - 4, b.y - 4, b.w + 8, b.h + 14, 22); ctx.stroke(); } });
          }
        },
      };
    },
  });
}
function wrap(ctx: Ctx, s: string, w: number, size: number): string[] {
  ctx.font = `700 ${size}px system-ui, -apple-system, "Segoe UI", sans-serif`; const out: string[] = []; let line = '';
  for (const word of s.split(' ')) { const n = line ? `${line} ${word}` : word; if (line && ctx.measureText(n).width > w) { out.push(line); line = word; } else line = n; }
  return line ? [...out, line] : out;
}
