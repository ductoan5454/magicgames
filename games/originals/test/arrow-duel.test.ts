import { describe, expect, it } from 'vitest';
import { MAX_POWER, aiAim, createDuel, nextTurn, shoot, simulate, step, type Duel } from '../src/arrow-duel/logic';

function fly(d: Duel) { for (let i = 0; i < 2000 && d.arrow?.live; i++) step(d, 1 / 120); }
function bestShot(d: Duel, who: 0 | 1) {
  for (let a = 0.1; a < 1.35; a += 0.02) for (let p = 300; p <= MAX_POWER; p += 10) if (simulate(d, a, p, who).hit) return { a, p };
  return null;
}

describe('arrow-duel', () => {
  it('the player can always find a hitting shot, whatever the wind and distance', () => {
    for (let round = 0; round < 15; round++) expect(bestShot(createDuel(round, round * 97 + 1), 0), `round ${round}`).not.toBeNull();
  });

  it('a hit deals damage and passes the turn', () => {
    const d = createDuel(0, 5);
    const s = bestShot(d, 0)!;
    shoot(d, s.a, s.p); fly(d);
    const hp = d.archers[1].hp;
    expect([50, 75]).toContain(hp);
    expect(d.events.some((e) => e.kind === 'hit')).toBe(true);
    nextTurn(d);
    expect(d.turn).toBe(1);
  });

  it('the computer hits often, but not every time', () => {
    let hits = 0, shots = 0;
    for (let seed = 1; seed <= 12; seed++) {
      const d = createDuel(2, seed); d.turn = 1;
      const a = aiAim(d); shoot(d, a.angle, a.power); fly(d); shots++;
      if (d.events.some((e) => e.kind === 'hit')) hits++;
    }
    expect(hits).toBeGreaterThan(2);
    expect(hits).toBeLessThan(shots);
  });

  it('a knockout ends the duel', () => {
    const d = createDuel(0, 8);
    d.archers[1].hp = 20;
    const s = bestShot(d, 0)!;
    shoot(d, s.a, s.p); fly(d);
    expect(d.over).toBe(true);
    expect(d.winner).toBe(0);
    expect(shoot(d, 0.5, 500)).toBe(false);
  });
});
