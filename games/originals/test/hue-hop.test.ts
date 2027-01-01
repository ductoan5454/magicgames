import { describe, expect, it } from 'vitest';
import { createRng } from '@magic-games/game-engine';
import { BALL_R, hitColor, newGame, step, tap, type Obstacle } from '../src/hue-hop/logic';

describe('hue hop', () => {
  it('ring colour depends on rotation and side', () => {
    const o: Obstacle = { kind: 'ring', y: 0, r: 100, thick: 18, a0: 0, w: 0 };
    expect(hitColor(o, 0, 0)).toBe(-1); // centre of ring is empty
    const bottom = hitColor(o, 100, 0), top = hitColor(o, -100, 0);
    expect(bottom).toBeGreaterThanOrEqual(0); expect(top).toBeGreaterThanOrEqual(0);
    expect(bottom).not.toBe(top);
    const later = hitColor({ ...o, w: Math.PI / 2 }, 100, 1);
    expect(later).toBe((bottom + 3) % 4);
    expect(hitColor(o, 100 + 9 + BALL_R + 1, 0)).toBe(-1);
  });

  it('bars and crosses report colours only on contact', () => {
    const b: Obstacle = { kind: 'bars', y: 0, seg: 150, thick: 20, off0: 0, v: 150 };
    expect(hitColor(b, 0, 0)).toBe(2); expect(hitColor(b, 0, 1)).toBe(1); expect(hitColor(b, 40, 0)).toBe(-1);
    const c: Obstacle = { kind: 'cross', y: 0, cx: 385, len: 105, thick: 18, a0: Math.PI, w: 0 };
    expect(hitColor(c, 0, 0)).toBe(0); expect(hitColor(c, 60, 0)).toBe(-1);
  });

  it('without taps the ball never starts; after one tap it falls and the game ends', () => {
    const rng = createRng(1), s = newGame(rng);
    for (let i = 0; i < 100; i++) step(s, 1 / 60, rng);
    expect(s.dead).toBe(false);
    tap(s);
    for (let i = 0; i < 300 && !s.dead; i++) step(s, 1 / 60, rng);
    expect(s.dead).toBe(true);
  });

  it('a bot that only jumps when the next moment is safe collects stars', () => {
    let best = 0;
    for (let seed = 1; seed <= 5; seed++) {
      const rng = createRng(seed), s = newGame(rng);
      tap(s);
      for (let i = 0; i < 60 * 120 && !s.dead; i++) {
        // look ahead: simulate a jump vs no jump for 0.5 s with a copied rng-free clone
        // Look ahead 0.8 s: after the first choice, keep hovering (tap whenever we sink 30 px below the start).
        const safe = (jump: boolean) => {
          let y = s.y, vy = jump ? -560 : s.vy, tt = s.time; const y0 = s.y;
          for (let k = 0; k < 48; k++) {
            if (k > 0 && y > y0 + 30 && vy > 0) vy = -560;
            vy = Math.min(900, vy + 1500 / 60); y += vy / 60; tt += 1 / 60;
            for (const o of s.obstacles) { const c = hitColor(o, y, tt); if (c >= 0 && c !== s.color) return false; }
          }
          return true;
        };
        if (safe(true)) tap(s);
        else if (!safe(false)) { /* nothing safe: hope */ }
        step(s, 1 / 60, rng);
      }
      best = Math.max(best, s.score);
    }
    expect(best).toBeGreaterThanOrEqual(3);
  });
});
