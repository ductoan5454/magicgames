import { describe, expect, it } from 'vitest';
import { createRng } from '@magic-games/game-engine';
import { DANGER, GAP, SAFE, SECT, begin, newLevel, rotate, sectorUnderBall, step, type State } from '../src/spiral-drop/logic';

const turnTo = (s: State, k: number) => { for (let i = 0; i < 700 && sectorUnderBall(s.rot) !== k; i++) rotate(s, 0.01); };
const nextDisc = (s: State) => s.discs.find((d) => !d.broken && d.y > s.y)!;
const run = (s: State, sec: number) => { for (let i = 0; i < sec * 60 && !s.dead && !s.won; i++) step(s, 1 / 60); };

describe('spiral drop', () => {
  it('every disc has a gap and the first disc starts safe under the ball', () => {
    for (let lv = 0; lv < 10; lv++) {
      const s = newLevel(lv, createRng(lv + 3));
      for (const d of s.discs.slice(0, -1)) expect(d.s.includes(GAP)).toBe(true);
      expect(s.discs[0]!.s[sectorUnderBall(0)]).toBe(SAFE);
    }
  });
  it('the ball bounces on safe sectors without rotation', () => {
    const s = newLevel(0, createRng(1)); begin(s); run(s, 3);
    expect(s.dead).toBe(false); expect(s.passed).toBe(0);
  });
  it('turning a gap under the ball lets it fall and score', () => {
    const s = newLevel(0, createRng(1)); begin(s);
    turnTo(s, s.discs[0]!.s.indexOf(GAP)); run(s, 0.6);
    expect(s.passed).toBeGreaterThan(0); expect(s.score).toBeGreaterThan(0);
  });
  it('landing on a danger sector ends the run; a streak smashes through it', () => {
    const s = newLevel(9, createRng(5)); begin(s);
    const d = nextDisc(s); turnTo(s, d.s.indexOf(GAP)); run(s, 0.25);
    const d2 = s.discs.find((x) => x.s.includes(DANGER) && !x.broken)!;
    s.y = d2.y - 50; s.vy = 300; s.streak = 0; turnTo(s, d2.s.indexOf(DANGER)); run(s, 0.3);
    expect(s.dead).toBe(true);
    const t = newLevel(9, createRng(5)); begin(t);
    const e = t.discs.find((x) => x.s.includes(DANGER))!;
    t.y = e.y - 50; t.vy = 300; t.streak = 3; turnTo(t, e.s.indexOf(DANGER)); run(t, 0.2);
    expect(t.dead).toBe(false); expect(e.broken).toBe(true);
  });
  it('a perfect player reaches the goal', () => {
    const s = newLevel(2, createRng(8)); begin(s);
    for (let i = 0; i < 2000 && !s.won && !s.dead; i++) {
      const d = nextDisc(s); if (!d.goal) turnTo(s, d.s.indexOf(GAP));
      step(s, 1 / 60);
    }
    expect(s.won).toBe(true);
    expect(SECT).toBe(12);
  });
});
