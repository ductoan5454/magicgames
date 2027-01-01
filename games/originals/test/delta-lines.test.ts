import { describe, expect, it } from 'vitest';
import { play } from '../src/delta-lines/bot';
import { MAPS, addBoat, addRoute, chart, dropRoute, newGame, room, setStops, speedAt, tide, update, type State } from '../src/delta-lines/logic';

const trio = (): State => { const s = newGame(0, 3); s.nextDock = 1e9; s.docks.forEach((d, i) => { d.x = 100 + i * 150; d.y = 300; d.next = 1e9; }); return s; };
const run = (s: State, sec: number) => { for (let i = 0; i < sec * 20; i++) update(s, 0.05); };
describe('delta-lines', () => {
  it('travellers change boats to reach a place no single route serves', () => {
    const s = trio(), [a, b, c] = s.docks.map((d) => d.id) as [number, number, number]; addRoute(s, a, b); addRoute(s, b, c); expect(s.reach[2]![a]).toBe(2); s.docks[0]!.line.push(2); run(s, 25); expect(s.score).toBe(1); expect(s.docks.every((d) => !d.line.length)).toBe(true);
  });
  it('nobody boards a route that does not help', () => { const s = trio(), [a, b] = s.docks.map((d) => d.id) as [number, number]; addRoute(s, a, b); s.docks[0]!.line.push(2); run(s, 12); expect(s.docks[0]!.line).toEqual([2]); });
  it('boats and travellers are never lost when routes are redrawn or removed', () => {
    const s = trio(), [a, b, c] = s.docks.map((d) => d.id) as [number, number, number], r = addRoute(s, a, b)!; addBoat(s, r); s.docks[0]!.line.push(1, 1, 2, 2); setStops(s, r, [a, b, c], true); run(s, 1.5); setStops(s, r, [b, c], false); run(s, 3); const aboard = r.boats.reduce((n, q) => n + q.load.length, 0), ashore = s.docks.reduce((n, d) => n + d.line.length, 0); expect(aboard + ashore + s.score).toBe(4); dropRoute(s, r); expect(s.spare).toBe(3); expect(s.docks.reduce((n, d) => n + d.line.length, 0) + s.score).toBe(4); chart(s);
  });
  it('the current helps downstream and sandbanks slow boats only at low water', () => {
    const s = trio(), q = MAPS[0]!.banks[0]!; expect(speedAt(s, 10, 10, 0, 1)).toBeGreaterThan(speedAt(s, 10, 10, 0, -1) * 1.5); expect(speedAt(s, q.x, q.y, 1, 0)).toBe(speedAt(s, 10, 10, 1, 0)); s.t = 24; expect(tide(s.t)).toBeLessThan(0.01); expect(speedAt(s, q.x, q.y, 1, 0)).toBeLessThan(speedAt(s, 10, 10, 1, 0) * 0.5); s.pilot = true; expect(speedAt(s, q.x, q.y, 1, 0)).toBe(speedAt(s, 10, 10, 1, 0));
  });
  it('a game always ends, and a plain player opens the next river most of the time', () => {
    for (const m of [0, 1, 2]) { const l: number[] = []; for (let i = 0; i < 12; i++) { const s = newGame(m, i * 31 + 2); play(s, 1800); expect(s.over).toBe(true); expect(s.docks.some((d) => d.line.length > room(d))).toBe(true); l.push(s.score); } l.sort((x, y) => x - y); expect(l[6]).toBeGreaterThan(MAPS[m]!.goal); }
  }, 30000);
});
