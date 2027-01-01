import { createRng, randInt, shuffle, type Rng } from '@magic-games/game-engine';

/**
 * Stacked-tile pair matching. Coordinates are in half-tile units (a tile covers x..x+2, y..y+2) so upper
 * layers can sit offset by half a tile. Deals are built by "removing" free pairs from the full layout and
 * labelling each pair, which guarantees every deal (and every reshuffle) can be cleared.
 */
export interface Tile { id: number; x: number; y: number; z: number; kind: number; gone: boolean }
export interface TempleState { tiles: Tile[]; score: number; pairs: number; moves: Array<[number, number]>; over: boolean; won: boolean; shuffles: number; rng: Rng }

export const KINDS = 17;

/** The temple: 8x5 floor, 6x3 hall, 4x2 shrine, 2x1 altar (68 tiles, 34 pairs). */
export function templeLayout(): Array<{ x: number; y: number; z: number }> {
  const out: Array<{ x: number; y: number; z: number }> = [];
  const layer = (z: number, cols: number, rows: number, x0: number, y0: number) => {
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) out.push({ x: x0 + c * 2, y: y0 + r * 2, z });
  };
  layer(0, 8, 5, 0, 0);
  layer(1, 6, 3, 2, 2);
  layer(2, 4, 2, 4, 3);
  layer(3, 2, 1, 6, 4);
  return out;
}

const overlaps = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.abs(a.x - b.x) < 2 && Math.abs(a.y - b.y) < 2;

/** A tile is free when nothing lies on it and its left or right side is open. */
export function isFree(tiles: Tile[], t: Tile): boolean {
  if (t.gone) return false;
  let left = false, right = false;
  for (const o of tiles) {
    if (o.gone || o === t) continue;
    if (o.z === t.z + 1 && overlaps(o, t)) return false;
    if (o.z === t.z && Math.abs(o.y - t.y) < 2) {
      if (o.x === t.x - 2) left = true;
      if (o.x === t.x + 2) right = true;
    }
  }
  return !(left && right);
}

/** Labels `slots` (positions still on the board) with `kinds` (an even multiset) so the result is solvable. */
function solvableLabels(slots: Tile[], kinds: number[], rng: Rng): boolean {
  for (let attempt = 0; attempt < 200; attempt++) {
    const sim = slots.map((t) => ({ ...t, gone: false }));
    const pairs: number[] = [];
    const bag = [...kinds].sort((a, b) => a - b);
    for (let i = 0; i < bag.length; i += 2) pairs.push(bag[i]!);
    shuffle(rng, pairs);
    let ok = true;
    for (const kind of pairs) {
      const free = sim.filter((t) => isFree(sim, t));
      if (free.length < 2) { ok = false; break; }
      const a = free.splice(randInt(rng, free.length), 1)[0]!;
      const b = free[randInt(rng, free.length)]!;
      a.kind = kind; b.kind = kind; a.gone = true; b.gone = true;
    }
    if (!ok) continue;
    sim.forEach((t, i) => { slots[i]!.kind = t.kind; });
    return true;
  }
  return false;
}

export function createTemple(seed: number): TempleState {
  const rng = createRng(seed);
  const tiles: Tile[] = templeLayout().map((p, id) => ({ ...p, id, kind: -1, gone: false }));
  const kinds: number[] = [];
  for (let k = 0; k < KINDS; k++) kinds.push(k, k, k, k);
  if (!solvableLabels(tiles, kinds, rng)) throw new Error('could not deal');
  return { tiles, score: 0, pairs: 0, moves: [], over: false, won: false, shuffles: 0, rng };
}

export function freePairs(s: TempleState): Array<[Tile, Tile]> {
  const free = s.tiles.filter((t) => isFree(s.tiles, t));
  const out: Array<[Tile, Tile]> = [];
  for (let i = 0; i < free.length; i++) for (let j = i + 1; j < free.length; j++) if (free[i]!.kind === free[j]!.kind) out.push([free[i]!, free[j]!]);
  return out;
}

/** Removes a matching free pair. Returns false (and changes nothing) for an illegal pick. */
export function match(s: TempleState, a: number, b: number): boolean {
  const ta = s.tiles[a], tb = s.tiles[b];
  if (!ta || !tb || a === b || ta.kind !== tb.kind || !isFree(s.tiles, ta) || !isFree(s.tiles, tb)) return false;
  ta.gone = tb.gone = true;
  s.moves.push([a, b]);
  s.pairs++;
  s.score += 10 + (ta.z + tb.z) * 5;
  s.won = s.tiles.every((t) => t.gone);
  s.over = !s.won && freePairs(s).length === 0 && s.shuffles >= MAX_SHUFFLES;
  return true;
}
export const MAX_SHUFFLES = 3;

export function undo(s: TempleState): boolean {
  const last = s.moves.pop();
  if (!last) return false;
  for (const i of last) s.tiles[i]!.gone = false;
  s.pairs--; s.score = Math.max(0, s.score - 15);
  s.won = false; s.over = false;
  return true;
}

/** Re-deals the remaining tiles in a solvable order. Limited per game. */
export function reshuffle(s: TempleState): boolean {
  if (s.shuffles >= MAX_SHUFFLES) return false;
  const left = s.tiles.filter((t) => !t.gone);
  if (!solvableLabels(left, left.map((t) => t.kind), s.rng)) return false;
  s.shuffles++;
  s.moves = []; // positions changed meaning; undo would be confusing across a shuffle
  return true;
}
