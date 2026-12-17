import { createRng, type Rng } from '@magic-games/game-engine';

/**
 * Mahjong Garden: classic pair-matching tile solitaire with original tile art.
 * Positions are in half-tile units: a tile covers x..x+2 and y..y+2 on its layer z.
 * A tile is free when nothing lies on top of it and its left or right side is open.
 * Deals are built by removing free pairs from the full layout in reverse, so every deal can be cleared.
 */
export interface Pos { x: number; y: number; z: number }
export interface Tile extends Pos { id: number; face: number; gone: boolean }
export interface Board { tiles: Tile[]; history: Array<[number, number]>; shuffles: number; hints: number; plan: Array<[number, number]> }

export const FACES = 36;

type Block = [z: number, x: number, y: number, cols: number, rows: number];
const blocks = (list: Block[]): Pos[] => {
  const out: Pos[] = [];
  for (const [z, x, y, c, r] of list) for (let j = 0; j < r; j++) for (let i = 0; i < c; i++) out.push({ x: x * 2 + i * 2, y: y * 2 + j * 2, z });
  return out;
};
const half = (list: Pos[], dx: number, dy: number) => list.map((p) => ({ ...p, x: p.x + dx, y: p.y + dy }));

export interface Layout { id: string; positions: Pos[] }
export const LAYOUTS: Layout[] = [
  { id: 'meadow', positions: blocks([[0, 0, 0, 8, 6], [1, 1, 1, 6, 4], [2, 2, 2, 4, 2], [3, 3, 2, 2, 1]]) },
  { id: 'bridge', positions: [...blocks([[0, 0, 0, 3, 7], [0, 7, 0, 3, 7], [0, 3, 3, 4, 1], [1, 0, 1, 3, 5], [1, 7, 1, 3, 5], [2, 1, 2, 1, 3], [2, 8, 2, 1, 3]]), ...half(blocks([[1, 3, 3, 3, 1]]), 1, 0)] },
  { id: 'lotus', positions: [...blocks([[0, 1, 0, 6, 1], [0, 0, 1, 8, 5], [0, 1, 6, 6, 1], [1, 1, 1, 6, 5], [2, 2, 2, 4, 3], [3, 3, 3, 2, 1]]), ...half(blocks([[0, -1, 3, 1, 1], [0, 8, 3, 1, 1]]), 0, -1)] },
  { id: 'fortress', positions: blocks([[0, 0, 0, 10, 2], [0, 0, 6, 10, 2], [0, 0, 2, 2, 4], [0, 8, 2, 2, 4], [0, 3, 3, 4, 2], [1, 0, 0, 2, 2], [1, 8, 0, 2, 2], [1, 0, 6, 2, 2], [1, 8, 6, 2, 2], [1, 3, 3, 4, 2], [2, 4, 3, 2, 2]]) },
  { id: 'stairs', positions: blocks([[0, 0, 0, 9, 7], [1, 1, 0, 7, 3], [1, 1, 4, 7, 3], [2, 2, 1, 5, 1], [2, 2, 5, 5, 1], [3, 3, 1, 3, 1], [3, 3, 5, 3, 1]]) },
];

const overlaps = (a: Pos, b: Pos) => Math.abs(a.x - b.x) < 2 && Math.abs(a.y - b.y) < 2;

export function isFree(tiles: Pos[] & { gone?: boolean }[], t: Pos, alive: (p: Pos) => boolean = () => true): boolean {
  let left = false, right = false;
  for (const o of tiles) {
    if (o === t || !alive(o)) continue;
    if (o.z === t.z + 1 && overlaps(o, t)) return false;
    if (o.z > t.z + 1 && overlaps(o, t)) return false;
    if (o.z === t.z && Math.abs(o.y - t.y) < 2) { if (o.x === t.x - 2) left = true; if (o.x === t.x + 2) right = true; }
  }
  return !(left && right);
}

