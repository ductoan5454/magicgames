/**
 * Trickster Tower: a short "troll" platformer. Every room looks simple, but something in it is lying to you.
 * Rooms are 25 x 17 tiles of 32 px. Legend:
 *   #  wall            S  start          D  door           d  where the shy door runs to
 *   ^  floor spikes    M  ceiling spikes h  hidden spike (pops up when you come close)
 *   F  fake floor (drops when stood on)  ?  invisible block (solid, appears when touched)
 *   C  crusher (falls when you walk under it)   v  falling icicle   B  spring   X  mimic door (bites)
 */
export const T = 32, COLS = 25, ROWS = 17;
export const PW = 20, PH = 28;
export const RUN = 200, GRAV = 2000, JUMP_V = 660, SPRING_V = 1000, MAX_FALL = 900;

export interface Level { rows: string[]; reverse?: boolean; sign: { en: string; vi: string } }

export interface Thing {
  kind: 'fake' | 'crusher' | 'icicle' | 'hidden' | 'secret';
  x: number; y: number; vy: number;
  /** fake: armed timer; crusher/icicle: shaking/falling; hidden: popped; secret: revealed */
  state: 'idle' | 'armed' | 'falling' | 'done';
  timer: number;
}

export interface Input { left: boolean; right: boolean; jump: boolean }

export interface Room {
  level: number;
  grid: string[];
  things: Thing[];
  door: { x: number; y: number };
  alt: { x: number; y: number } | null;
  mimics: Array<{ x: number; y: number }>;
  springs: Array<{ x: number; y: number; t: number }>;
  reverse: boolean;
  px: number; py: number; vx: number; vy: number;
  onGround: boolean; coyote: number; buffer: number; jumpHeld: boolean;
  dead: boolean; won: boolean; cause: string;
  doorMoved: boolean; time: number;
  events: string[];
}

const SOLID_CHARS = '#';

export function loadRoom(levels: Level[], index: number): Room {
  const lv = levels[index]!;
  const grid: string[] = [];
  const things: Thing[] = [];
  const mimics: Room['mimics'] = [];
  const springs: Room['springs'] = [];
  let start = { x: 0, y: 0 }, door = { x: 0, y: 0 }, alt: Room['alt'] = null;
  lv.rows.forEach((row, r) => {
    let out = '';
    for (let c = 0; c < COLS; c++) {
      const ch = row[c] ?? '.';
      const x = c * T, y = r * T;
      let keep = '.';
      switch (ch) {
        case '#': case '^': case 'M': keep = ch; break;
        case 'S': start = { x, y }; break;
        case 'D': door = { x, y }; break;
        case 'd': alt = { x, y }; break;
        case 'X': mimics.push({ x, y }); break;
        case 'B': springs.push({ x, y, t: 0 }); break;
        case 'F': things.push({ kind: 'fake', x, y, vy: 0, state: 'idle', timer: 0 }); break;
        case 'C': things.push({ kind: 'crusher', x, y, vy: 0, state: 'idle', timer: 0 }); break;
        case 'v': things.push({ kind: 'icicle', x, y, vy: 0, state: 'idle', timer: 0 }); break;
        case 'h': things.push({ kind: 'hidden', x, y, vy: 0, state: 'idle', timer: 0 }); break;
        case '?': things.push({ kind: 'secret', x, y, vy: 0, state: 'idle', timer: 0 }); break;
      }
      out += keep;
    }
    grid.push(out);
  });
  return {
    level: index, grid, things, door, alt, mimics, springs, reverse: !!lv.reverse,
    px: start.x + (T - PW) / 2, py: start.y + T - PH, vx: 0, vy: 0,
    onGround: true, coyote: 0, buffer: 0, jumpHeld: false,
    dead: false, won: false, cause: '', doorMoved: false, time: 0, events: [],
  };
}

interface Rect { x: number; y: number; w: number; h: number }
const overlap = (a: Rect, b: Rect) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
export const playerRect = (s: Room): Rect => ({ x: s.px, y: s.py, w: PW, h: PH });

function tileAt(s: Room, c: number, r: number): string {
  if (c < 0 || c >= COLS) return '#';
  if (r < 0) return '#';
  if (r >= ROWS) return '.';
  return s.grid[r]![c]!;
}

