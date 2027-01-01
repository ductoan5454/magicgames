// Penalty Clash: an original penalty shoot-out game. Pure logic, no DOM.
// Goal coordinates: x in metres from the centre (posts at ±HALF_W), y in metres above the grass (bar at BAR).
export const HALF_W = 3.66, BAR = 2.44, BALL = 0.11;
export interface Pt { x: number; y: number }
export type Outcome = 'goal' | 'save' | 'post' | 'miss';

/** Where a shot ends up relative to the frame. */
export function frame(p: Pt): 'in' | 'post' | 'out' {
  const ax = Math.abs(p.x);
  if (p.y < 0) return 'out';
  if (ax <= HALF_W - BALL && p.y <= BAR - BALL) return 'in';
  if (ax <= HALF_W + BALL && p.y <= BAR + BALL) return 'post';
  return 'out';
}

/** How far a keeper diving at `dive` can reach towards the shot (metres). Corners are harder. */
export function reach(dive: Pt): number {
  const cornerness = Math.min(1, Math.abs(dive.x) / HALF_W) * Math.min(1, dive.y / BAR);
  return 1.05 - cornerness * 0.45;
}

/** Resolve a shot against a keeper dive. `quick` (0..1) shrinks the keeper's reach for fast shots. */
export function resolveShot(shot: Pt, dive: Pt, quick = 0.5): Outcome {
  const f = frame(shot);
  if (f === 'out') return 'miss';
  if (f === 'post') return 'post';
  const d = Math.hypot(shot.x - dive.x, (shot.y - dive.y) * 1.15);
  return d <= reach(dive) * (1.15 - quick * 0.35) ? 'save' : 'goal';
}

/** Turn a swipe (screen pixels, up is negative dy) into a shot. Longer swipes go higher, faster swipes are quicker but wilder. */
export function swipeToShot(dx: number, dy: number, ms: number, curve: number, rng: () => number): { aim: Pt; quick: number; curve: number } {
  const len = Math.hypot(dx, dy);
  const quick = Math.max(0, Math.min(1, (900 - ms) / 700));
  const spread = 0.12 + quick * 0.35;
  const aim = {
    x: dx * 0.026 + curve * 0.012 + (rng() - 0.5) * spread,
    y: Math.max(0, (len - 110) / 95) + (rng() - 0.5) * spread * 0.7,
  };
  return { aim, quick, curve };
}

/** CPU penalty taker. Better takers aim nearer the corners and miss less. */
export function cpuShot(rng: () => number, skill: number): { aim: Pt; quick: number } {
  const side = rng() < 0.5 ? -1 : 1;
  const r = rng();
  let x: number, y: number;
  if (r < 0.12) { x = (rng() - 0.5) * 1.2; y = 0.3 + rng() * 1.6; } // down the middle
  else { x = side * (1.6 + rng() * 1.9); y = rng() < 0.55 ? 0.15 + rng() * 0.8 : 1.2 + rng() * 1.2; }
  const err = 0.55 - skill * 0.35;
  return { aim: { x: x + (rng() - 0.5) * err * 2, y: y + (rng() - 0.5) * err }, quick: 0.3 + rng() * 0.5 };
}

/** CPU keeper: reads the shot with probability `skill`, otherwise guesses. */
export function cpuDive(rng: () => number, shot: Pt, skill: number): Pt {
  if (rng() < skill * 0.6) return { x: shot.x + (rng() - 0.5) * 1.4, y: Math.max(0.2, shot.y + (rng() - 0.5) * 0.8) };
  const r = rng();
  if (r < 0.2) return { x: 0, y: 1 };
  const side = r < 0.6 ? -1 : 1;
  return { x: side * (1.2 + rng() * 2), y: 0.3 + rng() * 1.6 };
}

export interface Match { you: Outcome[]; cpu: Outcome[]; first: 'you' | 'cpu' }
export const newMatch = (first: 'you' | 'cpu' = 'you'): Match => ({ you: [], cpu: [], first });
export const goals = (o: Outcome[]) => o.filter(x => x === 'goal').length;
/** Who kicks next. */
export const nextKicker = (m: Match): 'you' | 'cpu' => {
  const a = m.first, b = a === 'you' ? 'cpu' : 'you';
  return m[a].length <= m[b].length ? a : b;
};

/** -1 still playing, otherwise the winner. Five kicks each with early finish, then sudden death in pairs. */
export function winner(m: Match): 'you' | 'cpu' | null {
  const y = goals(m.you), c = goals(m.cpu), ny = m.you.length, nc = m.cpu.length;
  if (ny <= 5 && nc <= 5) {
    const leftY = 5 - ny, leftC = 5 - nc;
    if (y + leftY < c) return 'cpu';
    if (c + leftC < y) return 'you';
    if (ny === 5 && nc === 5 && y !== c) return y > c ? 'you' : 'cpu';
    return null;
  }
  if (ny === nc && y !== c) return y > c ? 'you' : 'cpu';
  return null;
}

export const STAGES = [
  { name: 'quarter', keeper: 0.3, taker: 0.35 },
  { name: 'semi', keeper: 0.5, taker: 0.55 },
  { name: 'final', keeper: 0.7, taker: 0.75 },
];

export function scoreFor(stagesWon: number, goalsScored: number, saves: number): number {
  return goalsScored * 100 + saves * 150 + stagesWon * 500;
}
