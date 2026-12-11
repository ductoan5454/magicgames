import { createRng } from '@magic-games/game-engine';

export const W = 480, H = 640;
export const PADDLE_Y = H - 48, PADDLE_H = 12, BALL_R = 7;
export const COLS = 10, BRICK_H = 20, BRICK_TOP = 80, BRICK_GAP = 4;
export const BRICK_W = (W - 20 - BRICK_GAP * (COLS - 1)) / COLS;

export interface Brick { x: number; y: number; w: number; h: number; hp: number; maxHp: number }
export interface Ball { x: number; y: number; vx: number; vy: number; stuck: boolean }
export interface BreakerState { level: number; paddleX: number; paddleW: number; ball: Ball; bricks: Brick[]; lives: number; score: number; status: 'ready' | 'playing' | 'levelClear' | 'over' }
export type BreakerEvent = 'wall' | 'paddle' | 'hit' | 'break' | 'lifeLost' | 'levelClear' | 'gameOver';

/** Procedural level layouts: symmetric patterns from a seeded generator; tougher bricks deeper in. */
export function buildLevel(level: number): Brick[] {
  const rng = createRng(level * 7919);
  const rows = Math.min(4 + level, 9);
  const bricks: Brick[] = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < Math.ceil(COLS / 2); c++) {
      if (rng() < 0.18 + Math.min(level, 6) * 0.02 && r > 0) continue; // holes
      const hp = 1 + (rng() < Math.min(0.15 * level, 0.6) ? 1 : 0) + (r < 2 && level > 2 ? 1 : 0);
      for (const cc of new Set([c, COLS - 1 - c])) {
        bricks.push({ x: 10 + cc * (BRICK_W + BRICK_GAP), y: BRICK_TOP + r * (BRICK_H + BRICK_GAP), w: BRICK_W, h: BRICK_H, hp, maxHp: hp });
      }
    }
  }
  return bricks;
}

export function createBreaker(level = 1, score = 0, lives = 3): BreakerState {
  const s: BreakerState = { level, paddleX: W / 2, paddleW: 90, ball: { x: W / 2, y: PADDLE_Y - BALL_R - 1, vx: 0, vy: 0, stuck: true }, bricks: buildLevel(level), lives, score, status: 'ready' };
  return s;
}

export function ballSpeed(s: BreakerState): number { return 360 + (s.level - 1) * 30; }

export function launch(s: BreakerState): void {
  if (!s.ball.stuck || s.status === 'over') return;
  const sp = ballSpeed(s);
  s.ball.stuck = false;
  s.ball.vx = sp * 0.35;
  s.ball.vy = -Math.sqrt(sp * sp - s.ball.vx * s.ball.vx);
  s.status = 'playing';
}

export function setPaddle(s: BreakerState, x: number): void {
  s.paddleX = Math.max(s.paddleW / 2, Math.min(W - s.paddleW / 2, x));
  if (s.ball.stuck) s.ball.x = s.paddleX;
}

export function update(s: BreakerState, dt: number): BreakerEvent[] {
  const ev: BreakerEvent[] = [];
  if (s.ball.stuck || s.status !== 'playing') return ev;
  // sub-step to avoid tunnelling
  const steps = Math.ceil((Math.hypot(s.ball.vx, s.ball.vy) * dt) / (BALL_R * 0.8));
  const h = dt / steps;
  for (let k = 0; k < steps; k++) {
    const b = s.ball;
    b.x += b.vx * h; b.y += b.vy * h;
    if (b.x < BALL_R) { b.x = BALL_R; b.vx = Math.abs(b.vx); ev.push('wall'); }
    if (b.x > W - BALL_R) { b.x = W - BALL_R; b.vx = -Math.abs(b.vx); ev.push('wall'); }
    if (b.y < BALL_R) { b.y = BALL_R; b.vy = Math.abs(b.vy); ev.push('wall'); }
    // paddle
    if (b.vy > 0 && b.y + BALL_R >= PADDLE_Y && b.y + BALL_R <= PADDLE_Y + PADDLE_H + 8 && Math.abs(b.x - s.paddleX) <= s.paddleW / 2 + BALL_R) {
      const off = (b.x - s.paddleX) / (s.paddleW / 2); // -1..1
      const ang = Math.max(-1, Math.min(1, off)) * (Math.PI / 3); // up to 60° from vertical
      const sp = ballSpeed(s);
      b.vx = sp * Math.sin(ang); b.vy = -sp * Math.cos(ang);
      b.y = PADDLE_Y - BALL_R;
      ev.push('paddle');
    }
    // bricks
    for (const br of s.bricks) {
      if (br.hp <= 0) continue;
      const cx = Math.max(br.x, Math.min(b.x, br.x + br.w)), cy = Math.max(br.y, Math.min(b.y, br.y + br.h));
      if ((b.x - cx) ** 2 + (b.y - cy) ** 2 > BALL_R * BALL_R) continue;
      const overlapX = Math.min(b.x + BALL_R - br.x, br.x + br.w - (b.x - BALL_R));
      const overlapY = Math.min(b.y + BALL_R - br.y, br.y + br.h - (b.y - BALL_R));
      if (overlapX < overlapY) b.vx = b.x < br.x + br.w / 2 ? -Math.abs(b.vx) : Math.abs(b.vx);
      else b.vy = b.y < br.y + br.h / 2 ? -Math.abs(b.vy) : Math.abs(b.vy);
      br.hp--;
      s.score += br.hp <= 0 ? 10 * br.maxHp : 2;
      ev.push(br.hp <= 0 ? 'break' : 'hit');
      break;
    }
    if (s.bricks.every((br) => br.hp <= 0)) { s.status = 'levelClear'; s.score += 100 * s.level; ev.push('levelClear'); return ev; }
    if (b.y > H + BALL_R) {
      s.lives--;
      ev.push('lifeLost');
      if (s.lives <= 0) { s.status = 'over'; ev.push('gameOver'); return ev; }
      s.ball = { x: s.paddleX, y: PADDLE_Y - BALL_R - 1, vx: 0, vy: 0, stuck: true };
      s.status = 'ready';
      return ev;
    }
  }
  return ev;
}
