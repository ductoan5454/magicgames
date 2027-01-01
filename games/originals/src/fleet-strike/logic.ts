export const N = 10, SHIPS = [5, 4, 3, 3, 2];
export interface Ship { cells: number[]; hits: number }
export interface Board { ships: Ship[]; shots: (0 | 1 | 2)[]; owner: number[] } // shots: 0 none, 1 miss, 2 hit; owner: ship index or -1
export interface State { boards: [Board, Board]; turn: 0 | 1; winner: -1 | 0 | 1; level: number; aiQueue: number[]; lastShot: number[] }
type Rng = () => number;

export function randomBoard(rng: Rng): Board {
  for (;;) {
    const owner = Array<number>(N * N).fill(-1), ships: Ship[] = [];
    let ok = true;
    for (let si = 0; si < SHIPS.length && ok; si++) {
      const len = SHIPS[si]!; let placed = false;
      for (let tries = 0; tries < 200 && !placed; tries++) {
        const horiz = rng() < 0.5, x = Math.floor(rng() * (horiz ? N - len + 1 : N)), y = Math.floor(rng() * (horiz ? N : N - len + 1));
        const cells = Array.from({ length: len }, (_, k) => (horiz ? y * N + x + k : (y + k) * N + x));
        // keep ships from touching each other (including diagonals)
        const clear = cells.every((c) => { const cx = c % N, cy = Math.floor(c / N); for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const nx = cx + dx, ny = cy + dy; if (nx >= 0 && ny >= 0 && nx < N && ny < N && owner[ny * N + nx] !== -1) return false; } return true; });
        if (!clear) continue;
        for (const c of cells) owner[c] = si;
        ships.push({ cells, hits: 0 }); placed = true;
      }
      if (!placed) ok = false;
    }
    if (ok) return { ships, shots: Array(N * N).fill(0), owner };
  }
}

export function newGame(rng: Rng, level: number): State {
  return { boards: [randomBoard(rng), randomBoard(rng)], turn: 0, winner: -1, level, aiQueue: [], lastShot: [-1, -1] };
}

export const sunk = (b: Board, i: number) => b.ships[i]!.hits >= b.ships[i]!.cells.length;
export const allSunk = (b: Board) => b.ships.every((_, i) => sunk(b, i));

/** Fire at cell c of the opponent's board. Returns 'miss' | 'hit' | 'sunk' | 'invalid'. A hit lets you fire again. */
export function fire(s: State, c: number): 'miss' | 'hit' | 'sunk' | 'invalid' {
  if (s.winner >= 0) return 'invalid';
  const target = s.boards[s.turn === 0 ? 1 : 0];
  if (c < 0 || c >= N * N || target.shots[c]) return 'invalid';
  s.lastShot[s.turn] = c;
  const o = target.owner[c]!;
  if (o < 0) { target.shots[c] = 1; s.turn = s.turn === 0 ? 1 : 0; return 'miss'; }
  target.shots[c] = 2; target.ships[o]!.hits++;
  if (sunk(target, o)) {
    // mark the water around a sunk ship, since ships never touch
    for (const k of target.ships[o]!.cells) { const x = k % N, y = Math.floor(k / N); for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const nx = x + dx, ny = y + dy; if (nx >= 0 && ny >= 0 && nx < N && ny < N && !target.shots[ny * N + nx]) target.shots[ny * N + nx] = 1; } }
    if (allSunk(target)) s.winner = s.turn;
    return 'sunk';
  }
  return 'hit';
}

/** Computer chooses a cell: hunt with parity, then target around hits. Level 0 shoots randomly. */
export function aiPick(s: State, rng: Rng): number {
  const b = s.boards[0];
  const free = (c: number) => c >= 0 && c < N * N && !b.shots[c];
  if (s.level > 0) {
    const hits = b.shots.map((v, i) => (v === 2 && b.owner[i]! >= 0 && !sunk(b, b.owner[i]!) ? i : -1)).filter((i) => i >= 0);
    if (hits.length) {
      const cand: number[] = [];
      if (hits.length >= 2) {
        const horiz = Math.floor(hits[0]! / N) === Math.floor(hits[1]! / N);
        const sorted = hits.slice().sort((a, b2) => a - b2), lo = sorted[0]!, hi = sorted[sorted.length - 1]!;
        if (horiz) { if (lo % N > 0) cand.push(lo - 1); if (hi % N < N - 1) cand.push(hi + 1); }
        else { cand.push(lo - N, hi + N); }
      }
      for (const h of hits) { const x = h % N; if (x > 0) cand.push(h - 1); if (x < N - 1) cand.push(h + 1); cand.push(h - N, h + N); }
      const ok = cand.filter(free);
      if (ok.length) return ok[0]!;
    }
    // hunt: score each free cell by how many ship placements of the remaining ships cover it
    const remaining = b.ships.filter((_, i) => !sunk(b, i)).map((sh) => sh.cells.length);
    const score = Array(N * N).fill(0);
    for (const len of remaining) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) for (const horiz of [true, false]) {
      if (horiz ? x + len > N : y + len > N) continue;
      const cells = Array.from({ length: len }, (_, k) => (horiz ? y * N + x + k : (y + k) * N + x));
      if (cells.every(free)) for (const c of cells) score[c]++;
    }
    let best = -1, bv = -1;
    for (let c = 0; c < N * N; c++) if (free(c)) { const v = score[c] + (s.level === 1 ? rng() * 6 : rng() * 0.5); if (v > bv) { bv = v; best = c; } }
    if (best >= 0) return best;
  }
  const opts = []; for (let c = 0; c < N * N; c++) if (free(c)) opts.push(c);
  return opts[Math.floor(rng() * opts.length)]!;
}
