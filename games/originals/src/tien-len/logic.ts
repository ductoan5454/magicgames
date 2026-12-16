import { createRng, type Rng } from '@magic-games/game-engine';

/**
 * Tiến lên miền Nam. Card id 0..51: rank = floor(id / 4) (0 = 3 … 11 = A, 12 = 2), suit = id % 4 (0 ♠, 1 ♣, 2 ♦, 3 ♥).
 * A higher id is always the stronger single card.
 */
export const rankOf = (c: number) => Math.floor(c / 4);
export const suitOf = (c: number) => c % 4;
export const RANK_LABEL = ['3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A', '2'];
export const SUIT_LABEL = ['♠', '♣', '♦', '♥'];
const TWO = 12;

export type ComboType = 'single' | 'pair' | 'triple' | 'quad' | 'seq' | 'pairseq';
export interface Combo { type: ComboType; len: number; top: number; cards: number[] }

export function classify(cards: number[]): Combo | null {
  const cs = [...cards].sort((a, b) => a - b), n = cs.length;
  if (!n) return null;
  const top = cs[n - 1]!, ranks = cs.map(rankOf), same = ranks.every((r) => r === ranks[0]);
  if (n === 1) return { type: 'single', len: 1, top, cards: cs };
  if (same && n === 2) return { type: 'pair', len: 2, top, cards: cs };
  if (same && n === 3) return { type: 'triple', len: 3, top, cards: cs };
  if (same && n === 4) return { type: 'quad', len: 4, top, cards: cs };
  if (n >= 3 && ranks[n - 1]! < TWO && ranks.every((r, i) => i === 0 || r === ranks[i - 1]! + 1)) return { type: 'seq', len: n, top, cards: cs };
  if (n >= 6 && n % 2 === 0 && ranks[n - 1]! < TWO) {
    let ok = true;
    for (let i = 0; i < n; i += 2) { if (ranks[i] !== ranks[i + 1] || (i > 0 && ranks[i] !== ranks[i - 2]! + 1)) { ok = false; break; } }
    if (ok) return { type: 'pairseq', len: n / 2, top, cards: cs };
  }
  return null;
}

/** Can `c` be played on top of `prev`? Includes the "chop" rules for 2s (heo). */
export function beats(c: Combo, prev: Combo): boolean {
  if (c.type === prev.type && c.len === prev.len) return c.top > prev.top;
  const twoSingle = prev.type === 'single' && rankOf(prev.top) === TWO, twoPair = prev.type === 'pair' && rankOf(prev.top) === TWO;
  if (c.type === 'pairseq' && c.len === 3) return twoSingle;
  if (c.type === 'quad') return twoSingle || twoPair || (prev.type === 'pairseq' && prev.len === 3);
  if (c.type === 'pairseq' && c.len >= 4) return twoSingle || twoPair || prev.type === 'quad' || (prev.type === 'pairseq' && prev.len < c.len);
  return false;
}

export interface TLState {
  hands: number[][]; current: Combo | null; lastBy: number; turn: number; passed: boolean[]; finished: number[]; firstTrick: boolean; log: Array<{ p: number; combo: Combo | null }>;
}

export function deal(seed: number, players = 4): TLState {
  const rng: Rng = createRng(seed);
  const deck = Array.from({ length: 52 }, (_, i) => i);
  for (let i = 51; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [deck[i], deck[j]] = [deck[j]!, deck[i]!]; }
  const hands = Array.from({ length: players }, (_, p) => deck.slice(p * 13, p * 13 + 13).sort((a, b) => a - b));
  const starter = hands.findIndex((h) => h.includes(0));
  return { hands, current: null, lastBy: -1, turn: starter < 0 ? 0 : starter, passed: Array(players).fill(false), finished: [], firstTrick: starter >= 0, log: [] };
}

export function canPlay(s: TLState, p: number, cards: number[]): Combo | null {
  if (s.turn !== p || s.finished.includes(p)) return null;
  const c = classify(cards); if (!c) return null;
  if (!cards.every((x) => s.hands[p]!.includes(x))) return null;
  if (s.firstTrick && !s.current && !cards.includes(0)) return null; // the opening play must include 3♠
  if (s.current && !beats(c, s.current)) return null;
  return c;
}

const active = (s: TLState) => s.hands.map((_, i) => i).filter((i) => !s.finished.includes(i));
function advance(s: TLState) {
  const n = s.hands.length, act = active(s);
  // New round when every other active player has passed since the last play.
  if (s.current && act.filter((i) => i !== s.lastBy).every((i) => s.passed[i])) {
    s.current = null; s.passed = s.passed.map(() => false);
    let q = s.lastBy;
    while (s.finished.includes(q)) q = (q + 1) % n; // a player who went out cannot lead
    s.turn = q; return;
  }
  let q = s.turn;
  for (let k = 0; k < n; k++) { q = (q + 1) % n; if (!s.finished.includes(q) && !s.passed[q]) { s.turn = q; return; } }
}

