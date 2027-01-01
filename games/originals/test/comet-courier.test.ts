import { describe, expect, it } from 'vitest';
import { createRng } from '@magic-games/game-engine';
import { createRun, jump, move, score, spawnRow, step, type RunState } from '../src/comet-courier/logic';

describe('Comet Courier logic', () => {
  it('every row leaves a lane passable without jumping', () => {
    const rng = createRng(7);
    for (let i = 0; i < 500; i++) {
      const s = createRun();
      const row = spawnRow(s, rng, 10);
      const blocked = new Set(row.filter((o) => o.kind !== 'star').map((o) => o.lane));
      expect(blocked.size).toBeLessThan(3);
    }
  });
  it('lane changes are clamped and jumps land again', () => {
    const s = createRun();
    move(s, -1); move(s, -1);
    expect(s.lane).toBe(0);
    expect(jump(s)).toBe(true);
    expect(jump(s)).toBe(false);
    for (let i = 0; i < 120; i++) step(s, 1 / 60, createRng(1));
    expect(s.jump).toBe(0);
  });
  it('walls crash, low barriers can be jumped, stars score', () => {
    const wall: RunState = { ...createRun(), nextRow: 1e9, objs: [{ lane: 1, z: 2, kind: 'wall' }] };
    let ev = null; for (let i = 0; i < 30 && !wall.over; i++) ev = step(wall, 1 / 60, createRng(1));
    expect(ev).toBe('crash');
    const low: RunState = { ...createRun(), nextRow: 1e9, objs: [{ lane: 1, z: 4, kind: 'low' }] };
    jump(low);
    for (let i = 0; i < 40; i++) step(low, 1 / 60, createRng(1));
    expect(low.over).toBe(false);
    const star: RunState = { ...createRun(), nextRow: 1e9, objs: [{ lane: 1, z: 2, kind: 'star' }] };
    for (let i = 0; i < 30; i++) step(star, 1 / 60, createRng(1));
    expect(star.stars).toBe(1);
    expect(score(star)).toBe(Math.floor(star.dist) + 10);
  });
  it('a simple bot that always takes the open lane survives a long run (rows are fair)', () => {
    const s = createRun(); const rng = createRng(99);
    for (let i = 0; i < 60 * 90 && !s.over; i++) {
      const next = s.objs.filter((o) => o.z > 0.5 && o.kind !== 'star').sort((a, b) => a.z - b.z)[0];
      if (next && next.z < 14) {
        const row = s.objs.filter((o) => Math.abs(o.z - next.z) < 0.01 && o.kind !== 'star');
        const open = [0, 1, 2].filter((l) => !row.some((o) => o.lane === l && o.kind === 'wall'));
        const clear = open.filter((l) => !row.some((o) => o.lane === l));
        const goal = (clear.length ? clear : open).sort((a, b) => Math.abs(a - s.lane) - Math.abs(b - s.lane))[0]!;
        if (goal !== s.lane) move(s, goal > s.lane ? 1 : -1);
        else if (row.some((o) => o.lane === s.lane && o.kind === 'low') && next.z < 4) jump(s);
      }
      step(s, 1 / 60, rng);
    }
    expect(s.dist).toBeGreaterThan(1500);
  });
});
