import { describe, expect, it } from 'vitest';
import { H, PLAT_W, REACH, W, createRun, score, step, type Run } from '../src/sky-hopper/logic';

/** Steers toward the next solid platform above the one it last bounced on. */
function bot(r: Run, land: number): number {
  const ok = r.plats.filter((p) => !p.broken && p.kind !== 'crumble' && p.y < land - 5).sort((a, b) => b.y - a.y);
  const bird = r.birds.find((b) => b.y < r.y + 20 && b.y > r.y - 320 && Math.abs(b.x - r.x) < 110);
  if (bird && r.vy < 200) return r.x < bird.x ? -1 : 1;
  const target = ok[0];
  if (!target) return 0;
  let dx = target.x + PLAT_W / 2 - r.x;
  if (Math.abs(dx) > W / 2) dx = -Math.sign(dx) * (W - Math.abs(dx));
  return Math.abs(dx) < 8 ? 0 : Math.sign(dx);
}

describe('sky-hopper', () => {
  it('a steering bot climbs high and platform gaps stay within reach', () => {
    for (const seed of [5, 6, 7, 8, 9]) {
      const r = createRun(seed);
      const ys = new Set<number>();
      let land = r.y;
      for (let i = 0; i < 60 * 120 && !r.over; i++) { step(r, 1 / 60, bot(r, land)); if (r.events.includes('bounce') || r.events.includes('spring')) land = r.y; if (!r.over) r.events = []; for (const p of r.plats) if (p.kind !== 'crumble') ys.add(p.y); }
      const sorted = [...ys].sort((a, b) => b - a);
      for (let i = 1; i < sorted.length; i++) expect(sorted[i - 1]! - sorted[i]!).toBeLessThan(REACH * 0.8);
      expect(score(r), `seed ${seed} ${r.over} ${JSON.stringify(r.events)}`).toBeGreaterThan(500);
    }
    expect(H).toBe(860);
  });
});
