// Cue Clash: an original 8-ball style pool game. Pure logic, no DOM.
export const TX0 = 60, TY0 = 130, TX1 = 540, TY1 = 830; // playing surface (cushion lines)
export const R = 12.5, POCKET_R = 25, MOUTH = 30, SIDE_MOUTH = 24;
export const MAX_POWER = 1500;
export const POCKETS = [
  { x: TX0 - 4, y: TY0 - 4 }, { x: TX1 + 4, y: TY0 - 4 },
  { x: TX0 - 8, y: (TY0 + TY1) / 2 }, { x: TX1 + 8, y: (TY0 + TY1) / 2 },
  { x: TX0 - 4, y: TY1 + 4 }, { x: TX1 + 4, y: TY1 + 4 },
];
export const HEAD_Y = TY0 + (TY1 - TY0) * 0.75; // cue ball start line
export const FOOT = { x: (TX0 + TX1) / 2, y: TY0 + (TY1 - TY0) * 0.27 };

export type Group = 'solids' | 'stripes';
export interface Ball { id: number; x: number; y: number; vx: number; vy: number; potted: boolean }
export interface Shot { firstHit: number; potted: number[]; cushionAfterHit: boolean; legal: number[] }
export interface Table {
  balls: Ball[];
  turn: 0 | 1;
  groups: [Group | null, Group | null];
  inHand: boolean;
  winner: -1 | 0 | 1;
  shot: Shot | null;
  events: string[];
  lastFoul: string | null;
  shots: [number, number];
}

export const groupOf = (id: number): Group | null => (id >= 1 && id <= 7 ? 'solids' : id >= 9 ? 'stripes' : null);

/** Standard 15-ball rack (apex toward the cue ball), with the 8 in the middle and mixed corners. */
export function rack(rng: () => number = Math.random): Table {
  const order = [1, 9, 2, 10, 8, 3, 11, 4, 12, 5, 13, 6, 14, 7, 15];
  // Shuffle everything but keep 8 in the centre of row 3 and one of each group in the back corners.
  const rest = order.filter(n => n !== 8);
  for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [rest[i], rest[j]] = [rest[j]!, rest[i]!]; }
  const balls: Ball[] = [{ id: 0, x: FOOT.x, y: HEAD_Y, vx: 0, vy: 0, potted: false }];
  const slots: { x: number; y: number }[] = [];
  const dy = R * 2 * Math.sin(Math.PI / 3) + 0.4;
  for (let row = 0; row < 5; row++) for (let k = 0; k <= row; k++) slots.push({ x: FOOT.x + (k - row / 2) * (R * 2 + 0.4), y: FOOT.y - row * dy });
  // slot 4 is the centre of the third row; 10 and 14 are the back corners
  const ids: number[] = new Array(15);
  ids[4] = 8;
  const solids = rest.filter(n => n < 8), stripes = rest.filter(n => n > 8);
  ids[10] = solids.pop()!; ids[14] = stripes.pop()!;
  const pool = [...solids, ...stripes];
  for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [pool[i], pool[j]] = [pool[j]!, pool[i]!]; }
  for (let i = 0; i < 15; i++) if (ids[i] === undefined) ids[i] = pool.pop()!;
  slots.forEach((s, i) => balls.push({ id: ids[i]!, x: s.x, y: s.y, vx: 0, vy: 0, potted: false }));
  return { balls, turn: 0, groups: [null, null], inHand: false, winner: -1, shot: null, events: [], lastFoul: null, shots: [0, 0] };
}

export function clone(t: Table): Table {
  return { ...t, balls: t.balls.map(b => ({ ...b })), groups: [...t.groups] as Table['groups'], shot: t.shot ? { ...t.shot, potted: [...t.shot.potted], legal: [...t.shot.legal] } : null, events: [], shots: [...t.shots] as Table['shots'] };
}

export const cue = (t: Table) => t.balls[0]!;
export const moving = (t: Table) => t.balls.some(b => !b.potted && (b.vx !== 0 || b.vy !== 0));
export const remaining = (t: Table, g: Group) => t.balls.filter(b => !b.potted && groupOf(b.id) === g).length;

