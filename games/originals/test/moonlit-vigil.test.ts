import { describe, expect, it } from 'vitest';
import { DAWN, MAX_LV, choose, createRun, rollChoices, score, spawn, step, xpNeed, type Run, type UpgradeId } from '../src/moonlit-vigil/logic';

const PREF: UpgradeId[] = ['orbs', 'nova', 'heart', 'mend', 'bolt', 'might', 'boots', 'focus', 'thorns', 'magnet'];

/** Steers away from nearby creatures (weighted by closeness) while drifting in a wide circle. */
function steer(r: Run): [number, number] {
  let fx = 0, fy = 0;
  for (const e of r.enemies) {
    const dx = r.x - e.x, dy = r.y - e.y, d2 = dx * dx + dy * dy;
    if (d2 < 220 * 220) { const w = 1 / Math.max(400, d2); fx += dx * w * (e.kind === 'elite' ? 4 : 1); fy += dy * w * (e.kind === 'elite' ? 4 : 1); }
  }
  const a = r.t * 0.35; fx += Math.cos(a) * 0.002; fy += Math.sin(a) * 0.002;
  // Go for the closest spark when nothing is too close.
  let g = null as null | { x: number; y: number }, gd = 300 * 300;
  for (const s of r.gems) { const d = (s.x - r.x) ** 2 + (s.y - r.y) ** 2; if (d < gd) { gd = d; g = s; } }
  if (g) { const d = Math.sqrt(gd) || 1; fx += ((g.x - r.x) / d) * 0.006; fy += ((g.y - r.y) / d) * 0.006; }
  const l = Math.hypot(fx, fy) || 1;
  return [fx / l, fy / l];
}

function play(seed: number, seconds: number) {
  const r = createRun(seed);
  for (let i = 0; i < seconds * 60 && !r.over; i++) {
    if (r.choices) { choose(r, [...r.choices].sort((a, b) => PREF.indexOf(a) - PREF.indexOf(b))[0]!); continue; }
    const [mx, my] = steer(r); step(r, 1 / 60, mx, my); r.events = [];
  }
  return r;
}

describe('moonlit-vigil', () => {
  it('xp curve grows and choices are distinct and not maxed', () => {
    expect(xpNeed(2)).toBeGreaterThan(xpNeed(1));
    const r = createRun(5);
    r.up.orbs = MAX_LV.orbs;
    for (let i = 0; i < 50; i++) { const c = rollChoices(r); expect(new Set(c).size).toBe(c.length); expect(c).not.toContain('orbs'); }
  });

  it('standing still in a crowd is deadly', () => {
    const r = createRun(1);
    for (let i = 0; i < 40; i++) spawn(r, 'slime', (i / 40) * Math.PI * 2);
    for (const e of r.enemies) { e.x = r.x + (e.x - r.x) * 0.05; e.y = r.y + (e.y - r.y) * 0.05; }
    for (let i = 0; i < 60 * 30 && !r.over; i++) { if (r.choices) choose(r, r.choices[0]!); step(r, 1 / 60, 0, 0); }
    expect(r.over).toBe(true);
    expect(r.won).toBe(false);
  });

  it('a simple kiting player levels up, kills plenty and reaches dawn', () => {
    for (const seed of [3, 11]) {
      const r = play(seed, DAWN + 5);
      expect(r.kills).toBeGreaterThan(400);
      expect(r.level).toBeGreaterThan(10);
      expect(r.won).toBe(true);
      expect(score(r)).toBeGreaterThan(1000);
      expect(Number.isFinite(r.x + r.y + r.hp)).toBe(true);
    }
  }, 60_000);
});
