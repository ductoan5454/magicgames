import { describe, expect, it } from 'vitest';
import { createRng } from '@magic-games/game-engine';
import { DX, DY, H, MAPS, W, newLevel, step, tile, turn, type Dir, type State } from '../src/burrow-maze/logic';
/** Plays like a cautious person: heads for the nearest food whose way is not blocked by a fox nearby. */
function bot(s: State): void {
  const h = s.hero, at = h.moving && h.p > 0 ? { x: (h.x + DX[h.dir]! + W) % W, y: h.y + DY[h.dir]! } : h, danger = new Set<number>();
  if (s.scare < 0.6) for (const f of s.foxes) if (f.mode === 'out') for (let y = -3; y <= 3; y++) for (let x = -3; x <= 3; x++) if (Math.abs(x) + Math.abs(y) <= 3) danger.add((f.y + y) * W + f.x + x);
  for (const avoid of [true, false]) {
    const q = [{ x: at.x, y: at.y, d: -1 }], seen = new Set([at.y * W + at.x]);
    for (let i = 0; i < q.length; i++) {
      const c = q[i]!, k = c.y * W + c.x;
      if (c.d >= 0 && (s.seeds.has(k) || s.carrots.has(k) || (!avoid && !danger.has(k)))) { turn(s, c.d as Dir); return; }
      for (let e = 0; e < 4; e++) { const x = (c.x + DX[e]! + W) % W, y = c.y + DY[e]!, n = y * W + x; if (seen.has(n) || '#-='.includes(tile(s.map, x, y)) || (avoid && danger.has(n))) continue; seen.add(n); q.push({ x, y, d: c.d < 0 ? e : c.d }); }
    }
  }
}
describe('burrow maze', () => {
  it('maps are well formed and every seed can be reached', () => {
    MAPS.forEach((m, mi) => {
      expect(m).toHaveLength(H); m.forEach((r, i) => expect(r.length, `map ${mi} row ${i}`).toBe(W));
      const s = newLevel(mi + 1), q = [s.hero.y * W + s.hero.x], seen = new Set(q);
      for (const k of q) for (let e = 0; e < 4; e++) { const x = (k % W + DX[e]! + W) % W, y = Math.floor(k / W) + DY[e]!, n = y * W + x; if (!seen.has(n) && !'#-='.includes(tile(m, x, y))) { seen.add(n); q.push(n); } }
      for (const k of [...s.seeds, ...s.carrots]) expect(seen.has(k), `map ${mi} ${k % W},${Math.floor(k / W)}`).toBe(true);
      for (const k of seen) expect([0, 1, 2, 3].filter((e) => !'#-='.includes(tile(m, k % W + DX[e]!, Math.floor(k / W) + DY[e]!))).length, `dead end in map ${mi} at ${k % W},${Math.floor(k / W)}`).toBeGreaterThan(1);
      expect(s.carrots.size).toBeGreaterThanOrEqual(4);
    });
  });
  it('a careful player can clear each maze, and standing still gets caught', () => {
    for (let lv = 1; lv <= 3; lv++) {
      const s = newLevel(lv, 12), r = createRng(lv); for (let i = 0; i < 60 * 400 && !s.won && !s.over; i++) { bot(s); step(s, r, 1 / 60); s.events = []; }
      expect(s.won, `level ${lv}: ${s.seeds.size} seeds, ${s.lives} lives`).toBe(true);
    }
    const s = newLevel(1), r = createRng(9); for (let i = 0; i < 60 * 180 && !s.over; i++) step(s, r, 1 / 60); expect(s.over).toBe(true);
  });
});
