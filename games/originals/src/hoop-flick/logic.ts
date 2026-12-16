import { createRng, type Rng } from '@magic-games/game-engine';

/** Hoop Flick: side-view basketball. Pull back from the ball and let go; the shot follows simple projectile physics. */
export const BALL_R = 22, RIM_R = 5, GRAV = 1400, FLOOR = 770, W = 600;
export const MAX_POWER = 1350, PULL_SCALE = 5.2, MAX_MISSES = 3;

export interface Hoop { x: number; y: number; w: number }
export interface Ball { x: number; y: number; vx: number; vy: number; live: boolean; t: number; touched: boolean; scored: boolean }
export interface Court {
  rng: Rng;
  hoop: Hoop; start: { x: number; y: number };
  ball: Ball;
  score: number; streak: number; best: number; misses: number; shots: number; makes: number;
  over: boolean;
  events: Array<'swish' | 'score' | 'rim' | 'board' | 'miss' | 'bounce' | 'over'>;
}

export const rimPoints = (h: Hoop) => [{ x: h.x - h.w / 2, y: h.y }, { x: h.x + h.w / 2, y: h.y }];
export const board = (h: Hoop) => ({ x: h.x + h.w / 2 + 14, top: h.y - 110, bottom: h.y + 20 });

export function createCourt(seed: number): Court {
  const c: Court = {
    rng: createRng(seed), hoop: { x: 430, y: 330, w: 92 }, start: { x: 120, y: 660 },
    ball: { x: 120, y: 660, vx: 0, vy: 0, live: false, t: 0, touched: false, scored: false },
    score: 0, streak: 0, best: 0, misses: 0, shots: 0, makes: 0, over: false, events: [],
  };
  return c;
}

/** After each make the hoop and the shooting spot move, and the hoop slowly narrows. */
export function relocate(c: Court) {
  const d = Math.min(1, c.makes / 25);
  c.hoop = { x: 360 + c.rng() * 130, y: 250 + c.rng() * (200 + 60 * d), w: 92 - 16 * d };
  c.start = { x: 70 + c.rng() * (120 + 60 * d), y: 560 + c.rng() * 120 };
  resetBall(c);
}

export function resetBall(c: Court) { c.ball = { x: c.start.x, y: c.start.y, vx: 0, vy: 0, live: false, t: 0, touched: false, scored: false }; }

/** The launch velocity for a pull-back of (dx, dy) from the ball. */
export function launchVelocity(dx: number, dy: number): { vx: number; vy: number } {
  let vx = -dx * PULL_SCALE, vy = -dy * PULL_SCALE;
  const p = Math.hypot(vx, vy);
  if (p > MAX_POWER) { vx *= MAX_POWER / p; vy *= MAX_POWER / p; }
  return { vx, vy };
}

export function shoot(c: Court, vx: number, vy: number): boolean {
  if (c.over || c.ball.live) return false;
  Object.assign(c.ball, { vx, vy, live: true, t: 0, touched: false, scored: false });
  c.shots++;
  return true;
}

export function step(c: Court, dt: number): void {
  const b = c.ball;
  if (!b.live || c.over) return;
  b.t += dt;
  const py = b.y;
  b.vy += GRAV * dt;
  b.x += b.vx * dt; b.y += b.vy * dt;
  // Rim.
  for (const p of rimPoints(c.hoop)) {
    const dx = b.x - p.x, dy = b.y - p.y, d = Math.hypot(dx, dy), min = BALL_R + RIM_R;
    if (d < min && d > 0) {
      const nx = dx / d, ny = dy / d;
      b.x = p.x + nx * min; b.y = p.y + ny * min;
      const vn = b.vx * nx + b.vy * ny;
      if (vn < 0) { b.vx -= 1.55 * vn * nx; b.vy -= 1.55 * vn * ny; b.vx *= 0.92; b.vy *= 0.92; }
      if (!b.touched || vn < -120) c.events.push('rim');
      b.touched = true;
    }
  }
  // Backboard.
  const bd = board(c.hoop);
  if (b.vx > 0 && b.x + BALL_R > bd.x && b.x < bd.x && b.y > bd.top && b.y < bd.bottom) { b.x = bd.x - BALL_R; b.vx = -b.vx * 0.55; b.touched = true; c.events.push('board'); }
  // Scoring: the ball's centre drops through the ring between the rim points.
  const [l, r] = rimPoints(c.hoop);
  if (!b.scored && b.vy > 0 && py < c.hoop.y && b.y >= c.hoop.y && b.x > l!.x + RIM_R && b.x < r!.x - RIM_R) {
    b.scored = true; c.makes++;
    const swish = !b.touched;
    c.streak++;
    c.score += (swish ? 3 : 2) * Math.min(5, c.streak);
    c.best = Math.max(c.best, c.streak);
    c.events.push(swish ? 'swish' : 'score');
  }
  if (b.y + BALL_R > FLOOR && b.vy > 0) { b.y = FLOOR - BALL_R; b.vy = -b.vy * 0.5; b.vx *= 0.8; if (Math.abs(b.vy) > 120) c.events.push('bounce'); }
  if (b.x < -60 || b.x > W + 60) b.t = Math.max(b.t, 9);
  // The shot is finished once the ball scores and lands, leaves the screen, or rolls around too long.
  const settled = b.y > FLOOR - BALL_R - 2 && Math.abs(b.vy) < 60;
  if ((b.scored && (settled || b.t > 2.5)) || (!b.scored && (b.t > 4 || (settled && b.t > 0.6))) || b.t >= 9) finish(c);
}

function finish(c: Court) {
  if (c.ball.scored) { relocate(c); return; }
  c.streak = 0; c.misses++; c.events.push('miss');
  if (c.misses >= MAX_MISSES) { c.over = true; c.ball.live = false; c.events.push('over'); return; }
  resetBall(c);
}

/** Simulates a throw without changing the court (used for the aim preview and the tests). */
export function preview(c: Court, vx: number, vy: number, seconds: number, dt = 1 / 60): Array<{ x: number; y: number }> {
  const pts: Array<{ x: number; y: number }> = [];
  let x = c.ball.x, y = c.ball.y, v = vy;
  for (let t = 0; t < seconds; t += dt) { v += GRAV * dt; x += vx * dt; y += v * dt; pts.push({ x, y }); }
  return pts;
}
