import { PICS, grid } from './art';
export interface State { pic: number; target: number[]; painted: number[]; color: number; mistakes: number; done: boolean }

export function newPaint(pic: number): State {
  const target = grid(PICS[pic]!);
  return { pic, target, painted: target.map((v) => (v === 0 ? 0 : -1)), color: firstColor(target), mistakes: 0, done: false };
}
function firstColor(t: number[]) { for (let c = 1; c < 10; c++) if (t.includes(c)) return c; return 1; }

/** Paint cell i with the selected colour. Wrong colours are shown as a light mark and counted. */
export function paint(s: State, i: number): 'ok' | 'wrong' | 'none' {
  if (s.done || s.target[i] === 0 || s.painted[i] === s.target[i]) return 'none';
  if (s.target[i] === s.color) { s.painted[i] = s.color; if (s.painted.every((v, k) => v === s.target[k])) s.done = true; return 'ok'; }
  s.mistakes++; return 'wrong';
}
export const remaining = (s: State, c: number) => s.target.filter((v, i) => v === c && s.painted[i] !== c).length;
export const colorsUsed = (s: State) => [...new Set(s.target.filter((v) => v > 0))].sort((a, b) => a - b);
export const progress = (s: State) => { const need = s.target.filter((v) => v > 0).length; return s.target.filter((v, i) => v > 0 && s.painted[i] === v).length / need; };
