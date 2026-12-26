import { describe, expect, it } from 'vitest';
import { createRng } from '@magic-games/game-engine';
import { hint, move, newLevel, reshuffle, tick, undo, type State } from '../src/shelf-sort/logic';
const items = (s: State) => s.shelves.flat(2).filter((v) => v >= 0);
/** Follows the hints and shakes things up with random moves when they stop helping. */
function solve(s: State, seed: number): boolean { const r = createRng(seed); let still = 0, last = s.left; for (let i = 0; i < 900 && !s.won; i++) { const h = still > 6 && r() < 0.5 ? null : hint(s); if (h) move(s, ...h); else { const n = s.shelves.length * 3; for (let k = 0; k < 60; k++) if (move(s, Math.floor(r() * n), Math.floor(r() * n))) break; } if (s.left < last) { last = s.left; still = 0; } else still++; } return s.won; }
describe('shelf sort', () => {
  it('every kind comes in threes and nothing is matched at the start', () => {
    for (let lv = 1; lv <= 14; lv++) { const s = newLevel(lv, createRng(lv)), n = new Map<number, number>(); items(s).forEach((k) => n.set(k, (n.get(k) ?? 0) + 1)); for (const c of n.values()) expect(c % 3).toBe(0); expect(items(s)).toHaveLength(s.left); expect(s.shelves.filter((q) => q[0]!.some((v) => v < 0)).length).toBeGreaterThan(1); }
  });
  it('levels can be cleared without help', () => { for (let lv = 1; lv <= 14; lv++) expect([1, 2, 3].some((k) => solve(newLevel(lv, createRng(lv * 7)), k)), `level ${lv}`).toBe(true); });
  it('moves only go to free slots, undo restores and time runs out', () => {
    const s = newLevel(2, createRng(3)), before = JSON.stringify(s.shelves), h = hint(s)!; expect(move(s, h[0], h[0])).toBeNull(); expect(move(s, h[1], h[0])).toBeNull(); expect(move(s, ...h)).not.toBeNull(); expect(undo(s)).toBe(true); expect(JSON.stringify(s.shelves)).toBe(before);
    const n = items(s).sort().join(); reshuffle(s, createRng(1)); expect(items(s).sort().join()).toBe(n); tick(s, s.limit); expect(s.over).toBe(true);
  });
});
