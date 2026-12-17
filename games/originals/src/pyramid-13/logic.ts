export interface Card { rank: number; suit: number } // rank 1..13
export const ROWS = 7, PYR = 28, STOCK = 24, RECYCLES = 2;
export interface State {
  pyr: Card[]; stock: Card[]; pyrGone: boolean[]; stockGone: boolean[]; ptr: number; pass: number;
  sel: Ref | null; history: string[]; removed: number; seed: number;
}
export type Ref = { pile: 'pyr'; i: number } | { pile: 'waste' } | { pile: 'stock' };
type Rng = () => number;

export const rowOf = (i: number) => { let r = 0, n = 0; while (n + r + 1 <= i) { n += r + 1; r++; } return r; };
export const startOf = (r: number) => (r * (r + 1)) / 2;
/** Indices of the two cards that sit on top of pyramid card i (none for the bottom row). */
export function coveredBy(i: number): [number, number] | null {
  const r = rowOf(i); if (r === ROWS - 1) return null;
  const k = i - startOf(r), b = startOf(r + 1) + k; return [b, b + 1];
}
export const pyrFree = (gone: boolean[], i: number) => { if (gone[i]) return false; const c = coveredBy(i); return !c || (gone[c[0]] && gone[c[1]]); };
export function wasteTop(s: Pick<State, 'ptr' | 'stockGone'>): number { for (let k = s.ptr - 1; k >= 0; k--) if (!s.stockGone[k]) return k; return -1; }
export function stockTop(s: Pick<State, 'ptr' | 'stockGone'>): number { for (let k = s.ptr; k < STOCK; k++) if (!s.stockGone[k]) return k; return -1; }

function shuffled(rng: Rng): Card[] {
  const d: Card[] = []; for (let su = 0; su < 4; su++) for (let r = 1; r <= 13; r++) d.push({ rank: r, suit: su });
  for (let i = d.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [d[i], d[j]] = [d[j]!, d[i]!]; }
  return d;
}

/** Searches for a full clear; returns true if found within the node budget. */
export function solvable(pyr: Card[], stock: Card[], budget = 60000): boolean {
  const seen = new Set<string>(); let nodes = 0;
  const pg = Array<boolean>(PYR).fill(false), sg = Array<boolean>(STOCK).fill(false);
  const go = (ptr: number, pass: number, left: number): boolean => {
    if (left === 0) return true;
    if (++nodes > budget) return false;
    let key = ptr + ':' + pass + ':'; for (let i = 0; i < PYR; i++) key += pg[i] ? '1' : '0'; for (let i = 0; i < STOCK; i++) key += sg[i] ? '1' : '0';
    if (seen.has(key)) return false; seen.add(key);
    const free: { c: Card; p: number; take: () => void; undo: () => void }[] = [];
    for (let i = 0; i < PYR; i++) if (pyrFree(pg, i)) free.push({ c: pyr[i]!, p: 1, take: () => (pg[i] = true), undo: () => (pg[i] = false) });
    const w = wasteTop({ ptr, stockGone: sg }); if (w >= 0) free.push({ c: stock[w]!, p: 0, take: () => (sg[w] = true), undo: () => (sg[w] = false) });
    const st = stockTop({ ptr, stockGone: sg }); if (st >= 0) free.push({ c: stock[st]!, p: 0, take: () => (sg[st] = true), undo: () => (sg[st] = false) });
    for (const f of free) if (f.c.rank === 13) { f.take(); const ok = go(ptr, pass, left - f.p); f.undo(); if (ok) return true; }
    for (let a = 0; a < free.length; a++) for (let b = a + 1; b < free.length; b++) {
      const A = free[a]!, B = free[b]!; if (A.c.rank + B.c.rank !== 13) continue;
      A.take(); B.take(); const ok = go(ptr, pass, left - A.p - B.p); B.undo(); A.undo(); if (ok) return true;
    }
    if (st >= 0) { if (go(st + 1, pass, left)) return true; }
    else if (pass < RECYCLES && ptr > 0) { if (go(0, pass + 1, left)) return true; }
    return false;
  };
  return go(0, 0, PYR);
}

