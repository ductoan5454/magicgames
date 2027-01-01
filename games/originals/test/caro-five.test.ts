import { describe, expect, it } from 'vitest';
import { createRng } from '@magic-games/game-engine';
import { aiMove, createGame, play, undo, winLineAt, type Level } from '../src/caro-five/logic';

const idx = (r: number, c: number) => r * 15 + c;
/** Plays the listed X moves, letting O answer at the given cells. */
function setup(xs: number[], os: number[], blocked = true) {
  const s = createGame(15, blocked);
  xs.forEach((x, k) => { play(s, x); if (os[k] !== undefined) play(s, os[k]!); });
  return s;
}

describe('Caro Five rules', () => {
  it('five in a row wins in every direction and highlights the line', () => {
    for (const [dr, dc] of [[0, 1], [1, 0], [1, 1], [1, -1]] as const) {
      const xs = [0, 1, 2, 3, 4].map((k) => idx(5 + dr * k, 7 + dc * k));
      const s = setup(xs, [idx(0, 0), idx(0, 2), idx(0, 4), idx(0, 6)]);
      expect(s.winner).toBe(1);
      expect([...s.winLine].sort((a, b) => a - b)).toEqual([...xs].sort((a, b) => a - b));
    }
  });
  it('rejects occupied cells and moves after the game ends', () => {
    const s = createGame();
    expect(play(s, 10)).toBe(true);
    expect(play(s, 10)).toBe(false);
    const w = setup([0, 1, 2, 3, 4].map((c) => idx(3, c + 3)), [idx(9, 0), idx(9, 2), idx(9, 4), idx(9, 6)]);
    expect(play(w, idx(12, 12))).toBe(false);
  });
  it('blocked-ends rule: an exact five closed at both ends does not win; six or an open end does', () => {
    const xs = [3, 4, 5, 6, 7].map((c) => idx(7, c));
    const blockedBoth = setup(xs, [idx(7, 2), idx(7, 8), idx(0, 0), idx(0, 2)]);
    expect(blockedBoth.winner).toBe(0);
    const ruleOff = setup(xs, [idx(7, 2), idx(7, 8), idx(0, 0), idx(0, 2)], false);
    expect(ruleOff.winner).toBe(1);
    const oneEnd = setup(xs, [idx(7, 2), idx(0, 4), idx(0, 0), idx(0, 2)]);
    expect(oneEnd.winner).toBe(1);
    const edge = setup([0, 1, 2, 3, 4].map((c) => idx(7, c)), [idx(7, 5), idx(0, 4), idx(0, 0), idx(0, 2)]);
    expect(edge.winner).toBe(1); // the board edge is not an opponent stone
    expect(winLineAt(createGame(), 0)).toEqual([]);
  });
  it('undo restores the previous position', () => {
    const s = createGame();
    play(s, 100); play(s, 101);
    expect(undo(s)).toBe(true);
    expect(s.cells[101]).toBe(0);
    expect(s.turn).toBe(2);
  });
});

describe('Caro Five computer', () => {
  it('opens in the centre, takes a win and blocks a four at every level', () => {
    expect(aiMove(createGame(), 1)).toBe(idx(7, 7));
    for (const level of [1, 2] as Level[]) {
      // O to move with its own four ready: must win.
      const win = setup([idx(0, 0), idx(0, 2), idx(0, 4), idx(14, 14), idx(14, 10)], [idx(7, 3), idx(7, 4), idx(7, 5), idx(7, 6)]);
      expect(win.turn).toBe(2);
      expect([idx(7, 2), idx(7, 7)]).toContain(aiMove(win, level));
      // X threatens an open four: O must block an end.
      const block = setup([idx(5, 3), idx(5, 4), idx(5, 5), idx(5, 6)], [idx(10, 10), idx(12, 0), idx(0, 12), idx(14, 0)]);
      expect([idx(5, 2), idx(5, 7)]).toContain(aiMove(block, level));
    }
  });
  it('Hard beats Easy most of the time', () => {
    let hardWins = 0;
    for (let g = 0; g < 8; g++) {
      const s = createGame();
      const rng = createRng(1000 + g);
      while (!s.winner) {
        const lvl: Level = (s.turn === 1) === (g % 2 === 0) ? 2 : 0;
        play(s, aiMove(s, lvl, rng));
      }
      const hardPlayer = g % 2 === 0 ? 1 : 2;
      if (s.winner === hardPlayer) hardWins++;
    }
    expect(hardWins).toBeGreaterThanOrEqual(6);
  });
});
