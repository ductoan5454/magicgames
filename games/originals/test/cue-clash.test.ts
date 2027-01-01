import { describe, expect, it } from 'vitest';
import { createRng } from '@magic-games/game-engine';
import { FOOT, HEAD_Y, R, clone, cue, groupOf, placeCue, plan, rack, remaining, simulate, targets, type Table } from '../src/cue-clash/logic';

const only = (t: Table, keep: number[]) => { for (const b of t.balls) if (b.id !== 0 && !keep.includes(b.id)) b.potted = true; };
const put = (t: Table, id: number, x: number, y: number) => { const b = t.balls.find(b => b.id === id)!; b.x = x; b.y = y; b.potted = false; };

/** Put the cue ball behind ball `id` on the line to the top-left pocket and return the aim angle. */
const aimAt = (t: Table, id: number) => {
  const b = t.balls.find(b => b.id === id)!, px = 56, py = 126;
  const L = Math.hypot(px - b.x, py - b.y), ux = (px - b.x) / L, uy = (py - b.y) / L;
  cue(t).x = b.x - ux * 200; cue(t).y = b.y - uy * 200;
  return Math.atan2(uy, ux);
};

describe('cue clash', () => {
  it('racks 15 balls without overlap, 8 in the middle', () => {
    const t = rack(createRng(1));
    expect(t.balls).toHaveLength(16);
    expect(new Set(t.balls.map(b => b.id)).size).toBe(16);
    for (const a of t.balls) for (const b of t.balls) if (a !== b) expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThanOrEqual(R * 2);
    const eight = t.balls.find(b => b.id === 8)!;
    expect(eight.x).toBeCloseTo(FOOT.x, 0);
  });

  it('a break shot keeps balls on the table and conserves ball count', () => {
    const t = rack(createRng(2));
    const a = simulate(t, -Math.PI / 2, 1400);
    expect(a.shot).toBeNull();
    for (const b of a.balls) if (!b.potted) { expect(b.x).toBeGreaterThan(40); expect(b.x).toBeLessThan(560); }
    expect(a.balls.filter(b => b.id !== 0).length).toBe(15);
  });

  it('a straight pot keeps the turn and assigns groups', () => {
    const t = rack(createRng(3)); only(t, [3, 12]);
    put(t, 3, 150, 180); put(t, 12, 400, 700);
    const a = simulate(t, aimAt(t, 3), 900);
    expect(a.balls.find(b => b.id === 3)!.potted).toBe(true);
    expect(a.groups[0]).toBe('solids'); expect(a.groups[1]).toBe('stripes');
    expect(a.turn).toBe(0); expect(a.lastFoul).toBeNull();
  });

  it('missing everything is a foul giving ball in hand', () => {
    const t = rack(createRng(4)); only(t, [5]); put(t, 5, 300, 300);
    const a = simulate(t, Math.PI / 2, 300);
    expect(a.lastFoul).toBe('noHit'); expect(a.turn).toBe(1); expect(a.inHand).toBe(true);
    expect(placeCue(a, 200, 600)).toBe(true);
    expect(placeCue(a, 300, 300)).toBe(false);
  });

  it('potting the 8 early loses, potting it last wins', () => {
    const t = rack(createRng(5)); only(t, [8, 2]); t.groups = ['solids', 'stripes'];
    put(t, 8, 150, 180);
    const aim = aimAt(t, 8);
    expect(targets(t)).toEqual([2]);
    const lose = simulate(t, aim, 900);
    expect(lose.winner).toBe(1);
    const t2 = clone(t); t2.balls.find(b => b.id === 2)!.potted = true;
    expect(targets(t2)).toEqual([8]);
    const win = simulate(t2, aim, 900);
    expect(win.winner).toBe(0);
  });

  it('the AI clears racks against itself and games end', () => {
    let ended = 0, fouls = 0, turns = 0;
    for (let seed = 1; seed <= 4; seed++) {
      const rng = createRng(seed * 31);
      let t = rack(rng);
      t = simulate(t, -Math.PI / 2 + (rng() - 0.5) * 0.02, 1400);
      for (let i = 0; i < 80 && t.winner < 0; i++) {
        const p = plan(t, rng, 1);
        if (p.place) expect(placeCue(t, p.place.x, p.place.y)).toBe(true);
        t = simulate(t, p.angle, p.power);
        turns++; if (t.lastFoul) fouls++;
      }
      if (t.winner >= 0) ended++;
    }
    expect(ended).toBeGreaterThanOrEqual(3);
    expect(fouls / turns).toBeLessThan(0.3);
  }, 60000);

  it('group helpers', () => {
    expect(groupOf(1)).toBe('solids'); expect(groupOf(15)).toBe('stripes'); expect(groupOf(8)).toBeNull();
    const t = rack(); expect(remaining(t, 'solids')).toBe(7); expect(cue(t).y).toBe(HEAD_Y);
  });
});
