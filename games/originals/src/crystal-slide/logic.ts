import { createRng, randInt, type Direction } from '@magic-games/game-engine';

export interface SlideState { n: number; tiles: number[]; moves: number } // 0 = empty
export function solved(n: number): number[] { return [...Array.from({ length: n * n - 1 }, (_, i) => i + 1), 0]; }
export function isSolved(s: SlideState): boolean { return s.tiles.every((t, i) => t === (i === s.tiles.length - 1 ? 0 : i + 1)); }

/** Shuffle by applying random legal moves from the solved state: always solvable. */
export function createPuzzle(n: number, seed: number, shuffleMoves = n * n * 30): SlideState {
  const rng = createRng(seed);
  const s: SlideState = { n, tiles: solved(n), moves: 0 };
  let prev = -1;
  for (let k = 0; k < shuffleMoves; k++) {
    const e = s.tiles.indexOf(0);
    const opts = neighbors(n, e).filter((i) => i !== prev);
    const pick = opts[randInt(rng, opts.length)]!;
    swap(s, pick, e);
    prev = e;
  }
  if (isSolved(s)) return createPuzzle(n, seed + 1, shuffleMoves);
  s.moves = 0;
  return s;
}

export function neighbors(n: number, i: number): number[] {
  const r = Math.floor(i / n), c = i % n, out: number[] = [];
  if (r > 0) out.push(i - n);
  if (r < n - 1) out.push(i + n);
  if (c > 0) out.push(i - 1);
  if (c < n - 1) out.push(i + 1);
  return out;
}
function swap(s: SlideState, a: number, b: number) { [s.tiles[a], s.tiles[b]] = [s.tiles[b]!, s.tiles[a]!]; }

/** Click a tile: moves it (and any tiles between it and the gap in the same row/col). */
export function clickTile(s: SlideState, i: number): boolean {
  const e = s.tiles.indexOf(0);
  const n = s.n, er = Math.floor(e / n), ec = e % n, r = Math.floor(i / n), c = i % n;
  if (i === e || (r !== er && c !== ec)) return false;
  const stepIdx = r === er ? (c < ec ? -1 : 1) : (r < er ? -n : n);
  let gap = e;
  while (gap !== i) { const nxt = gap + stepIdx; swap(s, gap, nxt); gap = nxt; s.moves++; }
  return true;
}

/** Arrow keys move the tile that is on the opposite side of the gap ("push" semantics). */
export function moveDir(s: SlideState, d: Direction): boolean {
  const e = s.tiles.indexOf(0), n = s.n, r = Math.floor(e / n), c = e % n;
  const src = d === 'up' ? (r < n - 1 ? e + n : -1) : d === 'down' ? (r > 0 ? e - n : -1) : d === 'left' ? (c < n - 1 ? e + 1 : -1) : (c > 0 ? e - 1 : -1);
  if (src < 0) return false;
  swap(s, src, e); s.moves++;
  return true;
}

/** Parity-based solvability check (used in tests to verify the shuffler). */
export function isSolvable(n: number, tiles: number[]): boolean {
  const arr = tiles.filter((t) => t !== 0);
  let inv = 0;
  for (let i = 0; i < arr.length; i++) for (let j = i + 1; j < arr.length; j++) if (arr[i]! > arr[j]!) inv++;
  if (n % 2 === 1) return inv % 2 === 0;
  const rowFromBottom = n - Math.floor(tiles.indexOf(0) / n);
  return (inv + rowFromBottom) % 2 === 1;
}