/** Which balls the player to move may legally hit first. */
export function targets(t: Table, player: 0 | 1 = t.turn): number[] {
  const g = t.groups[player];
  const live = t.balls.filter(b => !b.potted && b.id !== 0);
  if (!g) return live.filter(b => b.id !== 8).map(b => b.id);
  const own = live.filter(b => groupOf(b.id) === g).map(b => b.id);
  return own.length ? own : [8];
}

export function canPlace(t: Table, x: number, y: number): boolean {
  if (x < TX0 + R || x > TX1 - R || y < TY0 + R || y > TY1 - R) return false;
  return t.balls.every(b => b.id === 0 || b.potted || Math.hypot(b.x - x, b.y - y) >= R * 2 + 0.5);
}

export function placeCue(t: Table, x: number, y: number): boolean {
  if (!t.inHand || !canPlace(t, x, y)) return false;
  const c = cue(t); c.x = x; c.y = y; c.potted = false; c.vx = c.vy = 0;
  return true;
}

export function strike(t: Table, angle: number, power: number): boolean {
  if (t.winner >= 0 || moving(t) || cue(t).potted) return false;
  const p = Math.max(60, Math.min(MAX_POWER, power));
  const c = cue(t); c.vx = Math.cos(angle) * p; c.vy = Math.sin(angle) * p;
  t.inHand = false;
  t.shot = { firstHit: -1, potted: [], cushionAfterHit: false, legal: targets(t) };
  t.shots[t.turn]++;
  return true;
}

const ROLL = 0.3, DRAG = 55; // exponential and constant deceleration

function pocketAt(x: number, y: number): boolean {
  return POCKETS.some(p => Math.hypot(p.x - x, p.y - y) < POCKET_R);
}
function inMouth(b: Ball, side: 'x' | 'y'): boolean {
  if (side === 'x') { // hitting the left/right cushion: is y near a pocket?
    return b.y < TY0 + MOUTH || b.y > TY1 - MOUTH || Math.abs(b.y - (TY0 + TY1) / 2) < SIDE_MOUTH;
  }
  return b.x < TX0 + MOUTH || b.x > TX1 - MOUTH;
}

/** Advance physics by dt seconds. When everything stops, the shot is resolved. */
export function step(t: Table, dt: number): void {
  if (!t.shot) return;
  for (let k = 0; k < SUB && t.shot; k++) sub(t, dt / SUB);
}
const SUB = 4;

function sub(t: Table, dt: number): void {
  if (!t.shot) return;
  const live = t.balls.filter(b => !b.potted);
  for (const b of live) {
    b.x += b.vx * dt; b.y += b.vy * dt;
    const sp = Math.hypot(b.vx, b.vy);
    if (sp > 0) {
      const ns = Math.max(0, sp * Math.exp(-ROLL * dt) - DRAG * dt);
      if (ns < 4) { b.vx = 0; b.vy = 0; } else { b.vx *= ns / sp; b.vy *= ns / sp; }
    }
    // Cushions, except at pocket mouths.
    if (b.x < TX0 + R && !inMouth(b, 'x')) { b.x = TX0 + R; b.vx = Math.abs(b.vx) * 0.82; hitCushion(t, b); }
    if (b.x > TX1 - R && !inMouth(b, 'x')) { b.x = TX1 - R; b.vx = -Math.abs(b.vx) * 0.82; hitCushion(t, b); }
    if (b.y < TY0 + R && !inMouth(b, 'y')) { b.y = TY0 + R; b.vy = Math.abs(b.vy) * 0.82; hitCushion(t, b); }
    if (b.y > TY1 - R && !inMouth(b, 'y')) { b.y = TY1 - R; b.vy = -Math.abs(b.vy) * 0.82; hitCushion(t, b); }
    // Pockets: inside the pocket circle, or out past the rails through a mouth.
    if (pocketAt(b.x, b.y) || b.x < TX0 - R || b.x > TX1 + R || b.y < TY0 - R || b.y > TY1 + R) {
      b.potted = true; b.vx = b.vy = 0; t.shot.potted.push(b.id); t.events.push('pot');
    }
  }
  // Ball-ball collisions (two passes so impulses travel through a packed rack).
  for (let pass = 0; pass < 2; pass++) collide(t, live);
  if (!moving(t)) resolve(t);
}

