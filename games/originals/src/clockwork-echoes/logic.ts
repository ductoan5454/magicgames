/**
 * Clockwork Echoes: rewind time and work together with your own earlier selves.
 * Every run starts at the same moment. An echo repeats the moves you recorded; when its record ends, it stands still.
 * All figures move at the same time, and a door can be entered when it is open at the start of the step.
 *
 * Map: # wall · . floor · S start · E exit · a b c plates · A B C doors open while a plate of that colour is held ·
 * x y z doors that are shut while plate a b c is held · l lever, L door it opens for the rest of the run · ^ > v < one-way · * crystal
 */
export type Move = 'U' | 'R' | 'D' | 'L' | 'W';
export const MOVES: Move[] = ['U', 'R', 'D', 'L', 'W'];
export const DX = [0, 1, 0, -1, 0], DY = [-1, 0, 1, 0, 0];
export interface Level { rows: string[]; echoes: number; par: number; plan: string[] }
export interface Maze { w: number; h: number; cell: string[]; start: number; exit: number; crystals: number[]; next: Int8Array }
export interface World { t: number; at: number[]; lever: boolean; got: number }

export function parse(rows: string[]): Maze {
  const w = rows[0]!.length, h = rows.length, cell = rows.join('').split(''), next = new Int8Array(w * h * 5).fill(-1);
  const dirOf = (c: string) => '^>v<'.indexOf(c);
  for (let p = 0; p < cell.length; p++) {
    if (cell[p] === '#') continue; next[p * 5 + 4] = p;
    for (let d = 0; d < 4; d++) {
      const x = (p % w) + DX[d]!, y = Math.floor(p / w) + DY[d]!; if (x < 0 || y < 0 || x >= w || y >= h) continue;
      const q = y * w + x, here = dirOf(cell[p]!), there = dirOf(cell[q]!); if (cell[q] === '#' || (here >= 0 && here !== d) || (there >= 0 && there === (d + 2) % 4)) continue;
      next[p * 5 + d] = q;
    }
  }
  return { w, h, cell, start: cell.indexOf('S'), exit: cell.indexOf('E'), crystals: cell.map((c, p) => (c === '*' ? p : -1)).filter((p) => p >= 0), next };
}
export const fresh = (m: Maze, figures: number): World => ({ t: 0, at: Array(figures).fill(m.start) as number[], lever: false, got: 0 });
/** Is the door on this tile open right now? Tiles without a door count as open. */
export function open(m: Maze, w: World, p: number): boolean {
  const c = m.cell[p]!, n = 'ABC'.indexOf(c), i = 'xyz'.indexOf(c);
  if (c === 'L') return w.lever; if (n < 0 && i < 0) return true;
  const held = w.at.some((q) => m.cell[q] === 'abc'[n < 0 ? i : n]); return n >= 0 ? held : !held;
}
/** Moves all figures one step. Returns for each whether it was stopped by a wall or a shut door. */
export function tick(m: Maze, w: World, moves: Move[]): boolean[] {
  const blocked = w.at.map(() => false);
  const to = w.at.map((p, i) => { const mv = moves[i] ?? 'W', q = m.next[p * 5 + MOVES.indexOf(mv)]!; if (q < 0 || (q !== p && !open(m, w, q))) { blocked[i] = true; return p; } return q; });
  w.at = to; w.t++;
  for (const p of to) { if (m.cell[p] === 'l') w.lever = true; const c = m.crystals.indexOf(p); if (c >= 0) w.got |= 1 << c; }
  return blocked;
}
export const won = (m: Maze, w: World) => w.at[w.at.length - 1] === m.exit && w.got === (1 << m.crystals.length) - 1;
/** Plays recorded runs plus a last one; true when the last figure leaves with every crystal. */
export function check(rows: string[], plan: string[]): boolean {
  const m = parse(rows); for (let k = 1; k <= plan.length; k++) { const w = fresh(m, k), len = plan[k - 1]!.length; for (let t = 0; t < len; t++) if (tick(m, w, plan.slice(0, k).map((r) => (r[t] ?? 'W') as Move)).some(Boolean)) return false; if (k === plan.length) return won(m, w); }
  return false;
}

