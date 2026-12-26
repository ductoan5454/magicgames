// Free Cells: an original take on the classic FreeCell patience. Pure logic, no DOM.
import { createRng, shuffle } from '@magic-games/game-engine';

export interface Card { rank: number; suit: number } // rank 1..13, suit 0♠ 1♥ 2♣ 3♦
export interface State { cols: Card[][]; cells: (Card | null)[]; found: number[]; moves: number }
export type Loc = { kind: 'col'; i: number } | { kind: 'cell'; i: number } | { kind: 'found'; i: number };

export const red = (c: Card) => c.suit === 1 || c.suit === 3;

export function deal(seed: number): State {
  const cards: Card[] = [];
  for (let s = 0; s < 4; s++) for (let r = 1; r <= 13; r++) cards.push({ rank: r, suit: s });
  shuffle(createRng(seed), cards);
  const cols: Card[][] = Array.from({ length: 8 }, () => []);
  cards.forEach((c, i) => cols[i % 8]!.push(c));
  return { cols, cells: [null, null, null, null], found: [0, 0, 0, 0], moves: 0 };
}

export const clone = (s: State): State => ({ cols: s.cols.map(c => [...c]), cells: [...s.cells], found: [...s.found], moves: s.moves });
export const won = (s: State) => s.found.every(f => f === 13);

/** Can `a` sit on `b` in a column? */
export const stacks = (a: Card, b: Card) => a.rank === b.rank - 1 && red(a) !== red(b);

/** Index where the movable ordered run at the bottom of column i begins. */
export function runStart(col: Card[]): number {
  let k = col.length - 1;
  while (k > 0 && stacks(col[k]!, col[k - 1]!)) k--;
  return k;
}

/** Most cards that can move at once (to an empty column, pass toEmpty so it doesn't count itself). */
export function capacity(s: State, toEmpty: boolean): number {
  const free = s.cells.filter(c => !c).length;
  const empty = s.cols.filter(c => c.length === 0).length - (toEmpty ? 1 : 0);
  return (free + 1) * Math.pow(2, Math.max(0, empty));
}

export function canFound(s: State, c: Card): boolean { return s.found[c.suit] === c.rank - 1; }

/** Move `count` cards from the bottom of a location to another. Returns false if illegal. */
export function move(s: State, from: Loc, to: Loc, count = 1): boolean {
  if (from.kind === 'found') return false;
  let cards: Card[];
  if (from.kind === 'cell') { const c = s.cells[from.i]; if (!c || count !== 1) return false; cards = [c]; }
  else {
    const col = s.cols[from.i]!;
    if (count < 1 || count > col.length) return false;
    cards = col.slice(col.length - count);
    for (let k = 1; k < cards.length; k++) if (!stacks(cards[k]!, cards[k - 1]!)) return false;
  }
  const head = cards[0]!;
  if (to.kind === 'found') {
    if (cards.length !== 1 || to.i !== head.suit || !canFound(s, head)) return false;
    s.found[head.suit] = head.rank;
  } else if (to.kind === 'cell') {
    if (cards.length !== 1 || s.cells[to.i]) return false;
    s.cells[to.i] = head;
  } else {
    if (from.kind === 'col' && from.i === to.i) return false;
    const dst = s.cols[to.i]!, top = dst[dst.length - 1];
    if (top && !stacks(head, top)) return false;
    if (cards.length > capacity(s, !top)) return false;
    dst.push(...cards);
  }
  if (from.kind === 'cell') s.cells[from.i] = null; else s.cols[from.i]!.splice(s.cols[from.i]!.length - count, count);
  s.moves++;
  return true;
}

/** A card is safe to auto-play when both opposite-colour cards one rank lower are already home. */
export function safeHome(s: State, c: Card): boolean {
  if (!canFound(s, c)) return false;
  if (c.rank <= 2) return true;
  const opp = red(c) ? [0, 2] : [1, 3];
  return opp.every(o => s.found[o]! >= c.rank - 1);
}

