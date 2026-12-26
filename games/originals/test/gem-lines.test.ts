import { describe, expect, it } from 'vitest';
import { N, createGame, findPath, linesThrough, moveGem, points } from '../src/gem-lines/logic';

const empty = () => { const s = createGame(1); s.board.fill(0); return s; };

describe('gem-lines', () => {
  it('starts with five gems and three upcoming colours', () => {
    const s = createGame(123);
    expect(s.board.filter((v) => v).length).toBe(5);
    expect(s.next.length).toBe(3);
  });

  it('finds paths around walls and refuses blocked targets', () => {
    const b = Array(N * N).fill(0);
    for (let y = 0; y < N - 1; y++) b[y * N + 4] = 1; // wall in column 4, open at the bottom
    const p = findPath(b, 0, 8)!;
    expect(p[0]).toBe(0); expect(p[p.length - 1]).toBe(8);
    expect(p.length).toBeGreaterThan(9);
    b[(N - 1) * N + 4] = 1; // close the gap
    expect(findPath(b, 0, 8)).toBeNull();
  });

  it('clears a line of five after a move and does not spawn new gems', () => {
    const s = empty();
    [0, 1, 2, 3].forEach((x) => { s.board[x] = 2; });
    s.board[40] = 2;
    const r = moveGem(s, 40, 4)!;
    expect(r.cleared).toBe(5);
    expect(r.spawned.length).toBe(0);
    expect(s.board.filter((v) => v).length).toBe(0);
    expect(s.score).toBe(points(5));
  });

  it('spawns three gems when a move clears nothing', () => {
    const s = empty();
    s.board[0] = 3;
    const r = moveGem(s, 0, 80)!;
    expect(r.cleared).toBe(0);
    expect(s.board.filter((v) => v).length).toBe(1 + 3 - s.lastCleared.length);
  });

  it('detects diagonal lines and scores longer lines higher', () => {
    const b = Array(N * N).fill(0);
    for (let k = 0; k < 6; k++) b[k * N + k] = 5;
    expect(linesThrough(b, 3 * N + 3).length).toBe(6);
    expect(points(6)).toBeGreaterThan(points(5));
  });

  it('a random game eventually fills the board and ends', () => {
    const s = createGame(77);
    let guard = 0;
    while (!s.over && guard++ < 2000) {
      const from = s.board.findIndex((v) => v);
      const to = s.board.findIndex((v, i) => !v && findPath(s.board, from, i));
      if (to < 0) { const other = s.board.findIndex((v, i) => v && i !== from && s.board.some((w, j) => !w && findPath(s.board, i, j))); if (other < 0) break; const tgt = s.board.findIndex((w, j) => !w && findPath(s.board, other, j)); moveGem(s, other, tgt); continue; }
      moveGem(s, from, to);
    }
    expect(s.over || s.board.every((v) => v)).toBe(true);
  });
});
