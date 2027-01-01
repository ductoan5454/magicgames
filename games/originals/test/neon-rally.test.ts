import { describe, expect, it } from 'vitest';
import { LAPS, TRACKS, aiInput, buildTrack, locate, newRace, place, ranking, step } from '../src/neon-rally/logic';

describe('neon rally', () => {
  it('tracks are closed loops that do not cross themselves too closely', () => {
    for (const d of TRACKS) {
      const tr = buildTrack(d);
      expect(tr.len).toBeGreaterThan(5000);
      // Points far apart along the track must be at least a road width apart in space.
      for (let i = 0; i < tr.pts.length; i += 3) for (let j = i + 20; j < tr.pts.length; j += 3) {
        const along = Math.min(Math.abs(tr.cum[i]! - tr.cum[j]!), tr.len - Math.abs(tr.cum[i]! - tr.cum[j]!));
        if (along < tr.width * 3) continue;
        const a = tr.pts[i]!, b = tr.pts[j]!;
        expect(Math.hypot(a.x - b.x, a.y - b.y), `${d.name} ${i} ${j}`).toBeGreaterThan(tr.width * 1.25);
      }
    }
  });

  it('locate finds the centre line', () => {
    const tr = buildTrack(TRACKS[0]!);
    const p = tr.pts[10]!;
    const l = locate(tr, { x: p.x + 5, y: p.y });
    expect(l.off).toBeLessThan(6); expect(Math.abs(l.i - 10)).toBeLessThanOrEqual(1);
  });

  it('AI cars finish every track without getting stuck, the start counts no lap', () => {
    for (let t = 0; t < TRACKS.length; t++) {
      const r = newRace(t, 0.8);
      for (const c of r.cars) expect(c.laps).toBe(0);
      r.cars[0]!.ai = true; // let the AI drive the player car too
      for (let i = 0; i < 60 * 400 && !r.over; i++) step(r, 1 / 60, 0);
      expect(r.cars[0]!.finished).toBeGreaterThan(0);
      for (const c of r.cars) expect(c.laps, `${TRACKS[t]!.name} car ${c.id}`).toBeGreaterThanOrEqual(LAPS - 1);
      const lapTime = r.cars[0]!.finished / LAPS;
      expect(lapTime).toBeGreaterThan(10); expect(lapTime).toBeLessThan(60);
      expect(ranking(r)[0]!.finished).toBeLessThanOrEqual(r.cars[0]!.finished);
    }
  });

  it('a player who never steers ends up last', () => {
    const r = newRace(0, 0.5);
    for (let i = 0; i < 60 * 120; i++) step(r, 1 / 60, 0);
    expect(place(r)).toBe(4);
    expect(r.cars[0]!.laps).toBeLessThan(1);
  });

  it('countdown holds the cars', () => {
    const r = newRace(1, 0.5), x = r.cars[1]!.x;
    step(r, 1, 0); expect(r.cars[1]!.x).toBe(x);
    expect(aiInput(r, r.cars[1]!).throttle).toBe(1);
  });
});
