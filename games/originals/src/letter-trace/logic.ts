import { randInt, type Rng } from '@magic-games/game-engine';
/**
 * Stroke data for tracing. A glyph lives in a box 100 wide and 140 high (accents reach up to −34);
 * strokes are listed in writing order and sampled every few units, so progress along them is easy to follow.
 */
export interface Pt { x: number; y: number }
export type Stroke = Pt[];
type Piece = [number, number] | { cx: number; cy: number; rx: number; ry: number; a: number; b: number };
const arc = (cx: number, cy: number, rx: number, ry: number, a: number, b: number): Piece => ({ cx, cy, rx, ry, a, b });
const STEP = 3;

export function sample(pieces: readonly Piece[]): Stroke {
  const raw: Pt[] = [];
  for (const p of pieces) {
    if (Array.isArray(p)) raw.push({ x: p[0], y: p[1] });
    else for (let i = 0; i <= 40; i++) { const q = (p.a + (p.b - p.a) * i / 40) * Math.PI / 180; raw.push({ x: p.cx + Math.cos(q) * p.rx, y: p.cy + Math.sin(q) * p.ry }); }
  }
  const out: Pt[] = [raw[0]!];
  for (let i = 1; i < raw.length; i++) { const a = raw[i - 1]!, b = raw[i]!, n = Math.max(1, Math.round(Math.hypot(b.x - a.x, b.y - a.y) / STEP)); for (let k = 1; k <= n; k++) out.push({ x: a.x + (b.x - a.x) * k / n, y: a.y + (b.y - a.y) * k / n }); }
  return out.filter((p, i) => i === 0 || i === out.length - 1 || Math.hypot(p.x - out[i - 1]!.x, p.y - out[i - 1]!.y) > 0.4);
}
const stem = (x: number): Piece[] => [[x, 8], [x, 132]], O = [arc(50, 70, 40, 62, -90, -450)], A: Piece[][] = [[[50, 8], [12, 132]], [[50, 8], [88, 132]], [[27, 86], [73, 86]]], E: Piece[][] = [stem(22), [[22, 8], [82, 8]], [[22, 68], [72, 68]], [[22, 132], [82, 132]]], U: Piece[] = [[16, 8], arc(50, 92, 34, 40, 180, 0), [84, 8]], D: Piece[][] = [stem(20), [[20, 8], arc(40, 70, 48, 62, -90, 90), [20, 132]]], roof: Piece[] = [[30, -6], [50, -28], [70, -6]];
const RAW: Record<string, Piece[][]> = {
  0: [[arc(50, 70, 36, 62, -90, -450)]], 1: [[[26, 36], [56, 8], [56, 132]]], 2: [[arc(50, 44, 34, 36, -170, 30), [16, 132], [86, 132]]], 3: [[arc(48, 40, 32, 32, -150, 80), arc(46, 100, 38, 32, -85, 150)]],
  4: [[[60, 8], [12, 92], [92, 92]], [[66, 50], [66, 132]]], 5: [[[30, 10], [26, 57], arc(46, 92, 40, 40, -120, 140)], [[30, 10], [82, 10]]], 6: [[[74, 10], [48, 26], [28, 54], [16, 94], arc(50, 96, 34, 36, 180, -180)]], 7: [[[14, 10], [86, 10], [40, 132]]],
  8: [[arc(50, 38, 30, 30, -60, -270), arc(50, 100, 36, 32, -90, 270), arc(50, 38, 30, 30, 90, -60)]], 9: [[arc(50, 44, 34, 36, 0, -360), [82, 84], [72, 112], [52, 132]]],
  A, Ă: [...A, [arc(50, -30, 19, 18, 165, 15)]], Â: [...A, roof], B: [stem(20), [[20, 8], arc(48, 38, 30, 30, -90, 90), [20, 68]], [[20, 68], arc(52, 100, 34, 32, -90, 90), [20, 132]]], C: [[arc(54, 70, 42, 62, -45, -315)]], D, Đ: [...D, [[4, 70], [46, 70]]], E, Ê: [...E, roof],
  F: [stem(22), [[22, 8], [82, 8]], [[22, 68], [72, 68]]], G: [[arc(52, 70, 40, 62, -45, -360), [58, 70]]], H: [stem(16), stem(84), [[16, 70], [84, 70]]], I: [stem(50)], J: [[[66, 8], arc(42, 96, 24, 36, 0, 160)]], K: [stem(20), [[84, 8], [20, 78]], [[42, 56], [88, 132]]], L: [[[22, 8], [22, 132], [84, 132]]],
  M: [stem(12), [[12, 8], [50, 88], [88, 8], [88, 132]]], N: [stem(16), [[16, 8], [84, 132], [84, 8]]], O: [O], Ô: [O, roof], Ơ: [O, [[80, 24], [96, 16], [98, -4]]], P: [stem(20), [[20, 8], arc(48, 41, 34, 33, -90, 90), [20, 74]]], Q: [O, [[60, 96], [92, 138]]], R: [stem(20), [[20, 8], arc(48, 39, 34, 31, -90, 90), [20, 70]], [[46, 70], [88, 132]]],
  S: [[arc(50, 40, 32, 32, -35, -270), arc(50, 102, 36, 30, -90, 150)]], T: [[[10, 8], [90, 8]], stem(50)], U: [U], Ư: [U, [[84, 22], [102, 14], [104, -6]]], V: [[[12, 8], [50, 132], [88, 8]]], W: [[[4, 8], [27, 132], [50, 40], [73, 132], [96, 8]]], X: [[[14, 8], [86, 132]], [[86, 8], [14, 132]]], Y: [[[12, 8], [50, 72], [50, 132]], [[88, 8], [50, 72]]], Z: [[[14, 8], [86, 8], [14, 132], [86, 132]]],
  // warm-up lines and shapes
  slope: [[[8, 120], [92, 20]]], zigzag: [[[2, 100], [26, 40], [50, 100], [74, 40], [98, 100]]], wave: [[arc(18, 70, 16, 26, 180, 360), arc(50, 70, 16, 26, 180, 0), arc(82, 70, 16, 26, 180, 360)]], circle: [[arc(50, 70, 46, 46, -90, -450)]],
  square: [[[8, 28], [8, 112], [92, 112], [92, 28], [8, 28]]], triangle: [[[50, 22], [4, 112], [96, 112], [50, 22]]], heart: [[[50, 46], arc(27, 42, 23, 24, 0, -170), [8, 62], [50, 122], [92, 62], arc(73, 42, 23, 24, -10, -180)]], star: [[...[0, 2, 4, 1, 3, 0].map((k): [number, number] => [50 + Math.cos((k * 72 - 90) * Math.PI / 180) * 50, 74 + Math.sin((k * 72 - 90) * Math.PI / 180) * 50])]],
};
export const GLYPHS: Record<string, Stroke[]> = Object.fromEntries(Object.entries(RAW).map(([k, v]) => [k, v.map(sample)]));
export const SHAPES = ['slope', 'zigzag', 'wave', 'circle', 'square', 'triangle', 'heart', 'star'];
const DIGITS = [...'0123456789'];
export const SETS: Record<'vi' | 'en', string[][]> = {
  vi: [SHAPES, DIGITS, [...'AĂÂBCDĐEÊG'], [...'HIKLMNOÔƠP'], [...'QRSTUƯVXY']],
  en: [SHAPES, DIGITS, [...'ABCDEFGHI'], [...'JKLMNOPQR'], [...'STUVWXYZ']],
};

