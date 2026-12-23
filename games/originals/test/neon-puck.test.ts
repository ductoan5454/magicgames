import { describe, expect, it } from 'vitest';
import { B, L, MID, PUCK, R, T, newMatch, step } from '../src/neon-puck/logic';

const run = (s: ReturnType<typeof newMatch>, sec: number) => { for (let i = 0; i < sec * 60 && !s.over; i++) step(s, 1 / 60); };

describe('neon puck', () => {
  it('player mallet stays in its half', () => {
    const s = newMatch(0); s.target = { x: 300, y: 100 }; run(s, 2);
    expect(s.me.y).toBeGreaterThan(MID);
  });
  it('a straight shot into the open goal scores for the player', () => {
    const s = newMatch(0); s.pause = 0; s.ai.x = 520; s.aiThink = 99; s.aiPlan = { x: 520, y: 100 };
    s.puck = { x: 300, y: 300, vx: 0, vy: -900 }; run(s, 1);
    expect(s.score[0]).toBe(1);
  });
  it('puck bounces off the end wall outside the goal mouth', () => {
    const s = newMatch(0); s.pause = 0; s.aiThink = 99; s.ai.x = 300; s.aiPlan = { x: 300, y: 300 };
    s.puck = { x: 100, y: 200, vx: 0, vy: -800 }; run(s, 0.3);
    expect(s.score[0]).toBe(0); expect(s.puck.y).toBeGreaterThan(T);
  });
  it('the AI scores on a passive player, and harder AI scores faster', () => {
    const goals = [0, 2].map((lv) => { const s = newMatch(lv); s.target = { x: 80, y: B - 40 }; run(s, 40); return s.score[1]; });
    expect(goals[0]).toBeGreaterThan(0);
    expect(goals[1]).toBeGreaterThanOrEqual(goals[0]!);
  });
  it('first to seven wins', () => {
    const s = newMatch(1); s.score = [6, 3]; s.pause = 0; s.aiThink = 99; s.aiPlan = { x: 520, y: 100 }; s.ai.x = 520;
    s.puck = { x: 300, y: 200, vx: 0, vy: -1000 }; run(s, 1);
    expect(s.over).toBe(true); expect(s.winner).toBe(0);
  });
  it('a mallet cannot push the puck out of the rink in any corner', () => {
    for (const x of [L + PUCK, R - PUCK]) for (const y of [T + PUCK, B - PUCK]) {
      const s = newMatch(2); s.pause = 0; s.puck = { x, y, vx: 0, vy: 0 }; s.stallAt = { x, y };
      const top = y < MID;
      if (top) { s.ai.x = x; s.ai.y = y + 90; } else s.target = { x, y };
      for (let i = 0; i < 180; i++) {
        if (top) { s.aiPlan = { x, y }; s.aiThink = 99; }
        step(s, 1 / 60);
        expect(s.puck.x).toBeGreaterThanOrEqual(L + PUCK); expect(s.puck.x).toBeLessThanOrEqual(R - PUCK);
        if (Math.abs(s.puck.x - 300) > 110) { expect(s.puck.y).toBeGreaterThanOrEqual(T + PUCK); expect(s.puck.y).toBeLessThanOrEqual(B - PUCK); }
      }
    }
  });
  it('a puck in the AI corner always comes back into play, at every level', () => {
    for (const lv of [0, 1, 2]) for (const x of [L + PUCK, R - PUCK]) {
      const s = newMatch(lv); s.pause = 0; s.puck = { x, y: T + PUCK, vx: 0, vy: 0 }; s.stallAt = { x, y: T + PUCK };
      s.ai.x = x < 300 ? L + 40 : R - 40; s.ai.y = T + 40;
      let far = 0;
      for (let i = 0; i < 6 * 60; i++) { step(s, 1 / 60); far = Math.max(far, Math.hypot(s.puck.x - x, s.puck.y - T - PUCK)); }
      expect(far).toBeGreaterThan(100);
    }
  });
  it('a puck in the player corner slides out even when the mallet keeps pressing it', () => {
    for (const x of [L + PUCK, R - PUCK]) {
      const s = newMatch(1); s.pause = 0; s.puck = { x, y: B - PUCK, vx: 0, vy: 0 }; s.stallAt = { x, y: B - PUCK };
      let far = 0;
      for (let i = 0; i < 2 * 60; i++) {
        s.target = { x: s.puck.x + (i % 2 ? 10 : -10), y: s.puck.y }; step(s, 1 / 60);
        far = Math.max(far, Math.hypot(s.puck.x - x, s.puck.y - B + PUCK));
      }
      expect(far).toBeGreaterThan(150); expect(s.stall).toBeLessThan(2);
    }
  });
});
