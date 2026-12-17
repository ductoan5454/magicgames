// Jigsaw Joy: an original jigsaw puzzle with generated pictures. Pure logic, no DOM.
export const BOARD = { x: 30, y: 130, w: 540, h: 405 };
export const TRAY = { x: 10, y: 580, w: 580, h: 400 };
export const SIZES = [{ cols: 4, rows: 3 }, { cols: 6, rows: 4 }, { cols: 8, rows: 6 }];
export const SNAP = 22;

export interface Piece {
  id: number; c: number; r: number;
  // edges: top, right, bottom, left; 0 flat, 1 tab out, -1 blank in
  edges: [number, number, number, number];
  x: number; y: number; // current top-left of the piece's cell box
  placed: boolean;
}
export interface Puzzle { cols: number; rows: number; pw: number; ph: number; pieces: Piece[]; order: number[]; moves: number }

export function cellPos(p: Puzzle, c: number, r: number) { return { x: BOARD.x + c * p.pw, y: BOARD.y + r * p.ph }; }

export function newPuzzle(size: number, rng: () => number): Puzzle {
  const { cols, rows } = SIZES[size]!;
  const pw = BOARD.w / cols, ph = BOARD.h / rows;
  const h: number[][] = [], v: number[][] = []; // h[r][c]: edge below piece (c,r); v[r][c]: edge right of piece
  for (let r = 0; r < rows; r++) { h.push([]); v.push([]); for (let c = 0; c < cols; c++) { h[r]!.push(rng() < 0.5 ? 1 : -1); v[r]!.push(rng() < 0.5 ? 1 : -1); } }
  const pieces: Piece[] = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const top = r === 0 ? 0 : -h[r - 1]![c]!;
    const bottom = r === rows - 1 ? 0 : h[r]![c]!;
    const left = c === 0 ? 0 : -v[r]![c - 1]!;
    const right = c === cols - 1 ? 0 : v[r]![c]!;
    pieces.push({ id: r * cols + c, c, r, edges: [top, right, bottom, left], x: 0, y: 0, placed: false });
  }
  const p: Puzzle = { cols, rows, pw, ph, pieces, order: pieces.map(x => x.id), moves: 0 };
  scatter(p, rng);
  return p;
}

/** Spread the loose pieces around the tray, shuffled. */
export function scatter(p: Puzzle, rng: () => number) {
  const loose = p.pieces.filter(x => !x.placed);
  const ids = loose.map(x => x.id);
  for (let i = ids.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [ids[i], ids[j]] = [ids[j]!, ids[i]!]; }
  const perRow = Math.max(1, Math.floor((TRAY.w - p.pw * 0.5) / (p.pw * 0.9)));
  const rows = Math.ceil(ids.length / perRow);
  const stepY = Math.min(p.ph * 1.05, (TRAY.h - p.ph * 1.2) / Math.max(1, rows - 1));
  ids.forEach((id, k) => {
    const pc = p.pieces[id]!, col = k % perRow, row = Math.floor(k / perRow);
    pc.x = TRAY.x + p.pw * 0.25 + col * ((TRAY.w - p.pw * 1.5) / Math.max(1, perRow - 1)) + (rng() - 0.5) * 10;
    pc.y = TRAY.y + p.ph * 0.2 + row * (rows > 1 ? stepY : 0) + (rng() - 0.5) * 10;
  });
  p.order = [...p.pieces.filter(x => x.placed).map(x => x.id), ...ids];
}

/** Drop a piece at (x, y). It snaps home when close enough. Returns true if it snapped. */
export function drop(p: Puzzle, id: number, x: number, y: number): boolean {
  const pc = p.pieces[id]!;
  if (pc.placed) return false;
  p.moves++;
  const home = cellPos(p, pc.c, pc.r);
  if (Math.hypot(x - home.x, y - home.y) <= SNAP) { pc.x = home.x; pc.y = home.y; pc.placed = true; p.order = [pc.id, ...p.order.filter(i => i !== pc.id)]; return true; }
  pc.x = Math.max(-p.pw * 0.3, Math.min(600 - p.pw * 0.7, x));
  pc.y = Math.max(100, Math.min(1000 - p.ph * 0.8, y));
  toTop(p, id);
  return false;
}
export function toTop(p: Puzzle, id: number) { p.order = [...p.order.filter(i => i !== id), id]; }

/** Topmost loose piece under the point (pieces are hit-tested on their cell box plus a little tab margin). */
export function pick(p: Puzzle, x: number, y: number): number | null {
  for (let k = p.order.length - 1; k >= 0; k--) {
    const pc = p.pieces[p.order[k]!]!;
    if (pc.placed) continue;
    const m = Math.min(p.pw, p.ph) * 0.12;
    if (x >= pc.x - m && x <= pc.x + p.pw + m && y >= pc.y - m && y <= pc.y + p.ph + m) return pc.id;
  }
  return null;
}

export const done = (p: Puzzle) => p.pieces.every(x => x.placed);
export const placedCount = (p: Puzzle) => p.pieces.filter(x => x.placed).length;

/** Outline of a piece as a list of drawing commands relative to its top-left; tab size scales with the cell. */
export function outline(p: Puzzle, pc: Piece): Array<['M' | 'L', number, number] | ['C', number, number, number, number, number, number]> {
  const w = p.pw, h = p.ph, out: Array<['M' | 'L', number, number] | ['C', number, number, number, number, number, number]> = [['M', 0, 0]];
  // Each side goes from corner a to corner b; the tab bulges along the outward normal times the edge sign.
  const side = (ax: number, ay: number, bx: number, by: number, nx: number, ny: number, e: number) => {
    if (!e) { out.push(['L', bx, by]); return; }
    const dx = bx - ax, dy = by - ay, t = Math.min(w, h) * 0.22 * e;
    const P = (u: number, n: number): [number, number] => [ax + dx * u + nx * n, ay + dy * u + ny * n];
    out.push(['L', ...P(0.36, 0)]);
    out.push(['C', ...P(0.4, 0), ...P(0.3, t), ...P(0.5, t)]);
    out.push(['C', ...P(0.7, t), ...P(0.6, 0), ...P(0.64, 0)]);
    out.push(['L', bx, by]);
  };
  side(0, 0, w, 0, 0, -1, pc.edges[0]);
  side(w, 0, w, h, 1, 0, pc.edges[1]);
  side(w, h, 0, h, 0, 1, pc.edges[2]);
  side(0, h, 0, 0, -1, 0, pc.edges[3]);
  return out;
}
