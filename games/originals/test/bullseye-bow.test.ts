import { describe, expect, it } from 'vitest';
import { createRng } from '@magic-games/game-engine';
import { ARROWS, WIND_K, aim, newRound, pointsAt, release, startDraw, step, sway } from '../src/bullseye-bow/logic';

describe('bullseye bow', () => {
  it('scores rings from 10 in the centre to 1 at the edge', () => {
    expect(pointsAt(0, 0)).toEqual({ pts: 10, x10: true });
    expect(pointsAt(0.07, 0).pts).toBe(10); expect(pointsAt(0.07, 0).x10).toBe(false);
    expect(pointsAt(0.55, 0).pts).toBe(5); expect(pointsAt(0.95, 0).pts).toBe(1); expect(pointsAt(1.2, 0).pts).toBe(0);
  });
  it('holding steady reduces sway, holding too long increases it', () => {
    const s = newRound(3, createRng(1)); startDraw(s);
    const amp = () => { let m = 0; for (let i = 0; i < 60; i++) { step(s, 1 / 60); m = Math.max(m, Math.hypot(...sway(s))); } return m; };
    s.drawT = 0; const a0 = amp(); s.drawT = 1.5; const a1 = amp(); s.drawT = 6; const a2 = amp();
    expect(a1).toBeLessThan(a0); expect(a2).toBeGreaterThan(a1);
  });
  it('aiming into the wind compensates the drift', () => {
    const s = newRound(6, createRng(2)); s.wind = 8;
    const drift = s.wind * WIND_K * (s.dist / 30);
    startDraw(s); s.drawT = 1.5; s.time = 0; aim(s, -drift, -s.dist / 2000);
    const shot = release(s)!;
    expect(shot.pts).toBeGreaterThanOrEqual(8);
  });
  it('a round needs the qualifying score after five arrows', () => {
    const s = newRound(0, createRng(3));
    for (let i = 0; i < ARROWS; i++) { startDraw(s); aim(s, 3, 0); release(s); aim(s, -3, 0); }
    expect(s.roundDone).toBe(true); expect(s.over).toBe(true);
    const t = newRound(0, createRng(3)); t.wind = 0;
    for (let i = 0; i < ARROWS; i++) { startDraw(t); t.drawT = 1.5; release(t); }
    expect(t.over).toBe(false); expect(t.total).toBeGreaterThanOrEqual(t.need);
  });
});
