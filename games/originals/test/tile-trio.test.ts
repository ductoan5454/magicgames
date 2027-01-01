import { describe, expect, it } from 'vitest';
import { TRAY, generate, hint, isFree, onBoard, pick, undo } from '../src/tile-trio/logic';

describe('tile-trio', () => {
  it('every face appears in threes', () => {
    for (let n = 1; n <= 15; n++) {
      const l = generate(n);
      const count = new Map<number, number>();
      for (const t of l.tiles) count.set(t.face, (count.get(t.face) ?? 0) + 1);
      for (const c of count.values()) expect(c % 3).toBe(0);
    }
  });

  it('the dealt winning order clears every level without filling the tray', () => {
    for (let n = 1; n <= 15; n++) {
      const l = generate(n);
      for (const id of l.solution) {
        const t = l.tiles.find((x) => x.id === id)!;
        expect(isFree(l, t), `level ${n}`).toBe(true);
        pick(l, id);
        expect(l.tray.length).toBeLessThan(3);
      }
      expect(l.won).toBe(true);
    }
  });

  it('covered tiles cannot be picked', () => {
    const l = generate(6);
    const covered = l.tiles.find((t) => !isFree(l, t))!;
    expect(pick(l, covered.id)).toBe('none');
  });

  it('a careless player can fill the tray and lose; undo puts a tile back', () => {
    let lost = 0;
    for (let n = 5; n <= 12; n++) {
      const l = generate(n);
      // Always take the free tile whose face is rarest in the tray.
      while (!l.over) { const f = onBoard(l).filter((t) => isFree(l, t)); const t = f.sort((a, b) => l.tray.filter((x) => x.face === a.face).length - l.tray.filter((x) => x.face === b.face).length)[0]!; pick(l, t.id); }
      if (!l.won) { lost++; expect(l.tray.length).toBe(TRAY); }
    }
    expect(lost).toBeGreaterThan(0);
    const l = generate(3);
    const t = hint(l)!; pick(l, t.id);
    expect(l.tray).toHaveLength(1);
    expect(undo(l)).toBe(true);
    expect(l.tray).toHaveLength(0);
    expect(isFree(l, t)).toBe(true);
  });

  it('the hint helper finishes most levels', () => {
    let won = 0;
    for (let n = 1; n <= 12; n++) { const l = generate(n); while (!l.over) pick(l, hint(l)!.id); if (l.won) won++; }
    expect(won).toBeGreaterThanOrEqual(8);
  });
});