let mark: Int32Array | null = null, prev: Int32Array | null = null, stamp = 0;
/**
 * Shortest common plan for a number of figures, found by breadth-first search over all of them at once.
 * Among equally short plans it prefers standing still, so the plans read well as hints.
 * A move must be possible in every run in which its figure takes part, so an echo never gets out of step.
 */
export function solve(rows: string[], figures: number, limit = 60): { plan: string[]; steps: number; seen: number; helped: number } | null {
  const m = parse(rows), size = m.w * m.h; if (size > 64 || m.start < 0 || m.exit < 0) return null;
  const B = 18, full = (1 << m.crystals.length) - 1; mark ??= new Int32Array(1 << 23); prev ??= new Int32Array(1 << 23); stamp++;
  const plate = m.cell.map((c) => 'abc'.indexOf(c)), door = m.cell.map((c) => 'ABC'.indexOf(c)), anti = m.cell.map((c) => 'xyz'.indexOf(c)), lever = m.cell.map((c) => c === 'l'), lock = m.cell.map((c) => c === 'L'), gem = m.cell.map((_, p) => m.crystals.indexOf(p));
  const can = (q: number, i: number, held: number[], lv: number) => { if (door[q]! < 0 && anti[q]! < 0 && !lock[q]) return true; for (let w = i; w < figures; w++) { if (lock[q] ? !((lv >> w) & 1) : door[q]! >= 0 ? !((held[w]! >> door[q]!) & 1) : (held[w]! >> anti[q]!) & 1) return false; } return true; };
  const first = m.start | (figures > 1 ? m.start << 6 : 0) | (figures > 2 ? m.start << 12 : 0); let front = [first], seen = 1; mark[first] = stamp; prev[first] = -1;
  const p = [0, 0, 0], held = [0, 0, 0];
  for (let t = 0; t < limit && front.length; t++) {
    const grown: number[] = [];
    for (const s of front) {
      p[0] = s & 63; p[1] = (s >> 6) & 63; p[2] = (s >> 12) & 63; const lv = (s >> B) & 7, got = s >> (B + 3); let h = 0; for (let w = 0; w < figures; w++) { if (plate[p[w]!]! >= 0) h |= 1 << plate[p[w]!]!; held[w] = h; }
      const go = (i: number, acc: number, l: number, g: number): number => {
        if (i === figures) { const n = acc | (l << B) | (g << (B + 3)); if (mark![n] === stamp) return -1; mark![n] = stamp; prev![n] = s; seen++; grown.push(n); return ((acc >> (6 * (figures - 1))) & 63) === m.exit && g === full ? n : -1; }
        for (const d of [4, 0, 1, 2, 3]) { const q = m.next[p[i]! * 5 + d]!; if (q < 0 || (d < 4 && !can(q, i, held, lv))) continue; let l2 = l; if (lever[q]) for (let w = i; w < figures; w++) l2 |= 1 << w; const r = go(i + 1, acc | (q << (6 * i)), l2, gem[q]! >= 0 ? g | (1 << gem[q]!) : g); if (r >= 0) return r; }
        return -1;
      };
      const end = go(0, 0, lv, got);
      if (end >= 0) {
        const path: number[] = []; for (let n = end; n >= 0; n = prev[n]!) path.unshift(n); const plan: string[] = []; let helped = 0;
        for (let i = 0; i < figures; i++) { let r = ''; for (let k = 1; k < path.length; k++) { const a = (path[k - 1]! >> (6 * i)) & 63, b = (path[k]! >> (6 * i)) & 63; r += MOVES[[0, 1, 2, 3, 4].find((d) => m.next[a * 5 + d] === b)!]; if (a !== b && (door[b]! >= 0 || lock[b] || anti[b]! >= 0)) helped++; } plan.push(i < figures - 1 ? r.replace(/W+$/, '') : r); }
        return { plan, steps: path.length - 1, seen, helped };
      }
    }
    front = grown;
  }
  return null;
}
