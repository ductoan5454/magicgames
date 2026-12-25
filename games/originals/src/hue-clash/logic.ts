import { shuffle, type Rng } from '@magic-games/game-engine';
/** Colours 0-3; 4 = wild. Kinds: 0-9 numbers, then the action cards. */
export type Kind = number | 'skip' | 'turn' | 'plus2' | 'wild' | 'wild3';
export interface Card { id: number; c: number; k: Kind }
export interface State { hands: Card[][]; deck: Card[]; pile: Card[]; color: number; turn: number; dir: 1 | -1; drew: Card | null; winner: number; events: { e: 'play' | 'draw' | 'skip' | 'turn' | 'wild' | 'win' | 'last'; who: number; n?: number; card?: Card }[] }
export const points = (c: Card) => typeof c.k === 'number' ? c.k : c.c === 4 ? 50 : 20;

export function makeDeck(): Card[] {
  const out: Card[] = []; let id = 0;
  for (let c = 0; c < 4; c++) { out.push({ id: id++, c, k: 0 }); for (let r = 0; r < 2; r++) { for (let n = 1; n <= 9; n++) out.push({ id: id++, c, k: n }); for (const k of ['skip', 'turn', 'plus2'] as const) out.push({ id: id++, c, k }); } }
  for (let i = 0; i < 4; i++) out.push({ id: id++, c: 4, k: 'wild' }, { id: id++, c: 4, k: 'wild3' });
  return out;
}
export function deal(rng: Rng, players = 4): State {
  const deck = shuffle(rng, makeDeck()), hands = Array.from({ length: players }, () => deck.splice(0, 7));
  const i = deck.findIndex((c) => typeof c.k === 'number'), first = deck.splice(i, 1)[0]!;
  return { hands, deck, pile: [first], color: first.c, turn: 0, dir: 1, drew: null, winner: -1, events: [] };
}
export const top = (s: State) => s.pile[s.pile.length - 1]!;
export const canPlay = (s: State, c: Card) => c.c === 4 || c.c === s.color || c.k === top(s).k;
const at = (s: State, n: number) => (s.turn + s.dir * n + s.hands.length * 4) % s.hands.length;
export function give(s: State, who: number, n: number, rng: Rng): void {
  for (let i = 0; i < n; i++) {
    if (!s.deck.length) { const t = s.pile.pop()!; s.deck = shuffle(rng, s.pile); s.pile = [t]; }
    const c = s.deck.pop(); if (c) s.hands[who]!.push(c);
  }
  s.events.push({ e: 'draw', who, n });
}
/** Plays a card for whoever's turn it is. Wild cards need the colour the player names. */
export function play(s: State, card: Card, color: number, rng: Rng): boolean {
  const h = s.hands[s.turn]!, i = h.indexOf(card), who = s.turn;
  if (s.winner >= 0 || i < 0 || !canPlay(s, card) || (s.drew && card !== s.drew)) return false;
  h.splice(i, 1); s.pile.push(card); s.color = card.c === 4 ? color : card.c; s.drew = null;
  s.events.push({ e: 'play', who, card });
  if (card.c === 4) s.events.push({ e: 'wild', who, n: color });
  if (!h.length) { s.winner = who; s.events.push({ e: 'win', who }); return true; }
  if (h.length === 1) s.events.push({ e: 'last', who });
  let hop = 1;
  if (card.k === 'turn') { s.dir = s.dir === 1 ? -1 : 1; s.events.push({ e: 'turn', who }); if (s.hands.length === 2) hop = 2; }
  if (card.k === 'skip') { s.events.push({ e: 'skip', who: at(s, 1) }); hop = 2; }
  if (card.k === 'plus2' || card.k === 'wild3') { give(s, at(s, 1), card.k === 'plus2' ? 2 : 3, rng); hop = 2; }
  s.turn = at(s, hop);
  return true;
}
/** Draws one card; the turn passes at once unless that card can be played. */
export function draw(s: State, rng: Rng): Card | null {
  if (s.winner >= 0 || s.drew) return null;
  give(s, s.turn, 1, rng);
  const h = s.hands[s.turn]!, c = h[h.length - 1]!;
  if (canPlay(s, c)) { s.drew = c; return c; }
  s.turn = at(s, 1); return null;
}
export function pass(s: State): void { if (s.drew) { s.drew = null; s.turn = at(s, 1); } }
export const bestColor = (h: readonly Card[]): number => { const n = [0, 0, 0, 0]; h.forEach((c) => { if (c.c < 4) n[c.c]!++; }); return n.indexOf(Math.max(...n)); };
/** Rivals keep wild cards for later and attack a neighbour who is about to win. */
export function choose(s: State): Card | null {
  const h = s.hands[s.turn]!, ok = (s.drew ? [s.drew] : h).filter((c) => canPlay(s, c));
  if (!ok.length) return null;
  const threat = s.hands[at(s, 1)]!.length <= 2, col = bestColor(h);
  const v = (c: Card) => (c.c === 4 ? (threat && c.k === 'wild3' ? 60 : -30) : 0) + (typeof c.k === 'number' ? c.k : threat ? 50 : 12) + (c.c === col ? 6 : 0);
  return ok.reduce((a, b) => v(b) > v(a) ? b : a);
}
