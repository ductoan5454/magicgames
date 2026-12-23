export const L = 40, R = 560, T = 60, B = 940, MID = 500, GOAL = 110, PUCK = 22, MAL = 40, WIN = 7, MAXV = 1500, STALL = 5, STALL_R = 50, CORNER = 110;
export const AI_SPEED = [320, 560, 860], AI_REACT = [0.35, 0.18, 0.07];
export interface Body { x: number; y: number; vx: number; vy: number }
export interface State {
  puck: Body; me: Body; ai: Body; target: { x: number; y: number };
  score: [number, number]; level: number; pause: number; over: boolean; winner: -1 | 0 | 1;
  aiPlan: { x: number; y: number }; aiThink: number; stall: number; stallAt: { x: number; y: number }; events: ('hit' | 'wall' | 'goal' | 'lose')[];
}

export function newMatch(level: number): State {
  const s: State = {
    puck: { x: 300, y: MID, vx: 0, vy: 0 }, me: { x: 300, y: 820, vx: 0, vy: 0 }, ai: { x: 300, y: 180, vx: 0, vy: 0 },
    target: { x: 300, y: 820 }, score: [0, 0], level, pause: 0.6, over: false, winner: -1,
    aiPlan: { x: 300, y: 180 }, aiThink: 0, stall: 0, stallAt: { x: 300, y: MID }, events: [],
  };
  serve(s, 0);
  return s;
}

/** Place the puck on the side of `who` (0 = player, 1 = ai), who conceded. */
export function serve(s: State, who: 0 | 1) {
  s.puck = { x: 300, y: who === 0 ? 700 : 300, vx: 0, vy: 0 };
  s.me = { x: 300, y: 860, vx: 0, vy: 0 };
  s.ai = { x: 300, y: 140, vx: 0, vy: 0 }; s.aiPlan = { x: 300, y: 140 }; s.stall = 0; s.stallAt = { x: s.puck.x, y: s.puck.y };
}

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/** Rounded rink corners: if a disc of radius `rad` pokes past a corner arc, returns the way back in and how far. */
function cornerPush(p: Body, rad: number): { nx: number; ny: number; depth: number } | null {
  const cx = clamp(p.x, L + CORNER, R - CORNER), cy = clamp(p.y, T + CORNER, B - CORNER);
  if (cx === p.x || cy === p.y) return null;
  const dx = cx - p.x, dy = cy - p.y, d = Math.hypot(dx, dy), depth = d - (CORNER - rad);
  return depth > 0 ? { nx: dx / d, ny: dy / d, depth } : null;
}

function keepMalletIn(m: Body) {
  const c = cornerPush(m, MAL);
  if (c) { m.x += c.nx * c.depth; m.y += c.ny * c.depth; }
}

function moveMallet(m: Body, tx: number, ty: number, maxV: number, dt: number, top: boolean) {
  tx = clamp(tx, L + MAL, R - MAL);
  ty = top ? clamp(ty, T + MAL, MID - MAL) : clamp(ty, MID + MAL, B - MAL);
  let dx = tx - m.x, dy = ty - m.y; const d = Math.hypot(dx, dy), lim = maxV * dt;
  if (d > lim) { dx *= lim / d; dy *= lim / d; }
  m.vx = dx / dt; m.vy = dy / dt; m.x += dx; m.y += dy;
  keepMalletIn(m);
}

const inMouth = (p: Body) => Math.abs(p.x - 300) < GOAL - PUCK * 0.5;

/** Keep the puck inside the rink (the goal mouths stay open) and bounce it off the walls. */
function walls(s: State) {
  const p = s.puck; let bounced = false;
  if (p.x < L + PUCK) { p.x = L + PUCK; if (p.vx < 0) { p.vx *= -0.9; bounced = true; } }
  if (p.x > R - PUCK) { p.x = R - PUCK; if (p.vx > 0) { p.vx *= -0.9; bounced = true; } }
  if (!inMouth(p)) {
    if (p.y < T + PUCK) { p.y = T + PUCK; if (p.vy < 0) { p.vy *= -0.9; bounced = true; } }
    if (p.y > B - PUCK) { p.y = B - PUCK; if (p.vy > 0) { p.vy *= -0.9; bounced = true; } }
  }
  const c = cornerPush(p, PUCK);
  if (c) {
    p.x += c.nx * c.depth; p.y += c.ny * c.depth;
    const vn = p.vx * c.nx + p.vy * c.ny;
    if (vn < 0) { p.vx -= 1.9 * vn * c.nx; p.vy -= 1.9 * vn * c.ny; bounced = true; }
  }
  if (bounced) s.events.push('wall');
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
  // The mallet may have pushed the puck into a wall: the wall wins, and the mallet gives way instead.
  walls(s);
  const ox = p.x - m.x, oy = p.y - m.y, od = Math.hypot(ox, oy);
  if (od < min && od > 0) { m.x -= (ox / od) * (min - od); m.y -= (oy / od) * (min - od); }
}

function aiThink(s: State) {
  const p = s.puck, lv = s.level;
  if (p.y < MID && (p.vy < 120 || p.y < s.ai.y + 20)) {
    // attack: get behind the puck (on the goal side) then drive through it toward the player's goal
    const gx = 300 + (lv === 2 ? (p.x < 300 ? 60 : -60) : 0);
    const ax = p.x - gx, ay = p.y - B; const al = Math.hypot(ax, ay) || 1;
    const behind = { x: p.x + (ax / al) * (MAL + PUCK - 4), y: p.y + (ay / al) * (MAL + PUCK - 4) };
    if (behind.y < T + MAL && !inMouth(p)) {
      // no room behind a puck on the end wall: knock it against the wall, then back off so it can rebound out
      const touching = Math.hypot(p.x - s.ai.x, p.y - s.ai.y) < MAL + PUCK + 12;
      s.aiPlan = touching ? { x: 300, y: T + 150 } : { x: p.x, y: p.y };
    } else if (s.ai.y < p.y - 10) s.aiPlan = { x: p.x - (ax / al) * 30, y: p.y + 60 };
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
    if (inMouth(p)) {
      if (p.y < T - PUCK) { goal(s, 0); return; }
      if (p.y > B + PUCK) { goal(s, 1); return; }
    }
    walls(s);
    collide(s, s.me); collide(s, s.ai);
  }
  // a puck that stays in one spot too long, on either side, is handed to the other side, so play never stalls
  const p = s.puck;
  if (Math.hypot(p.x - s.stallAt.x, p.y - s.stallAt.y) > STALL_R) { s.stallAt = { x: p.x, y: p.y }; s.stall = 0; }
  else { s.stall += dt; if (s.stall > STALL) { serve(s, p.y > MID ? 1 : 0); s.pause = 0.5; } }
}

function goal(s: State, scorer: 0 | 1) {
  s.score[scorer]++;
  s.events.push(scorer === 0 ? 'goal' : 'lose');
  if (s.score[scorer] >= WIN) { s.over = true; s.winner = scorer; return; }
  serve(s, scorer === 0 ? 1 : 0);
  s.pause = 0.9;
}
