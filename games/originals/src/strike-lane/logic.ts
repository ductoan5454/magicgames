// Strike Lane: an original ten-pin bowling game. Pure logic, no DOM.
// World units are pixels of a top-down lane: x across, y along (foul line at FOUL_Y, head pin near HEAD_Y).
export const LANE_L = 200, LANE_R = 400, FOUL_Y = 940, HEAD_Y = 260, PIT_Y = 140;
export const BALL_R = 16, PIN_R = 9, SPACING = 44;

export interface Pin { id: number; x: number; y: number; vx: number; vy: number; down: boolean; x0: number; y0: number }
export interface Ball { x: number; y: number; vx: number; vy: number; spin: number; gutter: boolean; live: boolean }
export interface Roll { ball: Ball; pins: Pin[]; t: number; settled: boolean; events: string[] }

export function rack(): Pin[] {
  const pins: Pin[] = [];
  const dy = SPACING * Math.sin(Math.PI / 3);
  let id = 1;
  for (let row = 0; row < 4; row++) for (let k = 0; k <= row; k++) {
    const x = 300 + (k - row / 2) * SPACING, y = HEAD_Y - row * dy;
    pins.push({ id: id++, x, y, vx: 0, vy: 0, down: false, x0: x, y0: y });
  }
  return pins;
}

/** Start a roll from x on the foul line with a velocity and a hook (sideways acceleration that grows as the ball slows). */
export function release(pins: Pin[], x: number, vx: number, vy: number, spin: number): Roll {
  const standing = pins.filter(p => !p.down).map(p => ({ ...p, vx: 0, vy: 0 }));
  const sp = Math.hypot(vx, vy), max = 1100;
  const k = sp > max ? max / sp : 1;
  return { ball: { x: Math.max(LANE_L + BALL_R, Math.min(LANE_R - BALL_R, x)), y: FOUL_Y, vx: vx * k, vy: Math.min(-260, vy * k), spin, gutter: false, live: true }, pins: standing, t: 0, settled: false, events: [] };
}

function collide(ax: { x: number; y: number; vx: number; vy: number }, ra: number, ma: number, b: { x: number; y: number; vx: number; vy: number }, rb: number, mb: number): number {
  const dx = b.x - ax.x, dy = b.y - ax.y, d = Math.hypot(dx, dy);
  if (d >= ra + rb || d === 0) return 0;
  const nx = dx / d, ny = dy / d, overlap = ra + rb - d, tot = ma + mb;
  ax.x -= nx * overlap * (mb / tot); ax.y -= ny * overlap * (mb / tot); b.x += nx * overlap * (ma / tot); b.y += ny * overlap * (ma / tot);
  const rel = (ax.vx - b.vx) * nx + (ax.vy - b.vy) * ny;
  if (rel <= 0) return 0;
  const j = (1 + 0.75) * rel / (1 / ma + 1 / mb);
  ax.vx -= (j / ma) * nx; ax.vy -= (j / ma) * ny; b.vx += (j / mb) * nx; b.vy += (j / mb) * ny;
  return rel;
}

const BALL_M = 7, PIN_M = 1.6, PIN_FRICTION = 170;

export function step(r: Roll, dt: number): void {
  if (r.settled) return;
  r.t += dt;
  const b = r.ball;
  if (b.live) {
    const sp = Math.hypot(b.vx, b.vy);
    // Hook: the ball skids first, then the spin bites in the back end of the lane.
    const bite = Math.max(0, Math.min(1, (FOUL_Y - b.y) / (FOUL_Y - HEAD_Y) - 0.35)) * 1.6;
    if (!b.gutter) b.vx += b.spin * bite * dt;
    const ns = Math.max(0, sp - 28 * dt);
    if (sp > 0) { b.vx *= ns / sp; b.vy *= ns / sp; }
    b.x += b.vx * dt; b.y += b.vy * dt;
    if (!b.gutter && (b.x < LANE_L || b.x > LANE_R)) { b.gutter = true; b.vx = 0; r.events.push('gutter'); }
    if (b.gutter) b.x = b.x < 300 ? LANE_L - BALL_R - 2 : LANE_R + BALL_R + 2;
    if (b.y < PIT_Y - 40 || ns < 5) b.live = false;
  }
  for (const p of r.pins) {
    p.x += p.vx * dt; p.y += p.vy * dt;
    const s = Math.hypot(p.vx, p.vy);
    if (s > 0) { const ns = Math.max(0, s - PIN_FRICTION * dt); p.vx *= ns / s; p.vy *= ns / s; }
    // A pin that is shoved hard or slides off its spot topples.
    if (!p.down && (s > 140 || Math.hypot(p.x - p.x0, p.y - p.y0) > PIN_R * 1.1)) { p.down = true; r.events.push('pin'); }
    // Kickbacks: pins bounce off the side boards back into the deck.
    if (p.y < HEAD_Y + 30 && (p.x < LANE_L - 24 || p.x > LANE_R + 24)) { p.x = p.x < 300 ? LANE_L - 24 : LANE_R + 24; p.vx = -p.vx * 0.7; p.down = true; }
    if (p.y < PIT_Y) { p.down = true; p.vx = 0; p.vy = 0; p.y = PIT_Y - 30; }
  }
  if (b.live && !b.gutter) for (const p of r.pins) { const rel = collide(b, BALL_R, BALL_M, p, PIN_R, PIN_M); if (rel > 0) r.events.push(rel > 300 ? 'crash' : 'clack'); }
  for (let i = 0; i < r.pins.length; i++) for (let j = i + 1; j < r.pins.length; j++) {
    const rel = collide(r.pins[i]!, PIN_R, PIN_M, r.pins[j]!, PIN_R, PIN_M);
    if (rel > 60) r.events.push('clack');
  }
  const still = r.pins.every(p => Math.hypot(p.vx, p.vy) < 2);
  if (!b.live && still) r.settled = true;
  if (r.t > 12) r.settled = true;
}

