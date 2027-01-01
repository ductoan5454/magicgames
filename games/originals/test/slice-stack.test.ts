import { describe, expect, it } from 'vitest';
import { BASE, drop, newGame, step } from '../src/slice-stack/logic';

describe('slice stack', () => {
  it('a perfect drop keeps full size and scores', () => {
    const s = newGame(); drop(s);
    s.cur.x = s.blocks[0]!.x + 3;
    expect(drop(s)).toBe(true);
    expect(s.score).toBe(1); expect(s.blocks[1]!.w).toBe(BASE); expect(s.combo).toBe(1);
  });
  it('an offset drop trims the block and drops a chip', () => {
    const s = newGame(); drop(s);
    s.cur.x = s.blocks[0]!.x + 40; drop(s);
    expect(s.blocks[1]!.w).toBe(BASE - 40); expect(s.blocks[1]!.x).toBe(s.blocks[0]!.x + 40);
    expect(s.chips[0]!.w).toBe(40);
    // next block moves along z and copies the trimmed footprint
    expect(s.axis).toBe('z'); expect(s.cur.w).toBe(BASE - 40);
    s.cur.z = s.blocks[1]!.z - 30; drop(s);
    expect(s.blocks[2]!.d).toBe(BASE - 30); expect(s.blocks[2]!.z).toBe(s.blocks[1]!.z);
  });
  it('missing entirely ends the run', () => {
    const s = newGame(); drop(s);
    s.cur.x = s.blocks[0]!.x + BASE + 1;
    expect(drop(s)).toBe(false); expect(s.dead).toBe(true);
  });
  it('three perfects in a row grow the block back', () => {
    const s = newGame(); drop(s);
    s.cur.x += 0; s.cur.x = s.blocks[0]!.x + 50; drop(s);
    const w = s.blocks[1]!.w;
    for (let i = 0; i < 3; i++) { const t = s.blocks[s.blocks.length - 1]!; s.cur.x = t.x; s.cur.z = t.z; drop(s); }
    expect(s.blocks[s.blocks.length - 1]!.w).toBeGreaterThan(w);
  });
  it('the block bounces between limits and speeds up with height', () => {
    const s = newGame(); drop(s);
    const v0 = s.speed;
    for (let i = 0; i < 600; i++) step(s, 1 / 60);
    expect(Math.abs(s.cur.x)).toBeLessThanOrEqual(BASE * 1.4);
    for (let i = 0; i < 5; i++) { const t = s.blocks[s.blocks.length - 1]!; s.cur.x = t.x; s.cur.z = t.z; drop(s); }
    expect(s.speed).toBeGreaterThan(v0);
  });
});