export function play(s: TLState, p: number, cards: number[]): boolean {
  const c = canPlay(s, p, cards); if (!c) return false;
  s.hands[p] = s.hands[p]!.filter((x) => !cards.includes(x));
  s.current = c; s.lastBy = p; s.firstTrick = false; s.log.push({ p, combo: c });
  if (!s.hands[p]!.length) s.finished.push(p);
  if (isOver(s)) return true;
  advance(s);
  return true;
}

export function pass(s: TLState, p: number): boolean {
  if (s.turn !== p || !s.current) return false; // the leader cannot pass
  s.passed[p] = true; s.log.push({ p, combo: null });
  advance(s);
  return true;
}

/** The hand ends as soon as one player has gone out (ranking by fewest cards for the rest). */
export const isOver = (s: TLState) => s.finished.length >= 1;
export function ranking(s: TLState): number[] {
  const rest = s.hands.map((h, i) => ({ i, n: h.length, v: h.reduce((a, c) => a + c, 0) })).filter((x) => !s.finished.includes(x.i)).sort((a, b) => a.n - b.n || a.v - b.v).map((x) => x.i);
  return [...s.finished, ...rest];
}

/** Every combo that can be made from a hand. */
export function combos(hand: number[]): Combo[] {
  const out: Combo[] = [];
  const byRank = new Map<number, number[]>();
  hand.forEach((c) => { const r = rankOf(c); byRank.set(r, [...(byRank.get(r) ?? []), c]); });
  hand.forEach((c) => out.push(classify([c])!));
  for (const cs of byRank.values()) {
    for (let i = 0; i < cs.length; i++) for (let j = i + 1; j < cs.length; j++) out.push(classify([cs[i]!, cs[j]!])!);
    if (cs.length >= 3) for (let k = 0; k < cs.length; k++) out.push(classify(cs.filter((_, x) => x !== k).slice(0, 3))!);
    if (cs.length === 4) out.push(classify(cs)!);
  }
  // sequences: use the highest suit of each rank except the top card choice
  for (let start = 0; start < TWO; start++) {
    const seq: number[] = [];
    for (let r = start; r < TWO && byRank.has(r); r++) {
      seq.push(r);
      if (seq.length >= 3) {
        const low = seq.slice(0, -1).map((x) => byRank.get(x)![0]!);
        for (const topCard of byRank.get(r)!) out.push(classify([...low, topCard])!);
      }
    }
    const pseq: number[] = [];
    for (let r = start; r < TWO && (byRank.get(r)?.length ?? 0) >= 2; r++) {
      const cs = byRank.get(r)!; pseq.push(cs[0]!, cs[cs.length - 1]!);
      if (pseq.length >= 6) out.push(classify([...pseq])!);
    }
  }
  return out.filter(Boolean);
}

const isTwo = (c: Combo) => rankOf(c.top) === TWO;
/** Simple computer player: play the cheapest legal combo, keep 2s and bombs for later unless the hand is nearly empty. */
export function aiChoose(s: TLState, p: number): number[] | null {
  const hand = s.hands[p]!;
  let options = combos(hand).filter((c) => canPlay(s, p, c.cards));
  if (!options.length) return null;
  const nearlyOut = hand.length <= 4 || s.hands.some((h, i) => i !== p && !s.finished.includes(i) && h.length <= 2);
  const cost = (c: Combo) => {
    let v = c.top;
    if (isTwo(c)) v += nearlyOut ? 10 : 60;
    if (c.type === 'quad' || c.type === 'pairseq') v += nearlyOut ? 5 : 80;
    if (!s.current) v -= c.cards.length * 6; // when leading, get rid of many cards at once
    return v;
  };
  if (s.current) {
    // don't waste a 2 or a bomb on a low card unless needed
    const cheap = options.filter((c) => !isTwo(c) && c.type !== 'quad' && c.type !== 'pairseq');
    if (cheap.length) options = cheap;
    else if (!nearlyOut && rankOf(s.current.top) < 9 && s.current.type === 'single') return null;
  }
  if (hand.length && options.some((c) => c.cards.length === hand.length)) return options.find((c) => c.cards.length === hand.length)!.cards;
  options.sort((a, b) => cost(a) - cost(b));
  return options[0]!.cards;
}
