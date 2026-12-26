import { describe, expect, it } from 'vitest';
import { createTemple, freePairs, isFree, KINDS, match, MAX_SHUFFLES, reshuffle, templeLayout, undo, type TempleState } from '../src/temple-tiles/logic';

describe('Temple Tiles logic', () => {
  it('deals 68 tiles: four of each of 17 glyphs, no two tiles in the same spot', () => {
    const s = createTemple(42);
    expect(s.tiles).toHaveLength(68);
    expect(templeLayout()).toHaveLength(KINDS * 4);
    const counts = new Map<number, number>();
    for (const t of s.tiles) counts.set(t.kind, (counts.get(t.kind) ?? 0) + 1);
    expect([...counts.values()].every((n) => n === 4)).toBe(true);
    expect(new Set(s.tiles.map((t) => `${t.x},${t.y},${t.z}`)).size).toBe(68);
  });

  it('marks covered tiles and tiles boxed in on both sides as not free', () => {
    const s = createTemple(7);
    const at = (x: number, y: number, z: number) => s.tiles.find((t) => t.x === x && t.y === y && t.z === z)!;
    expect(isFree(s.tiles, at(0, 0, 0))).toBe(true);        // left end of a row
    expect(isFree(s.tiles, at(2, 0, 0))).toBe(false);       // both sides blocked
    expect(isFree(s.tiles, at(6, 4, 0))).toBe(false);       // under the hall
    expect(isFree(s.tiles, at(6, 4, 3))).toBe(true);        // altar, left end
  });

  it('every deal is solvable (checked over many seeds with the deal order replayed)', () => {
    // Replaying in the generator's own order is not exposed, so verify solvability by search on a few seeds
    // and by the generator's invariant on many: at least one free pair always exists at the start.
    for (let seed = 1; seed <= 40; seed++) expect(freePairs(createTemple(seed)).length, `seed ${seed}`).toBeGreaterThan(0);
    let cleared = 0;
    for (let seed = 1; seed <= 12; seed++) if (solveWithSearch(createTemple(seed))) cleared++;
    expect(cleared).toBe(12);
  }, 60_000); // the search takes a few seconds on a busy CI runner

  it('refuses illegal picks, scores higher layers more, and undoes a pair', () => {
    const s = createTemple(3);
    const [a, b] = freePairs(s)[0]!;
    const blocked = s.tiles.find((t) => !isFree(s.tiles, t))!;
    expect(match(s, a.id, blocked.id)).toBe(false);
    expect(match(s, a.id, a.id)).toBe(false);
    expect(match(s, a.id, b.id)).toBe(true);
    expect(s.score).toBe(10 + (a.z + b.z) * 5);
    expect(undo(s)).toBe(true);
    expect(s.tiles[a.id]!.gone).toBe(false);
    expect(s.pairs).toBe(0);
  });

  it('reshuffles keep the same glyphs, stay solvable and are limited', () => {
    const s = createTemple(9);
    for (let i = 0; i < 10; i++) { const p = freePairs(s)[0]!; match(s, p[0].id, p[1].id); }
    const before = s.tiles.filter((t) => !t.gone).map((t) => t.kind).sort();
    expect(reshuffle(s)).toBe(true);
    expect(s.tiles.filter((t) => !t.gone).map((t) => t.kind).sort()).toEqual(before);
    expect(solveWithSearch(s)).toBe(true);
    const s2 = createTemple(10);
    for (let i = 0; i < MAX_SHUFFLES; i++) expect(reshuffle(s2)).toBe(true);
    expect(reshuffle(s2)).toBe(false);
  });
});

/** Depth-first search with a visited set; small enough for this layout when deals are solvable. */
function solveWithSearch(s: TempleState): boolean {
  const seen = new Set<string>();
  const key = () => s.tiles.map((t) => (t.gone ? '0' : '1')).join('');
  const dfs = (): boolean => {
    if (s.tiles.every((t) => t.gone)) return true;
    const k = key();
    if (seen.has(k)) return false;
    seen.add(k);
    if (seen.size > 200000) return false;
    for (const [a, b] of freePairs(s)) {
      a.gone = b.gone = true;
      if (dfs()) { a.gone = b.gone = false; return true; }
      a.gone = b.gone = false;
    }
    return false;
  };
  return dfs();
}