/** Things that block movement: fake floors until they drop, crushers, and invisible blocks. */
function solidThings(s: Room): Rect[] {
  const out: Rect[] = [];
  for (const t of s.things) {
    if (t.kind === 'secret' || (t.kind === 'crusher' && t.state !== 'falling') || (t.kind === 'fake' && t.state !== 'falling' && t.state !== 'done')) out.push({ x: t.x, y: t.y, w: T, h: T });
  }
  return out;
}

function solids(s: Room, r: Rect): Rect[] {
  const out: Rect[] = [];
  const c0 = Math.floor(r.x / T), c1 = Math.floor((r.x + r.w - 0.001) / T);
  const r0 = Math.floor(r.y / T), r1 = Math.floor((r.y + r.h - 0.001) / T);
  for (let rr = r0; rr <= r1; rr++) for (let cc = c0; cc <= c1; cc++) if (SOLID_CHARS.includes(tileAt(s, cc, rr))) out.push({ x: cc * T, y: rr * T, w: T, h: T });
  for (const t of solidThings(s)) if (overlap(r, t)) out.push(t);
  return out;
}

function reveal(s: Room, r: Rect): void {
  const grow = { x: r.x - 1, y: r.y - 1, w: r.w + 2, h: r.h + 2 };
  for (const t of s.things) if (t.kind === 'secret' && t.state === 'idle' && overlap(grow, { x: t.x, y: t.y, w: T, h: T })) { t.state = 'done'; s.events.push('reveal'); }
}

function die(s: Room, cause: string): void { if (!s.dead && !s.won) { s.dead = true; s.cause = cause; s.events.push('die'); } }

const spikeBox = (x: number, y: number): Rect => ({ x: x + 5, y: y + 14, w: 22, h: 18 });
const ceilBox = (x: number, y: number): Rect => ({ x: x + 5, y, w: 22, h: 18 });

