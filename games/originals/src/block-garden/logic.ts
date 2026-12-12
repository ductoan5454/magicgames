import { createRng, randInt, type Rng } from '@magic-games/game-engine';

/**
 * Block-placement puzzle (a common genre mechanic): place garden beds on an 8×8 plot; full rows and
 * columns bloom and clear. Nothing falls, and the piece set is Magic Games' own.
 */
export type Shape = Array<[number, number]>; // [row, col] offsets, normalised to start at 0,0
export interface Piece { shape: Shape; color: number }
export interface GardenState {
  size: number; grid: number[]; tray: Array<Piece | null>; score: number; streak: number; over: boolean; placed: number; rng: Rng;
}
export interface PlaceResult { rows: number[]; cols: number[]; cleared: number[]; gained: number }

const BASE: Shape[] = [
  [[0, 0]],
  [[0, 0], [0, 1]],
  [[0, 0], [0, 1], [0, 2]],
  [[0, 0], [0, 1], [0, 2], [0, 3]],
  [[0, 0], [0, 1], [0, 2], [0, 3], [0, 4]],
  [[0, 0], [0, 1], [1, 0], [1, 1]],
  [[0, 0], [0, 1], [0, 2], [1, 0], [1, 1], [1, 2], [2, 0], [2, 1], [2, 2]],
  [[0, 0], [1, 0], [1, 1]],
  [[0, 0], [1, 0], [2, 0], [2, 1]],
  [[0, 0], [0, 1], [0, 2], [1, 1]],
  [[0, 0], [0, 1], [1, 1], [1, 2]],
  [[0, 0], [1, 0], [2, 0], [2, 1], [2, 2]],
];

export function normalise(shape: Shape): Shape {
  const minR = Math.min(...shape.map(([r]) => r)), minC = Math.min(...shape.map(([, c]) => c));
  return shape.map(([r, c]) => [r - minR, c - minC] as [number, number]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
}
const rotate = (s: Shape): Shape => normalise(s.map(([r, c]) => [c, -r] as [number, number]));
const key = (s: Shape) => s.map(([r, c]) => `${r},${c}`).join(';');

/** Every distinct rotation of the base pieces (mirror images are included for the asymmetric ones). */
export const SHAPES: Shape[] = (() => {
  const seen = new Map<string, Shape>();
  for (const b of BASE) {
    for (const start of [b, b.map(([r, c]) => [r, -c] as [number, number])]) {
      let s = normalise(start);
      for (let k = 0; k < 4; k++) { seen.set(key(s), s); s = rotate(s); }
    }
  }
  return [...seen.values()];
})();

export const shapeSize = (s: Shape) => ({ rows: Math.max(...s.map(([r]) => r)) + 1, cols: Math.max(...s.map(([, c]) => c)) + 1 });

export function canPlace(st: GardenState, shape: Shape, r: number, c: number): boolean {
  return shape.every(([dr, dc]) => {
    const rr = r + dr, cc = c + dc;
    return rr >= 0 && cc >= 0 && rr < st.size && cc < st.size && st.grid[rr * st.size + cc] === 0;
  });
}

export function fitsAnywhere(st: GardenState, shape: Shape): boolean {
  for (let r = 0; r < st.size; r++) for (let c = 0; c < st.size; c++) if (canPlace(st, shape, r, c)) return true;
  return false;
}

function randomPiece(rng: Rng): Piece {
  return { shape: SHAPES[randInt(rng, SHAPES.length)]!, color: 1 + randInt(rng, 6) };
}

/** Deals three pieces; prefers a set where at least one piece fits (so a new tray is never dead on arrival when avoidable). */
function refill(st: GardenState): void {
  for (let attempt = 0; attempt < 30; attempt++) {
    st.tray = [randomPiece(st.rng), randomPiece(st.rng), randomPiece(st.rng)];
    if (st.tray.some((p) => fitsAnywhere(st, p!.shape))) return;
  }
}

export function createGarden(seed: number, size = 8): GardenState {
  const st: GardenState = { size, grid: new Array(size * size).fill(0), tray: [], score: 0, streak: 0, over: false, placed: 0, rng: createRng(seed) };
  refill(st);
  return st;
}

/** Points for clearing `lines` at once, boosted by consecutive clearing placements. */
export function linePoints(lines: number, streak: number): number {
  if (!lines) return 0;
  return Math.round((80 * lines + 40 * lines * (lines - 1)) * (1 + 0.25 * streak));
}

export function place(st: GardenState, trayIndex: number, r: number, c: number): PlaceResult | null {
  const piece = st.tray[trayIndex];
  if (st.over || !piece || !canPlace(st, piece.shape, r, c)) return null;
  for (const [dr, dc] of piece.shape) st.grid[(r + dr) * st.size + (c + dc)] = piece.color;
  st.tray[trayIndex] = null;
  st.placed++;
  const n = st.size, rows: number[] = [], cols: number[] = [];
  for (let i = 0; i < n; i++) {
    if ([...Array(n)].every((_, k) => st.grid[i * n + k] !== 0)) rows.push(i);
    if ([...Array(n)].every((_, k) => st.grid[k * n + i] !== 0)) cols.push(i);
  }
  const cleared = new Set<number>();
  rows.forEach((row) => { for (let k = 0; k < n; k++) cleared.add(row * n + k); });
  cols.forEach((col) => { for (let k = 0; k < n; k++) cleared.add(k * n + col); });
  cleared.forEach((i) => { st.grid[i] = 0; });
  const lines = rows.length + cols.length;
  const gained = piece.shape.length + linePoints(lines, st.streak);
  st.streak = lines ? st.streak + 1 : 0;
  st.score += gained;
  if (st.tray.every((p) => !p)) refill(st);
  st.over = !st.tray.some((p) => p && fitsAnywhere(st, p.shape));
  return { rows, cols, cleared: [...cleared], gained };
}
