/**
 * Kart racing rules shared by the 3D kart games: tracks, driving, drifting, boosts, rivals and ranking.
 * Pure logic, no DOM. Metres and seconds; heading 0 looks along +z and grows to the left.
 */
export interface TrackDef {
  id: string;
  width: number;
  /** Closed loop of control points: x, z and an optional height. */
  ctrl: [number, number, number?][];
  /** Boost pads and item-box rows, as fractions of a lap. */
  pads: [number, number][];
  boxes?: number[];
  /** Jump ramps: lap fraction and side offset. */
  ramps?: [number, number][];
  /** Coin strings: lap fraction and side offset. */
  coins: [number, number][];
}
export interface Sample { x: number; y: number; z: number; h: number; k: number }
export interface Track { def: TrackDef; pts: Sample[]; ds: number; len: number; half: number; wall: number }
export type PickupKind = 'coin' | 'box' | 'pad' | 'ramp';
export interface Pickup { kind: PickupKind; at: number; lat: number; x: number; y: number; z: number; h: number; back: number }

export const LAPS = 3, BASE = 31, SHOULDER = 2.4;
const TAU = Math.PI * 2;
export const wrap = (a: number): number => { a = (a + Math.PI) % TAU; return (a < 0 ? a + TAU : a) - Math.PI; };
export const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));
const mod = (i: number, n: number): number => ((i % n) + n) % n;

/** Smooths the control loop and resamples it at an even spacing of about two metres. */
export function buildTrack(def: TrackDef): Track {
  const c = def.ctrl, n = c.length, raw: [number, number, number][] = [];
  const cr = (a: number, b: number, d: number, e: number, t: number) => 0.5 * (2 * b + (d - a) * t + (2 * a - 5 * b + 4 * d - e) * t * t + (3 * b - a - 3 * d + e) * t * t * t);
  for (let i = 0; i < n; i++) {
    const [p0, p1, p2, p3] = [c[mod(i - 1, n)]!, c[i]!, c[(i + 1) % n]!, c[(i + 2) % n]!];
    for (let j = 0; j < 40; j++) { const t = j / 40; raw.push([cr(p0[0], p1[0], p2[0], p3[0], t), cr(p0[1], p1[1], p2[1], p3[1], t), cr(p0[2] ?? 0, p1[2] ?? 0, p2[2] ?? 0, p3[2] ?? 0, t)]); }
  }
  const cum = [0];
  for (let i = 1; i <= raw.length; i++) { const a = raw[i - 1]!, b = raw[i % raw.length]!; cum.push(cum[i - 1]! + Math.hypot(b[0] - a[0], b[1] - a[1])); }
  const len = cum[raw.length]!, m = Math.round(len / 2), ds = len / m, pts: Sample[] = [];
  for (let i = 0, j = 0; i < m; i++) {
    const s = i * ds; while (cum[j + 1]! < s) j++;
    const u = (s - cum[j]!) / (cum[j + 1]! - cum[j]!), a = raw[j]!, b = raw[(j + 1) % raw.length]!;
    pts.push({ x: a[0] + (b[0] - a[0]) * u, z: a[1] + (b[1] - a[1]) * u, y: a[2] + (b[2] - a[2]) * u, h: 0, k: 0 });
  }
  pts.forEach((p, i) => { const a = pts[mod(i - 1, m)]!, b = pts[(i + 1) % m]!; p.h = Math.atan2(b.x - a.x, b.z - a.z); });
  pts.forEach((p, i) => { p.k = wrap(pts[(i + 2) % m]!.h - pts[mod(i - 2, m)]!.h) / (4 * ds); });
  return { def, pts, ds, len, half: def.width / 2, wall: def.width / 2 + SHOULDER };
}
/** World position at a distance along the lap and an offset to the left of the centre line. */
export function at(tr: Track, s: number, lat = 0): { x: number; y: number; z: number; h: number; k: number } {
  const f = mod(s, tr.len) / tr.ds, i = Math.floor(f), u = f - i, m = tr.pts.length, a = tr.pts[i % m]!, b = tr.pts[(i + 1) % m]!;
  const h = a.h + wrap(b.h - a.h) * u;
  return { x: a.x + (b.x - a.x) * u + Math.cos(h) * lat, z: a.z + (b.z - a.z) * u - Math.sin(h) * lat, y: a.y + (b.y - a.y) * u, h, k: a.k };
}
/** Where a point is on the track. The hint (last known sample) keeps bridges and nearby roads apart. */
export function locate(tr: Track, x: number, z: number, hint = -1): { i: number; s: number; lat: number } {
  const m = tr.pts.length, lo = hint < 0 ? 0 : hint - 8, hi = hint < 0 ? m - 1 : hint + 8;
  let bi = 0, bd = Infinity;
  for (let j = lo; j <= hi; j++) { const p = tr.pts[mod(j, m)]!, d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < bd) { bd = d; bi = mod(j, m); } }
  const p = tr.pts[bi]!, dx = x - p.x, dz = z - p.z;
  return { i: bi, s: bi * tr.ds + clamp(dx * Math.sin(p.h) + dz * Math.cos(p.h), -tr.ds, tr.ds), lat: dx * Math.cos(p.h) - dz * Math.sin(p.h) };
}

