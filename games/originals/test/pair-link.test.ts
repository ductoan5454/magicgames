import { describe, expect, it } from 'vitest';
import { COLS, ROWS, connect, createLevel, findPair, isCleared, removePair } from '../src/pair-link/logic';

const at = (x: number, y: number) => y * COLS + x;
const full = () => Array(COLS * ROWS).fill(9);

describe('pair-link', () => {
  it('deals every animal in pairs and always leaves a move', () => {
    const s = createLevel(1, 5);
    const counts = new Map<number, number>();
    s.tiles.forEach((v) => counts.set(v, (counts.get(v) ?? 0) + 1));
    expect([...counts.values()].every((n) => n % 2 === 0)).toBe(true);
    expect(findPair(s.tiles)).not.toBeNull();
  });

  it('connects neighbours and tiles along the outer edge', () => {
    const b = full();
    b[at(3, 4)] = 1; b[at(4, 4)] = 1;
    expect(connect(b, at(3, 4), at(4, 4))).not.toBeNull();
    const e = full();
    e[at(0, 0)] = 2; e[at(COLS - 1, 0)] = 2; // both on the top row: route over the top ring (two turns)
    expect(connect(e, at(0, 0), at(COLS - 1, 0))).not.toBeNull();
  });

  it('refuses paths that need three turns', () => {
    const b = full();
    // Clear an S-shaped corridor that needs three turns.
    b[at(2, 2)] = 3; b[at(3, 2)] = 0; b[at(3, 3)] = 0; b[at(3, 4)] = 0; b[at(4, 4)] = 0; b[at(4, 5)] = 0; b[at(4, 6)] = 3;
    expect(connect(b, at(2, 2), at(4, 6))).toBeNull();
    // With a two-turn corridor it works.
    const c = full();
    c[at(2, 2)] = 3; c[at(3, 2)] = 0; c[at(4, 2)] = 0; c[at(4, 3)] = 0; c[at(4, 4)] = 0; c[at(5, 4)] = 3;
    expect(connect(c, at(2, 2), at(5, 4))).not.toBeNull();
  });

  it('refuses different animals', () => {
    const b = Array(COLS * ROWS).fill(0);
    b[0] = 1; b[1] = 2;
    expect(connect(b, 0, 1)).toBeNull();
  });

  it('a level can be played to the end with hints and gravity', () => {
    for (const level of [1, 2, 3, 4, 5]) {
      const s = createLevel(level, 100 + level);
      let guard = 0;
      while (!isCleared(s) && guard++ < 200) {
        const p = findPair(s.tiles);
        expect(p).not.toBeNull();
        expect(removePair(s, p![0], p![1])).not.toBeNull();
      }
      expect(isCleared(s)).toBe(true);
    }
  });
});
