import { describe, expect, it } from 'vitest';
import { FLOOR, LEFT, MAX_LV, RADII, RIGHT, createDrop, drop, mergePoints, step, type DropState } from '../src/cosmic-drop/logic';

const settle = (s: DropState, sec: number) => { for (let i = 0; i < sec * 120 && !s.over; i++) step(s, 1 / 120); };

describe('cosmic-drop', () => {
  it('two equal bodies fuse into the next one and score', () => {
    const s = createDrop(1);
    s.next = 2; drop(s, 300); settle(s, 1);
    s.next = 2; drop(s, 300); settle(s, 1.5);
    expect(s.bodies).toHaveLength(1);
    expect(s.bodies[0]!.lv).toBe(3);
    expect(s.score).toBe(mergePoints(3));
  });

  it('bodies rest inside the jar without overlapping', () => {
    const s = createDrop(7);
    for (let k = 0; k < 18; k++) { drop(s, 80 + ((k * 137) % 440)); settle(s, 0.6); }
    settle(s, 3);
    for (const o of s.bodies) {
      const r = RADII[o.lv]!;
      expect(Number.isFinite(o.x + o.y)).toBe(true);
      expect(o.x).toBeGreaterThanOrEqual(LEFT + r - 0.5);
      expect(o.x).toBeLessThanOrEqual(RIGHT - r + 0.5);
      expect(o.y).toBeLessThanOrEqual(FLOOR - r + 0.5);
    }
    for (let i = 0; i < s.bodies.length; i++) for (let j = i + 1; j < s.bodies.length; j++) {
      const a = s.bodies[i]!, c = s.bodies[j]!;
      expect(Math.hypot(a.x - c.x, a.y - c.y)).toBeGreaterThan(RADII[a.lv]! + RADII[c.lv]! - 4);
    }
  });

  it('dropping always in one place eventually overflows the jar', () => {
    const s = createDrop(3);
    for (let k = 0; k < 400 && !s.over; k++) { drop(s, 300 + (k % 2 ? 140 : -140)); settle(s, 0.5); }
    expect(s.over).toBe(true);
    expect(s.score).toBeGreaterThan(0);
  });

  it('only small bodies are dropped and the largest never fuses further', () => {
    const s = createDrop(5);
    for (let i = 0; i < 300; i++) { expect(s.next).toBeLessThanOrEqual(4); s.cooldown = 0; drop(s, 300); s.bodies = []; }
    const t = createDrop(5);
    t.bodies.push({ id: 900, x: 200, y: 600, px: 200, py: 600, lv: MAX_LV, age: 1 }, { id: 901, x: 420, y: 600, px: 420, py: 600, lv: MAX_LV, age: 1 });
    settle(t, 2);
    expect(t.bodies.filter((o) => o.lv === MAX_LV)).toHaveLength(2);
  });
});
