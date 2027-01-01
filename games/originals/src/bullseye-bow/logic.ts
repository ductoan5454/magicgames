export const ARROWS = 5, WIND_K = 0.012;
export interface Shot { x: number; y: number; pts: number; x10: boolean }
export interface State {
  round: number; dist: number; wind: number; need: number; arrows: Shot[]; total: number;
  aimX: number; aimY: number; drawing: boolean; drawT: number; time: number; over: boolean; roundDone: boolean;
}
type Rng = () => number;

export function newRound(round: number, rng: Rng, total = 0): State {
  const dist = Math.min(90, 18 + round * 8);
  const wind = Math.round((rng() * 2 - 1) * Math.min(12, 1 + round * 1.6) * 10) / 10;
  return { round, dist, wind, need: Math.min(44, 30 + round * 2), arrows: [], total, aimX: 0, aimY: 0, drawing: false, drawT: 0, time: rng() * 10, over: false, roundDone: false };
}

export function pointsAt(x: number, y: number): { pts: number; x10: boolean } {
  const r = Math.hypot(x, y);
  if (r > 1) return { pts: 0, x10: false };
  return { pts: Math.min(10, 10 - Math.floor(r / 0.1)), x10: r < 0.05 };
}

/** Sway of the bow in target units: calmer after holding a moment, shakier after holding too long. */
export function sway(s: State): [number, number] {
  const hold = s.drawing ? s.drawT : 0;
  const steady = hold < 1.2 ? 1 - hold * 0.55 : hold < 3 ? 0.34 : 0.34 + (hold - 3) * 0.5;
  const amp = steady * (0.1 + s.dist / 500);
  const t = s.time;
  return [amp * (Math.sin(t * 1.3) * 0.7 + Math.sin(t * 3.1 + 1) * 0.3), amp * (Math.cos(t * 1.7) * 0.7 + Math.sin(t * 2.3) * 0.3)];
}

export function step(s: State, dt: number) { s.time += dt; if (s.drawing) s.drawT += dt; }

export function startDraw(s: State) { if (s.over || s.roundDone) return; s.drawing = true; s.drawT = 0; }
export function aim(s: State, dx: number, dy: number) { s.aimX = Math.max(-1.6, Math.min(1.6, s.aimX + dx)); s.aimY = Math.max(-1.6, Math.min(1.6, s.aimY + dy)); }

/** Release the arrow. Wind pushes it sideways in proportion to distance. */
export function release(s: State): Shot | null {
  if (!s.drawing || s.over || s.roundDone) return null;
  s.drawing = false;
  const [sx, sy] = s.drawT < 0.25 ? [sway(s)[0] * 3, sway(s)[1] * 3] : sway(s);
  const x = s.aimX + sx + s.wind * WIND_K * (s.dist / 30), y = s.aimY + sy + s.dist / 2000;
  const { pts, x10 } = pointsAt(x, y);
  const shot: Shot = { x, y, pts, x10 };
  s.arrows.push(shot); s.total += pts;
  if (s.arrows.length >= ARROWS) { s.roundDone = true; if (roundScore(s) < s.need) s.over = true; }
  return shot;
}

export const roundScore = (s: State) => s.arrows.reduce((a, b) => a + b.pts, 0);
