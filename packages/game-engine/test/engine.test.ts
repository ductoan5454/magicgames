import { describe, expect, it } from 'vitest';
import { createRng, shuffle, swipeDirection, keyToDirection, hit } from '../src/index';

describe('engine utils', () => {
  it('rng is deterministic per seed', () => {
    const a = createRng(7), b = createRng(7);
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
    expect(createRng(8)()).not.toEqual(createRng(7)());
  });
  it('shuffle keeps all elements', () => {
    expect(shuffle(createRng(1), [1, 2, 3, 4, 5]).sort()).toEqual([1, 2, 3, 4, 5]);
  });
  it('detects swipes and key directions', () => {
    expect(swipeDirection(40, 5)).toBe('right');
    expect(swipeDirection(-3, -50)).toBe('up');
    expect(swipeDirection(5, 5)).toBeNull();
    expect(keyToDirection('KeyA')).toBe('left');
    expect(keyToDirection('KeyZ')).toBeNull();
  });
  it('hit tests rectangles', () => {
    expect(hit({ x: 0, y: 0, w: 10, h: 10 }, 5, 5)).toBe(true);
    expect(hit({ x: 0, y: 0, w: 10, h: 10 }, 11, 5)).toBe(false);
  });
});
