import { describe, expect, it } from 'vitest';
import { createRng } from '@magic-games/game-engine';
import { N, SHIPS, aiPick, fire, newGame, randomBoard } from '../src/fleet-strike/logic';

describe('fleet strike', () => {
  it('boards hold every ship with no touching ships', () => {
    for (let i = 0; i < 30; i++) {
      const b = randomBoard(createRng(i + 1));
      expect(b.ships.map((s) => s.cells.length)).toEqual(SHIPS);
      expect(b.owner.filter((o) => o >= 0).length).toBe(SHIPS.reduce((a, c) => a + c, 0));
      for (let c = 0; c < N * N; c++) { const o = b.owner[c]!; if (o < 0) continue; const x = c % N, y = Math.floor(c / N);
        for (const [dx, dy] of [[1, 1], [1, -1], [-1, 1], [-1, -1], [1, 0], [0, 1]]) { const nx = x + dx!, ny = y + dy!; if (nx >= 0 && ny >= 0 && nx < N && ny < N) { const p = b.owner[ny * N + nx]!; expect(p === -1 || p === o).toBe(true); } } }
    }
  });
  it('hits keep the turn, misses pass it, sinking marks surrounding water', () => {
    const s = newGame(createRng(2), 1), b = s.boards[1], ship = b.ships[4]!;
    const water = b.owner.findIndex((o) => o < 0);
    expect(fire(s, ship.cells[0]!)).toBe('hit'); expect(s.turn).toBe(0);
    expect(fire(s, ship.cells[1]!)).toBe('sunk'); expect(b.shots.filter((v) => v === 1).length).toBeGreaterThan(0);
    expect(fire(s, ship.cells[0]!)).toBe('invalid');
    const w = b.shots.findIndex((v, i) => v === 0 && b.owner[i]! < 0); expect(fire(s, w)).toBe('miss'); expect(s.turn).toBe(1); expect(water).toBeGreaterThanOrEqual(0);
  });
  it('smarter computers need fewer shots to sink a fleet', () => {
    const avg = [0, 2].map((lv) => { let tot = 0; for (let g = 0; g < 10; g++) { const rng = createRng(50 + g), s = newGame(rng, lv); let n = 0; while (s.winner < 0 && n < 200) { s.turn = 1; fire(s, aiPick(s, rng)); n++; } expect(s.winner).toBe(1); tot += n; } return tot / 10; });
    expect(avg[1]).toBeLessThan(avg[0]! - 15);
  });
});
