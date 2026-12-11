import { describe, expect, it } from 'vitest';
import { createSerpent, step, turn } from '../src/glow-serpent/logic';

describe('Glow Serpent logic', () => {
  it('moves forward and ignores reversing', () => {
    const s = createSerpent(1);
    s.food = { x: 0, y: 0 };
    turn(s, 'left'); // reverse of right: ignored
    step(s);
    expect(s.body[0]).toEqual({ x: 6, y: 10 });
    expect(s.body).toHaveLength(3);
  });
  it('grows and scores when eating', () => {
    const s = createSerpent(1);
    s.food = { x: 6, y: 10 };
    const ev = step(s);
    expect(ev).toContain('eat');
    expect(s.body).toHaveLength(4);
    expect(s.score).toBe(10);
    expect(s.body.some((c) => c.x === s.food.x && c.y === s.food.y)).toBe(false);
  });
  it('dies on walls', () => {
    const s = createSerpent(1, 8, 8);
    s.food = { x: 0, y: 0 };
    let ev: string[] = [];
    for (let i = 0; i < 10 && s.alive; i++) ev = step(s);
    expect(s.alive).toBe(false);
    expect(ev).toEqual(['die']);
  });
  it('dies when biting itself', () => {
    const s = createSerpent(1);
    s.body = [{ x: 5, y: 5 }, { x: 4, y: 5 }, { x: 4, y: 6 }, { x: 5, y: 6 }, { x: 6, y: 6 }];
    s.food = { x: 0, y: 0 };
    turn(s, 'down');
    expect(step(s)).toEqual(['die']);
  });
  it('buffers at most two turns', () => {
    const s = createSerpent(1);
    turn(s, 'up'); turn(s, 'left'); turn(s, 'down');
    expect(s.queue).toEqual(['up', 'left']);
  });
});
