import { describe, expect, it } from 'vitest';
import { FLIGHT, GAP, angDist, capacity, createRun, landingSpot, makeLevel, norm, spin, step, throwBlade, type Run } from '../src/rune-blades/logic';
import { createRng } from '@magic-games/game-engine';

const DT = 1 / 120;

/** Where a blade thrown now would land, found by stepping the spin forward over the flight time. */
function predict(r: Run): number {
  let a = r.angle, t = r.time;
  for (let s = 0; s < Math.ceil(FLIGHT / DT); s++) { t += DT; a = norm(a + spin(r.level, t) * DT); }
  return norm(Math.PI / 2 - a);
}

function bot(r: Run, levels: number, maxSteps = 200_000) {
  for (let i = 0; i < maxSteps && !r.over && r.cleared < levels; i++) {
    if (!r.flying && r.breakT <= 0) {
      const p = predict(r);
      if (r.stuck.every((a) => angDist(a, p) > GAP * 1.6)) throwBlade(r);
    }
    step(r, DT);
    r.events = [];
  }
}

describe('rune-blades', () => {
  it('levels always leave room on the rim for every blade', () => {
    const rng = createRng(3);
    for (let n = 1; n <= 60; n++) {
      const l = makeLevel(rng, n);
      expect(l.stuck.length + l.blades).toBeLessThan(capacity() * 0.7);
      for (let i = 0; i < l.stuck.length; i++) for (let j = i + 1; j < l.stuck.length; j++) expect(angDist(l.stuck[i]!, l.stuck[j]!)).toBeGreaterThanOrEqual(GAP * 2);
      expect(l.boss).toBe(n % 5 === 0);
    }
  });

  it('a blade sticks at the lowest point and scores', () => {
    const r = createRun(1);
    expect(throwBlade(r)).toBe(true);
    expect(throwBlade(r)).toBe(false); // one in the air at a time
    for (let i = 0; i < 40 && r.flying; i++) step(r, DT);
    expect(r.stuck.length).toBe(1);
    expect(r.score).toBeGreaterThanOrEqual(1);
  });

  it('landing on a stuck blade ends the run', () => {
    const r = createRun(1);
    r.level = { ...r.level, pattern: 'steady', speed: 0 };
    r.stuck = [landingSpot(r)];
    throwBlade(r);
    for (let i = 0; i < 40 && r.flying; i++) step(r, DT);
    expect(r.over).toBe(true);
  });

  it('a careful player can clear the first fifteen levels, bosses included', () => {
    for (const seed of [1, 7, 99, 2024]) {
      const r = createRun(seed);
      bot(r, 15);
      expect(r.over).toBe(false);
      expect(r.cleared).toBe(15);
    }
  });
});
