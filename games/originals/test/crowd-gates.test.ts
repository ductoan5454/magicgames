import { describe, expect, it } from 'vitest';
import { ROAD, apply, makeRun, sawX, step, type Run } from '../src/crowd-gates/logic';

/** Steers to the better gate of the next row and around saws. */
function smart(r: Run): number {
  const next = r.things.find((t) => !t.done && t.z >= r.z);
  if (!next) return ROAD / 2;
  if (next.kind === 'gates') return apply(next.left, r.count) >= apply(next.right, r.count) ? ROAD / 4 : (ROAD * 3) / 4;
  if (next.kind === 'saw') { const sx = sawX(next, next.z); return sx < ROAD / 2 ? ROAD : 0; }
  return r.x;
}
function bad(r: Run): number {
  const next = r.things.find((t) => !t.done && t.z >= r.z && t.kind === 'gates');
  if (!next || next.kind !== 'gates') return r.x;
  return apply(next.left, r.count) < apply(next.right, r.count) ? ROAD / 4 : (ROAD * 3) / 4;
}
const play = (r: Run, ai: (r: Run) => number) => { for (let i = 0; i < 20000 && !r.over; i++) step(r, 1 / 60, ai(r)); return r; };

describe('crowd-gates', () => {
  it('gate maths', () => {
    expect(apply({ kind: '+', n: 5 }, 3)).toBe(8);
    expect(apply({ kind: 'x', n: 3 }, 4)).toBe(12);
    expect(apply({ kind: '/', n: 2 }, 5)).toBe(2);
    expect(apply({ kind: '-', n: 9 }, 5)).toBe(0);
  });

  it('picking the better gates beats the fortress on every level', () => {
    for (let n = 1; n <= 25; n++) for (const seed of [1, 2]) {
      const r = play(makeRun(n, seed * 100 + n), smart);
      expect(r.won, `level ${n}/${seed}: ${r.count} vs ${r.guard}`).toBe(true);
    }
  });

  it('always picking the worse gate loses', () => {
    let losses = 0;
    for (let n = 1; n <= 10; n++) if (!play(makeRun(n, n), bad).won) losses++;
    expect(losses).toBeGreaterThanOrEqual(9);
  });
});
