// Hue Hop: an original one-tap colour-matching jumper. Pure logic, no DOM.
export const W = 600, BALL_R = 12, GRAVITY = 1500, JUMP = -560, X = 300;
export const COLORS = ['#22D3EE', '#F472B6', '#FACC15', '#A78BFA'];

export type Obstacle =
  | { kind: 'ring'; y: number; r: number; thick: number; a0: number; w: number }
  | { kind: 'bars'; y: number; seg: number; thick: number; off0: number; v: number }
  | { kind: 'cross'; y: number; cx: number; len: number; thick: number; a0: number; w: number }
  | { kind: 'double'; y: number; r: number; thick: number; a0: number; w: number };
export interface Pickup { kind: 'star' | 'swap'; y: number; taken: boolean }
export interface State { y: number; vy: number; color: number; obstacles: Obstacle[]; pickups: Pickup[]; score: number; time: number; dead: boolean; started: boolean; nextY: number; level: number; events: string[]; top: number }

const TAU = Math.PI * 2;
const mod = (a: number, m: number) => ((a % m) + m) % m;

export function newGame(rng: () => number): State {
  const s: State = { y: 0, vy: 0, color: Math.floor(rng() * 4), obstacles: [], pickups: [], score: 0, time: 0, dead: false, started: false, nextY: -320, level: 0, events: [], top: 0 };
  for (let i = 0; i < 6; i++) spawn(s, rng);
  return s;
}

/** Add the next obstacle above, with a star in it and a colour-swap after it. */
export function spawn(s: State, rng: () => number) {
  const n = s.level++, y = s.nextY, speed = 1 + Math.min(1.4, n * 0.06), dir = rng() < 0.5 ? -1 : 1;
  const pick = n < 2 ? 0 : Math.floor(rng() * (n < 6 ? 2 : 4));
  let o: Obstacle, gap = 420;
  if (pick === 0) o = { kind: 'ring', y, r: 110, thick: 18, a0: rng() * TAU, w: dir * 1.6 * speed };
  else if (pick === 1) o = { kind: 'bars', y, seg: 150, thick: 20, off0: rng() * 600, v: dir * 140 * speed };
  else if (pick === 2) o = { kind: 'cross', y, cx: X + dir * 85, len: 105, thick: 18, a0: rng() * TAU, w: -dir * 1.7 * speed };
  else { o = { kind: 'double', y, r: 105, thick: 16, a0: rng() * TAU, w: dir * 1.4 * speed }; gap = 470; }
  s.obstacles.push(o);
  s.pickups.push({ kind: 'star', y, taken: false });
  s.pickups.push({ kind: 'swap', y: y - gap / 2, taken: false });
  s.nextY = y - gap;
}

/** Colour index of the obstacle at the ball's position, or -1 if the ball does not touch it. */
export function hitColor(o: Obstacle, by: number, t: number): number {
  if (o.kind === 'ring' || o.kind === 'double') {
    const rings = o.kind === 'double' ? [{ r: o.r, sign: 1 }, { r: o.r - o.thick - 6, sign: -1 }] : [{ r: o.r, sign: 1 }];
    for (const ring of rings) {
      const d = Math.abs(by - o.y);
      if (Math.abs(d - ring.r) >= o.thick / 2 + BALL_R) continue;
      const theta = by < o.y ? -Math.PI / 2 : Math.PI / 2;
      const a = o.a0 + o.w * t * ring.sign;
      return Math.floor(mod(theta - a, TAU) / (TAU / 4));
    }
    return -1;
  }
  if (o.kind === 'bars') {
    if (Math.abs(by - o.y) >= o.thick / 2 + BALL_R) return -1;
    const off = o.off0 + o.v * t;
    return Math.floor(mod(X - off, o.seg * 4) / o.seg);
  }
  // cross: four arms from (cx, y); test distance from ball centre to each arm segment
  const a = o.a0 + o.w * t;
  for (let k = 0; k < 4; k++) {
    const ang = a + k * Math.PI / 2, ex = o.cx + Math.cos(ang) * o.len, ey = o.y + Math.sin(ang) * o.len;
    const dx = ex - o.cx, dy = ey - o.y, L2 = dx * dx + dy * dy;
    const u = Math.max(0, Math.min(1, ((X - o.cx) * dx + (by - o.y) * dy) / L2));
    if (Math.hypot(o.cx + dx * u - X, o.y + dy * u - by) < o.thick / 2 + BALL_R) return k;
  }
  return -1;
}

export function tap(s: State) { if (s.dead) return; s.started = true; s.vy = JUMP; s.events.push('jump'); }

export function step(s: State, dt: number, rng: () => number): void {
  if (s.dead || !s.started) return;
  s.time += dt;
  s.vy = Math.min(900, s.vy + GRAVITY * dt);
  s.y += s.vy * dt;
  s.top = Math.min(s.top, s.y);
  // Fall below the screen (relative to the highest point reached) = game over.
  if (s.y > s.top + 520) { s.dead = true; s.events.push('fall'); return; }
  for (const o of s.obstacles) {
    const c = hitColor(o, s.y, s.time);
    if (c >= 0 && c !== s.color) { s.dead = true; s.events.push('crash'); return; }
  }
  for (const p of s.pickups) {
    if (p.taken || Math.abs(p.y - s.y) > 20) continue;
    p.taken = true;
    if (p.kind === 'star') { s.score++; s.events.push('star'); }
    else { let c = s.color; while (c === s.color) c = Math.floor(rng() * 4); s.color = c; s.events.push('swap'); }
  }
  while (s.nextY > s.y - 1400) spawn(s, rng);
  s.obstacles = s.obstacles.filter(o => o.y < s.y + 900);
  s.pickups = s.pickups.filter(p => p.y < s.y + 900);
}
