import { createRng, randInt, type Rng } from '@magic-games/game-engine';

/**
 * Tile Trio: layered tiles; tap a tile that nothing covers to move it to the 7-slot tray. Three of a kind in the tray
 * vanish. Fill the tray and you lose. Levels are dealt so that a winning order always exists: we pick tiles in an
 * order where each one is uncovered when taken, and give every three consecutive tiles of that order the same face.
 */
export const TW = 60, TH = 66, TRAY = 7;
export interface Tile { id: number; x: number; y: number; z: number; face: number; gone: boolean }
export interface Level { tiles: Tile[]; tray: Tile[]; faces: number; moves: number; undo: number; over: boolean; won: boolean; history: Tile[]; solution: number[] }

export function overlaps(a: Tile, b: Tile) { return Math.abs(a.x - b.x) < TW - 4 && Math.abs(a.y - b.y) < TH - 4; }
export const isFree = (l: Level, t: Tile) => !t.gone && !l.tray.includes(t) && !l.tiles.some((o) => o !== t && !o.gone && !l.tray.includes(o) && o.z > t.z && overlaps(o, t));
export const onBoard = (l: Level) => l.tiles.filter((t) => !t.gone && !l.tray.includes(t));

export function levelSpec(n: number) {
  return { triples: Math.min(36, 6 + n * 3), faces: Math.min(14, 4 + n), layers: Math.min(5, 2 + Math.floor(n / 2)) };
}

export function generate(n: number, seed = n * 9973): Level {
  const rng: Rng = createRng(seed);
  const { triples, faces, layers } = levelSpec(n);
  const count = triples * 3;
  // Positions: each layer is a grid offset by half a tile, so upper tiles cover parts of four below.
  const tiles: Tile[] = [];
  const cols = 7, rows = 7;
  let id = 0;
  for (let z = 0; z < layers && tiles.length < count; z++) {
    const off = z % 2 ? 0.5 : 0, shrink = Math.floor(z / 2);
    const cells: Array<[number, number]> = [];
    for (let r = shrink; r < rows - shrink - (off ? 1 : 0); r++) for (let c = shrink; c < cols - shrink - (off ? 1 : 0); c++) cells.push([c + off, r + off]);
    const want = z === layers - 1 ? count - tiles.length : Math.min(count - tiles.length, Math.ceil(count / layers) + 2);
    for (let i = cells.length - 1; i > 0; i--) { const j = randInt(rng, i + 1); [cells[i], cells[j]] = [cells[j]!, cells[i]!]; }
    for (const [c, r] of cells.slice(0, want)) tiles.push({ id: id++, x: c * TW, y: r * TH, z, face: -1, gone: false });
  }
  while (tiles.length < count) tiles.push({ id: id++, x: randInt(rng, cols) * TW, y: randInt(rng, rows) * TH, z: layers, face: -1, gone: false });
  // Winning order: repeatedly take a random uncovered tile.
  const l: Level = { tiles, tray: [], faces, moves: 0, undo: 3, over: false, won: false, history: [], solution: [] };
  const order: Tile[] = [];
  while (order.length < tiles.length) {
    const free = tiles.filter((t) => !t.gone && !l.tiles.some((o) => o !== t && !o.gone && o.z > t.z && overlaps(o, t)));
    const t = free[randInt(rng, free.length)]!;
    t.gone = true; order.push(t);
  }
  const faceOrder = Array.from({ length: triples }, (_, i) => i % faces);
  for (let i = faceOrder.length - 1; i > 0; i--) { const j = randInt(rng, i + 1); [faceOrder[i], faceOrder[j]] = [faceOrder[j]!, faceOrder[i]!]; }
  order.forEach((t, i) => { t.face = faceOrder[Math.floor(i / 3)]!; t.gone = false; });
  l.solution = order.map((t) => t.id);
  return l;
}

export type PickResult = 'none' | 'tray' | 'match' | 'lose' | 'win';
export function pick(l: Level, id: number): PickResult {
  const t = l.tiles.find((x) => x.id === id);
  if (l.over || !t || !isFree(l, t)) return 'none';
  // Keep same faces together in the tray, like sorting cards in a hand.
  const at = l.tray.map((x) => x.face).lastIndexOf(t.face);
  if (at >= 0) l.tray.splice(at + 1, 0, t); else l.tray.push(t);
  l.history.push(t); l.moves++;
  const same = l.tray.filter((x) => x.face === t.face);
  let res: PickResult = 'tray';
  if (same.length === 3) {
    for (const s of same) s.gone = true;
    l.tray = l.tray.filter((x) => !x.gone);
    l.history = l.history.filter((x) => !x.gone);
    res = 'match';
  }
  if (l.tiles.every((x) => x.gone)) { l.over = true; l.won = true; return 'win'; }
  if (l.tray.length >= TRAY) { l.over = true; return 'lose'; }
  return res;
}

/** Puts the last tile that is still in the tray back on the board. */
export function undo(l: Level): boolean {
  if (l.over || l.undo <= 0 || !l.history.length) return false;
  const t = l.history.pop()!;
  l.tray = l.tray.filter((x) => x !== t);
  l.undo--;
  return true;
}

/**
 * A sensible next tile: finish a set if the tray and the free tiles allow it; otherwise follow the dealt winning order
 * (its next tile that is still on the board and uncovered); otherwise the free tile that uncovers the most.
 */
export function hint(l: Level): Tile | null {
  const free = l.tiles.filter((t) => isFree(l, t));
  if (!free.length) return null;
  const inTray = (f: number) => l.tray.filter((x) => x.face === f).length;
  for (const need of [1, 2]) {
    const f = free.find((t) => inTray(t.face) === 3 - need && free.filter((x) => x.face === t.face).length >= need);
    if (f) return f;
  }
  const room = TRAY - l.tray.length;
  if (room > 3) for (const id of l.solution) { const t = l.tiles.find((x) => x.id === id)!; if (t.gone || l.tray.includes(t)) continue; if (isFree(l, t)) return t; break; }
  const freeThree = free.find((t) => free.filter((x) => x.face === t.face).length >= 3);
  if (freeThree) return freeThree;
  const uncovers = (t: Tile) => l.tiles.filter((o) => !o.gone && o.z < t.z && overlaps(o, t)).length;
  return [...free].sort((a, b) => inTray(b.face) - inTray(a.face) || uncovers(b) - uncovers(a))[0]!;
}
