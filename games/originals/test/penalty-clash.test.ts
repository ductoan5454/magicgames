import { describe, expect, it } from 'vitest';
import { createRng } from '@magic-games/game-engine';
import { BAR, HALF_W, STAGES, cpuDive, cpuShot, frame, newMatch, nextKicker, resolveShot, swipeToShot, winner, type Match, type Outcome } from '../src/penalty-clash/logic';

const m = (you: string, cpu: string): Match => ({ you: [...you].map(c => (c === 'g' ? 'goal' : 'save')) as Outcome[], cpu: [...cpu].map(c => (c === 'g' ? 'goal' : 'save')) as Outcome[], first: 'you' });

describe('penalty clash', () => {
  it('frame detection', () => {
    expect(frame({ x: 0, y: 1 })).toBe('in');
    expect(frame({ x: HALF_W, y: 1 })).toBe('post');
    expect(frame({ x: 0, y: BAR })).toBe('post');
    expect(frame({ x: 5, y: 1 })).toBe('out');
    expect(frame({ x: 0, y: 3 })).toBe('out');
  });

  it('keeper in the right spot saves, wrong side concedes, corners are hard', () => {
    expect(resolveShot({ x: 1, y: 0.5 }, { x: 1, y: 0.5 })).toBe('save');
    expect(resolveShot({ x: 2.5, y: 0.5 }, { x: -2, y: 0.5 })).toBe('goal');
    expect(resolveShot({ x: 3.3, y: 2.1 }, { x: 2.4, y: 1.4 })).toBe('goal');
  });

  it('match ends early when one side cannot catch up, and goes to sudden death', () => {
    expect(winner(m('ggg', 'sss'))).toBe('you');
    expect(winner(m('gg', 'ss'))).toBeNull();
    expect(winner(m('sssss', 'ggggs'))).toBe('cpu');
    expect(winner(m('ggggg', 'ggggg'))).toBeNull();
    expect(winner(m('gggggg', 'gggggs'))).toBe('you');
    expect(winner(m('gggggg', 'ggggg'))).toBeNull();
    expect(nextKicker(newMatch())).toBe('you');
    expect(nextKicker(m('g', ''))).toBe('cpu');
  });

  it('CPU takers score a realistic share against CPU keepers', () => {
    const rng = createRng(9);
    for (const st of STAGES) {
      let g = 0, miss = 0; const N = 3000;
      for (let i = 0; i < N; i++) {
        const s = cpuShot(rng, st.taker), o = resolveShot(s.aim, cpuDive(rng, s.aim, st.keeper), s.quick);
        if (o === 'goal') g++; if (o === 'miss' || o === 'post') miss++;
      }
      expect(g / N).toBeGreaterThan(0.42); expect(g / N).toBeLessThan(0.85);
      expect(miss / N).toBeLessThan(0.25);
    }
  });

  it('a well aimed swipe to the corner usually scores, a weak central one is usually saved', () => {
    const rng = createRng(4);
    let corner = 0, centre = 0;
    for (let i = 0; i < 2000; i++) {
      const a = swipeToShot(115, -240, 420, 0, rng);
      if (resolveShot(a.aim, cpuDive(rng, a.aim, 0.5), a.quick) === 'goal') corner++;
      const b = swipeToShot(0, -150, 800, 0, rng);
      if (resolveShot(b.aim, cpuDive(rng, b.aim, 0.5), b.quick) === 'goal') centre++;
    }
    expect(corner / 2000).toBeGreaterThan(0.6);
    expect(centre / 2000).toBeLessThan(0.55);
  });
});