/** Follows a finger along the strokes. Lifting the finger keeps the progress; leaving the path only counts as a slip. */
export class Tracer {
  stroke = 0;
  at = 0;
  slips = 0;
  private off = false;
  private last: Pt | null = null;
  constructor(readonly strokes: Stroke[], readonly reach = 17) {}
  get done(): boolean { return this.stroke >= this.strokes.length; }
  lift(): void { this.last = null; this.off = false; }
  /** Moves the finger to (x, y). Returns 'stroke' when a stroke was finished, 'slip' when the finger just left the path. */
  move(x: number, y: number): 'stroke' | 'slip' | null {
    const from = this.last ?? { x, y }, n = Math.max(1, Math.ceil(Math.hypot(x - from.x, y - from.y) / 5)); this.last = { x, y };
    for (let i = 1; i <= n; i++) { const r = this.touch(from.x + (x - from.x) * i / n, from.y + (y - from.y) * i / n); if (r) return r; }
    return null;
  }
  private touch(x: number, y: number): 'stroke' | 'slip' | null {
    const s = this.strokes[this.stroke]; if (!s) return null;
    const near = (k: number) => Math.hypot(s[k]!.x - x, s[k]!.y - y);
    if (this.at === 0 && near(0) > this.reach * 1.3) return null;
    for (let k = Math.min(s.length - 1, this.at + 7); k > this.at; k--) if (near(k) < this.reach && near(k) <= near(k - 1) + 1) { this.at = k; this.off = false; break; }
    if (this.at >= s.length - 1) { this.stroke++; this.at = 0; this.last = null; return 'stroke'; }
    if (!this.off && near(this.at) > this.reach * 2.2) { this.off = true; this.slips++; return 'slip'; }
    return null;
  }
  /** Keyboard help: goes on along the stroke. */
  advance(n: number): 'stroke' | null { const s = this.strokes[this.stroke]; if (!s) return null; this.at += n; if (this.at < s.length - 1) return null; this.stroke++; this.at = 0; return 'stroke'; }
}
export const pickColour = (rng: Rng): string => ['#F43F5E', '#8B5CF6', '#0EA5E9', '#16A34A', '#F97316'][randInt(rng, 5)]!;
