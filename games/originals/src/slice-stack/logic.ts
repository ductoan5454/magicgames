export const BASE = 160, H_BLOCK = 26, PERFECT = 5, GROW = 8;
export type Axis = 'x' | 'z';
export interface Block { x: number; z: number; w: number; d: number; hue: number }
export interface Chip { x: number; z: number; w: number; d: number; y: number; vy: number; hue: number }
export interface State {
  blocks: Block[]; cur: Block; axis: Axis; dir: number; speed: number;
  combo: number; score: number; dead: boolean; started: boolean;
  chips: Chip[]; events: ('place' | 'perfect' | 'grow' | 'miss')[]; hue0: number;
}

export function newGame(hue0 = 200): State {
  const b: Block = { x: -BASE / 2, z: -BASE / 2, w: BASE, d: BASE, hue: hue0 };
  const s: State = { blocks: [b], cur: b, axis: 'x', dir: 1, speed: 170, combo: 0, score: 0, dead: false, started: false, chips: [], events: [], hue0 };
  spawn(s);
  return s;
}

function spawn(s: State) {
  const top = s.blocks[s.blocks.length - 1]!;
  s.axis = s.blocks.length % 2 ? 'x' : 'z';
  const cur: Block = { ...top, hue: (s.hue0 + s.blocks.length * 9) % 360 };
  if (s.axis === 'x') cur.x = -BASE * 1.4; else cur.z = -BASE * 1.4;
  s.cur = cur; s.dir = 1;
  s.speed = Math.min(420, 170 + s.blocks.length * 6);
}

export function step(s: State, dt: number) {
  for (const c of s.chips) { c.vy -= 900 * dt; c.y += c.vy * dt; }
  s.chips = s.chips.filter((c) => c.y > -800);
  if (s.dead || !s.started) return;
  const lim = BASE * 1.4;
  if (s.axis === 'x') {
    s.cur.x += s.dir * s.speed * dt;
    if (s.cur.x > lim) { s.cur.x = lim; s.dir = -1; } else if (s.cur.x < -lim) { s.cur.x = -lim; s.dir = 1; }
  } else {
    s.cur.z += s.dir * s.speed * dt;
    if (s.cur.z > lim) { s.cur.z = lim; s.dir = -1; } else if (s.cur.z < -lim) { s.cur.z = -lim; s.dir = 1; }
  }
}

/** Drop the moving block. Returns false when the run ends. */
export function drop(s: State): boolean {
  if (s.dead) return false;
  if (!s.started) { s.started = true; return true; }
  const top = s.blocks[s.blocks.length - 1]!, c = s.cur, y = s.blocks.length * H_BLOCK;
  const pos = s.axis === 'x' ? 'x' : 'z', size = s.axis === 'x' ? 'w' : 'd';
  const off = c[pos] - top[pos];
  if (Math.abs(off) >= top[size]) {
    s.chips.push({ ...c, y, vy: 0 });
    s.dead = true; s.events.push('miss');
    return false;
  }
  if (Math.abs(off) <= PERFECT) {
    c[pos] = top[pos];
    s.combo++;
    s.events.push('perfect');
    if (s.combo >= 3 && (c.w < BASE || c.d < BASE)) {
      const gw = Math.min(GROW, BASE - c.w), gd = Math.min(GROW, BASE - c.d);
      c.w += gw; c.x -= gw / 2; c.d += gd; c.z -= gd / 2;
      s.events.push('grow');
    }
  } else {
    s.combo = 0;
    const keep = top[size] - Math.abs(off);
    const chip: Chip = { ...c, y, vy: 0 };
    if (off > 0) { chip[pos] = top[pos] + top[size]; chip[size] = off; c[pos] = top[pos] + off; }
    else { chip[pos] = c[pos]; chip[size] = -off; c[pos] = top[pos]; }
    c[size] = keep;
    s.chips.push(chip);
    s.events.push('place');
  }
  s.blocks.push(c);
  s.score = s.blocks.length - 1;
  spawn(s);
  return true;
}
