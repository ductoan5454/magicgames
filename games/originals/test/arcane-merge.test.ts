import { describe, expect, it } from 'vitest';
import { canMove, createMerge, move, slideLine, STONE, STONE_EVERY } from '../src/arcane-merge/logic';

describe('Arcane Merge logic', () => {
  it('slides and merges once per pair', () => {
    expect(slideLine([1, 1, 1, 1, 0]).out).toEqual([2, 2, 0, 0, 0]);
    expect(slideLine([0, 2, 0, 2, 3]).out).toEqual([3, 3, 0, 0, 0]);
  });
  it('treats stones as walls', () => {
    expect(slideLine([0, 1, STONE, 0, 1]).out).toEqual([1, 0, STONE, 1, 0]);
    expect(slideLine([1, STONE, 1, 1, 0])).toEqual({ out: [1, STONE, 2, 0, 0], merged: [2] });
  });
  it('merging breaks orthogonally adjacent stones and scores', () => {
    const s = createMerge(5);
    s.cells = Array(25).fill(0);
    s.cells[0] = 3; s.cells[1] = 3; s.cells[5] = STONE; // stone under target cell 0
    const r = move(s, 'left');
    expect(r.moved).toBe(true);
    expect(s.cells[0]).toBe(4);
    expect(r.stonesBroken).toBe(1);
    expect(s.score).toBe(16 + 25);
  });
  it('spawns a stone every N moves and detects game over', () => {
    const s = createMerge(11);
    const dirs = ['left', 'up', 'right', 'down'] as const;
    let last: ReturnType<typeof move> | null = null;
    for (let i = 0; s.moves < STONE_EVERY && !s.over && i < 200; i++) { const r = move(s, dirs[i % 4]!); if (r.moved) last = r; }
    expect(last?.spawnedStone).toBe(true);
    expect(s.cells.includes(STONE)).toBe(true);
    const full = createMerge(1);
    full.cells = Array.from({ length: 25 }, (_, i) => (((i % 5) + Math.floor(i / 5)) % 2) + 1);
    expect(canMove(full)).toBe(false);
  });
});
