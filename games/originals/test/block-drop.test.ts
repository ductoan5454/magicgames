import { describe, expect, it } from 'vitest';
import { COLS, ROWS, cells, collides, createGame, hardDrop, holdPiece, lock, move, rotate, shapeCells, step } from '../src/block-drop/logic';

describe('block-drop', () => {
  it('deals every shape once per bag of seven', () => {
    const s = createGame(42);
    const seen = [s.cur.k, ...s.queue.slice(0, 6)].sort();
    expect(seen).toEqual([0, 1, 2, 3, 4, 5, 6]);
  });

  it('rotating four times returns the same cells, and pieces stay inside the walls', () => {
    const s = createGame(7);
    const before = JSON.stringify(cells(s.cur).sort());
    for (let i = 0; i < 4; i++) rotate(s, 1);
    expect(JSON.stringify(cells(s.cur).sort())).toBe(before);
    for (let i = 0; i < 12; i++) move(s, -1);
    expect(cells(s.cur).every(([x]) => x >= 0)).toBe(true);
    rotate(s, 1);
    expect(collides(s.board, s.cur)).toBe(false);
  });

  it('clears a full row and scores it', () => {
    const s = createGame(1);
    for (let x = 0; x < COLS; x++) s.board[(ROWS - 1) * COLS + x] = x < 6 ? 1 : 0;
    s.cur = { k: 0, r: 0, x: 6, y: 10 }; // rod lying flat covers columns 6–8
    const cleared = hardDrop(s);
    expect(cleared).toBe(1);
    expect(s.lines).toBe(1);
    expect(s.score).toBeGreaterThanOrEqual(100);
    expect(s.board.slice((ROWS - 1) * COLS).every((v) => v === 0)).toBe(true);
  });

  it('uses our own shapes and well, not the classic four-cell set', () => {
    const sizes = [0, 1, 2, 3, 4, 5, 6].map((k) => shapeCells(k).length);
    expect(sizes).not.toContain(4);
    expect([COLS, ROWS]).not.toEqual([10, 20]);
  });

  it('hold swaps once per piece', () => {
    const s = createGame(3);
    const first = s.cur.k;
    expect(holdPiece(s)).toBe(true);
    expect(s.hold).toBe(first);
    expect(holdPiece(s)).toBe(false);
    hardDrop(s);
    expect(holdPiece(s)).toBe(true);
    expect(s.cur.k).toBe(first);
  });

  it('ends the game when the stack reaches the top', () => {
    const s = createGame(9);
    let guard = 0;
    while (!s.over && guard++ < 500) hardDrop(s);
    expect(s.over).toBe(true);
    expect(guard).toBeLessThan(500);
  });

  it('gravity moves the piece down and eventually locks it', () => {
    const s = createGame(5);
    const y0 = s.cur.y;
    step(s);
    expect(s.cur.y).toBe(y0 + 1);
    let locked = false;
    for (let i = 0; i < 40 && !locked; i++) locked = step(s);
    expect(locked).toBe(true);
    expect(s.board.some((v) => v)).toBe(true);
    void lock;
  });
});