export const free = (b: Board, t: Tile) => !t.gone && isFree(b.tiles as never, t, (o) => !(o as Tile).gone);
export const alive = (b: Board) => b.tiles.filter((t) => !t.gone);

/** Picks removal pairs for the given live tiles in reverse order; null if the random removal got stuck. */
function pairUp(rng: Rng, tiles: Tile[]): Array<[Tile, Tile]> | null {
  const left = new Set(tiles), out: Array<[Tile, Tile]> = [];
  while (left.size) {
    const list = [...left];
    const fr = list.filter((t) => isFree(list as never, t));
    if (fr.length < 2) return null;
    // Prefer high layers first so the deal does not bury pairs under each other.
    fr.sort((a, b) => b.z - a.z || rng() - 0.5);
    const a = fr[Math.floor(rng() * Math.min(fr.length, 4))]!;
    const rest = fr.filter((t) => t !== a);
    const c = rest[Math.floor(rng() * rest.length)]!;
    out.push([a, c]); left.delete(a); left.delete(c);
  }
  return out;
}

function shuffled<T>(rng: Rng, a: T[]): T[] {
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j]!, a[i]!]; }
  return a;
}

export function deal(layout: Layout, seed: number): Board {
  const rng = createRng(seed);
  let pos = layout.positions;
  if (pos.length % 2) pos = pos.slice(0, -1);
  const tiles: Tile[] = pos.map((p, id) => ({ ...p, id, face: -1, gone: false }));
  let pairs = pairUp(rng, tiles);
  while (!pairs) pairs = pairUp(rng, tiles);
  // Each face comes as two pairs (four tiles), as in the classic game.
  const faces: number[] = [];
  const kinds = shuffled(rng, Array.from({ length: FACES }, (_, i) => i));
  for (let i = 0; faces.length < pairs.length; i++) { faces.push(kinds[i % FACES]!); if (faces.length < pairs.length) faces.push(kinds[i % FACES]!); }
  shuffled(rng, faces).forEach((f, i) => { pairs![i]![0].face = f; pairs![i]![1].face = f; });
  return { tiles, history: [], shuffles: 0, hints: 0, plan: pairs.map(([a, c]) => [a.id, c.id]) };
}

export const matches = (a: Tile, b: Tile) => a.face === b.face && a.id !== b.id;

export function remove(b: Board, a: Tile, c: Tile): boolean {
  if (!matches(a, c) || !free(b, a) || !free(b, c)) return false;
  a.gone = true; c.gone = true; b.history.push([a.id, c.id]);
  return true;
}

export function undo(b: Board): boolean {
  const last = b.history.pop();
  if (!last) return false;
  for (const id of last) b.tiles[id]!.gone = false;
  return true;
}

export function findPair(b: Board): [Tile, Tile] | null {
  const fr = alive(b).filter((t) => free(b, t));
  for (let i = 0; i < fr.length; i++) for (let j = i + 1; j < fr.length; j++) if (matches(fr[i]!, fr[j]!)) return [fr[i]!, fr[j]!];
  return null;
}

/** Re-deals the faces of the remaining tiles (same faces, new places) so that they can still all be cleared. */
export function reshuffle(b: Board, seed: number) {
  const rng = createRng(seed);
  const live = alive(b);
  let pairs = pairUp(rng, live);
  for (let i = 0; !pairs && i < 500; i++) pairs = pairUp(rng, live);
  if (!pairs) return;
  // The remaining tiles always come in matching pairs, so regroup their faces two by two.
  const faces = live.map((t) => t.face).sort((x, y) => x - y);
  const pf: number[] = []; for (let i = 0; i < faces.length; i += 2) pf.push(faces[i]!);
  shuffled(rng, pf).forEach((f, i) => { pairs![i]![0].face = f; pairs![i]![1].face = f; });
  b.shuffles++; b.history = []; b.plan = pairs.map(([a, c]) => [a.id, c.id]);
}

export const cleared = (b: Board) => b.tiles.every((t) => t.gone);
