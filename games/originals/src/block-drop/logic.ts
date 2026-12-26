import { createRng, type Rng } from '@magic-games/game-engine';

export const COLS = 9, ROWS = 17;
/**
 * Our own set of seven shapes made of one to five gems, as (x, y) cells in spawn orientation.
 * Keep it that way: the well size, the piece set and the landing beam are deliberately not those of
 * the best-known falling-block game, whose look is protected (see docs/ORIGINALITY.md).
 */
const SHAPES: Array<Array<[number, number]>> = [
  [[0, 1], [1, 1], [2, 1]], // rod
  [[0, 0], [0, 1], [1, 1]], // small corner
  [[0, 1], [1, 1]], // twin
  [[0, 0], [0, 1], [0, 2], [1, 2], [2, 2]], // big corner
  [[0, 0], [2, 0], [0, 1], [1, 1], [2, 1]], // cup
  [[0, 0], [1, 0], [0, 1], [1, 1], [0, 2]], // flag
  [[0, 0]], // spark
];
const SIZE = [3, 2, 2, 3, 3, 3, 1];

export interface Piece { k: number; r: number; x: number; y: number }
export interface DropState {
  board: number[]; cur: Piece; queue: number[]; hold: number | null; canHold: boolean;
  score: number; lines: number; level: number; over: boolean; rng: Rng; lastClear: number; combo: number;
}

export function cells(p: Piece): Array<[number, number]> {
  const n = SIZE[p.k]!;
  return SHAPES[p.k]!.map(([x, y]) => {
    let cx = x, cy = y;
    for (let i = 0; i < ((p.r % 4) + 4) % 4; i++) { const t = cx; cx = n - 1 - cy; cy = t; }
    return [p.x + cx, p.y + cy] as [number, number];
  });
}

export function collides(board: number[], p: Piece): boolean {
  return cells(p).some(([x, y]) => x < 0 || x >= COLS || y >= ROWS || (y >= 0 && board[y * COLS + x] !== 0));
}

function refill(s: DropState) {
  while (s.queue.length < 7) {
    const bag = [0, 1, 2, 3, 4, 5, 6];
    for (let i = bag.length - 1; i > 0; i--) { const j = Math.floor(s.rng() * (i + 1)); [bag[i], bag[j]] = [bag[j]!, bag[i]!]; }
    s.queue.push(...bag);
  }
}
const spawnPiece = (k: number): Piece => ({ k, r: 0, x: 3, y: -1 });

function spawn(s: DropState, k?: number) {
  refill(s);
  s.cur = spawnPiece(k ?? s.queue.shift()!);
  refill(s);
  if (collides(s.board, s.cur)) { s.cur.y--; if (collides(s.board, s.cur)) s.over = true; }
}

export function createGame(seed: number, startLevel = 1): DropState {
  const s: DropState = { board: Array(COLS * ROWS).fill(0), cur: spawnPiece(0), queue: [], hold: null, canHold: true, score: 0, lines: 0, level: startLevel, over: false, rng: createRng(seed), lastClear: 0, combo: -1 };
  spawn(s);
  return s;
}

export function move(s: DropState, dx: number): boolean {
  if (s.over) return false;
  const p = { ...s.cur, x: s.cur.x + dx };
  if (collides(s.board, p)) return false;
  s.cur = p; return true;
}

const KICKS: Array<[number, number]> = [[0, 0], [-1, 0], [1, 0], [-2, 0], [2, 0], [0, -1], [-1, -1], [1, -1]];
export function rotate(s: DropState, dir: 1 | -1): boolean {
  if (s.over) return false;
  for (const [kx, ky] of KICKS) {
    const p = { ...s.cur, r: (s.cur.r + dir + 4) % 4, x: s.cur.x + kx, y: s.cur.y + ky };
    if (!collides(s.board, p)) { s.cur = p; return true; }
  }
  return false;
}

export function ghostY(s: DropState): number {
  let y = s.cur.y;
  while (!collides(s.board, { ...s.cur, y: y + 1 })) y++;
  return y;
}

const LINE_POINTS = [0, 120, 320, 640];
/** Locks the current piece, clears full rows, scores them and spawns the next piece. Returns rows cleared. */
export function lock(s: DropState): number {
  for (const [x, y] of cells(s.cur)) {
    if (y < 0) { s.over = true; continue; }
    s.board[y * COLS + x] = s.cur.k + 1;
  }
  let cleared = 0;
  for (let y = ROWS - 1; y >= 0; y--) {
    let full = true;
    for (let x = 0; x < COLS; x++) if (!s.board[y * COLS + x]) { full = false; break; }
    if (full) {
      s.board.splice(y * COLS, COLS);
      s.board.unshift(...Array(COLS).fill(0));
      cleared++; y++;
    }
  }
  if (cleared) {
    s.combo++;
    s.score += LINE_POINTS[cleared]! * s.level + Math.max(0, s.combo) * 50 * s.level;
    s.lines += cleared;
    s.level = Math.max(s.level, 1 + Math.floor(s.lines / 8));
  } else s.combo = -1;
  s.lastClear = cleared;
  s.canHold = true;
  if (!s.over) spawn(s);
  return cleared;
}

/** One gravity step. Returns true when the piece locked. */
export function step(s: DropState): boolean {
  if (s.over) return false;
  if (!collides(s.board, { ...s.cur, y: s.cur.y + 1 })) { s.cur = { ...s.cur, y: s.cur.y + 1 }; return false; }
  lock(s); return true;
}

export function softDrop(s: DropState): boolean {
  if (s.over) return false;
  if (collides(s.board, { ...s.cur, y: s.cur.y + 1 })) return false;
  s.cur = { ...s.cur, y: s.cur.y + 1 }; s.score += 1; return true;
}

export function hardDrop(s: DropState): number {
  if (s.over) return 0;
  const y = ghostY(s);
  s.score += 2 * (y - s.cur.y);
  s.cur = { ...s.cur, y };
  return lock(s);
}

export function holdPiece(s: DropState): boolean {
  if (s.over || !s.canHold) return false;
  const k = s.cur.k;
  if (s.hold === null) { s.hold = k; spawn(s); } else { const h = s.hold; s.hold = k; spawn(s, h); }
  s.canHold = false; return true;
}

/** Seconds between gravity steps for a level. */
export const gravity = (level: number) => Math.max(0.05, 0.8 * Math.pow(0.84, level - 1));
export const shapeCells = (k: number) => cells({ k, r: 0, x: 0, y: 0 });