function collide(t: Table, live: Ball[]): void {
  if (!t.shot) return;
  for (let i = 0; i < live.length; i++) for (let j = i + 1; j < live.length; j++) {
    const a = live[i]!, c = live[j]!;
    if (a.potted || c.potted) continue;
    const dx = c.x - a.x, dy = c.y - a.y, d = Math.hypot(dx, dy);
    if (d >= R * 2 || d === 0) continue;
    const nx = dx / d, ny = dy / d, overlap = R * 2 - d;
    a.x -= nx * overlap / 2; a.y -= ny * overlap / 2; c.x += nx * overlap / 2; c.y += ny * overlap / 2;
    const rel = (a.vx - c.vx) * nx + (a.vy - c.vy) * ny;
    if (rel <= 0) continue;
    const imp = rel * 0.97;
    a.vx -= imp * nx; a.vy -= imp * ny; c.vx += imp * nx; c.vy += imp * ny;
    if (t.shot.firstHit < 0) { if (a.id === 0) t.shot.firstHit = c.id; else if (c.id === 0) t.shot.firstHit = a.id; }
    t.events.push(rel > 300 ? 'click' : 'tick');
  }
}

function hitCushion(t: Table, _b: Ball) {
  if (t.shot && t.shot.firstHit >= 0) t.shot.cushionAfterHit = true;
  t.events.push('cushion');
}

/** Apply 8-ball rules once all balls are still. */
export function resolve(t: Table): void {
  const s = t.shot; if (!s) return;
  t.shot = null;
  const me = t.turn, other = (1 - me) as 0 | 1;
  const legal = s.legal;
  let foul: string | null = null;
  if (s.firstHit < 0) foul = 'noHit';
  else if (!legal.includes(s.firstHit)) foul = 'wrongBall';
  else if (s.potted.length === 0 && !s.cushionAfterHit) foul = 'noRail';
  if (s.potted.includes(0)) foul = 'scratch';
  // Assign groups on the first legal pot.
  if (!t.groups[me] && !foul) {
    const first = s.potted.find(id => groupOf(id));
    if (first !== undefined) { const g = groupOf(first)!; t.groups[me] = g; t.groups[other] = g === 'solids' ? 'stripes' : 'solids'; t.events.push('groups'); }
  }
  if (s.potted.includes(8)) {
    const g = t.groups[me];
    const cleared = g ? remaining(t, g) === 0 : false;
    t.winner = !foul && cleared && legal.includes(8) ? me : other;
    t.lastFoul = t.winner === me ? null : 'eight';
    t.events.push(t.winner === me ? 'win' : 'lose');
    return;
  }
  t.lastFoul = foul;
  if (foul) {
    t.turn = other; t.inHand = true;
    const c = cue(t);
    if (c.potted) { c.potted = false; c.x = FOOT.x; c.y = HEAD_Y; nudgeFree(t); }
    t.events.push('foul');
    return;
  }
  const g = t.groups[me];
  const keep = g ? s.potted.some(id => groupOf(id) === g) : s.potted.some(id => groupOf(id));
  if (!keep) { t.turn = other; t.events.push('switch'); }
}

function nudgeFree(t: Table) {
  const c = cue(t);
  for (let r = 0; r < 300; r += 6) for (let a = 0; a < 12; a++) {
    const x = FOOT.x + Math.cos(a * Math.PI / 6) * r, y = HEAD_Y + Math.sin(a * Math.PI / 6) * r;
    if (canPlace(t, x, y)) { c.x = x; c.y = y; return; }
  }
}

/** Run a whole shot to completion (for the AI and tests). */
export function simulate(t: Table, angle: number, power: number, maxSteps = 4000): Table {
  const s = clone(t);
  if (!strike(s, angle, power)) return s;
  for (let i = 0; i < maxSteps && s.shot; i++) step(s, 1 / 120);
  if (s.shot) { for (const b of s.balls) { b.vx = 0; b.vy = 0; } resolve(s); }
  return s;
}

/** Is the straight path from (x0,y0) to (x1,y1) clear of balls (other than the ignored ones)? */
function pathClear(t: Table, x0: number, y0: number, x1: number, y1: number, ignore: number[]): boolean {
  const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy) || 1;
  for (const b of t.balls) {
    if (b.potted || ignore.includes(b.id)) continue;
    const u = ((b.x - x0) * dx + (b.y - y0) * dy) / (L * L);
    if (u <= 0 || u >= 1) continue;
    if (Math.hypot(x0 + u * dx - b.x, y0 + u * dy - b.y) < R * 2) return false;
  }
  return true;
}