export function step(s: Room, inp: Input, dt: number): void {
  if (s.dead || s.won) return;
  s.time += dt;
  let left = inp.left, right = inp.right;
  if (s.reverse) [left, right] = [right, left];
  const want = (right ? 1 : 0) - (left ? 1 : 0);
  const accel = s.onGround ? 3000 : 1800;
  const target = want * RUN;
  if (s.vx < target) s.vx = Math.min(target, s.vx + accel * dt);
  else if (s.vx > target) s.vx = Math.max(target, s.vx - accel * dt);

  if (inp.jump && !s.jumpHeld) s.buffer = 0.12;
  if (!inp.jump && s.jumpHeld && s.vy < -260) s.vy = -260; // short hop when released early
  s.jumpHeld = inp.jump;
  s.buffer = Math.max(0, s.buffer - dt);
  s.coyote = s.onGround ? 0.09 : Math.max(0, s.coyote - dt);
  if (s.buffer > 0 && s.coyote > 0) { s.vy = -JUMP_V; s.buffer = 0; s.coyote = 0; s.onGround = false; s.events.push('jump'); }

  s.vy = Math.min(MAX_FALL, s.vy + GRAV * dt);

  // Horizontal move.
  s.px += s.vx * dt;
  let p = playerRect(s);
  const dx = s.vx;
  for (const b of solids(s, p)) {
    if (!overlap(playerRect(s), b)) continue;
    if (dx > 0) s.px = b.x - PW; else if (dx < 0) s.px = b.x + b.w; else s.px = (s.px + PW / 2 < b.x + b.w / 2) ? b.x - PW : b.x + b.w;
    s.vx = 0; reveal(s, playerRect(s));
  }
  // Vertical move.
  s.py += s.vy * dt;
  p = playerRect(s);
  s.onGround = false;
  const dy = s.vy;
  for (const b of solids(s, p)) {
    if (!overlap(playerRect(s), b)) continue;
    if (dy > 0) { s.py = b.y - PH; s.onGround = true; } else { s.py = b.y + b.h; }
    s.vy = 0; reveal(s, playerRect(s));
  }
  if (!s.onGround) {
    // Standing exactly on top of something still counts as ground.
    const feet = { x: s.px, y: s.py + PH, w: PW, h: 1 };
    if (s.vy >= 0 && solids(s, feet).length) s.onGround = true;
  }
  p = playerRect(s);
  const pc = s.px + PW / 2;

  // Fake floors drop a moment after you stand on them.
  const feet = { x: s.px + 2, y: s.py + PH, w: PW - 4, h: 2 };
  for (const t of s.things) {
    const box = { x: t.x, y: t.y, w: T, h: T };
    switch (t.kind) {
      case 'fake':
        if (t.state === 'idle' && s.onGround && overlap(feet, box)) { t.state = 'armed'; t.timer = 0.06; s.events.push('crack'); }
        if (t.state === 'armed' && (t.timer -= dt) <= 0) t.state = 'falling';
        if (t.state === 'falling') { t.vy += GRAV * dt; t.y += t.vy * dt; if (t.y > ROWS * T + 40) t.state = 'done'; }
        break;
      case 'crusher':
        if (t.state === 'idle' && pc > t.x - 46 && pc < t.x + T + 46 && s.py > t.y) { t.state = 'armed'; t.timer = 0.12; s.events.push('rumble'); }
        if (t.state === 'armed' && (t.timer -= dt) <= 0) t.state = 'falling';
        if (t.state === 'falling') {
          t.vy = Math.min(1400, t.vy + 2800 * dt);
          const ny = t.y + t.vy * dt;
          const below = Math.floor((ny + T) / T);
          const c0 = Math.floor(t.x / T);
          if (SOLID_CHARS.includes(tileAt(s, c0, below))) { t.y = below * T - T; t.state = 'done'; t.vy = 0; s.events.push('thud'); }
          else t.y = ny;
          if (overlap(p, { x: t.x, y: t.y, w: T, h: T + 1 })) die(s, 'crushed');
        }
        break;
      case 'icicle':
        if (t.state === 'idle') {
          // Drops so that it reaches head height just as a running player would pass under it.
          const d = s.py - (t.y + 22);
          if (d > 0 && Math.abs(pc - (t.x + T / 2)) < RUN * Math.sqrt((2 * d) / 2600) + 6) { t.state = 'falling'; s.events.push('crack'); }
        }
        if (t.state === 'falling') {
          t.vy = Math.min(1100, t.vy + 2600 * dt); t.y += t.vy * dt;
          const r = Math.floor((t.y + 20) / T), c = Math.floor((t.x + T / 2) / T);
          if (SOLID_CHARS.includes(tileAt(s, c, r)) || t.y > ROWS * T) t.state = 'done';
          if (overlap(p, { x: t.x + 8, y: t.y, w: 16, h: 22 })) die(s, 'icicle');
        }
        break;
      case 'hidden':
        if (t.state === 'idle' && Math.abs(pc - (t.x + T / 2)) < 42 && s.py + PH > t.y - 70 && s.py < t.y + T) { t.state = 'done'; s.events.push('pop'); }
        if (t.state === 'done' && overlap(p, spikeBox(t.x, t.y))) die(s, 'spike');
        break;
      case 'secret': break;
    }
  }

  // Static hazards.
  const c0 = Math.floor(p.x / T), c1 = Math.floor((p.x + p.w) / T), r0 = Math.floor(p.y / T), r1 = Math.floor((p.y + p.h) / T);
  for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
    const ch = tileAt(s, c, r);
    if (ch === '^' && overlap(p, spikeBox(c * T, r * T))) die(s, 'spike');
    if (ch === 'M' && overlap(p, ceilBox(c * T, r * T))) die(s, 'spike');
  }
  for (const sp of s.springs) {
    sp.t = Math.max(0, sp.t - dt);
    if (s.vy >= 0 && overlap(p, { x: sp.x + 2, y: sp.y + 18, w: T - 4, h: 14 })) { s.vy = -SPRING_V; s.onGround = false; sp.t = 0.25; s.events.push('boing'); }
  }
  for (const m of s.mimics) if (overlap(p, { x: m.x + 4, y: m.y - 4, w: T - 8, h: T + 4 })) die(s, 'mimic');

  // The shy door runs away once.
  if (s.alt && !s.doorMoved && Math.abs(pc - (s.door.x + T / 2)) < 110 && Math.abs(s.py - s.door.y) < 80) { s.door = { ...s.alt }; s.doorMoved = true; s.events.push('whoosh'); }
  if (!s.dead && overlap(p, { x: s.door.x + 8, y: s.door.y - 8, w: T - 16, h: T + 8 })) { s.won = true; s.events.push('win'); }
  if (s.py > ROWS * T + 20) die(s, 'fall');
}

/** Score for the whole climb: rooms cleared are worth a lot, deaths and time cost a little. */
export function finalScore(rooms: number, deaths: number, seconds: number): number {
  return Math.max(0, rooms * 500 - deaths * 25 - Math.floor(seconds));
}
