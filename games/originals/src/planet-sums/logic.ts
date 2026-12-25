import { randInt, shuffle, type Rng } from '@magic-games/game-engine';

export interface Sum { a: number; b: number; op: '+' | '−' | '×' | '÷'; ans: number; choices: number[] }
/** Levels: 0 adding to 10, 1 plus and minus to 20, 2 plus and minus to 100, 3 times tables, 4 times and divide. */
export function sum(level: number, rng: Rng): Sum {
  const r = (lo: number, hi: number) => lo + randInt(rng, hi - lo + 1); let a: number, b: number, op: Sum['op'];
  if (level === 0) { const n = r(3, 10); a = r(1, n - 1); b = n - a; op = '+'; }
  else if (level <= 2) {
    const top = level === 1 ? 20 : 100, lo = level === 1 ? 2 : 11, n = r(level === 1 ? 7 : 30, top); a = r(lo, n - lo); b = n - a; op = '+';
    if (rng() < 0.5) { op = '−'; a = n; }
  } else { a = r(2, 9); b = r(2, 9); op = '×'; if (level === 4 && rng() < 0.6) { op = '÷'; a = a * b; } }
  const ans = op === '+' ? a + b : op === '−' ? a - b : op === '×' ? a * b : a / b;
  const slips = op === '×' ? [ans + a, ans - a, ans + b, ans - b, ans + 1, ans - 1, a + b] : level === 2 ? [ans + 10, ans - 10, ans + 1, ans - 1, ans + 2, ans - 2] : [ans + 1, ans - 1, ans + 2, ans - 2, ans + 3];
  const wrong = shuffle(rng, [...new Set(slips)].filter((v) => v >= 0 && v !== ans)).slice(0, 3);
  return { a, b, op, ans, choices: shuffle(rng, [ans, ...wrong]) };
}