export interface Plan { angle: number; power: number; place?: { x: number; y: number } }

/** Score the outcome of a shot from the shooter's point of view. */
export function evaluate(before: Table, after: Table, me: 0 | 1): number {
  if (after.winner === me) return 10000;
  if (after.winner >= 0) return -10000;
  let sc = 0;
  const g = after.groups[me];
  if (g) sc += (7 - remaining(after, g)) * 40 - (7 - remaining(after, g === 'solids' ? 'stripes' : 'solids')) * 30;
  if (after.lastFoul) sc -= 250;
  if (after.turn === me) sc += 180;
  // Leave: how many easy shots remain for whoever moves next.
  return sc;
}

/** Simple AI: ghost-ball aiming at every target/pocket pair plus a safety fallback. */
export function plan(t: Table, rng: () => number, skill: number): Plan {
  const me = t.turn;
  let place: { x: number; y: number } | undefined;
  let base = t;
  if (t.inHand) {
    place = bestPlacement(t, rng);
    base = clone(t); placeCue(base, place.x, place.y);
  }
  const c = cue(base);
  const tg = targets(base, me);
  const cands: { angle: number; power: number; pre: number }[] = [];
  for (const id of tg) {
    const b = base.balls.find(x => x.id === id)!;
    for (const p of POCKETS) {
      const px = p.x, py = p.y;
      const dx = px - b.x, dy = py - b.y, L = Math.hypot(dx, dy);
      const gx = b.x - (dx / L) * R * 2, gy = b.y - (dy / L) * R * 2; // ghost ball
      const ax = gx - c.x, ay = gy - c.y, aL = Math.hypot(ax, ay);
      const cut = (ax * dx + ay * dy) / (aL * L); // cosine of cut angle
      if (cut < 0.25) continue;
      if (!pathClear(base, c.x, c.y, gx, gy, [0, id]) || !pathClear(base, b.x, b.y, px, py, [id])) continue;
      const ang = Math.atan2(ay, ax);
      const need = Math.min(MAX_POWER, 300 + (aL + L) * 0.9 / Math.max(0.35, cut));
      cands.push({ angle: ang, power: need, pre: cut * 100 - (aL + L) * 0.05 });
    }
    // direct hit as a fallback / safety
    cands.push({ angle: Math.atan2(b.y - c.y, b.x - c.x), power: 500, pre: -50 });
  }
  cands.sort((a, b) => b.pre - a.pre);
  let best: Plan = { angle: cands[0]?.angle ?? -Math.PI / 2, power: cands[0]?.power ?? 800, place };
  let bestScore = -Infinity;
  for (const cd of cands.slice(0, 10)) for (const f of [0.8, 1, 1.25]) {
    const pw = Math.min(MAX_POWER, cd.power * f);
    const sc = evaluate(base, simulate(base, cd.angle, pw), me) + cd.pre * 0.1;
    if (sc > bestScore) { bestScore = sc; best = { angle: cd.angle, power: pw, place }; }
  }
  // Skill: 0 sloppy … 1 sharp. Add aiming noise.
  const noise = (1 - skill) * 0.06;
  best.angle += (rng() - 0.5) * 2 * noise;
  return best;
}

function bestPlacement(t: Table, rng: () => number): { x: number; y: number } {
  const me = t.turn, tg = targets(t, me);
  let best = { x: FOOT.x, y: HEAD_Y }, bestS = -Infinity;
  for (const id of tg) {
    const b = t.balls.find(x => x.id === id)!;
    for (const p of POCKETS) {
      const dx = p.x - b.x, dy = p.y - b.y, L = Math.hypot(dx, dy);
      if (!pathClear(t, b.x, b.y, p.x, p.y, [id])) continue;
      for (const back of [70, 120]) {
        const x = b.x - (dx / L) * back, y = b.y - (dy / L) * back;
        if (!canPlace(t, x, y)) continue;
        const s = -L * 0.3 - back * 0.1 + rng();
        if (s > bestS) { bestS = s; best = { x, y }; }
      }
    }
  }
  if (bestS === -Infinity && !canPlace(t, best.x, best.y)) {
    const tt = clone(t); tt.balls[0]!.potted = true; nudgeFree(tt); return { x: tt.balls[0]!.x, y: tt.balls[0]!.y };
  }
  return best;
}
