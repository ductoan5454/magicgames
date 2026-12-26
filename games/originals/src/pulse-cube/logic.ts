export const U = 60, GROUND = 760, SPEED = 430, GRAV = 4300, JUMP = 1150, PAD = 1700, SIZE = 50, PX = 110;
export type ObKind = 'spike' | 'block' | 'pad';
export interface Ob { kind: ObKind; x: number; y: number; w: number; h: number } // y = top, world coords
export interface State {
  level: number; obs: Ob[]; length: number; x: number; y: number; vy: number; onGround: boolean; held: boolean;
  dead: boolean; won: boolean; started: boolean; rot: number; attempts: number; events: ('jump' | 'pad' | 'die' | 'win' | 'land')[];
}
type Rng = () => number;
const ri = (rng: Rng, a: number, b: number) => a + Math.floor(rng() * (b - a + 1));

const spike = (x: number, base = GROUND): Ob => ({ kind: 'spike', x, y: base - U * 0.8, w: U, h: U * 0.8 });
const block = (x: number, w: number, h: number): Ob => ({ kind: 'block', x, y: GROUND - h * U, w: w * U, h: h * U });

/** Build a level out of short patterns that are all clearable with one well-timed jump each. */
export function buildLevel(level: number, rng: Rng): { obs: Ob[]; length: number } {
  const obs: Ob[] = [], n = 26 + level * 6;
  let x = 12 * U;
  const hard = Math.min(1, level / 6);
  for (let i = 0; i < n; i++) {
    const r = rng() * (1 + hard);
    if (r < 0.35) { obs.push(spike(x)); x += U; }
    else if (r < 0.6) { const k = ri(rng, 2, level > 1 ? 3 : 2); for (let j = 0; j < k; j++) obs.push(spike(x + j * U)); x += k * U; }
    else if (r < 0.9) {
      // a block to hop onto, optionally with spikes after it
      const w = ri(rng, 2, 4); obs.push(block(x, w, 1));
      if (level > 0 && rng() < 0.5) obs.push({ kind: 'spike', x: x + w * U, y: GROUND - U * 0.8, w: U, h: U * 0.8 });
      x += w * U + (obs[obs.length - 1]!.kind === 'spike' ? U : 0);
    } else if (r < 1.2) {
      // stairs: 1-high then 2-high
      obs.push(block(x, 5, 1)); obs.push(block(x + 5 * U, 3, 2)); x += 8 * U;
    } else if (r < 1.5) {
      // jump pad launches over a spike row
      obs.push({ kind: 'pad', x, y: GROUND - 12, w: U, h: 12 }); for (let j = 0; j < 3; j++) obs.push(spike(x + (2 + j) * U)); x += 7 * U;
    } else {
      // spike on top of a block row
      obs.push(block(x, 6, 1)); obs.push(spike(x + 4 * U, GROUND - U)); x += 6 * U;
    }
    x += ri(rng, 4, 7) * U - Math.floor(hard * 1.5) * U;
  }
  return { obs, length: x + 8 * U };
}

export function newRun(level: number, rng: Rng, attempts = 1): State {
  const { obs, length } = buildLevel(level, rng);
  return { level, obs, length, x: 0, y: GROUND - SIZE, vy: 0, onGround: true, held: false, dead: false, won: false, started: false, rot: 0, attempts, events: [] };
}

export const progress = (s: State) => Math.min(1, s.x / s.length);

export function press(s: State) { s.held = true; if (!s.started) { s.started = true; return; } if (s.onGround) jump(s); }
export function unpress(s: State) { s.held = false; }
function jump(s: State) { s.vy = -JUMP; s.onGround = false; s.events.push('jump'); }

export function step(s: State, dt: number) {
  if (s.dead || s.won || !s.started) return;
  const n = 3, h = dt / n;
  for (let i = 0; i < n; i++) {
    const prevBottom = s.y + SIZE;
    s.x += SPEED * h;
    s.vy += GRAV * h; s.y += s.vy * h;
    const px = s.x + PX;
    let support = GROUND;
    for (const o of s.obs) {
      if (o.x > px + SIZE + 2 || o.x + o.w < px - 2) continue;
      if (o.kind === 'spike') {
        const ix = 0.32 * o.w, top = o.y + o.h * 0.45;
        if (px + SIZE > o.x + ix && px < o.x + o.w - ix && s.y + SIZE > top && s.y < o.y + o.h) return die(s);
      } else if (o.kind === 'pad') {
        if (px + SIZE > o.x && px < o.x + o.w && s.y + SIZE >= o.y - 2 && s.vy >= 0) { s.vy = -PAD; s.onGround = false; s.events.push('pad'); }
      } else {
        const overlapX = px + SIZE > o.x + 2 && px < o.x + o.w - 2;
        if (!overlapX) continue;
        if (prevBottom <= o.y + 6 && s.y + SIZE >= o.y) support = Math.min(support, o.y);
        else if (s.y + SIZE > o.y + 6 && s.y < o.y + o.h) return die(s);
      }
    }
    if (s.vy >= 0 && s.y + SIZE >= support) {
      if (!s.onGround) s.events.push('land');
      s.y = support - SIZE; s.vy = 0; s.onGround = true;
      if (s.held) jump(s);
    } else if (s.y + SIZE < support - 1) s.onGround = false;
    if (!s.onGround) s.rot += h * 9.4;
    else s.rot = Math.round(s.rot / (Math.PI / 2)) * (Math.PI / 2);
  }
  if (s.x >= s.length) { s.won = true; s.events.push('win'); }
}
function die(s: State) { s.dead = true; s.events.push('die'); }
