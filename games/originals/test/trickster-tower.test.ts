import { describe, expect, it } from 'vitest';
import { COLS, ROWS, T, finalScore, loadRoom, step, type Room } from '../src/trickster-tower/logic';
import { LEVELS } from '../src/trickster-tower/levels';

/** One input per 0.1 s (R/L = run, J = jump held), found by a search over the real physics. */
const SOLUTIONS = [
  'R R R R R R R R R RJ R R R R R R R LJ RJ R R R R R R RJ RJ R R R R L L R RJ R R R R',
  'R R R R R R R R R R R R R RJ R R R RJ R R R RJ R R R R R R R RJ R R R',
  'R R R R R R R R R R R R R R R R R R R R R R R R R R R R LJ L RJ RJ RJ . J LJ LJ L L L LJ L L R J LJ LJ L L L LJ L L R J LJ L L L L L L L L L',
  'R R R R R R R R R R R R R R R R R R R R R R R R R R R R R R R R R',
  'R R R R R R R RJ L J R R R R R R R RJ L J R R R R R R R RJ L J R R R R R R R R R',
  'R R R R R R R . R R R R R R . R R R R R RJ L R R RJ R R L RJ R R R RJ R R R R',
  'RJ R R R RJ R R RJ R RJ R RJ RJ RJ R R R RJ RJ RJ R RJ R RJ RJ R LJ LJ LJ L L LJ LJ L R L R LJ LJ LJ L L LJ LJ LJ L L L L L L L L',
  'L L L L L L L L LJ L L L LJ L L L L L L LJ LJ L L L L L L L L LJ L L L R',
  'RJ RJ R R R R RJ RJ RJ R R R RJ R RJ RJ R R R L L R R RJ R R R R R RJ R R R RJ R R R R R',
  'R R R R R RJ R R R RJ RJ R R R R R R R RJ R R R RJ RJ R R R R R RJ R R R R',
  'R R R R R R RJ R R R RJ R R RJ LJ RJ R R R RJ L J R R R R R R R R RJ L LJ L LJ R R R LJ L J LJ L L L LJ LJ LJ L L L LJ L L LJ LJ LJ L L L LJ L L R J LJ L L R',
  'R R RJ RJ R R LJ RJ LJ R R R R R R R R R R R R R R R R R RJ R R R RJ RJ R R R R',
];

function play(s: Room, acts: string[]) {
  for (const a of acts) {
    const inp = { left: a.includes('L'), right: a.includes('R'), jump: a.includes('J') };
    for (let i = 0; i < 12 && !s.dead && !s.won; i++) step(s, inp, 1 / 120);
  }
  return s;
}
const run = (s: Room, sec: number, dir: 'R' | 'L' = 'R') => play(s, Array(Math.round(sec * 10)).fill(dir));

describe('trickster-tower', () => {
  it('every room is well formed', () => {
    for (const lv of LEVELS) {
      expect(lv.rows).toHaveLength(ROWS);
      for (const r of lv.rows) expect(r).toHaveLength(COLS);
      const all = lv.rows.join('');
      expect(all.split('S')).toHaveLength(2);
      expect(all.split('D')).toHaveLength(2);
    }
  });

  it('every room can be cleared', () => {
    expect(SOLUTIONS).toHaveLength(LEVELS.length);
    SOLUTIONS.forEach((sol, i) => {
      const s = play(loadRoom(LEVELS, i), sol.split(' '));
      expect(s.dead, `room ${i + 1}: ${s.cause}`).toBe(false);
      expect(s.won, `room ${i + 1}`).toBe(true);
    });
  });

  it('the obvious way is a trap in the troll rooms', () => {
    // Room 2: running straight over the floor drops you into the pit.
    expect(run(loadRoom(LEVELS, 1), 6).cause).toBe('fall');
    // Room 5: running under the crushers gets you squashed.
    expect(run(loadRoom(LEVELS, 4), 6).cause).toBe('crushed');
    // Room 6: running under the icicles gets you bonked.
    expect(run(loadRoom(LEVELS, 5), 6).cause).toBe('icicle');
    // Room 7: the door on the ground bites.
    expect(run(loadRoom(LEVELS, 6), 8).cause).toBe('mimic');
    // Room 8: controls are reversed, so holding left walks right into the spikes.
    expect(run(loadRoom(LEVELS, 7), 4, 'L').cause).toBe('spike');
  });

  it('the shy door runs away once', () => {
    const s = run(loadRoom(LEVELS, 2), 4);
    expect(s.doorMoved).toBe(true);
    expect(s.won).toBe(false);
    expect(s.door).toEqual({ x: 2 * T, y: 6 * T });
  });

  it('invisible blocks hold you and appear', () => {
    const s = run(loadRoom(LEVELS, 3), 2.5);
    expect(s.dead).toBe(false);
    expect(s.things.some((t) => t.kind === 'secret' && t.state === 'done')).toBe(true);
  });

  it('scores reward clearing rooms and punish deaths', () => {
    expect(finalScore(12, 0, 100)).toBe(5900);
    expect(finalScore(12, 40, 300)).toBeLessThan(finalScore(12, 10, 300));
    expect(finalScore(1, 999, 9999)).toBe(0);
  });
});
