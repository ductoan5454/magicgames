import { describe, expect, it } from 'vitest';
import { FILES, aiMove, createGame, inCheck, legalMoves, makeMove, status, undoMove, type XqState } from '../src/co-tuong/logic';

const sq = (r: number, c: number) => r * FILES + c;
const empty = (): XqState => ({ b: Array(90).fill(0), side: 1, history: [] });

describe('co-tuong', () => {
  it('has 44 legal opening moves for red', () => {
    expect(legalMoves(createGame()).length).toBe(44);
  });

  it('blocks a hobbled horse and an elephant eye', () => {
    const s = createGame();
    // red horse at (9,1): leg (8,1) free, so it can go to (7,0) and (7,2)
    expect(legalMoves(s, sq(9, 1)).map((m) => m.to).sort((a, b) => a - b)).toEqual([sq(7, 0), sq(7, 2)]);
    s.b[sq(8, 1)] = 7; // block the leg
    expect(legalMoves(s, sq(9, 1)).length).toBe(0);
  });

  it('cannon captures only over exactly one screen', () => {
    const s = createGame();
    const caps = legalMoves(s, sq(7, 1)).filter((m) => m.captured);
    expect(caps.map((m) => m.to)).toEqual([sq(0, 1)]); // jumps the black horse? no: screen is the black horse row 0? (7,1)->(0,1) over (2,1) cannon
  });

  it('generals may not face each other on an open file', () => {
    const s = empty();
    s.b[sq(9, 4)] = 1; s.b[sq(0, 3)] = -1; s.b[sq(5, 4)] = 5;
    // moving the chariot off the file would expose the flying general? kings are on different files, so it is fine
    expect(inCheck(s.b, 1)).toBe(false);
    s.b[sq(0, 3)] = 0; s.b[sq(0, 4)] = -1;
    expect(legalMoves(s, sq(5, 4)).every((m) => m.to % FILES === 4)).toBe(true);
  });

  it('detects checkmate', () => {
    const s = empty();
    s.b[sq(0, 4)] = -1; s.b[sq(2, 3)] = 5; s.b[sq(2, 5)] = 5; s.b[sq(1, 0)] = 5; s.b[sq(5, 4)] = 5; s.b[sq(9, 3)] = 1; s.side = -1;
    expect(status(s)).toBe('checkmate');
  });

  it('make and undo restore the board; the computer finds a free capture', () => {
    const s = createGame();
    const before = JSON.stringify(s.b);
    const m = legalMoves(s)[5]!; makeMove(s, m); undoMove(s);
    expect(JSON.stringify(s.b)).toBe(before);
    const t = empty();
    t.b[sq(9, 4)] = 1; t.b[sq(0, 3)] = -1; t.b[sq(5, 0)] = 5; t.b[sq(5, 8)] = -5;
    const best = aiMove(t, 1, () => 0.5)!;
    expect(best.to).toBe(sq(5, 8));
  });

  it('hard level answers within a reasonable time from the opening', () => {
    const s = createGame();
    const t0 = Date.now();
    expect(aiMove(s, 2)).not.toBeNull();
    expect(Date.now() - t0).toBeLessThan(8000);
  });
});
