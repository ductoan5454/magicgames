export const L = 40, R = 560, T = 60, B = 940, MID = 500, GOAL = 110, PUCK = 22, MAL = 40, WIN = 7, MAXV = 1500, STALL = 5;
export const AI_SPEED = [320, 560, 860], AI_REACT = [0.35, 0.18, 0.07];
export interface Body { x: number; y: number; vx: number; vy: number }
export interface State {
  puck: Body; me: Body; ai: Body; target: { x: number; y: number };
  score: [number, number]; level: number; pause: number; over: boolean; winner: -1 | 0 | 1;
  aiPlan: { x: number; y: number }; aiThink: number; stall: number; events: ('hit' | 'wall' | 'goal' | 'lose')[];
}

export function newMatch(level: number): State {
  const s: State = {
    puck: { x: 300, y: MID, vx: 0, vy: 0 }, me: { x: 300, y: 820, vx: 0, vy: 0 }, ai: { x: 300, y: 180, vx: 0, vy: 0 },
    target: { x: 300, y: 820 }, score: [0, 0], level, pause: 0.6, over: false, winner: -1,
    aiPlan: { x: 300, y: 180 }, aiThink: 0, stall: 0, events: [],
  };
  serve(s, 0);
  return s;
}

/** Place the puck on the side of `who` (0 = player, 1 = ai), who conceded. */
export function serve(s: State, who: 0 | 1) {
  s.puck = { x: 300, y: who === 0 ? 700 : 300, vx: 0, vy: 0 };
  s.me = { x: 300, y: 860, vx: 0, vy: 0 };
  s.ai = { x: 300, y: 140, vx: 0, vy: 0 }; s.aiPlan = { x: 300, y: 140 }; s.stall = 0;
}

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

function moveMallet(m: Body, tx: number, ty: number, maxV: number, dt: number, top: boolean) {
  tx = clamp(tx, L + MAL, R - MAL);
  ty = top ? clamp(ty, T + MAL, MID - MAL) : clamp(ty, MID + MAL, B - MAL);
  let dx = tx - m.x, dy = ty - m.y; const d = Math.hypot(dx, dy), lim = maxV * dt;
  if (d > lim) { dx *= lim / d; dy *= lim / d; }
  m.vx = dx / dt; m.vy = dy / dt; m.x += dx; m.y += dy;
}

function collide(s: State, m: Body) {
  const p = s.puck, dx = p.x - m.x, dy = p.y - m.y, d = Math.hypot(dx, dy), min = PUCK + MAL;
  if (d >= min || d === 0) return;
  const nx = dx / d, ny = dy / d;
  p.x = m.x + nx * min; p.y = m.y + ny * min;
  const rvx = p.vx - m.vx, rvy = p.vy - m.vy, vn = rvx * nx + rvy * ny;
  if (vn < 0) { p.vx -= 1.9 * vn * nx; p.vy -= 1.9 * vn * ny; s.events.push('hit'); }
  const sp = Math.hypot(p.vx, p.vy);
  if (sp > MAXV) { p.vx *= MAXV / sp; p.vy *= MAXV / sp; }
}

function aiThink(s: State) {
  const p = s.puck, lv = s.level;
  if (p.y < MID && (p.vy < 120 || p.y < s.ai.y + 20)) {
    // attack: get behind the puck (on the goal side) then drive through it toward the player's goal
    const gx = 300 + (lv === 2 ? (p.x < 300 ? 60 : -60) : 0);
    const ax = p.x - gx, ay = p.y - B; const al = Math.hypot(ax, ay) || 1;
    const behind = { x: p.x + (ax / al) * (MAL + PUCK - 4), y: p.y + (ay / al) * (MAL + PUCK - 4) };
    if (s.ai.y < p.y - 10) s.aiPlan = { x: p.x - (ax / al) * 30, y: p.y + 60 };
    else s.aiPlan = { x: behind.x, y: behind.y - 30 };
  } else {
    // defend: stay between the puck and our own goal
    const t = 0.25 + lv * 0.08;
    s.aiPlan = { x: 300 + (p.x - 300) * t * 1.6, y: T + 90 + lv * 10 };
  }
}

export function step(s: State, dt: number) {
  if (s.over) return;
  if (s.pause > 0) { s.pause -= dt; return; }
  const n = 4, h = dt / n;
  s.aiThink -= dt;
  if (s.aiThink <= 0) { aiThink(s); s.aiThink = AI_REACT[s.level]!; }
  for (let i = 0; i < n; i++) {
    moveMallet(s.me, s.target.x, s.target.y, 2600, h, false);
    moveMallet(s.ai, s.aiPlan.x, s.aiPlan.y, AI_SPEED[s.level]!, h, true);
    const p = s.puck;
    p.x += p.vx * h; p.y += p.vy * h;
    const f = Math.pow(0.55, h); p.vx *= f; p.vy *= f;
    if (p.x < L + PUCK) { p.x = L + PUCK; p.vx = Math.abs(p.vx) * 0.9; s.events.push('wall'); }
    if (p.x > R - PUCK) { p.x = R - PUCK; p.vx = -Math.abs(p.vx) * 0.9; s.events.push('wall'); }
    const inMouth = Math.abs(p.x - 300) < GOAL - PUCK * 0.5;
    if (p.y < T + PUCK) {
      if (inMouth) { if (p.y < T - PUCK) { goal(s, 0); return; } }
      else { p.y = T + PUCK; p.vy = Math.abs(p.vy) * 0.9; s.events.push('wall'); }
    }
    if (p.y > B - PUCK) {
      if (inMouth) { if (p.y > B + PUCK) { goal(s, 1); return; } }
      else { p.y = B - PUCK; p.vy = -Math.abs(p.vy) * 0.9; s.events.push('wall'); }
    }
    collide(s, s.me); collide(s, s.ai);
  }
  // a puck left sitting slowly on the player's side too long is handed over, so play never stalls
  const p = s.puck;
  if (p.y > MID && Math.hypot(p.vx, p.vy) < 60) { s.stall += dt; if (s.stall > STALL) { serve(s, 1); s.pause = 0.5; } }
  else s.stall = 0;
}

function goal(s: State, scorer: 0 | 1) {
  s.score[scorer]++;
  s.events.push(scorer === 0 ? 'goal' : 'lose');
  if (s.score[scorer] >= WIN) { s.over = true; s.winner = scorer; return; }
  serve(s, scorer === 0 ? 1 : 0);
  s.pause = 0.9;
}