export function newDeal(rng: Rng, seed = 0): State {
  for (let tries = 0; ; tries++) {
    const d = shuffled(rng), pyr = d.slice(0, PYR), stock = d.slice(PYR);
    if (tries < 40 && !solvable(pyr, stock)) continue;
    return { pyr, stock, pyrGone: Array(PYR).fill(false), stockGone: Array(STOCK).fill(false), ptr: 0, pass: 0, sel: null, history: [], removed: 0, seed };
  }
}

const snap = (s: State) => JSON.stringify([s.pyrGone, s.stockGone, s.ptr, s.pass, s.removed]);
export function undo(s: State) { const h = s.history.pop(); if (!h) return; [s.pyrGone, s.stockGone, s.ptr, s.pass, s.removed] = JSON.parse(h); s.sel = null; }

export function cardOf(s: State, r: Ref): Card | null {
  if (r.pile === 'pyr') return pyrFree(s.pyrGone, r.i) ? s.pyr[r.i]! : null;
  const k = r.pile === 'waste' ? wasteTop(s) : stockTop(s); return k >= 0 ? s.stock[k]! : null;
}
function take(s: State, r: Ref) {
  if (r.pile === 'pyr') { s.pyrGone[r.i] = true; s.removed++; }
  else { const k = r.pile === 'waste' ? wasteTop(s) : stockTop(s); s.stockGone[k] = true; s.removed++; }
}
const same = (a: Ref, b: Ref) => a.pile === b.pile && (a.pile !== 'pyr' || (b.pile === 'pyr' && a.i === b.i));

/** Tap a card: kings go at once, otherwise select and pair to 13. Returns 'remove' | 'select' | 'none'. */
export function tap(s: State, r: Ref): 'remove' | 'select' | 'none' {
  const c = cardOf(s, r); if (!c) return 'none';
  if (c.rank === 13) { s.history.push(snap(s)); take(s, r); s.sel = null; return 'remove'; }
  if (!s.sel || same(s.sel, r)) { s.sel = s.sel && same(s.sel, r) ? null : r; return 'select'; }
  const o = cardOf(s, s.sel);
  if (o && o.rank + c.rank === 13) {
    s.history.push(snap(s));
    // take the stock card first so the waste index doesn't move under us
    const refs = [s.sel, r].sort((a, b) => (a.pile === 'stock' ? -1 : b.pile === 'stock' ? 1 : 0));
    for (const x of refs) take(s, x);
    s.sel = null; return 'remove';
  }
  s.sel = r; return 'select';
}

export function drawCard(s: State): boolean {
  s.sel = null;
  const st = stockTop(s);
  if (st >= 0) { s.history.push(snap(s)); s.ptr = st + 1; return true; }
  if (s.pass < RECYCLES && wasteTop(s) >= 0) { s.history.push(snap(s)); s.ptr = 0; s.pass++; return true; }
  return false;
}

export const cleared = (s: State) => s.pyrGone.every(Boolean);
export function hasMove(s: State): boolean {
  const free: Card[] = [];
  for (let i = 0; i < PYR; i++) if (pyrFree(s.pyrGone, i)) free.push(s.pyr[i]!);
  const w = wasteTop(s), st = stockTop(s); if (w >= 0) free.push(s.stock[w]!); if (st >= 0) free.push(s.stock[st]!);
  if (free.some((c) => c.rank === 13)) return true;
  for (let a = 0; a < free.length; a++) for (let b = a + 1; b < free.length; b++) if (free[a]!.rank + free[b]!.rank === 13) return true;
  return st >= 0 || (s.pass < RECYCLES && w >= 0);
}