/** Play every safe card home; returns how many moved. */
export function autoPlay(s: State): number {
  let n = 0, again = true;
  while (again) {
    again = false;
    for (let i = 0; i < 4; i++) { const c = s.cells[i]; if (c && safeHome(s, c)) { move(s, { kind: 'cell', i }, { kind: 'found', i: c.suit }); n++; again = true; } }
    for (let i = 0; i < 8; i++) { const col = s.cols[i]!, c = col[col.length - 1]; if (c && safeHome(s, c)) { move(s, { kind: 'col', i }, { kind: 'found', i: c.suit }); n++; again = true; } }
  }
  return n;
}

/** Best single destination for tapping a card at (col i, index k) or a free cell. */
export function bestMove(s: State, from: Loc, index?: number): { to: Loc; count: number } | null {
  let cards: Card[];
  if (from.kind === 'cell') { const c = s.cells[from.i]; if (!c) return null; cards = [c]; }
  else if (from.kind === 'col') {
    const col = s.cols[from.i]!; if (!col.length) return null;
    const k = index ?? runStart(col);
    if (k < runStart(col)) return null;
    cards = col.slice(k);
  } else return null;
  const head = cards[0]!, n = cards.length;
  if (n === 1 && canFound(s, head)) return { to: { kind: 'found', i: head.suit }, count: 1 };
  // Prefer a non-empty column, then an empty column, then a free cell.
  for (let i = 0; i < 8; i++) {
    if (from.kind === 'col' && from.i === i) continue;
    const top = s.cols[i]!.at(-1);
    if (top && stacks(head, top) && n <= capacity(s, false)) return { to: { kind: 'col', i }, count: n };
  }
  const emptyI = s.cols.findIndex(c => c.length === 0);
  if (emptyI >= 0 && !(from.kind === 'col' && s.cols[from.i]!.length === n)) {
    const cnt = Math.min(n, capacity(s, true));
    return { to: { kind: 'col', i: emptyI }, count: cnt };
  }
  const cell = s.cells.findIndex(c => !c);
  if (n === 1 && from.kind === 'col' && cell >= 0) return { to: { kind: 'cell', i: cell }, count: 1 };
  return null;
}

const key = (s: State) => s.found.join(',') + '|' + s.cells.map(c => (c ? c.rank * 4 + c.suit : 0)).sort().join(',') + '|' + s.cols.map(c => c.map(x => x.rank * 4 + x.suit).join('.')).sort().join('/');

type Mv = { from: Loc; to: Loc; count: number };

/** Safe auto-play that also records the moves it makes. */
function autoRecord(s: State, out: Mv[]): void {
  let again = true;
  while (again) {
    again = false;
    for (let i = 0; i < 4; i++) { const c = s.cells[i]; if (c && safeHome(s, c)) { const mv: Mv = { from: { kind: 'cell', i }, to: { kind: 'found', i: c.suit }, count: 1 }; move(s, mv.from, mv.to); out.push(mv); again = true; } }
    for (let i = 0; i < 8; i++) { const c = s.cols[i]!.at(-1); if (c && safeHome(s, c)) { const mv: Mv = { from: { kind: 'col', i }, to: { kind: 'found', i: c.suit }, count: 1 }; move(s, mv.from, mv.to); out.push(mv); again = true; } }
  }
}

/** Lower is better: cards still out, cells in use, disorder, and how deep the next needed cards are buried. */
function score(s: State): number {
  let h = (52 - s.found.reduce((a, b) => a + b, 0)) * 6 + s.cells.filter(Boolean).length * 3;
  for (const col of s.cols) {
    for (let k = 1; k < col.length; k++) if (!stacks(col[k]!, col[k - 1]!)) h += 2;
    col.forEach((c, k) => { if (c.rank <= s.found[c.suit]! + 2) h += (col.length - 1 - k) * 1.5; });
  }
  h -= s.cols.filter(c => !c.length).length * 4;
  return h;
}

