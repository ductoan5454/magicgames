import { describe, expect, it } from 'vitest';
import { aiMove, createGame, legalMoves, makeMove, status, undoMove, type State } from '../src/checkers-duel/logic';

const empty = (side: 1 | -1 = 1): State => ({ b: new Int8Array(64), side, quiet: 0, history: [] });
const sq = (r: number, c: number) => r * 8 + c;

describe('checkers-duel', () => {
  it('opening position has 12 pieces each and 7 moves for red', () => {
    const s = createGame();
    expect([...s.b].filter((p) => p === 1).length).toBe(12);
    expect([...s.b].filter((p) => p === -1).length).toBe(12);
    expect(legalMoves(s).length).toBe(7);
  });

  it('captures are mandatory and multi-jumps are taken in full', () => {
    const s = empty();
    s.b[sq(6, 1)] = 1; s.b[sq(5, 2)] = -1; s.b[sq(3, 4)] = -1; s.b[sq(6, 7)] = 1;
    const ms = legalMoves(s);
    expect(ms.length).toBe(1);
    expect(ms[0]!.path).toEqual([sq(6, 1), sq(4, 3), sq(2, 5)]);
    makeMove(s, ms[0]!);
    expect(s.b[sq(5, 2)]).toBe(0); expect(s.b[sq(3, 4)]).toBe(0); expect(s.b[sq(2, 5)]).toBe(1);
    undoMove(s);
    expect(s.b[sq(5, 2)]).toBe(-1); expect(s.side).toBe(1);
  });

  it('men crown on the far row and the move ends there', () => {
    const s = empty();
    s.b[sq(2, 1)] = 1; s.b[sq(1, 2)] = -1; s.b[sq(1, 4)] = -1;
    const m = legalMoves(s)[0]!;
    expect(m.crown).toBe(true);
    expect(m.path.length).toBe(2);
    makeMove(s, m);
    expect(s.b[sq(0, 3)]).toBe(2);
  });

  it('a side with no moves loses', () => {
    const s = empty(-1);
    s.b[sq(0, 1)] = 1; // only red left
    expect(status(s)).toBe('red');
  });

  it('the hard computer beats the easy one most of the time', () => {
    let hardWins = 0;
    for (let g = 0; g < 4; g++) {
      const s = createGame(); let seed = g + 1; const rng = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
      for (let ply = 0; ply < 200 && !status(s); ply++) makeMove(s, aiMove(s, s.side === (g % 2 ? 1 : -1) ? 2 : 0, rng)!);
      const st = status(s), hardSide = g % 2 ? 'red' : 'black';
      if (st === hardSide) hardWins++;
    }
    expect(hardWins).toBeGreaterThanOrEqual(3);
  }, 60_000);
});