/** Multipliers around 1. */
export interface Stats { top: number; acc: number; turn: number; nitro: number }
export interface Input { steer: number; drift: boolean; use: boolean; brake: boolean }
export interface Kart {
  id: number; ai: boolean; stats: Stats; look: number;
  x: number; y: number; z: number; h: number; m: number; v: number; vy: number; air: boolean;
  seg: number; s: number; lat: number; dist: number; laps: number; finished: number; lapAt: number; bestLap: number;
  drift: number; driftT: number; charge: number; gauge: number; bottles: number;
  nitro: number; mini: number; spin: number; slow: number; shield: number; draft: number; off: boolean; back: number;
  coins: number; lane: number; pace: number; steer: number; items: string[]; wait: number;
}
export interface Ev { type: 'go' | 'count' | 'lap' | 'finish' | 'wall' | 'bump' | 'coin' | 'box' | 'pad' | 'jump' | 'nitro' | 'mini' | 'bottle' | 'land' | 'perfect' | 'spin' | 'block' | 'item' | 'reset'; k: number; what?: string }
export interface Race { tr: Track; karts: Kart[]; pickups: Pickup[]; time: number; countdown: number; over: boolean; events: Ev[]; nitroMode: boolean; level: number; usedAt: number; held: boolean; pressed: boolean }

/** Pace of the rivals for easy, medium and hard. */
export const PACE = [0.85, 0.94, 1.02];

export interface Entry { stats: Stats; look: number }
export function newRace(tr: Track, entries: Entry[], level: number, nitroMode: boolean): Race {
  const n = entries.length;
  const karts = entries.map((e, id): Kart => {
    // The player starts near the back, so there is somebody to overtake from the first bend.
    const slot = id === 0 ? n - 2 : id - 1 >= n - 2 ? n - 1 : id - 1, s = -8 - slot * 5, p = at(tr, s, (slot % 2 ? -1 : 1) * tr.half * 0.42);
    const loc = locate(tr, p.x, p.z);
    return {
      id, ai: id !== 0, stats: e.stats, look: e.look, x: p.x, y: p.y, z: p.z, h: p.h, m: p.h, v: 0, vy: 0, air: false, seg: loc.i, s: loc.s, lat: loc.lat, dist: s, laps: 0, finished: 0, lapAt: 0, bestLap: 0,
      drift: 0, driftT: 0, charge: 0, gauge: 0, bottles: 0, nitro: 0, mini: 0, spin: 0, slow: 0, shield: 0, draft: 0, off: false, back: 0, coins: 0,
      lane: ((id * 7) % 5 - 2) * tr.half * 0.26, pace: PACE[level]! * (1.015 - id * 0.012), steer: 0, items: [], wait: 0,
    };
  });
  const pickups: Pickup[] = [];
  const put = (kind: PickupKind, s: number, lat: number) => pickups.push({ kind, at: mod(s, tr.len), lat, back: 0, ...pick(at(tr, s, lat)) });
  for (const [f, lat] of tr.def.pads) put('pad', f * tr.len, lat * tr.half);
  for (const [f, lat] of tr.def.ramps ?? []) put('ramp', f * tr.len, lat * tr.half);
  for (const f of tr.def.boxes ?? []) for (const l of [-0.66, -0.22, 0.22, 0.66]) put('box', f * tr.len, l * tr.half);
  for (const [f, lat] of tr.def.coins) for (let i = 0; i < 5; i++) put('coin', f * tr.len + i * 4.5, lat * tr.half);
  return { tr, karts, pickups, time: 0, countdown: 3, over: false, events: [], nitroMode, level, usedAt: -9, held: false, pressed: false };
}
const pick = ({ x, y, z, h }: Sample) => ({ x, y, z, h });

