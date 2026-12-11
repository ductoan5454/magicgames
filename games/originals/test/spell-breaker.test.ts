import { describe, expect, it } from 'vitest';
import { buildLevel, createBreaker, launch, setPaddle, update, W, PADDLE_Y, BALL_R } from '../src/spell-breaker/logic';

describe('Spell Breaker logic', () => {
  it('builds non-empty, symmetric levels that get harder', () => {
    for (let l = 1; l <= 8; l++) {
      const b = buildLevel(l);
      expect(b.length).toBeGreaterThan(10);
      const xs = b.map((x) => Math.round(x.x + x.w / 2 - W / 2)).sort((a, c) => a - c);
      expect(xs).toEqual(xs.map((x) => -x).sort((a, c) => a - c));
    }
    const hp = (l: number) => buildLevel(l).reduce((a, b) => a + b.hp, 0);
    expect(hp(6)).toBeGreaterThan(hp(1));
  });
  it('ball sticks to paddle until launched, then moves up', () => {
    const s = createBreaker();
    setPaddle(s, 100);
    expect(s.ball.x).toBe(100);
    expect(update(s, 0.1)).toEqual([]);
    launch(s);
    update(s, 0.05);
    expect(s.ball.y).toBeLessThan(PADDLE_Y - BALL_R - 1);
  });
  it('breaks bricks, bounces on the paddle and loses lives', () => {
    const s = createBreaker();
    launch(s);
    const events: string[] = [];
    for (let i = 0; i < 600 && s.status === 'playing'; i++) { setPaddle(s, s.ball.x); events.push(...update(s, 1 / 60)); }
    expect(events).toContain('break');
    expect(events).toContain('paddle');
    const t = createBreaker();
    launch(t);
    setPaddle(t, 0);
    t.ball = { x: W - 20, y: PADDLE_Y + 30, vx: 0, vy: 400, stuck: false };
    expect(update(t, 0.2)).toContain('lifeLost');
    expect(t.lives).toBe(2);
  });
});
