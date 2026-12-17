// Neon Rally: an original top-down circuit racer. Pure logic, no DOM.
export interface P { x: number; y: number }
export interface TrackDef { name: string; width: number; ctrl: [number, number][] }
export const TRACKS: TrackDef[] = [
  { name: 'harbor', width: 150, ctrl: [[400, 400], [1400, 300], [2000, 500], [2100, 1200], [1600, 1500], [1700, 2100], [1000, 2200], [500, 1900], [700, 1300], [300, 900]] },
  { name: 'canyon', width: 135, ctrl: [[300, 300], [1000, 250], [1300, 700], [1800, 400], [2300, 700], [2100, 1400], [2400, 2000], [1700, 2300], [1300, 1700], [800, 2200], [250, 1800], [600, 1100]] },
  { name: 'skyline', width: 125, ctrl: [[300, 1200], [500, 400], [1100, 300], [1200, 900], [1700, 700], [2300, 300], [2400, 1100], [1900, 1400], [2300, 2000], [1500, 2300], [1100, 1700], [700, 2200], [300, 1900]] },
];
export const LAPS = 3;

export interface Track { name: string; pts: P[]; width: number; cum: number[]; len: number }

/** Smooth a closed control polygon with Catmull-Rom into evenly sampled points. */
export function buildTrack(def: TrackDef, per = 24): Track {
  const c = def.ctrl.map(([x, y]) => ({ x, y })), n = c.length, pts: P[] = [];
  for (let i = 0; i < n; i++) {
    const p0 = c[(i - 1 + n) % n]!, p1 = c[i]!, p2 = c[(i + 1) % n]!, p3 = c[(i + 2) % n]!;
    for (let k = 0; k < per; k++) {
      const t = k / per, t2 = t * t, t3 = t2 * t;
      pts.push({
        x: 0.5 * (2 * p1.x + (-p0.x + p2.x) * t + (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 + (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
        y: 0.5 * (2 * p1.y + (-p0.y + p2.y) * t + (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 + (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3),
      });
    }
  }
  const cum = [0];
  for (let i = 1; i <= pts.length; i++) { const a = pts[i - 1]!, b = pts[i % pts.length]!; cum.push(cum[i - 1]! + Math.hypot(b.x - a.x, b.y - a.y)); }
  return { name: def.name, pts, width: def.width, cum, len: cum[pts.length]! };
}

/** Nearest point on the centre line: segment index, distance along the track, and distance from the centre. */
export function locate(tr: Track, p: P, hint = -1): { i: number; along: number; off: number } {
  let best = { i: 0, along: 0, off: Infinity };
  const n = tr.pts.length;
  const range = hint >= 0 ? [hint - 12, hint + 12] : [0, n - 1];
  for (let j = range[0]!; j <= range[1]!; j++) {
    const i = ((j % n) + n) % n, a = tr.pts[i]!, b = tr.pts[(i + 1) % n]!;
    const dx = b.x - a.x, dy = b.y - a.y, L2 = dx * dx + dy * dy || 1;
    const u = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / L2));
    const d = Math.hypot(a.x + dx * u - p.x, a.y + dy * u - p.y);
    if (d < best.off) best = { i, along: tr.cum[i]! + Math.sqrt(L2) * u, off: d };
  }
  return best;
}

export interface Car {
  id: number; x: number; y: number; h: number; v: number; vx: number; vy: number;
  seg: number; dist: number; laps: number; lastAlong: number; finished: number; ai: boolean; color: string;
  skill: number; offTrack: boolean; boost: number;
}
export interface Race { tr: Track; cars: Car[]; time: number; countdown: number; over: boolean; events: string[] }

const MAX_V = 520, ACCEL = 300, OFF_MAX = 210, TURN = 2.7, GRIP = 5.5, R = 16;

export function newRace(track: number, aiSkill: number, colors = ['#F43F5E', '#38BDF8', '#A3E635', '#FACC15']): Race {
  const tr = buildTrack(TRACKS[track]!);
  const a = tr.pts[0]!, b = tr.pts[1]!, h = Math.atan2(b.y - a.y, b.x - a.x);
  const nx = -Math.sin(h), ny = Math.cos(h);
  const cars: Car[] = colors.map((color, i) => {
    const row = Math.floor(i / 2), side = i % 2 ? 1 : -1;
    const x = a.x - Math.cos(h) * (40 + row * 70) + nx * side * tr.width * 0.22, y = a.y - Math.sin(h) * (40 + row * 70) + ny * side * tr.width * 0.22;
    const loc = locate(tr, { x, y });
    return { id: i, x, y, h, v: 0, vx: 0, vy: 0, seg: loc.i, dist: loc.along > tr.len / 2 ? loc.along - tr.len : loc.along, laps: 0, lastAlong: loc.along, finished: 0, ai: i !== 0, color, skill: aiSkill * (0.9 + i * 0.05), offTrack: false, boost: 0 };
  });
  return { tr, cars, time: 0, countdown: 3, over: false, events: [] };
}

/** Total progress for ranking: laps plus distance into the current lap. */
export const progress = (_r: Race, c: Car) => c.dist;
export function ranking(r: Race): Car[] {
  return [...r.cars].sort((a, b) => {
    if (a.finished && b.finished) return a.finished - b.finished;
    if (a.finished) return -1; if (b.finished) return 1;
    return progress(r, b) - progress(r, a);
  });
}

/** AI steering: aim at a point ahead on the centre line, brake into tight corners. */
export function aiInput(r: Race, c: Car): { steer: number; throttle: number } {
  const n = r.tr.pts.length, look = 4 + Math.round(c.v / 90);
  const base = r.tr.pts[(c.seg + look) % n]!, nb = r.tr.pts[(c.seg + look + 1) % n]!;
  const hd = Math.atan2(nb.y - base.y, nb.x - base.x), lane = ((c.id % 3) - 1) * r.tr.width * 0.18;
  const tgt = { x: base.x - Math.sin(hd) * lane, y: base.y + Math.cos(hd) * lane };
  const far = r.tr.pts[(c.seg + look + 8) % n]!;
  let want = Math.atan2(tgt.y - c.y, tgt.x - c.x) - c.h;
  while (want > Math.PI) want -= Math.PI * 2; while (want < -Math.PI) want += Math.PI * 2;
  const bend = Math.abs(angleDiff(Math.atan2(far.y - tgt.y, far.x - tgt.x), c.h));
  const throttle = bend > 0.9 && c.v > 300 ? 0 : bend > 0.6 && c.v > 380 ? 0.3 : 1;
  return { steer: Math.max(-1, Math.min(1, want * 2.2)), throttle };
}
export const angleDiff = (a: number, b: number) => { let d = a - b; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; };

/** Advance the race; `input` steers the player's car (-1 left … 1 right). */
export function step(r: Race, dt: number, input: number): void {
  if (r.over) return;
  if (r.countdown > 0) { r.countdown -= dt; if (r.countdown <= 0) r.events.push('go'); return; }
  r.time += dt;
  for (const c of r.cars) {
    if (c.finished) { c.v *= Math.max(0, 1 - dt * 1.5); }
    const ctl = c.ai ? aiInput(r, c) : { steer: input, throttle: 1 };
    const top = (c.offTrack ? OFF_MAX : MAX_V) * (c.ai ? 0.86 + c.skill * 0.16 : 1) + (c.boost > 0 ? 120 : 0);
    if (!c.finished) c.v += (ctl.throttle * ACCEL - (c.v > top ? (c.v - top) * 3 : 0)) * dt;
    if (ctl.throttle === 0) c.v -= 380 * dt;
    c.v = Math.max(0, c.v);
    c.boost = Math.max(0, c.boost - dt);
    const turnRate = TURN * Math.min(1, c.v / 140) * (1 - Math.min(0.35, c.v / 2000));
    c.h += ctl.steer * turnRate * dt;
    // Velocity slides toward the heading (grip), leaving a little drift.
    const fx = Math.cos(c.h) * c.v, fy = Math.sin(c.h) * c.v, g = Math.min(1, GRIP * dt);
    c.vx += (fx - c.vx) * g; c.vy += (fy - c.vy) * g;
    c.x += c.vx * dt; c.y += c.vy * dt;
    const loc = locate(r.tr, c, c.seg);
    c.seg = loc.i;
    c.offTrack = loc.off > r.tr.width / 2;
    if (loc.off > r.tr.width / 2 + 90) { // hit the barrier: pushed back toward the road
      const a = r.tr.pts[loc.i]!, k = (r.tr.width / 2 + 90) / loc.off;
      c.x = a.x + (c.x - a.x) * k; c.y = a.y + (c.y - a.y) * k; c.v *= 0.5; c.vx *= 0.4; c.vy *= 0.4;
      if (!c.ai) r.events.push('wall');
    }
    // Unwrapped distance along the track; laps follow from it.
    let d = loc.along - c.lastAlong;
    if (d < -r.tr.len / 2) d += r.tr.len; else if (d > r.tr.len / 2) d -= r.tr.len;
    c.dist += d; c.lastAlong = loc.along;
    const laps = Math.max(0, Math.floor(c.dist / r.tr.len));
    if (laps > c.laps && !c.ai && laps < LAPS) r.events.push('lap');
    c.laps = Math.max(c.laps, laps);
    if (!c.finished && c.laps >= LAPS) { c.finished = r.time; if (!c.ai) r.events.push('finish'); }
  }
  // Car-to-car bumps.
  for (let i = 0; i < r.cars.length; i++) for (let j = i + 1; j < r.cars.length; j++) {
    const a = r.cars[i]!, b = r.cars[j]!, dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
    if (d >= R * 2 || d === 0) continue;
    const nx = dx / d, ny = dy / d, push = (R * 2 - d) / 2;
    a.x -= nx * push; a.y -= ny * push; b.x += nx * push; b.y += ny * push;
    const rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
    if (rel > 0) { // closing: trade the head-on part of the speed, and lose a little
      a.vx -= rel * nx * 0.6; a.vy -= rel * ny * 0.6; b.vx += rel * nx * 0.6; b.vy += rel * ny * 0.6;
      a.v = Math.max(0, a.v - rel * 0.25); b.v = Math.max(0, b.v - rel * 0.1);
      if ((!a.ai || !b.ai) && rel > 40) r.events.push('bump');
    }
  }
  const me = r.cars[0]!;
  if (me.finished && r.time > me.finished + 2.5) r.over = true;
  if (r.time > 600) r.over = true;
}

export const place = (r: Race) => ranking(r).indexOf(r.cars[0]!) + 1;
