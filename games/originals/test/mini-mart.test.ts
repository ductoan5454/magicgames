import { describe, expect, it } from 'vitest';
import { createRng } from '@magic-games/game-engine';
import { BIN, CASH, DESK, SHELF_MAX, SHELF_Z, SOURCE_Z, bagSize, newState, open, progress, slotX, solids, step, toSave, type State } from '../src/mini-mart/logic';

/** Next step of the shortest walk to the goal on a half-unit grid (breadth-first search from the goal). */
function toward(s: State, goal: { x: number; z: number }): { x: number; z: number } {
  const p = s.player;
  if (Math.hypot(goal.x - p.x, goal.z - p.z) < 0.8) return goal;
  const N = 50, id = (x: number, z: number) => Math.round((z + 9) * 2) * N + Math.round((x + 12) * 2), boxes = solids(s);
  const free = (k: number) => { const x = (k % N) / 2 - 12, z = Math.floor(k / N) / 2 - 9; return x <= 12 && z <= 9 && !boxes.some(([bx, bz, w, d]) => Math.abs(x - bx) < w + 0.44 && Math.abs(z - bz) < d + 0.44); };
  const from = new Map<number, number>([[id(goal.x, goal.z), -1]]), q = [id(goal.x, goal.z)], end = id(p.x, p.z);
  for (let i = 0; i < q.length && !from.has(end); i++) for (const n of [1, -1, N, -N]) { const k = q[i]! + n; if (k >= 0 && Math.abs(k % N - q[i]! % N) < 2 && !from.has(k) && (k === end || free(k))) { from.set(k, q[i]!); q.push(k); } }
  const n = from.get(end) ?? -1;
  return n < 0 ? goal : { x: (n % N) / 2 - 12, z: Math.floor(n / N) / 2 - 9 };
}
/** A simple shopkeeper: buy what is affordable, collect money, serve the queue, restock the emptiest shelf. */
function play(s: State, seconds: number, stop: () => boolean = () => false): number {
  const rng = createRng(5), dt = 1 / 30; let t = 0, via: { x: number; z: number };
  for (; t < seconds && !stop(); t += dt) {
    const p = s.player, pad = s.pads.filter((q) => q.cost - q.paid <= s.money).sort((a, b) => a.cost - b.cost)[0];
    let goal: { x: number; z: number };
    if (pad) goal = pad; else if (s.pile >= Math.min(60, 8 + s.earned * 0.1)) goal = CASH;
    else if (!s.done.has('cashier') && s.customers.some((c) => c.state === 'queue')) goal = { x: DESK.x - 1, z: DESK.z + 1.4 };
    else {
      const full = p.bag.length >= bagSize(s) || (p.bag.length > 0 && p.t < -0.7), k = p.bag.length && full ? p.bag[p.bag.length - 1]! : open(s).slice().sort((a, b) => s.shelf[a] - s.shelf[b])[0]!;
      goal = p.bag.length && full ? s.shelf[k] >= SHELF_MAX ? BIN : { x: slotX(k), z: SHELF_Z - 1.2 } : { x: slotX(k), z: SOURCE_Z + 1 };
    }
    via = toward(s, goal);
    const dx = via.x - p.x, dz = via.z - p.z, l = Math.hypot(dx, dz);
    step(s, l > 0.15 ? { x: dx / l, z: dz / l } : { x: 0, z: 0 }, rng, dt); s.events = [];
    for (const [x, z, w, d] of solids(s)) expect(Math.abs(p.x - x) < w - 0.01 && Math.abs(p.z - z) < d - 0.01).toBe(false);
  }
  return t;
}
describe('mini mart', () => {
  it('the shop can be fully unlocked by simple play in a sensible time', () => {
    const s = newState(), first = play(s, 120, () => s.done.has('corn'));
    expect(first).toBeLessThan(75);
    const all = play(s, 3600, () => progress(s) === 1);
    expect(progress(s)).toBe(1); expect(all).toBeGreaterThan(240); expect(all).toBeLessThan(1800);
    expect(s.helpers.length).toBe(2); expect(s.served).toBeGreaterThan(80);
  }, 30000);
  it('saves and restores the shop, including money left on the counter', () => {
    const s = newState(); play(s, 200); s.pile = 7;
    const r = newState(JSON.parse(JSON.stringify(toSave(s))));
    expect(r.money).toBe(s.money + 7); expect([...r.done].sort()).toEqual([...s.done].sort());
  });
  it('shelves never overflow and stock never goes negative', () => {
    const s = newState(); play(s, 300);
    for (const p of open(s)) { expect(s.shelf[p]).toBeGreaterThanOrEqual(0); expect(s.shelf[p]).toBeLessThanOrEqual(SHELF_MAX); expect(s.source[p].n).toBeGreaterThanOrEqual(0); }
  });
});