export function ranking(r: Race): Kart[] {
  return [...r.karts].sort((a, b) => (a.finished && b.finished ? a.finished - b.finished : a.finished ? -1 : b.finished ? 1 : b.dist - a.dist));
}
export const place = (r: Race, k: Kart = r.karts[0]!): number => ranking(r).indexOf(k) + 1;

/** Tightest bend within the next metres, signed. */
export function bendAhead(tr: Track, seg: number, metres: number): number {
  let best = 0;
  for (let j = 0, m = tr.pts.length; j * tr.ds < metres; j++) { const k = tr.pts[(seg + j) % m]!.k; if (Math.abs(k) > Math.abs(best)) best = k; }
  return best;
}
/** Computer driver: aims at a point ahead, drifts through bends that are too tight for plain steering. */
export function autopilot(r: Race, k: Kart): Input {
  const tr = r.tr, bend = bendAhead(tr, k.seg, 8 + k.v * 0.55), look = 7 + k.v * 0.34;
  let lane = clamp(k.lane + Math.sign(bend) * Math.min(1, Math.abs(bend) * 30) * tr.half * 0.35, -tr.half * 0.74, tr.half * 0.74);
  for (const o of r.karts) { const gap = o.dist - k.dist; if (o !== k && gap > 0 && gap < 9 && Math.abs(o.lat - k.lat) < 2.4 && o.v < k.v + 1) lane = clamp(o.lat + (k.lat >= o.lat ? 3.4 : -3.4), -tr.half * 0.85, tr.half * 0.85); }
  const p = at(tr, k.s + look, lane), want = wrap(Math.atan2(p.x - k.x, p.z - k.z) - (k.drift ? k.m + wrap(k.h - k.m) * 0.55 : k.h));
  const steer = clamp(-want * 2.8, -1, 1), need = Math.abs(bend) * k.v;
  return {
    steer, drift: k.drift ? Math.sign(bend) === -k.drift && need > 0.8 && want * k.drift < 0.05 : need > 1.02 * k.stats.turn && Math.abs(want) > 0.12 && Math.sign(want) === Math.sign(bend),
    use: r.nitroMode && Math.abs(bendAhead(tr, k.seg, 46)) < 0.014 && k.nitro <= 0, brake: need > 2.3 && k.v > 20,
  };
}

export function spinOut(r: Race, k: Kart, t = 1.1): boolean {
  if (k.shield > 0) { k.shield = 0; r.events.push({ type: 'block', k: k.id }); return false; }
  if (k.spin > 0 || k.finished) return false;
  k.spin = t; k.drift = 0; k.nitro = k.mini = 0; r.events.push({ type: 'spin', k: k.id });
  return true;
}

