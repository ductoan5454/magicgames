import { describe, expect, it } from 'vitest';
import * as T from '../src/taffy-tides/logic';
import * as M from '../src/mochi-burst/logic';

const board = (rows: string[]) => { const s = T.newLevel(1, 1); s.goals = [{ k: 'color', c: 0, n: 99 }]; rows.join('').split('').forEach((ch, i) => { s.grid[i] = { id: 1000 + i, c: Number(ch), sp: '' }; }); return s; };
const QUIET = ['01230123', '23012301', '01230123', '23012301', '01230123', '23012301', '01230123', '23012301', '01230123'];

describe('taffy-tides', () => {
  it('every level deals a quiet board with a move, and can be won within its moves', () => {
    for (let level = 1; level <= T.LEVELS; level++) {
      let ok = false;
      for (let seed = 1; seed <= 25 && !ok; seed++) {
        const s = T.newLevel(level, seed); expect(T.runs(s)).toHaveLength(0); expect(T.hint(s)).not.toBeNull(); expect(s.goals.length).toBeGreaterThan(0);
        while (!T.won(s) && s.moves > 0) { const h = T.hint(s)!; expect(T.swap(s, h[0], h[1])).toBe(true); T.quiet(s); } ok = T.won(s);
      }
      expect(ok, `level ${level}`).toBe(true);
    }
  });
  it('makes a wave from four, a pearl from five and a boat from a square', () => {
    const line = board(QUIET); [16, 17, 19].forEach((i) => { line.grid[i]!.c = 4; }); line.grid[26]!.c = 4; line.grid[18]!.c = 3; expect(T.swap(line, 26, 18)).toBe(true); expect(T.blast(line)!.made).toHaveLength(1); expect(line.grid[18]!.sp).toBe('v');
    const five = board(QUIET); [16, 17, 19, 20, 26].forEach((i) => { five.grid[i]!.c = 4; }); expect(T.swap(five, 26, 18)).toBe(true); T.blast(five); expect(five.grid[18]!.sp).toBe('rain');
    const sq = board(QUIET); [16, 17, 24, 26].forEach((i) => { sq.grid[i]!.c = 4; }); expect(T.swap(sq, 26, 25)).toBe(true); T.blast(sq); expect(sq.grid[25]!.sp).toBe('fish');
  });
  it('refuses swaps that match nothing and leaves the board alone', () => { const s = board(QUIET), before = JSON.stringify(s.grid), m = s.moves; expect(T.swap(s, 0, 1)).toBe(false); expect(T.swap(s, 0, 9)).toBe(false); expect(JSON.stringify(s.grid)).toBe(before); expect(s.moves).toBe(m); });
  it('a pearl clears its partner colour, and two pearls clear the board', () => { const s = board(QUIET); s.grid[0]!.sp = 'rain'; const c = s.grid[1]!.c; T.swap(s, 0, 1); T.blast(s); expect(s.grid.some((p) => p?.c === c && p.sp !== 'rain')).toBe(false); const d = board(QUIET); d.grid[0]!.sp = d.grid[1]!.sp = 'rain'; T.swap(d, 0, 1); T.blast(d); expect(d.grid.every((p) => !p)).toBe(true); });
});
describe('mochi-burst', () => {
  it('every level can be won within its moves', () => {
    for (let level = 1; level <= M.LEVELS; level++) { let ok = false; for (let seed = 1; seed <= 25 && !ok; seed++) { const s = M.newLevel(level, seed); while (!M.won(s) && s.moves > 0) { const h = M.hint(s); if (h === null) { M.reshuffle(s); continue; } expect(M.tap(s, h)).not.toBeNull(); M.fall(s); expect(s.grid.every((p, i) => !!p !== M.blocked(s, i))).toBe(true); } ok = M.won(s); } expect(ok, `level ${level}`).toBe(true); }
  });
  it('gives a helper for big groups only, and a single mochi does nothing', () => { expect([2, 4, 5, 6, 7, 8, 9, 20].map(M.helperFor)).toEqual(['', '', 'line', 'line', 'pot', 'pot', 'fan', 'fan']); const s = M.newLevel(1, 4); s.grid.forEach((p, i) => { p!.c = (i % 2 + Math.floor(i / 8) * 2) % 4; }); const m = s.moves; expect(M.tap(s, 0)).toBeNull(); expect(s.moves).toBe(m); });
});
