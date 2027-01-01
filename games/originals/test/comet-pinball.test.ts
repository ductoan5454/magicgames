import { describe, expect, it } from 'vitest';
import { createRng } from '@magic-games/game-engine';
import { TH, autoplay, newTable, release, step } from '../src/comet-pinball/logic';
describe('comet pinball', () => {
  it('a player who flips keeps the ball alive and scores; the ball never leaves the table or gets stuck', () => {
    let score = 0, time = 0;
    for (let seed = 1; seed <= 8; seed++) {
      const s = newTable(), r = createRng(seed); let still = 0, worst = 0, lx = 0, ly = 0;
      for (let i = 0; i < 60 * 600 && !s.over; i++) {
        autoplay(s); step(s, r, 1 / 60); s.events = []; const b = s.ball; time += 1 / 60;
        expect(b.x > -5 && b.x < 505 && b.y > -5 && b.y < TH + 60, `out at ${b.x},${b.y}`).toBe(true);
        if (i % 60 === 0) { still = !b.lane && Math.hypot(b.x - lx, b.y - ly) < 3 ? still + 1 : 0; worst = Math.max(worst, still); lx = b.x; ly = b.y; }
      }
      expect(worst, `seed ${seed} stuck near ${lx},${ly}`).toBeLessThan(4); score += s.score;
    }
    expect(score / 8).toBeGreaterThan(5000); expect(time / 8).toBeGreaterThan(40);
    
  }, 30000);
  it('a weak launch rolls back to the plunger, a strong one enters play', () => {
    for (const c of [0, 0.6, 1]) { const s = newTable(); s.charging = true; s.charge = c; release(s); let seen = false; for (let i = 0; i < 600; i++) { step(s, createRng(1), 1 / 60); if (!s.ball.lane) seen = true; } expect(seen).toBe(c > 0); if (!c) expect(s.ball.vy).toBe(0); }
  });
  it('without flipping three balls drain and the game ends', () => {
    const s = newTable(), r = createRng(1); for (let i = 0; i < 60 * 900 && !s.over; i++) { if (s.ball.lane && s.ball.vy === 0) { s.charging = true; s.charge = 0.6; release(s); } step(s, r, 1 / 60); } expect(s.over).toBe(true);
  });
});
