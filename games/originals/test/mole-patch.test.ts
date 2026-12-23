import { describe, expect, it } from 'vitest';
import { createRng } from '@magic-games/game-engine';
import { height, newRound, step, whack } from '../src/mole-patch/logic';
describe('mole patch', () => {
  it('a quick player scores well and never hits a chick on purpose', () => {
    const s = newRound(), r = createRng(3); let n = 0;
    while (!s.over && n++ < 9000) { step(s, r, 1 / 60); if (n % 14 === 0) { const c = s.up.find((q) => q.kind !== 'chick' && q.hit === 0 && height(q) > 0.6); if (c) whack(s, c.hole); } expect(new Set(s.up.map((c) => c.hole)).size).toBe(s.up.length); s.events = []; }
    expect(s.lives).toBe(3); expect(s.bonked).toBeGreaterThan(40); expect(s.score).toBeGreaterThan(1000);
  });
  it('helmets need two hits, chicks cost a life, empty holes break the combo', () => {
    const s = newRound(); s.up = [{ hole: 1, kind: 'hat', t: 0.5, stay: 3, hp: 2, hit: 0 }, { hole: 2, kind: 'chick', t: 0.5, stay: 3, hp: 1, hit: 0 }];
    whack(s, 1); expect(s.bonked).toBe(0); whack(s, 1); expect(s.bonked).toBe(1); expect(s.combo).toBe(1); whack(s, 5); expect(s.combo).toBe(0);
    whack(s, 2); expect(s.lives).toBe(2); s.lives = 1; s.up = [{ hole: 3, kind: 'chick', t: 0.5, stay: 3, hp: 1, hit: 0 }]; whack(s, 3); expect(s.over).toBe(true);
  });
});
