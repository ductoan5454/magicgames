import { describe, expect, it } from 'vitest';
import { B, MID, T, newMatch, step } from '../src/neon-puck/logic';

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
});
