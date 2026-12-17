export type Tile = [number, number];
export type Side = 'L' | 'R';
export interface Placed { a: number; b: number } // a = left value, b = right value as laid on the chain
export interface State {
  hands: [Tile[], Tile[]]; bone: Tile[]; chain: Placed[]; turn: 0 | 1; passes: number;
  scores: [number, number]; target: number; roundOver: boolean; roundWinner: -1 | 0 | 1; roundPts: number; matchOver: boolean;
  level: number; starter: 0 | 1; log: ('play' | 'draw' | 'pass' | 'round' | 'match')[];
}
type Rng = () => number;

export const pips = (h: Tile[]) => h.reduce((a, t) => a + t[0] + t[1], 0);
export const ends = (s: State): [number, number] | null => (s.chain.length ? [s.chain[0]!.a, s.chain[s.chain.length - 1]!.b] : null);

function deck(rng: Rng): Tile[] {
  const d: Tile[] = [];
  for (let a = 0; a <= 6; a++) for (let b = a; b <= 6; b++) d.push([a, b]);
  for (let i = d.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [d[i], d[j]] = [d[j]!, d[i]!]; }
  return d;
}

export function newMatch(rng: Rng, level = 1, target = 100): State {
  const s: State = { hands: [[], []], bone: [], chain: [], turn: 0, passes: 0, scores: [0, 0], target, roundOver: false, roundWinner: -1, roundPts: 0, matchOver: false, level, starter: 0, log: [] };
  deal(s, rng, true);
  return s;
}

export function deal(s: State, rng: Rng, first = false) {
  const d = deck(rng);
  s.hands = [d.slice(0, 7), d.slice(7, 14)]; s.bone = d.slice(14); s.chain = []; s.passes = 0;
  s.roundOver = false; s.roundWinner = -1; s.roundPts = 0;
  if (first) {
    // highest double starts the first round (or the heaviest tile if nobody has a double)
    const best = (h: Tile[]) => Math.max(...h.map((t) => (t[0] === t[1] ? 100 + t[0] : t[0] + t[1])));
    s.starter = best(s.hands[0]) >= best(s.hands[1]) ? 0 : 1;
  } else s.starter = s.starter === 0 ? 1 : 0;
  s.turn = s.starter;
}

export function canPlay(s: State, t: Tile): Side[] {
  const e = ends(s);
  if (!e) return ['R'];
  const out: Side[] = [];
  if (t[0] === e[0] || t[1] === e[0]) out.push('L');
  if (t[0] === e[1] || t[1] === e[1]) out.push('R');
  return out;
}

export const legal = (s: State, p: 0 | 1) => s.hands[p].flatMap((t, i) => canPlay(s, t).map((side) => ({ i, side })));

export function play(s: State, p: 0 | 1, i: number, side: Side): boolean {
  if (s.roundOver || s.turn !== p) return false;
  const t = s.hands[p][i];
  if (!t || !canPlay(s, t).includes(side)) return false;
  const e = ends(s);
  if (!e) s.chain.push({ a: t[0], b: t[1] });
  else if (side === 'L') s.chain.unshift(t[1] === e[0] ? { a: t[0], b: t[1] } : { a: t[1], b: t[0] });
  else s.chain.push(t[0] === e[1] ? { a: t[0], b: t[1] } : { a: t[1], b: t[0] });
  s.hands[p].splice(i, 1); s.passes = 0; s.log.push('play');
  if (s.hands[p].length === 0) return endRound(s, p), true;
  s.turn = p === 0 ? 1 : 0;
  return true;
}

/** Draw one tile when you cannot play. Returns false when the boneyard is empty (then pass). */
export function draw(s: State, p: 0 | 1): boolean {
  if (s.roundOver || s.turn !== p || legal(s, p).length || !s.bone.length) return false;
  s.hands[p].push(s.bone.pop()!); s.log.push('draw');
  return true;
}

export function pass(s: State, p: 0 | 1): boolean {
  if (s.roundOver || s.turn !== p || legal(s, p).length || s.bone.length) return false;
  s.passes++; s.log.push('pass');
  if (s.passes >= 2) {
    const a = pips(s.hands[0]), b = pips(s.hands[1]);
    endRound(s, a === b ? (s.starter === 0 ? 1 : 0) : a < b ? 0 : 1);
  } else s.turn = p === 0 ? 1 : 0;
  return true;
}

function endRound(s: State, w: 0 | 1) {
  s.roundOver = true; s.roundWinner = w;
  s.roundPts = pips(s.hands[w === 0 ? 1 : 0]) + (s.hands[w].length ? 0 : 0);
  s.scores[w] += s.roundPts; s.log.push('round');
  if (s.scores[w] >= s.target) { s.matchOver = true; s.log.push('match'); }
}

/** Computer move for player p: returns after one action (play, draw or pass). */
export function aiAct(s: State, p: 0 | 1, rng: Rng): void {
  const moves = legal(s, p);
  if (!moves.length) { if (!draw(s, p)) pass(s, p); return; }
  const hand = s.hands[p];
  const score = (m: { i: number; side: Side }) => {
    const t = hand[m.i]!;
    let v = t[0] + t[1] + (t[0] === t[1] ? 4 : 0);
    if (s.level >= 1) {
      // keep numbers we hold many of on the open ends; avoid leaving ends we can't follow
      const e = ends(s), newEnd = !e ? t[1] : m.side === 'L' ? (t[1] === e[0] ? t[0] : t[1]) : (t[0] === e[1] ? t[1] : t[0]);
      const rest = hand.filter((_, k) => k !== m.i);
      v += rest.filter((r) => r[0] === newEnd || r[1] === newEnd).length * (s.level >= 2 ? 5 : 3);
      if (s.level >= 2 && s.hands[p === 0 ? 1 : 0].length <= 2) v += t[0] + t[1];
    }
    return v + rng() * (s.level === 0 ? 8 : 0.5);
  };
  const best = moves.reduce((a, b) => (score(b) > score(a) ? b : a));
  play(s, p, best.i, best.side);
}
