import { createRng, randInt, type Rng } from '@magic-games/game-engine';

/** Bubble shooter on an offset hex grid. Pure and deterministic (seeded) so it can be unit-tested. */
export const COLS = 10;
export const R = 22;                    // bubble radius
export const ROW_H = R * Math.sqrt(3);  // vertical distance between rows
export const VIEW_W = COLS * R * 2 + R; // 462: odd rows are shifted by one radius
export const LOSE_ROW = 13;             // a bubble resting on this row ends the game
export const SHOTS_PER_DROP = 6;        // misses before the ceiling pushes a new row down
export const COLORS = ['#EF4444', '#3B82F6', '#22C55E', '#F59E0B', '#A855F7', '#EC4899'] as const;

export type Cell = number; // -1 empty, else colour index
export interface BubbleState {
  grid: Cell[][];        // grid[row][col]
  shifted: boolean;      // whether row 0 is the shifted (odd) kind; flips when a row is pushed in
  colors: number;        // colours in play this level
  level: number;
  score: number;
  current: number;       // colour loaded in the shooter
  next: number;
  misses: number;        // shots without a pop since the last drop
  over: boolean;
  cleared: boolean;
  rng: Rng;
}

export const isShifted = (s: Pick<BubbleState, 'shifted'>, row: number) => ((row % 2 === 1) !== s.shifted);
export function cellCenter(s: Pick<BubbleState, 'shifted'>, row: number, col: number): { x: number; y: number } {
  return { x: R + col * R * 2 + (isShifted(s, row) ? R : 0), y: R + row * ROW_H };
}
export function colsIn(s: Pick<BubbleState, 'shifted'>, row: number): number { return isShifted(s, row) ? COLS - 1 : COLS; }

export function neighbors(s: Pick<BubbleState, 'shifted'>, row: number, col: number): Array<[number, number]> {
  const off = isShifted(s, row) ? 0 : -1; // diagonal neighbours sit at col+off and col+off+1
  return [[row, col - 1], [row, col + 1], [row - 1, col + off], [row - 1, col + off + 1], [row + 1, col + off], [row + 1, col + off + 1]];
}
const inGrid = (s: BubbleState, r: number, c: number) => r >= 0 && r < s.grid.length && c >= 0 && c < colsIn(s, r);
const at = (s: BubbleState, r: number, c: number) => (inGrid(s, r, c) ? s.grid[r]![c]! : -1);

function emptyRow(s: BubbleState, row: number): Cell[] { return Array(colsIn(s, row)).fill(-1); }
function ensureRows(s: BubbleState, n: number) { while (s.grid.length < n) s.grid.push(emptyRow(s, s.grid.length)); }

export function colorsOnBoard(s: BubbleState): number[] {
  const set = new Set<number>();
  for (const row of s.grid) for (const v of row) if (v >= 0) set.add(v);
  return [...set].sort((a, b) => a - b);
}
function pickColor(s: BubbleState): number {
  const live = colorsOnBoard(s);
  return live.length ? live[randInt(s.rng, live.length)]! : randInt(s.rng, s.colors);
}

export function createBubbles(seed: number, level = 1): BubbleState {
  const colors = Math.min(COLORS.length, 3 + Math.floor((level + 1) / 2));
  const s: BubbleState = { grid: [], shifted: false, colors, level, score: 0, current: 0, next: 0, misses: 0, over: false, cleared: false, rng: createRng(seed) };
  const rows = Math.min(8, 4 + level);
  ensureRows(s, rows);
  for (let r = 0; r < rows; r++) for (let c = 0; c < colsIn(s, r); c++) {
    // Small runs of the same colour so early shots can pop something.
    const left = c > 0 && s.rng() < 0.45 ? s.grid[r]![c - 1]! : -1;
    s.grid[r]![c] = left >= 0 ? left : randInt(s.rng, colors);
  }
  s.current = pickColor(s); s.next = pickColor(s);
  return s;
}

/** Path of a shot from (x0,y0) at `angle` (radians, 0 = right, PI/2 = straight up) and the cell it sticks to. */
export function traceShot(s: BubbleState, x0: number, y0: number, angle: number): { path: Array<{ x: number; y: number }>; row: number; col: number } {
  let x = x0, y = y0, dx = Math.cos(angle), dy = -Math.sin(angle);
  const path = [{ x, y }];
  const step = 4;
  for (let i = 0; i < 2000; i++) {
    x += dx * step; y += dy * step;
    if (x < R) { x = 2 * R - x; dx = -dx; path.push({ x: R, y }); }
    if (x > VIEW_W - R) { x = 2 * (VIEW_W - R) - x; dx = -dx; path.push({ x: VIEW_W - R, y }); }
    if (y <= R) { path.push({ x, y: R }); break; }
    let hitBubble = false;
    const rowGuess = Math.round((y - R) / ROW_H);
    for (let r = Math.max(0, rowGuess - 1); r <= rowGuess + 1 && !hitBubble; r++) {
      for (let c = 0; c < colsIn(s, r); c++) {
        if (at(s, r, c) < 0) continue;
        const p = cellCenter(s, r, c);
        if (Math.hypot(p.x - x, p.y - y) < R * 1.7) { hitBubble = true; break; }
      }
    }
    if (hitBubble) { path.push({ x, y }); break; }
  }
  const end = path[path.length - 1]!;
  const { row, col } = nearestFreeCell(s, end.x, end.y);
  return { path, row, col };
}