/** Advance the race by one small step (keep dt at 1/60 or below). */
export function step(r: Race, dt: number, input: Input): void {
  if (r.over) return;
  const ev = (type: Ev['type'], k: Kart, what?: string) => r.events.push({ type, k: k.id, what });
  const me = r.karts[0]!, pressed = input.use && !r.held;
  r.held = input.use; r.pressed = pressed && r.countdown <= 0;
  if (r.countdown > 0) {
    const was = Math.ceil(r.countdown);
    r.countdown -= dt;
    if (pressed) r.usedAt = r.countdown;
    if (r.countdown > 0) { if (Math.ceil(r.countdown) !== was) ev('count', me); return; }
    ev('go', me);
    // Pressing boost just before the green light gives a flying start.
    if (r.usedAt >= 0 && r.usedAt < 0.55) { me.nitro = 1.1; ev('perfect', me); }
  }
  r.time += dt;
  const { tr } = r;
  for (const p of r.pickups) if (p.back > 0) p.back -= dt;
  for (const k of r.karts) {
    const inp = k.ai || k.finished ? autopilot(r, k) : input, { stats } = k;
    for (const f of ['nitro', 'mini', 'slow', 'shield', 'wait'] as const) k[f] = Math.max(0, k[f] - dt);
    const use = k.ai || k.finished ? inp.use : pressed;
    if (r.nitroMode && use && !k.finished && k.bottles > 0 && k.nitro < 0.3 && k.spin <= 0) { k.bottles--; k.nitro = 2.1 * stats.nitro; ev('nitro', k); }
    k.steer += (clamp(inp.steer, -1, 1) - k.steer) * Math.min(1, dt * 11);

    // Speed
    let top = BASE * stats.top;
    if (k.ai) top *= k.pace + (me.finished ? 0 : clamp((me.dist - k.dist) / 900, -0.07, 0.07));
    if (k.finished) top *= 0.7;
    const boosted = k.nitro > 0 || k.mini > 0;
    top *= k.nitro > 0 ? 1.36 : k.mini > 0 ? 1.18 : 1;
    if (k.off && !k.air) top *= boosted ? 0.85 : 0.62;
    if (k.slow > 0) top *= 0.62;
    k.draft = 0;
    for (const o of r.karts) { const gap = o.dist - k.dist; if (o !== k && gap > 2.5 && gap < 14 && Math.abs(o.lat - k.lat) < 1.6 && k.v > 20) k.draft = 1; }
    if (k.draft) top *= 1.05;
    if (k.drift) top *= 0.93;
    if (k.spin > 0) { k.spin = Math.max(0, k.spin - dt); k.v *= Math.exp(-2.4 * dt); } else if (inp.brake) k.v = Math.max(4, k.v - 42 * dt);
    else k.v += (top - k.v) * dt * (k.v > top ? 1.5 : boosted ? 2.8 : 0.85 * stats.acc);

    // Steering and drifting: the body turns first, the direction of travel follows with less grip.
    const slip = wrap(k.h - k.m);
    if (!k.drift && inp.drift && Math.abs(k.steer) > 0.25 && k.v > 13 && k.spin <= 0 && !k.air) { k.drift = Math.sign(k.steer); k.driftT = 0; k.charge = 0; }
    if (k.drift && (!inp.drift || k.v < 10 || k.spin > 0)) {
      if (k.driftT > 0.5 && k.spin <= 0) { k.mini = r.nitroMode ? 0.55 : (0.4 + Math.min(1.1, k.charge)) * stats.nitro; ev('mini', k); }
      k.drift = 0;
    }
    if (k.spin <= 0) {
      const bite = Math.min(1, k.v / 12) * (k.air ? 0.35 : 1) * stats.turn;
      if (k.drift) {
        k.driftT += dt;
        k.h -= k.drift * (1.2 + 0.95 * k.steer * k.drift) * bite * dt;
        if (Math.abs(wrap(k.h - k.m)) > 0.85) k.h = k.m + Math.sign(slip) * 0.85;
        const gain = Math.abs(slip) * (k.v / BASE) * dt;
        k.charge += gain * 1.1;
        if (r.nitroMode && k.bottles < 2) k.gauge += gain * 2.1 * stats.nitro;
      } else {
        k.h -= k.steer * 1.28 * bite * dt;
        // Gentle help for beginners: with the wheel straight, the kart settles along the road.
        const along = wrap(tr.pts[k.seg]!.h - k.h);
        if (Math.abs(k.steer) < 0.15 && Math.abs(along) < 0.8) k.h += along * 1.1 * dt;
      }
    }
    if (k.gauge >= 1) { if (k.bottles < 2) { k.bottles++; k.gauge = k.bottles < 2 ? k.gauge - 1 : 0; ev('bottle', k); } else k.gauge = 0; }
    k.m += wrap(k.h - k.m) * Math.min(1, dt * (k.air ? 0.8 : k.spin > 0 ? 0 : k.drift ? 2.7 : 9));
    k.x += Math.sin(k.m) * k.v * dt; k.z += Math.cos(k.m) * k.v * dt;

    // Track position, walls, progress
    let loc = locate(tr, k.x, k.z, k.seg);
    const road = tr.pts[loc.i]!, edge = tr.wall - 0.9;
    if (Math.abs(loc.lat) > edge) {
      const side = Math.sign(loc.lat), into = Math.sin(wrap(k.m - road.h)) * side, push = Math.abs(loc.lat) - edge;
      k.x -= Math.cos(road.h) * side * push; k.z += Math.sin(road.h) * side * push;
      if (into > 0) {
        // Slide along the barrier; only a hard hit costs real speed.
        const fwd = Math.cos(wrap(k.m - road.h)) >= 0 ? road.h : road.h + Math.PI;
        if (into > 0.22) { ev('wall', k); k.v *= 1 - Math.min(0.5, into * 0.62); if (into > 0.5) { k.drift = 0; k.nitro *= 0.5; } }
        k.m = wrap(fwd - side * 0.06); k.h += wrap(fwd - side * 0.04 - k.h) * Math.min(1, dt * (into > 0.22 ? 24 : 7));
      }
      loc = locate(tr, k.x, k.z, loc.i);
    }
    let d = loc.s - k.s; if (d < -tr.len / 2) d += tr.len; else if (d > tr.len / 2) d -= tr.len;
    k.dist += d; k.s = loc.s; k.seg = loc.i; k.lat = loc.lat; k.off = Math.abs(loc.lat) > tr.half;
    // Facing backwards for a while: turn the kart round instead of leaving the player lost.
    k.back = Math.abs(wrap(k.h - road.h)) > 1.75 && k.spin <= 0 ? k.back + dt : 0;
    if (k.back > 1) { const p = at(tr, k.s, clamp(k.lat, -tr.half * 0.5, tr.half * 0.5)); Object.assign(k, { x: p.x, z: p.z, h: p.h, m: p.h, v: 8, back: 0, drift: 0 }); ev('reset', k); }

    // Height: hills and jumps
    const ground = at(tr, k.s).y;
    if (k.air) { k.vy -= 26 * dt; k.y += k.vy * dt; if (k.y <= ground) { k.y = ground; k.air = false; if (k.vy < -6) ev('land', k); k.vy = 0; } } else k.y = ground;

    // Laps
    const laps = Math.max(0, Math.floor(k.dist / tr.len));
    if (laps > k.laps) {
      const lap = r.time - k.lapAt; k.lapAt = r.time; k.laps = laps; if (!k.bestLap || lap < k.bestLap) k.bestLap = lap;
      if (laps >= LAPS) { if (!k.finished) { k.finished = r.time; ev('finish', k); } } else ev('lap', k);
    }
    // Pickups
    if (!k.finished) for (const p of r.pickups) {
      if (p.back > 0 || Math.abs(p.x - k.x) > 4 || Math.abs(p.z - k.z) > 4 || Math.abs(p.y - k.y) > 2.5) continue;
      if (Math.hypot(p.x - k.x, p.z - k.z) > { pad: 2.7, ramp: 3.6, box: 2.1, coin: 2 }[p.kind]) continue;
      if (p.kind === 'ramp') { if (!k.air) { k.air = true; k.vy = 9.5; k.y += 0.4; k.mini = Math.max(k.mini, 0.9); ev('jump', k); } } else if (k.air) continue;
      else if (p.kind === 'pad') { if (k.mini < 0.7) { k.mini = 0.9; ev('pad', k); } } else if (p.kind === 'coin') { if (!k.ai) { p.back = 1e9; k.coins++; ev('coin', k); } } else { p.back = 4; ev('box', k); }
    }
  }
  for (let i = 0; i < r.karts.length; i++) for (let j = i + 1; j < r.karts.length; j++) {
    const a = r.karts[i]!, b = r.karts[j]!, dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz);
    if (d >= 2.3 || d < 0.01 || Math.abs(a.y - b.y) > 2) continue;
    const push = (2.3 - d) / 2, nx = dx / d, nz = dz / d;
    a.x -= nx * push; a.z -= nz * push; b.x += nx * push; b.z += nz * push;
    // Whoever is behind loses a little, the one in front gets a nudge.
    const [front, rear] = a.dist > b.dist ? [a, b] : [b, a], rel = rear.v - front.v;
    if (rel > 1) { rear.v -= rel * 0.35; front.v += rel * 0.3; if (rel > 4 && (!a.ai || !b.ai)) ev('bump', a); }
  }
  if (me.finished && r.time > me.finished + 3) r.over = true;
  if (r.time > 900) r.over = true;
}
/** Coins paid out after a race: placing, level and what was collected on the road. */
export const prize = (r: Race): number => [60, 42, 30, 20, 14, 10, 8, 6][place(r) - 1]! * (1 + r.level * 0.5) + r.karts[0]!.coins;
/** Leaderboard score: place first, then time. */
export const points = (r: Race): number => { const k = r.karts[0]!; return k.finished ? Math.round((9 - place(r)) * 500 + (r.level + 1) * 700 + Math.max(0, 200 - k.finished) * 20) : 0; };
