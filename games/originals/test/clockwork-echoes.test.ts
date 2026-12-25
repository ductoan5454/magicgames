import { describe, expect, it } from 'vitest';
import { check, fresh, open, parse, solve, tick, won } from '../src/clockwork-echoes/logic';
import { LEVELS } from '../src/clockwork-echoes/rooms';

describe('clockwork-echoes', () => {
  it('has 40 different levels whose stored plan really wins in the stated number of steps', () => {
    expect(new Set(LEVELS.map((l) => l.rows.join())).size).toBe(40);
    LEVELS.forEach((l, i) => { expect(check(l.rows, l.plan), `level ${i + 1}`).toBe(true); expect(l.plan).toHaveLength(l.echoes + 1); expect(l.plan[l.echoes]).toHaveLength(l.par); });
  });
  it('par is the true minimum and every echo is needed (all levels with one echo)', () => {
    LEVELS.forEach((l, i) => { if (l.echoes === 1) { expect(solve(l.rows, 2)?.steps, `level ${i + 1}`).toBe(l.par); expect(solve(l.rows, 1), `level ${i + 1}`).toBeNull(); } });
  });
  it('doors follow plates, crossed doors do the opposite and levers stay pulled', () => {
    const m = parse(['########', '#aSAxLl#', '########']), w = fresh(m, 2), at = (c: string) => m.cell.indexOf(c);
    expect([open(m, w, at('A')), open(m, w, at('x')), open(m, w, at('L'))]).toEqual([false, true, false]);
    expect(tick(m, w, ['L', 'R'])).toEqual([false, true]);
    expect([open(m, w, at('A')), open(m, w, at('x'))]).toEqual([true, false]);
    w.at[1] = at('l') - 1; tick(m, w, ['R', 'R']); expect(w.lever).toBe(true); expect(open(m, w, at('A'))).toBe(false); expect(open(m, w, at('L'))).toBe(true);
  });
  it('one-way tiles cannot be entered against the arrow and the gate needs every crystal', () => {
    const m = parse(['######', '#S>*E#', '######']), w = fresh(m, 1); tick(m, w, ['R']); expect(tick(m, w, ['L'])).toEqual([true]); tick(m, w, ['R']); tick(m, w, ['R']); expect(won(m, w)).toBe(true);
    const v = fresh(m, 1); v.at[0] = m.exit; expect(won(m, v)).toBe(false);
  });
});
