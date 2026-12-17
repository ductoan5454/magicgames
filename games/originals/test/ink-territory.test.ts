import { describe, expect, it } from 'vitest';
import { N, advance, createWorld, share, step, steer, type Dir, type World } from '../src/ink-territory/logic';

function solo(): World {
  const w = createWorld(1, 0);
  return w;
}
const walk = (w: World, dirs: Dir[]) => { const p = w.players[0]!; for (const d of dirs) { steer(p, d); advance(w, p); if (!p.alive) break; } };
const rep = (d: Dir, n: number) => Array(n).fill(d) as Dir[];

describe('ink-territory', () => {
  it('a loop out of home fills the enclosed area', () => {
    const w = solo(); const before = share(w, 0);
    // Start at the centre of a 5x5 home: go up out of it, right, down and back in.
    walk(w, [...rep(0, 6), ...rep(1, 6), ...rep(2, 6), ...rep(3, 4)]);
    expect(w.players[0]!.alive).toBe(true);
    expect(w.players[0]!.trail.length).toBe(0);
    expect(share(w, 0) * N * N).toBeGreaterThanOrEqual(before * N * N + 6 * 5);
  });

  it('crossing your own trail or leaving the map knocks you out', () => {
    // Up, right, down, then left back across the trail.
    const w2 = solo();
    walk(w2, [...rep(0, 6), 1, 1, 2, 2, 3, 3, 3]);
    expect(w2.players[0]!.alive).toBe(false);
    expect(w2.over).toBe(true);
    const w3 = solo();
    walk(w3, rep(3, N));
    expect(w3.players[0]!.alive).toBe(false);
  });

  it('cutting a rival trail knocks the rival out and counts a kill', () => {
    const w = createWorld(2, 1);
    const me = w.players[0]!, bot = w.players[1]!;
    // Put the bot's trail straight across my path.
    for (let x = me.x - 3; x <= me.x + 3; x++) { const i = (me.y - 5) * N + x; w.trail[i] = bot.id + 1; bot.trail.push(i); }
    walk(w, rep(0, 5));
    expect(bot.alive).toBe(false);
    expect(me.kills).toBe(1);
    expect(me.alive).toBe(true);
  });

  it('bots play on their own for two minutes without errors and claim land', () => {
    const w = createWorld(7, 6);
    w.players[0]!.speed = 0; // the player stands still at home
    for (let i = 0; i < 60 * 120; i++) { step(w, 1 / 60); w.events = []; }
    const total = w.players.slice(1).reduce((s, p) => s + share(w, p.id), 0);
    expect(total).toBeGreaterThan(0.05);
    expect(w.players.slice(1).some((p) => p.alive)).toBe(true);
  }, 30_000);
});
