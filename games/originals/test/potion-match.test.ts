import { describe, expect, it } from 'vitest';
import { createRng } from '@magic-games/game-engine';
import { createBoard, findGroups, findHint, hasMove, isValidSwap, levelGoal, swap, type MatchState, type Piece, type Special } from '../src/potion-match/logic';

/** Builds a board from rows of digits (colour index); letters mark specials on colour 0: r row, c col, b burst, p prism. */
function board(rows: string[]): MatchState {
  const size = rows.length;
  const grid: Piece[] = rows.join('').split('').map((ch) => {
    const sp: Record<string, Special> = { r: 'row', c: 'col', b: 'burst', p: 'prism' };
    if (sp[ch]) return { color: ch === 'p' ? -1 : 0, special: sp[ch]! };
    return { color: Number(ch), special: 'none' };
  });
  return { size, colors: 6, grid, rng: createRng(9) };
}

describe('Potion Match logic', () => {
  it('deals boards with no ready matches and at least one legal move', () => {
    for (let seed = 1; seed < 40; seed++) {
      const s = createBoard(seed);
      expect(s.grid).toHaveLength(64);
      expect(findGroups(s.grid, 8)).toHaveLength(0);
      expect(hasMove(s)).toBe(true);
      const h = findHint(s)!;
      expect(isValidSwap(s, h[0], h[1])).toBe(true);
    }
  });

  it('rejects non-adjacent swaps and swaps that make no match, leaving the board unchanged', () => {
    const s = board(['1234', '2341', '3412', '4123']);
    const before = JSON.stringify(s.grid);
    expect(swap(s, 0, 1)).toBeNull();
    expect(swap(s, 0, 5)).toBeNull();
    expect(JSON.stringify(s.grid)).toBe(before);
  });

  it('clears a 3-match, scores it, and refills so the board stays full', () => {
    const s = board(['1123', '2311', '3452', '4523']);
    // swap (0,2) '2' with (1,2) '1' -> row 0 becomes 1 1 1 3
    const steps = swap(s, 2, 6)!;
    expect(steps.length).toBeGreaterThan(0);
    expect(steps[0]!.cleared.sort()).toEqual([0, 1, 2]);
    expect(steps[0]!.gained).toBe(60);
    expect(s.grid.every((p) => p !== null)).toBe(true);
  });

  it('creates a Streak for 4 in a line, a Burst for an L shape and a Prism for 5', () => {
    const s4 = board(['11215', '33124', '45353', '53434', '24545']);
    const steps = swap(s4, 2, 7)!; // (0,2)=2 <-> (1,2)=1 -> row 0: 1 1 1 1 5
    expect(steps[0]!.created).toEqual([{ i: 2, piece: { color: 1, special: 'row' } }]);
    expect(steps[0]!.cleared.sort()).toEqual([0, 1, 3]);

    const l = board(['23452', '12114', '31523', '41345', '54232']);
    const lsteps = swap(l, 5, 6)!; // (1,0)=1 -> (1,1): row 1 cols 1-3 and column 1 rows 1-3
    expect(lsteps[0]!.created).toEqual([{ i: 6, piece: { color: 1, special: 'burst' } }]);

    const p = board(['11011', '23145', '34552', '45023', '52344']);
    const psteps = swap(p, 2, 7)!; // (0,2)=0 <-> (1,2)=1 -> row 0: 1 1 1 1 1
    expect(psteps[0]!.created[0]!.piece.special).toBe('prism');
  });

  it('a Prism swapped with a potion clears every potion of that colour', () => {
    const s = board(['p2345', '23451', '34512', '45123', '51234']);
    const steps = swap(s, 0, 1)!;
    expect(steps[0]!.cleared).toHaveLength(6); // five 2s plus the prism itself
  });

  it('a Streak caught in a match clears its whole row', () => {
    const s = board(['r1234', '02341', '50412', '23123', '34534']);
    const steps = swap(s, 10, 11)!; // (2,1)=0 -> (2,0): column 0 = r,0,0
    expect(steps[0]!.cleared.sort((x, y) => x - y)).toEqual([0, 1, 2, 3, 4, 5, 10]);
  });

  it('level goals grow and keep a minimum number of moves', () => {
    expect(levelGoal(1)).toEqual({ target: 1200, moves: 22 });
    expect(levelGoal(5).target).toBeGreaterThan(levelGoal(4).target);
    expect(levelGoal(40).moves).toBe(15);
  });
});