/** Empty cell closest to (x,y) that touches the ceiling or another bubble. */
export function nearestFreeCell(s: BubbleState, x: number, y: number): { row: number; col: number } {
  let best = { row: 0, col: 0 }, bestD = Infinity;
  const r0 = Math.max(0, Math.round((y - R) / ROW_H) - 2);
  for (let r = r0; r <= r0 + 4; r++) {
    for (let c = 0; c < colsIn(s, r); c++) {
      if (at(s, r, c) >= 0) continue;
      const attached = r === 0 || neighbors(s, r, c).some(([nr, nc]) => at(s, nr, nc) >= 0);
      if (!attached) continue;
      const p = cellCenter(s, r, c);
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < bestD) { bestD = d; best = { row: r, col: c }; }
    }
  }
  return best;
}

function flood(s: BubbleState, starts: Array<[number, number]>, match: (v: number) => boolean): Set<string> {
  const seen = new Set<string>(), stack = [...starts];
  while (stack.length) {
    const [r, c] = stack.pop()!;
    const k = `${r},${c}`;
    if (seen.has(k) || !match(at(s, r, c))) continue;
    seen.add(k);
    for (const n of neighbors(s, r, c)) if (inGrid(s, n[0], n[1])) stack.push(n);
  }
  return seen;
}
export function matchGroup(s: BubbleState, row: number, col: number): Array<[number, number]> {
  const color = at(s, row, col);
  return [...flood(s, [[row, col]], (v) => v === color)].map((k) => k.split(',').map(Number) as [number, number]);
}
export function floating(s: BubbleState): Array<[number, number]> {
  const roots: Array<[number, number]> = (s.grid[0] ?? []).map((_, c) => [0, c]);
  const held = flood(s, roots, (v) => v >= 0);
  const out: Array<[number, number]> = [];
  s.grid.forEach((row, r) => row.forEach((v, c) => { if (v >= 0 && !held.has(`${r},${c}`)) out.push([r, c]); }));
  return out;
}

export interface ShotResult { row: number; col: number; popped: Array<[number, number]>; dropped: Array<[number, number]>; pushed: boolean; points: number }

/** Places the loaded bubble at (row, col) and resolves pops, drops, ceiling pushes and end conditions. */
export function place(s: BubbleState, row: number, col: number): ShotResult {
  ensureRows(s, row + 1);
  const color = s.current;
  s.grid[row]![col] = color;
  let popped: Array<[number, number]> = [], dropped: Array<[number, number]> = [];
  const group = matchGroup(s, row, col);
  if (group.length >= 3) {
    popped = group;
    for (const [r, c] of popped) s.grid[r]![c] = -1;
    dropped = floating(s);
    for (const [r, c] of dropped) s.grid[r]![c] = -1;
  }
  const points = popped.length * 10 + dropped.length * 20 * (dropped.length >= 5 ? 2 : 1);
  s.score += points;
  s.misses = popped.length ? 0 : s.misses + 1;
  let pushed = false;
  if (s.misses >= SHOTS_PER_DROP) { pushRow(s); s.misses = 0; pushed = true; }
  trimEmptyRows(s);
  s.cleared = colorsOnBoard(s).length === 0;
  if (s.cleared) s.score += 500 + s.level * 100;
  s.over = !s.cleared && s.grid.some((rw, r) => r >= LOSE_ROW && rw.some((v) => v >= 0));
  s.current = s.next;
  if (!colorsOnBoard(s).includes(s.current) && !s.cleared) s.current = pickColor(s);
  s.next = pickColor(s);
  return { row, col, popped, dropped, pushed, points };
}

/** Pushes a fresh row in at the top; every existing bubble moves down one row. */
export function pushRow(s: BubbleState) {
  s.shifted = !s.shifted;
  const top: Cell[] = Array(colsIn(s, 0)).fill(0).map(() => randInt(s.rng, s.colors));
  s.grid.unshift(top);
}
function trimEmptyRows(s: BubbleState) { while (s.grid.length && s.grid[s.grid.length - 1]!.every((v) => v < 0)) s.grid.pop(); }

export function swap(s: BubbleState) { [s.current, s.next] = [s.next, s.current]; }
