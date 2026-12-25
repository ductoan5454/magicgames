import { describe, expect, it } from 'vitest';
import { KeyAxis } from '../lib/keyaxis';

describe('key axis', () => {
  it('the last key pressed wins and letting it go falls back to the one still held', () => {
    const k = new KeyAxis();
    k.press('ArrowLeft'); expect(k.x).toBe(-1); k.press('ArrowRight'); expect(k.x).toBe(1); k.press('ArrowRight');
    k.release('ArrowRight'); expect(k.x).toBe(-1); k.release('ArrowLeft'); expect(k.x).toBe(0);
    k.press('KeyW'); expect([k.x, k.y]).toEqual([0, -1]); k.release('KeyW'); expect(k.y).toBe(0);
  });
});
