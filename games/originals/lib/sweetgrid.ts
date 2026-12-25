/** Falling pieces shared by the sweets puzzles: every open stretch of a column settles and refills from its own top. */
export interface Tile { id: number; c: number; sp: string }
export function settle<T extends Tile>(grid: (T | null)[], cols: number, rows: number, blocked: (i: number) => boolean, make: () => T): { id: number; i: number; drop: number; born: boolean }[] {
  const out: { id: number; i: number; drop: number; born: boolean }[] = [];
  for (let c = 0; c < cols; c++) {
    let r = rows - 1;
    while (r >= 0) {
      if (blocked(r * cols + c)) { r--; continue; }
      let top = r; while (top > 0 && !blocked((top - 1) * cols + c)) top--;
      const keep: { p: T; r: number }[] = []; for (let k = r; k >= top; k--) { const p = grid[k * cols + c]; if (p) keep.push({ p, r: k }); }
      const missing = r - top + 1 - keep.length;
      for (let k = r, n = 0; k >= top; k--, n++) {
        const i = k * cols + c, old = keep[n];
        if (old) { grid[i] = old.p; if (old.r !== k) out.push({ id: old.p.id, i, drop: k - old.r, born: false }); } else { const p = make(); grid[i] = p; out.push({ id: p.id, i, drop: missing, born: true }); }
      }
      r = top - 1;
    }
  }
  return out;
}
