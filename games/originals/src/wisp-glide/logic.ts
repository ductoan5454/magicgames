import { createRng, type Rng } from '@magic-games/game-engine';

/**
 * One-button cave flyer: hold to rise, release to sink. The cave narrows and speeds up with distance;
 * floating crystals block the way and sparks give bonus points.
 */
export const VIEW_W = 800, VIEW_H = 450, WISP_X = 200, WISP_R = 11, SEG = 20;
export const GRAVITY = 900, LIFT = 1700, MAX_VY = 420;

export interface Column { top: number; bottom: number }
export interface Crystal { x: number; y: number; r: number }
export interface Spark { x: number; y: number; taken: boolean }
export interface WispState {
  dist: number; y: number; vy: number; alive: boolean; sparks: number;
  cols: Column[]; firstCol: number; crystals: Crystal[]; pickups: Spark[];
  center: number; target: number; rng: Rng; nextCrystal: number; nextSpark: number;
}

export const speedAt = (dist: number) => Math.min(520, 240 + dist / 40);
export const gapAt = (dist: number) => Math.max(150, 300 - dist / 45);

export function createWisp(seed: number): WispState {
  const s: WispState = {
    dist: 0, y: VIEW_H / 2, vy: 0, alive: true, sparks: 0, cols: [], firstCol: 0, crystals: [], pickups: [],
    center: VIEW_H / 2, target: VIEW_H / 2, rng: createRng(seed), nextCrystal: 1400, nextSpark: 600,
  };
  generate(s);
  return s;
}

/** Extends the cave so it always covers the view plus a margin; drops columns that scrolled away. */
function generate(s: WispState): void {
  const needed = Math.ceil((s.dist + VIEW_W + 200) / SEG);
  while (s.firstCol + s.cols.length < needed) {
    const index = s.firstCol + s.cols.length, x = index * SEG;
    const gap = gapAt(x);
    if (Math.abs(s.center - s.target) < 4) s.target = gap / 2 + 20 + s.rng() * (VIEW_H - gap - 40);
    s.center += Math.sign(s.target - s.center) * Math.min(Math.abs(s.target - s.center), 3 + x / 4000);
    const wobble = (s.rng() - 0.5) * 10;
    s.cols.push({ top: Math.max(10, s.center - gap / 2 + wobble), bottom: Math.min(VIEW_H - 10, s.center + gap / 2 + wobble) });
    if (x >= s.nextCrystal) {
      const col = s.cols[s.cols.length - 1]!, r = 14 + s.rng() * 12;
      // Always leave a passage of at least 70px beside the crystal.
      const room = col.bottom - col.top - 2 * r - 70;
      if (room > 0) {
        const off = s.rng() * room;
        s.crystals.push({ x, y: s.rng() < 0.5 ? col.top + r + off : col.bottom - r - off, r });
      }
      s.nextCrystal = x + Math.max(380, 900 - x / 30) + s.rng() * 300;
    }
    if (x >= s.nextSpark) {
      const col = s.cols[s.cols.length - 1]!;
      s.pickups.push({ x, y: col.top + 30 + s.rng() * Math.max(1, col.bottom - col.top - 60), taken: false });
      s.nextSpark = x + 250 + s.rng() * 350;
    }
  }
  const drop = Math.floor((s.dist - WISP_X - 100) / SEG) - s.firstCol;
  if (drop > 0) { s.cols.splice(0, drop); s.firstCol += drop; }
  s.crystals = s.crystals.filter((c) => c.x > s.dist - 100);
  s.pickups = s.pickups.filter((p) => p.x > s.dist - 100);
}

/** Cave walls at world x, linearly interpolated between columns. */
export function wallsAt(s: WispState, x: number): Column {
  const f = x / SEG - s.firstCol, i = Math.max(0, Math.min(s.cols.length - 2, Math.floor(f)));
  const a = s.cols[i]!, b = s.cols[i + 1] ?? a, t = Math.max(0, Math.min(1, f - i));
  return { top: a.top + (b.top - a.top) * t, bottom: a.bottom + (b.bottom - a.bottom) * t };
}

export function step(s: WispState, dt: number, holding: boolean): void {
  if (!s.alive) return;
  s.vy = Math.max(-MAX_VY, Math.min(MAX_VY, s.vy + (holding ? -LIFT + GRAVITY : GRAVITY) * dt));
  s.y += s.vy * dt;
  s.dist += speedAt(s.dist) * dt;
  generate(s);
  const wx = s.dist + WISP_X, w = wallsAt(s, wx);
  if (s.y - WISP_R < w.top || s.y + WISP_R > w.bottom) s.alive = false;
  for (const c of s.crystals) if (Math.hypot(c.x - wx, c.y - s.y) < c.r + WISP_R - 3) s.alive = false;
  for (const p of s.pickups) if (!p.taken && Math.hypot(p.x - wx, p.y - s.y) < 24) { p.taken = true; s.sparks++; }
}

export const score = (s: WispState) => Math.floor(s.dist / 10) + s.sparks * 25;
