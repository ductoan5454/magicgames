import { describe, expect, it } from 'vitest';
import { createRng } from '@magic-games/game-engine';
import { SONGS, WINDOW, chart, freq, newRun, step, tapLane } from '../src/melody-tiles/logic';

describe('melody tiles', () => {
  it('note frequencies', () => {
    expect(freq('A4')).toBeCloseTo(440); expect(freq('C4')).toBeCloseTo(261.63, 1); expect(freq('A3')).toBeCloseTo(220); expect(freq('F#5')).toBeCloseTo(739.99, 1);
  });

  it('every song parses, and consecutive tiles never share a lane', () => {
    for (const s of SONGS) {
      const tiles = chart(s, createRng(1));
      expect(tiles.length).toBeGreaterThan(20);
      for (const t of tiles) expect(freq(t.note)).toBeGreaterThan(100);
      for (let i = 1; i < tiles.length; i++) { expect(tiles[i]!.lane).not.toBe(tiles[i - 1]!.lane); expect(tiles[i]!.beat).toBeGreaterThan(tiles[i - 1]!.beat); }
    }
  });

  it('a perfect player finishes a lap and the encore speeds up', () => {
    const rng = createRng(2), r = newRun(SONGS[0]!, rng);
    const n = r.tiles.length;
    for (let k = 0; k < n; k++) { expect(tapLane(r, r.tiles[r.next]!.lane, rng)).toBe(true); step(r, 0.05); }
    expect(r.laps).toBe(1); expect(r.score).toBe(n); expect(r.tiles.length).toBe(n * 2);
    expect(r.speed).toBeGreaterThan(SONGS[0]!.bpm / 60);
  });

  it('wrong lane or a missed tile ends the run', () => {
    const rng = createRng(3), r = newRun(SONGS[1]!, rng);
    tapLane(r, r.tiles[0]!.lane, rng);
    const wrong = (r.tiles[1]!.lane + 1) % 4;
    expect(tapLane(r, wrong, rng)).toBe(false); expect(r.over).toBe(true);
    const r2 = newRun(SONGS[1]!, rng);
    tapLane(r2, r2.tiles[0]!.lane, rng);
    for (let i = 0; i < 200 && !r2.over; i++) step(r2, 0.05);
    expect(r2.over).toBe(true); expect(r2.pos).toBeGreaterThan(r2.tiles[1]!.beat + WINDOW - 0.1);
  });

  it('the first tap must be on the first tile and starts the clock', () => {
    const rng = createRng(4), r = newRun(SONGS[2]!, rng);
    expect(tapLane(r, (r.tiles[0]!.lane + 1) % 4, rng)).toBe(false); expect(r.started).toBe(false); expect(r.over).toBe(false);
    step(r, 5); expect(r.over).toBe(false);
  });
});
