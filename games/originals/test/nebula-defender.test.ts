import { describe, expect, it } from 'vitest';
import { createNebula, hurt, SHIP_Y, step, VIEW_W, waveSize, type Input, type NebulaState } from '../src/nebula-defender/logic';

const idle: Input = { dir: 0, targetX: null };
const run = (s: NebulaState, seconds: number, input = idle) => { for (let i = 0; i < seconds * 60; i++) step(s, 1 / 60, input); };

describe('Nebula Defender logic', () => {
  it('steers with keys and toward a pointer, staying on screen', () => {
    const s = createNebula(1);
    run(s, 2, { dir: 1, targetX: null });
    expect(s.shipX).toBeLessThanOrEqual(VIEW_W);
    expect(s.shipX).toBeGreaterThan(VIEW_W - 30);
    run(s, 2, { dir: 0, targetX: 100 });
    expect(s.shipX).toBeCloseTo(100, 0);
  });

  it('auto-fires and destroys a raider placed in the line of fire', () => {
    const s = createNebula(2);
    s.spawnLeft = 0;
    s.enemies.push({ x: s.shipX, x0: s.shipX, y: 200, vx: 0, vy: 0, hp: 1, kind: 'line', r: 16, t: 0, fire: 99 });
    run(s, 1);
    expect(s.enemies).toHaveLength(0);
    expect(s.score).toBeGreaterThanOrEqual(20);
    expect(s.blasts.length + s.events.filter((e) => e === 'kill').length).toBeGreaterThan(0);
  });

  it('armoured raiders take three hits', () => {
    const s = createNebula(3);
    s.spawnLeft = 0;
    s.enemies.push({ x: s.shipX, x0: s.shipX, y: 150, vx: 0, vy: 0, hp: 3, kind: 'line', r: 22, t: 0, fire: 99 });
    step(s, 1 / 60, idle);
    for (let i = 0; i < 120 && s.enemies[0]?.hp === 3; i++) step(s, 1 / 60, idle);
    expect(s.enemies[0]?.hp).toBe(2);
    run(s, 2);
    expect(s.enemies).toHaveLength(0);
    expect(s.score).toBe(50 + 100); // armoured kill + wave-clear bonus (no other raiders this wave)
  });

  it('a shield absorbs one hit, then hits cost lives until game over', () => {
    const s = createNebula(4);
    s.shieldT = 5; hurt(s);
    expect(s.lives).toBe(3);
    s.invulnT = 0; hurt(s); s.invulnT = 0; hurt(s); s.invulnT = 0; hurt(s);
    expect(s.lives).toBe(0);
    expect(s.over).toBe(true);
    const score = s.score; run(s, 1); expect(s.score).toBe(score); // frozen after game over
  });

  it('enemy shots that reach the ship cost a life once, then grant brief invulnerability', () => {
    const s = createNebula(5);
    s.spawnLeft = 0;
    s.enemyShots.push({ x: s.shipX, y: SHIP_Y - 30, vx: 0, vy: 300 }, { x: s.shipX, y: SHIP_Y - 40, vx: 0, vy: 300 });
    run(s, 0.5);
    expect(s.lives).toBe(2);
  });

  it('spawns the whole wave, then starts the next one with a bonus once it is cleared', () => {
    const s = createNebula(6);
    expect(s.wave).toBe(1);
    let spawned = 0;
    for (let i = 0; i < 60 * 30 && s.wave === 1; i++) {
      const n = s.enemies.length;
      step(s, 1 / 60, idle);
      spawned += Math.max(0, s.enemies.length - n);
      s.enemies.forEach((e) => { e.fire = 99; });
      s.enemyShots = [];
      for (const e of s.enemies) e.y = Math.max(e.y, 760); // push them off screen so they leave
    }
    expect(s.wave).toBe(2);
    expect(spawned).toBeLessThanOrEqual(waveSize(1));
    expect(s.score).toBeGreaterThanOrEqual(100 - waveSize(1) * 10);
  });
});
