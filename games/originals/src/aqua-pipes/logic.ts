export const N_ = 1, E_ = 2, S_ = 4, W_ = 8;
export interface State { n: number; cells: number[]; solution: number[]; src: number; moves: number; level: number; locked: boolean[] }
type Rng = () => number;

export const rot = (m: number) => ((m << 1) | (m >> 3)) & 15;
const DIR = [[0, -1, N_, S_], [1, 0, E_, W_], [0, 1, S_, N_], [-1, 0, W_, E_]] as const;

export const sizeFor = (level: number) => Math.min(9, 4 + Math.floor(level / 3));

export function newLevel(level: number, rng: Rng): State {
  const n = sizeFor(level), total = n * n, cells = Array(total).fill(0), seen = Array(total).fill(false);
  const src = Math.floor(n / 2) * n + Math.floor(n / 2);
  const stack = [src]; seen[src] = true;
  while (stack.length) {
    // pick from the end mostly (long winding pipes), sometimes from anywhere (more branches)
    const k = rng() < 0.75 ? stack.length - 1 : Math.floor(rng() * stack.length), cur = stack[k]!;
    const x = cur % n, y = Math.floor(cur / n);
    const opts = DIR.filter(([dx, dy]) => { const nx = x + dx, ny = y + dy; return nx >= 0 && ny >= 0 && nx < n && ny < n && !seen[ny * n + nx]; });
    if (!opts.length) { stack.splice(k, 1); continue; }
    const [dx, dy, a, b] = opts[Math.floor(rng() * opts.length)]!;
    const nb = (y + dy) * n + x + dx;
    cells[cur] |= a; cells[nb] |= b; seen[nb] = true; stack.push(nb);
  }
  const solution = cells.slice();
  for (let i = 0; i < total; i++) { const r = Math.floor(rng() * 4); for (let k = 0; k < r; k++) cells[i] = rot(cells[i]); }
  const s: State = { n, cells, solution, src, moves: 0, level, locked: Array(total).fill(false) };
  if (solved(s)) { s.cells[0] = rot(s.cells[0]!); if (s.cells[0] === s.solution[0]) s.cells[0] = rot(s.cells[0]!); }
  return s;
}

export function connected(s: State): boolean[] {
  const on = Array(s.n * s.n).fill(false), q = [s.src]; on[s.src] = true;
  while (q.length) {
    const c = q.pop()!, x = c % s.n, y = Math.floor(c / s.n);
    for (const [dx, dy, a, b] of DIR) {
      const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= s.n || ny >= s.n) continue;
      const nb = ny * s.n + nx;
      if (!on[nb] && s.cells[c]! & a && s.cells[nb]! & b) { on[nb] = true; q.push(nb); }
    }
  }
  return on;
}

export const solved = (s: State) => connected(s).every(Boolean);

export function rotateCell(s: State, i: number): boolean {
  if (s.locked[i] || solved(s)) return false;
  s.cells[i] = rot(s.cells[i]!); s.moves++;
  return true;
}

/** Minimum rotations needed (each cell independently: straight pipes have period 2, crosses period 1). */
export function par(s: State): number {
  let p = 0;
  for (let i = 0; i < s.cells.length; i++) {
    let m = s.cells[i]!, k = 0;
    while (m !== s.solution[i] && k < 4) { m = rot(m); k++; }
    p += k;
  }
  return p;
}

export function hint(s: State): number {
  for (let i = 0; i < s.cells.length; i++) if (s.cells[i] !== s.solution[i] && !s.locked[i]) {
    while (s.cells[i] !== s.solution[i]) s.cells[i] = rot(s.cells[i]!);
    s.locked[i] = true; s.moves += 1; return i;
  }
  return -1;
}
