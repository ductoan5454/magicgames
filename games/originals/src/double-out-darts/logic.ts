export const ORDER = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5];
export const R = { bull: 0.037, outer: 0.094, tIn: 0.582, tOut: 0.629, dIn: 0.953, dOut: 1 };
export interface Hit { value: number; mult: number; score: number; label: string }
export interface Dart { x: number; y: number; hit: Hit }
export interface State {
  rem: [number, number]; turn: 0 | 1; darts: Dart[]; turnStart: number; winner: -1 | 0 | 1; legs: [number, number];
  bust: boolean; level: number; last: { x: number; y: number }; history: { p: 0 | 1; total: number; bust: boolean }[];
}
type Rng = () => number;

/** x right, y down, in board-radius units. */
export function scoreAt(x: number, y: number): Hit {
  const r = Math.hypot(x, y);
  if (r <= R.bull) return { value: 25, mult: 2, score: 50, label: 'BULL' };
  if (r <= R.outer) return { value: 25, mult: 1, score: 25, label: '25' };
  if (r > R.dOut) return { value: 0, mult: 0, score: 0, label: 'MISS' };
  let a = Math.atan2(x, -y) * 180 / Math.PI; if (a < 0) a += 360; // 0° = straight up, clockwise
  const value = ORDER[Math.floor(((a + 9) % 360) / 18)]!;
  const mult = r >= R.dIn ? 2 : r >= R.tIn && r <= R.tOut ? 3 : 1;
  return { value, mult, score: value * mult, label: (mult === 3 ? 'T' : mult === 2 ? 'D' : '') + value };
}

/** Centre of a target segment in board units (for aiming). */
export function targetPoint(value: number, mult: number): [number, number] {
  if (value === 25) return [0, 0];
  const k = ORDER.indexOf(value), a = (k * 18) * Math.PI / 180;
  const r = mult === 3 ? (R.tIn + R.tOut) / 2 : mult === 2 ? (R.dIn + R.dOut) / 2 : (R.outer + R.tIn) / 2 + 0.1;
  return [Math.sin(a) * r, -Math.cos(a) * r];
}

export function newMatch(level: number): State {
  return { rem: [501, 501], turn: 0, darts: [], turnStart: 501, winner: -1, legs: [0, 0], bust: false, level, last: { x: 0, y: 0 }, history: [] };
}

/** Throw one dart for the current player at board point (x,y). Handles bust, double-out and turn change. */
export function throwAt(s: State, x: number, y: number): Hit {
  const hit = scoreAt(x, y), p = s.turn;
  if (s.winner >= 0) return hit;
  if (!s.darts.length) { s.turnStart = s.rem[p]; s.bust = false; }
  s.darts.push({ x, y, hit }); s.last = { x, y };
  const left = s.rem[p] - hit.score;
  if (left < 0 || left === 1 || (left === 0 && hit.mult !== 2)) {
    s.rem[p] = s.turnStart; s.bust = true; endTurn(s, true); return hit;
  }
  s.rem[p] = left;
  if (left === 0) { s.winner = p; s.history.push({ p, total: s.turnStart, bust: false }); return hit; }
  if (s.darts.length >= 3) endTurn(s, false);
  return hit;
}

function endTurn(s: State, bust: boolean) {
  const p = s.turn;
  s.history.push({ p, total: bust ? 0 : s.turnStart - s.rem[p], bust });
  s.turn = p === 0 ? 1 : 0;
  s.darts = [];
}

/** What a sensible player aims at with `rem` points left (returns value, mult). */
export function plan(rem: number): [number, number] {
  if (rem === 50) return [25, 2];
  if (rem <= 40 && rem % 2 === 0) return [rem / 2, 2];
  if (rem <= 40) return [1, 1]; // odd: take a single 1 to leave an even double
  if (rem <= 60) return [rem - 40 <= 20 ? rem - 40 : rem - 32, 1];
  if (rem <= 100 && rem - 60 <= 40 && (rem - 60) % 2 === 0) return [20, 3];
  if (rem <= 100) return [19, 3];
  return [20, 3];
}

export const SPREAD = [0.2, 0.11, 0.06];
/** Computer throw with Gaussian scatter that depends on level. */
export function cpuThrow(s: State, rng: Rng): Hit {
  const [v, m] = plan(s.rem[s.turn]);
  const [tx, ty] = targetPoint(v, m), sd = SPREAD[s.level]!;
  const g = () => { let u = 0; for (let i = 0; i < 6; i++) u += rng(); return (u - 3) / Math.sqrt(0.5); };
  return throwAt(s, tx + g() * sd, ty + g() * sd);
}
