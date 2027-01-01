import { describe, expect, it } from 'vitest';
import { HOME, aiChoose, createGame, current, move, movable, roll, square } from '../src/ludo-quest/logic';

const fixed = (...ds: number[]) => { let i = 0; return () => (ds[i++ % ds.length]! - 1) / 6 + 0.01; };

describe('ludo-quest', () => {
  it('a token needs a six to leave base, and a six rolls again', () => {
    const s = createGame(4);
    roll(s, fixed(3));
    expect(current(s)).toBe(1); // no move possible, turn passed
    s.turn = 0; roll(s, fixed(6));
    expect(movable(s)).toEqual([0, 1, 2, 3]);
    const r = move(s, 0)!;
    expect(r.again).toBe(true);
    expect(current(s)).toBe(0);
    expect(square(0, s.pos[0]![0]!)).toBe(0);
  });

  it('landing on a rival sends it home, except on safe squares', () => {
    const s = createGame(4);
    s.pos[0]![0] = 10; s.pos[1]![0] = 50; // colour 1 at (13 + 50) % 52 = 11
    expect(square(1, 50)).toBe(11);
    s.dice = 1;
    const r = move(s, 0)!;
    expect(r.captured).toEqual([{ colour: 1, token: 0 }]);
    expect(s.pos[1]![0]).toBe(-1);
    const s2 = createGame(4);
    s2.pos[0]![0] = 12; s2.pos[1]![0] = 0; // colour 1 start square 13 is safe
    s2.dice = 1;
    expect(move(s2, 0)!.captured).toEqual([]);
  });

  it('home needs an exact roll', () => {
    const s = createGame(2);
    s.pos[0] = [HOME - 2, HOME, HOME, HOME];
    s.dice = 3; expect(movable(s)).toEqual([]);
    s.dice = 2; move(s, 0);
    expect(s.winner).toBe(0);
  });

  it('computer players always finish a full game', () => {
    let seed = 5; const rng = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (const n of [2, 3, 4]) {
      const s = createGame(n);
      for (let i = 0; i < 5000 && s.winner === null; i++) { roll(s, rng); if (s.dice !== null) { const t = aiChoose(s)!; move(s, t); } }
      expect(s.winner).not.toBeNull();
    }
  });
});
