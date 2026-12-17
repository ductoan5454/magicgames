import { describe, expect, it } from 'vitest';
import { createRng } from '@magic-games/game-engine';
import { GRAV, GROUND, JUMP, PX, SIZE, SPEED, U, newRun, press, step, unpress, type State } from '../src/pulse-cube/logic';

const run = (s: State, sec: number) => { for (let i = 0; i < sec * 60 && !s.dead && !s.won; i++) step(s, 1 / 60); };

/** Bot: for a run of spikes, jump so the apex is over the middle; for blocks, jump a little before the wall. */
function bot(s: State, early: number) {
  const air = (2 * JUMP / GRAV) * SPEED;
  for (let i = 0; i < 60 * 300 && !s.dead && !s.won; i++) {
    const px = s.x + PX;
    if (s.onGround) {
      const next = s.obs.filter((o) => o.kind !== 'pad' && o.x + o.w > px && (o.kind === 'spike' ? o.y + o.h > s.y + SIZE - 4 && o.y < s.y + SIZE : o.y < s.y + SIZE - 4)).sort((a, b) => a.x - b.x)[0];
      if (next) {
        let jumpAt: number;
        if (next.kind === 'spike') {
          let end = next.x + next.w;
          for (const o of s.obs) if (o.kind === 'spike' && o.y === next.y && o.x === end) end += o.w;
          jumpAt = (next.x + end) / 2 - air / 2 - SIZE / 2;
        } else jumpAt = next.x - SIZE - early;
        if (px >= jumpAt && px < next.x) { press(s); unpress(s); }
      }
    }
    step(s, 1 / 60);
  }
  return s.won;
}

describe('pulse cube', () => {
  it('does not move before the first press, then runs along the ground', () => {
    const s = newRun(0, createRng(1)); run(s, 1); expect(s.x).toBe(0);
    press(s); unpress(s); run(s, 1);
    expect(s.x).toBeCloseTo(SPEED, -1); expect(s.y).toBe(GROUND - SIZE);
  });
  it('hitting a spike ends the attempt', () => {
    const s = newRun(0, createRng(1)); press(s); unpress(s); run(s, 30);
    expect(s.dead).toBe(true);
  });
  it('jumping clears a single spike', () => {
    const s = newRun(0, createRng(1));
    s.obs = [{ kind: 'spike', x: 10 * U, y: GROUND - U * 0.8, w: U, h: U * 0.8 }]; s.length = 20 * U;
    press(s); unpress(s);
    for (let i = 0; i < 600 && !s.won && !s.dead; i++) { if (s.x + PX + SIZE > 10 * U - 90 && s.onGround && s.x < 10 * U) { press(s); unpress(s); } step(s, 1 / 60); }
    expect(s.won).toBe(true);
  });
  it('generated levels can be beaten by a simple jumping bot', () => {
    for (let lv = 0; lv < 6; lv++) {
      let ok = false;
      for (const lead of [20, 40, 60, 80]) { const s = newRun(lv, createRng(lv * 31 + 5)); press(s); unpress(s); if (bot(s, lead)) { ok = true; break; } }
      expect(ok, `level ${lv}`).toBe(true);
    }
  });
});
