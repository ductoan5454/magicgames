/**
 * Putt Party: top-down mini golf. Courses are polygons of walls with sand (slow) and water (penalty) patches.
 * Units are pixels in a 600 x 800 field; the ball is a disc rolling with friction and bouncing off wall segments.
 */
export const BALL_R = 9, HOLE_R = 14, MAX_SPEED = 1300, STOP = 6;
export interface Seg { a: [number, number]; b: [number, number] }
export interface Rect { x: number; y: number; w: number; h: number }
export interface Hole { par: number; start: [number, number]; cup: [number, number]; walls: Array<Array<[number, number]>>; sand: Rect[]; water: Rect[]; bumpers?: Array<[number, number, number]> }
export interface Ball { x: number; y: number; vx: number; vy: number; moving: boolean }
export interface Round { hole: number; strokes: number[]; ball: Ball; last: [number, number]; sunk: boolean; events: Array<'wall' | 'sink' | 'splash' | 'sand'> }

export function segments(h: Hole): Seg[] {
  const out: Seg[] = [];
  for (const poly of h.walls) for (let i = 0; i < poly.length; i++) out.push({ a: poly[i]!, b: poly[(i + 1) % poly.length]! });
  return out;
}

const inRect = (r: Rect, x: number, y: number) => x > r.x && x < r.x + r.w && y > r.y && y < r.y + r.h;

export function newRound(): Round { return { hole: 0, strokes: [], ball: { x: 0, y: 0, vx: 0, vy: 0, moving: false }, last: [0, 0], sunk: false, events: [] }; }
export function startHole(r: Round, holes: Hole[], i: number) {
  const h = holes[i]!;
  r.hole = i; r.strokes[i] = 0; r.sunk = false;
  r.ball = { x: h.start[0], y: h.start[1], vx: 0, vy: 0, moving: false };
  r.last = [...h.start];
}

export function strike(r: Round, vx: number, vy: number): boolean {
  if (r.ball.moving || r.sunk) return false;
  const s = Math.hypot(vx, vy);
  if (s < 20) return false;
  const k = s > MAX_SPEED ? MAX_SPEED / s : 1;
  r.last = [r.ball.x, r.ball.y];
  Object.assign(r.ball, { vx: vx * k, vy: vy * k, moving: true });
  r.strokes[r.hole] = (r.strokes[r.hole] ?? 0) + 1;
  return true;
}

export function step(r: Round, h: Hole, segs: Seg[], dt: number): void {
  const b = r.ball;
  if (!b.moving || r.sunk) return;
  const sandy = h.sand.some((s) => inRect(s, b.x, b.y));
  const friction = sandy ? 2.6 : 0.85;
  const sp = Math.hypot(b.vx, b.vy);
  const ns = Math.max(0, sp - (sp * friction + 40) * dt);
  if (sp > 0) { b.vx *= ns / sp; b.vy *= ns / sp; }
  // Move in small steps so fast shots cannot tunnel through walls.
  const n = Math.max(1, Math.ceil((sp * dt) / 4));
  for (let i = 0; i < n; i++) {
    b.x += (b.vx * dt) / n; b.y += (b.vy * dt) / n;
    for (const s of segs) {
      const [ax, ay] = s.a, [bx, by] = s.b;
      const ex = bx - ax, ey = by - ay, len2 = ex * ex + ey * ey;
      const t = Math.max(0, Math.min(1, ((b.x - ax) * ex + (b.y - ay) * ey) / len2));
      const px = ax + ex * t, py = ay + ey * t, dx = b.x - px, dy = b.y - py, d = Math.hypot(dx, dy);
      if (d < BALL_R && d > 0) {
        const nx = dx / d, ny = dy / d, vn = b.vx * nx + b.vy * ny;
        b.x = px + nx * BALL_R; b.y = py + ny * BALL_R;
        if (vn < 0) { b.vx -= 1.8 * vn * nx; b.vy -= 1.8 * vn * ny; if (-vn > 80) r.events.push('wall'); }
      }
    }
    for (const [cx, cy, cr] of h.bumpers ?? []) {
      const dx = b.x - cx, dy = b.y - cy, d = Math.hypot(dx, dy);
      if (d < cr + BALL_R && d > 0) {
        const nx = dx / d, ny = dy / d, vn = b.vx * nx + b.vy * ny;
        b.x = cx + nx * (cr + BALL_R); b.y = cy + ny * (cr + BALL_R);
        if (vn < 0) { b.vx -= 2.1 * vn * nx; b.vy -= 2.1 * vn * ny; r.events.push('wall'); }
      }
    }
  }
  // The cup: slow enough balls drop in, fast ones lip out (the cup pulls a little).
  const dx = h.cup[0] - b.x, dy = h.cup[1] - b.y, d = Math.hypot(dx, dy), v = Math.hypot(b.vx, b.vy);
  if (d < HOLE_R) {
    if (v < 520) { r.sunk = true; b.moving = false; b.x = h.cup[0]; b.y = h.cup[1]; r.events.push('sink'); return; }
    b.vx += (dx / d) * 900 * dt; b.vy += (dy / d) * 900 * dt;
  }
  if (h.water.some((w) => inRect(w, b.x, b.y))) {
    r.events.push('splash');
    r.strokes[r.hole] = (r.strokes[r.hole] ?? 0) + 1; // one-stroke penalty, back to where you hit from
    Object.assign(b, { x: r.last[0], y: r.last[1], vx: 0, vy: 0, moving: false });
    return;
  }
  if (Math.hypot(b.vx, b.vy) < STOP) { b.vx = 0; b.vy = 0; b.moving = false; }
}

export const total = (r: Round) => r.strokes.reduce((s, x) => s + (x ?? 0), 0);
export const MAX_STROKES = 10;