/** Greedy best-first solver; returns the move list or null within the node budget. */
export function solve(start: State, limit = 60000): Mv[] | null {
  interface Node { s: State; parent: Node | null; mvs: Mv[]; f: number; g: number }
  const root: Node = { s: clone(start), parent: null, mvs: [], f: 0, g: 0 };
  autoRecord(root.s, root.mvs);
  const heap: Node[] = [root];
  const push = (n: Node) => { heap.push(n); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p]!.f <= heap[i]!.f) break; [heap[p], heap[i]] = [heap[i]!, heap[p]!]; i = p; } };
  const pop = (): Node => { const top = heap[0]!, last = heap.pop()!; if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = i * 2 + 1, r = l + 1; let m = i; if (l < heap.length && heap[l]!.f < heap[m]!.f) m = l; if (r < heap.length && heap[r]!.f < heap[m]!.f) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i]!, heap[m]!]; i = m; } } return top; };
  const seen = new Set<string>([key(root.s)]);
  let budget = limit;
  while (heap.length && budget-- > 0) {
    const n = pop();
    if (won(n.s)) { const out: Mv[] = []; for (let x: Node | null = n; x; x = x.parent) out.unshift(...x.mvs); return out; }
    for (const c of candidates(n.s)) {
      const s2 = clone(n.s);
      if (!move(s2, c.from, c.to, c.count)) continue;
      const mvs: Mv[] = [{ from: c.from, to: c.to, count: c.count }];
      autoRecord(s2, mvs);
      const k = key(s2); if (seen.has(k)) continue; seen.add(k);
      push({ s: s2, parent: n, mvs, g: n.g + 1, f: score(s2) + (n.g + 1) * 0.05 });
    }
  }
  return null;
}

function candidates(s: State): Array<{ from: Loc; to: Loc; count: number; score: number }> {
  const out: Array<{ from: Loc; to: Loc; count: number; score: number }> = [];
  const froms: Array<{ loc: Loc; cards: Card[] }> = [];
  s.cells.forEach((c, i) => { if (c) froms.push({ loc: { kind: 'cell', i }, cards: [c] }); });
  s.cols.forEach((col, i) => { if (col.length) froms.push({ loc: { kind: 'col', i }, cards: col.slice(runStart(col)) }); });
  for (const f of froms) {
    const last = f.cards[f.cards.length - 1]!;
    if (canFound(s, last)) out.push({ from: f.loc, to: { kind: 'found', i: last.suit }, count: 1, score: 100 + (14 - last.rank) });
    for (let n = f.cards.length; n >= 1; n--) {
      const head = f.cards[f.cards.length - n]!;
      for (let i = 0; i < 8; i++) {
        if (f.loc.kind === 'col' && f.loc.i === i) continue;
        const dst = s.cols[i]!, top = dst.at(-1);
        if (top ? stacks(head, top) && n <= capacity(s, false) : n <= capacity(s, true) && !(f.loc.kind === 'col' && s.cols[f.loc.i]!.length === n)) {
          const srcCol = f.loc.kind === 'col' ? s.cols[f.loc.i]! : null;
          const uncover = srcCol ? srcCol.length - n : 0;
          out.push({ from: f.loc, to: { kind: 'col', i }, count: n, score: (top ? 50 : 10) + n * 2 - uncover * 0.5 + (f.loc.kind === 'cell' ? 30 : 0) });
        }
      }
    }
    if (f.loc.kind === 'col') { const cell = s.cells.findIndex(c => !c); if (cell >= 0) out.push({ from: f.loc, to: { kind: 'cell', i: cell }, count: 1, score: 1 - s.cols[f.loc.i]!.length * 0.3 }); }
  }
  return out.sort((a, b) => b.score - a.score);
}

export function hint(s: State): { from: Loc; to: Loc; count: number } | null {
  const p = solve(s, 20000);
  if (p && p.length) return p[0]!;
  const c = candidates(s).find(c => c.to.kind !== 'cell' || c.score > 0);
  return c ? { from: c.from, to: c.to, count: c.count } : null;
}