export function simulate(r: Roll, max = 12): Roll {
  for (let i = 0; i < max * 240 && !r.settled; i++) step(r, 1 / 240);
  return r;
}
export const knocked = (r: Roll) => r.pins.filter(p => p.down).length;

/** Standard ten-pin scoring. Returns the running total after each completed frame (null while pending). */
export function frameScores(rolls: number[]): (number | null)[] {
  const out: (number | null)[] = [];
  let i = 0, total = 0;
  for (let f = 0; f < 10; f++) {
    const a = rolls[i], b = rolls[i + 1], c = rolls[i + 2];
    if (a === undefined) { out.push(null); continue; }
    if (a === 10) {
      if (b === undefined || c === undefined) { out.push(null); i += 1; continue; }
      total += 10 + b + c; out.push(total); i += 1;
    } else {
      if (b === undefined) { out.push(null); i += 2; continue; }
      if (a + b === 10) { if (c === undefined) { out.push(null); i += 2; continue; } total += 10 + c; }
      else total += a + b;
      out.push(total); i += 2;
    }
  }
  return out;
}

/** Which frame (0-9) and which ball within it the next roll is; null when the game is over. */
export function position(rolls: number[]): { frame: number; ball: number; fresh: boolean } | null {
  let i = 0;
  for (let f = 0; f < 9; f++) {
    if (i >= rolls.length) return { frame: f, ball: 0, fresh: true };
    if (rolls[i] === 10) { i++; continue; }
    if (i + 1 >= rolls.length) return { frame: f, ball: 1, fresh: false };
    i += 2;
  }
  const t = rolls.slice(i);
  if (t.length === 0) return { frame: 9, ball: 0, fresh: true };
  if (t.length === 1) return { frame: 9, ball: 1, fresh: t[0] === 10 };
  if (t.length === 2) {
    if (t[0] === 10 || t[0]! + t[1]! === 10) return { frame: 9, ball: 2, fresh: t[0] === 10 ? t[1] === 10 : true };
    return null;
  }
  return null;
}

/** Text marks for a frame's balls (X, /, -, digits). */
export function marks(rolls: number[]): string[][] {
  const out: string[][] = []; let i = 0;
  for (let f = 0; f < 10 && i < rolls.length; f++) {
    if (f < 9) {
      if (rolls[i] === 10) { out.push(['', 'X']); i++; continue; }
      const a = rolls[i]!, b = rolls[i + 1];
      out.push([a ? String(a) : '-', b === undefined ? '' : a + b === 10 ? '/' : b ? String(b) : '-']); i += 2;
    } else {
      const t = rolls.slice(i), m: string[] = [];
      t.forEach((v, k) => {
        const prev = t[k - 1];
        if (v === 10 && (k === 0 || prev === 10 || (k === 2 && t[0] !== 10 && t[0]! + t[1]! === 10))) m.push('X');
        else if (k > 0 && prev !== undefined && prev !== 10 && prev + v === 10 && !(k === 2 && t[0]! + t[1]! === 10)) m.push('/');
        else m.push(v ? String(v) : '-');
      });
      out.push(m); i = rolls.length;
    }
  }
  return out;
}
