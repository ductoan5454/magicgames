import { describe, expect, it } from 'vitest';
import { canPlace, countSolutions, createSudoku, enter, hint, MAX_MISTAKES, PEERS, score, TARGET_GIVENS } from '../src/rune-sudoku/logic';

const valid = (g: number[]) => g.every((v, i) => v >= 1 && v <= 9 && PEERS[i]!.every((j) => g[j] !== v));

describe('Rune Sudoku logic', () => {
  it('every cell has 20 peers', () => { expect(PEERS.every((p) => p.length === 20)).toBe(true); });

  it('generates a valid solution and a puzzle with exactly one solution at each difficulty', () => {
    for (const d of ['easy', 'medium', 'hard'] as const) {
      for (const seed of [1, 2, 3]) {
        const s = createSudoku(seed * 17, d);
        expect(valid(s.solution)).toBe(true);
        expect(s.puzzle.every((v, i) => v === 0 || v === s.solution[i])).toBe(true);
        expect(countSolutions(s.puzzle)).toBe(1);
        const givens = s.puzzle.filter(Boolean).length;
        expect(givens, `${d} seed ${seed}`).toBeGreaterThanOrEqual(TARGET_GIVENS[d] - 1);
        expect(givens).toBeLessThanOrEqual(TARGET_GIVENS[d] + 12);
      }
    }
  });

  it('accepts correct digits, rejects wrong ones as mistakes and ends after three', () => {
    const s = createSudoku(5, 'easy');
    const empty = s.puzzle.findIndex((v) => v === 0);
    const given = s.puzzle.findIndex((v) => v !== 0);
    expect(enter(s, given, 1)).toBe('given');
    const wrong = [1, 2, 3, 4, 5, 6, 7, 8, 9].find((v) => v !== s.solution[empty])!;
    for (let k = 1; k <= MAX_MISTAKES; k++) expect(enter(s, empty, wrong)).toBe(k <= MAX_MISTAKES ? 'wrong' : 'ignored');
    expect(s.over).toBe(true);
    expect(s.board[empty]).toBe(0);
    const s2 = createSudoku(5, 'easy');
    expect(enter(s2, empty, s2.solution[empty]!)).toBe('correct');
  });

  it('notes toggle and are tidied when a peer gets that digit', () => {
    const s = createSudoku(8, 'medium');
    const empties = s.puzzle.map((v, i) => (v ? -1 : i)).filter((i) => i >= 0);
    const a = empties[0]!, v = s.solution[a]!;
    const peer = PEERS[a]!.find((j) => !s.puzzle[j] && j !== a)!;
    enter(s, peer, v, true);
    expect(s.notes[peer]! & (1 << v)).toBeTruthy();
    enter(s, a, v);
    expect(s.notes[peer]! & (1 << v)).toBe(0);
    enter(s, peer, 3, true); enter(s, peer, 3, true);
    expect(s.notes[peer]! & (1 << 3)).toBe(0);
  });

  it('hints fill a cell with its answer and solving the rest wins with a score', () => {
    const s = createSudoku(11, 'hard');
    const i = hint(s)!;
    expect(s.board[i]).toBe(s.solution[i]);
    expect(canPlace(s.board.map((v, k) => (k === i ? 0 : v)), i, s.solution[i]!)).toBe(true);
    for (let k = 0; k < 81; k++) if (!s.board[k]) enter(s, k, s.solution[k]!);
    expect(s.won).toBe(true);
    expect(score(s, 300)).toBe(3500 - 600 - 100);
  });
});
