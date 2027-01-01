import { describe, expect, it } from 'vitest';
import { LAYOUTS, alive, cleared, deal, findPair, free, remove, reshuffle, undo } from '../src/mahjong-garden/logic';

describe('mahjong-garden', () => {
  it('layouts have no doubled positions and fit the screen', () => {
    for (const l of LAYOUTS) {
      const keys = l.positions.map((p) => `${p.x},${p.y},${p.z}`);
      expect(new Set(keys).size, l.id).toBe(keys.length);
      for (const p of l.positions) for (const q of l.positions) if (p !== q && p.z === q.z) expect(Math.abs(p.x - q.x) >= 2 || Math.abs(p.y - q.y) >= 2, l.id).toBe(true);
      const w = Math.max(...l.positions.map((p) => p.x)) - Math.min(...l.positions.map((p) => p.x)) + 2;
      expect(w / 2, l.id).toBeLessThanOrEqual(12);
      expect(l.positions.length, l.id).toBeGreaterThanOrEqual(60);
    }
  });

  it('every deal on every layout can be cleared, faces come in fours where possible', () => {
    for (const l of LAYOUTS) for (const seed of [1, 2, 3, 4, 5]) {
      const b = deal(l, seed);
      const counts = new Map<number, number>();
      for (const t of b.tiles) counts.set(t.face, (counts.get(t.face) ?? 0) + 1);
      for (const c of counts.values()) expect(c % 2).toBe(0);
      for (const [a, c] of b.plan) expect(remove(b, b.tiles[a]!, b.tiles[c]!), `${l.id}/${seed}`).toBe(true);
      expect(cleared(b)).toBe(true);
    }
  });

  it('blocked tiles cannot be removed, undo restores, hint finds a legal pair', () => {
    const b = deal(LAYOUTS[0]!, 9);
    const blocked = b.tiles.find((t) => !free(b, t))!;
    const twin = b.tiles.find((t) => t.face === blocked.face && t !== blocked)!;
    expect(remove(b, blocked, twin)).toBe(false);
    const [a, c] = findPair(b)!;
    expect(remove(b, a, c)).toBe(true);
    expect(alive(b).length).toBe(b.tiles.length - 2);
    expect(undo(b)).toBe(true);
    expect(alive(b).length).toBe(b.tiles.length);
  });

  it('a shuffle mid-game keeps the same faces and stays clearable', () => {
    const b = deal(LAYOUTS[2]!, 4);
    for (const [a, c] of b.plan.slice(0, 10)) remove(b, b.tiles[a]!, b.tiles[c]!);
    const before = alive(b).map((t) => t.face).sort((x, y) => x - y).join();
    reshuffle(b, 77);
    expect(alive(b).map((t) => t.face).sort((x, y) => x - y).join()).toBe(before);
    for (const [a, c] of b.plan) expect(remove(b, b.tiles[a]!, b.tiles[c]!)).toBe(true);
    expect(cleared(b)).toBe(true);
  });
});
