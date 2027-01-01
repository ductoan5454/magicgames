import { describe, expect, it } from 'vitest';
import { COLS, createHop, ensureRows, hop, step, type Hop } from '../src/hop-across/logic';

const clone = (h: Hop): Hop => ({ ...h, rng: () => 0.5, rows: h.rows.map((r) => ({ ...r, trees: [...r.trees], movers: r.movers.map((m) => ({ ...m })) })) });
function safeAfter(h: Hop, dx: number, dy: number, wait: number) {
  const c = clone(h);
  if (!hop(c, dx, dy)) return false;
  for (let i = 0; i < wait * 60 && !c.dead; i++) step(c, 1 / 60);
  return !c.dead;
}
function bot(seed: number, seconds: number) {
  const h = createHop(seed);
  let cd = 0;
  for (let i = 0; i < seconds * 60 && !h.dead; i++) {
    cd -= 1 / 60;
    if (cd <= 0) {
      // Hop forward when that stays safe for a moment; sidestep when staying put is about to kill us.
      const stay = clone(h); for (let k = 0; k < 18 && !stay.dead; k++) step(stay, 1 / 60);
      const options: Array<[number, number]> = stay.dead ? [[0, 1], [-1, 0], [1, 0], [0, -1]] : [[0, 1]];
      for (const [dx, dy] of options) if (safeAfter(h, dx, dy, 0.3)) { hop(h, dx, dy); cd = 0.12; break; }
    }
    step(h, 1 / 60);
  }
  return h;
}

describe('hop-across', () => {
  it('grass rows are never walled off and the start is safe', () => {
    const h = createHop(1);
    h.y = 400; ensureRows(h);
    for (const r of h.rows) if (r.kind === 'grass') expect(r.trees.length).toBeLessThan(COLS - 1);
    expect(createHop(5).rows.slice(0, 3).every((r) => r.kind === 'grass')).toBe(true);
  });

  it('cars kill, water kills, logs carry', () => {
    const h = createHop(3);
    // Build a road and a river by hand in front of the hero.
    h.rows[1] = { kind: 'road', trees: [], speed: 0, movers: [{ x: 4, len: 1 }], gap: 15, timer: 0, warn: 0 };
    hop(h, 0, 1);
    expect(h.dead).toBe(true); expect(h.cause).toBe('car');
    const r = createHop(3);
    r.rows[1] = { kind: 'river', trees: [], speed: 1, movers: [{ x: 3, len: 3 }], gap: 15, timer: 0, warn: 0 };
    hop(r, 0, 1);
    expect(r.dead).toBe(false);
    step(r, 0.5);
    expect(r.x).toBeCloseTo(4.5, 5);
    r.rows[2] = { kind: 'river', trees: [], speed: 0, movers: [], gap: 15, timer: 0, warn: 0 };
    hop(r, 0, 1);
    expect(r.cause).toBe('water');
  });

  it('standing still too long brings the eagle', () => {
    const h = createHop(4);
    for (let i = 0; i < 60 * 30 && !h.dead; i++) step(h, 1 / 60);
    expect(h.cause).toBe('eagle');
  });

  it('a careful player can keep going', () => {
    let total = 0;
    for (let seed = 1; seed <= 6; seed++) total += bot(seed, 90).best;
    expect(total / 6).toBeGreaterThan(40);
  });
});
