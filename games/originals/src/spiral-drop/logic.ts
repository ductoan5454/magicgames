export const SECT = 12, GAP = 0, SAFE = 1, DANGER = 2, SPACING = 170, BOUNCE = 820, G = 2300, FRONT = Math.PI / 2;
export interface Disc { y: number; s: number[]; broken: boolean; goal?: boolean }
export interface State {
  level: number; discs: Disc[]; rot: number; y: number; vy: number; streak: number; score: number; passed: number;
  dead: boolean; won: boolean; started: boolean; events: ('bounce' | 'pass' | 'smash' | 'die' | 'win')[];
}
type Rng = () => number;
const ri = (rng: Rng, a: number, b: number) => a + Math.floor(rng() * (b - a + 1));

export function newLevel(level: number, rng: Rng, score = 0): State {
  const n = 10 + level * 2, discs: Disc[] = [];
  for (let i = 0; i < n; i++) {
    const s = Array<number>(SECT).fill(SAFE);
    const gapLen = Math.max(1, ri(rng, 2, 3) - (level > 6 ? 1 : 0)), g0 = ri(rng, 0, SECT - 1);
    for (let k = 0; k < gapLen; k++) s[(g0 + k) % SECT] = GAP;
    if (i > 0) {
      const danger = Math.min(5, Math.floor((level + i / 3) / 3));
      for (let d = 0, tries = 0; d < danger && tries < 50; tries++) {
        const k = ri(rng, 0, SECT - 1);
        if (s[k] === SAFE && s[(k + 1) % SECT] !== GAP && s[(k + SECT - 1) % SECT] !== GAP) { s[k] = DANGER; d++; }
      }
    } else {
      // first disc: the ball starts over a safe sector, gap a little to the side
      s.fill(SAFE); for (let k = 0; k < 2; k++) s[(4 + k) % SECT] = GAP;
    }
    discs.push({ y: (i + 1) * SPACING, s, broken: false });
  }
  discs.push({ y: (n + 1) * SPACING, s: Array<number>(SECT).fill(SAFE), broken: false, goal: true });
  return { level, discs, rot: 0, y: SPACING - 110, vy: 0, streak: 0, score, passed: 0, dead: false, won: false, started: false, events: [] };
}

/** Index of the sector currently under the ball. */
export function sectorUnderBall(rot: number): number {
  const a = ((FRONT - rot) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
  return Math.floor(a / (Math.PI * 2 / SECT)) % SECT;
}

export function step(s: State, dt: number) {
  if (s.dead || s.won || !s.started) return;
  const prev = s.y;
  s.vy = Math.min(1600, s.vy + G * dt);
  s.y += s.vy * dt;
  if (s.vy <= 0) return;
  for (const d of s.discs) {
    if (d.broken || d.y <= prev || d.y > s.y) continue;
    const k = d.goal ? SAFE : d.s[sectorUnderBall(s.rot)]!;
    if (k === GAP) { d.broken = true; s.streak++; s.passed++; s.score += s.level + s.streak; s.events.push('pass'); continue; }
    if (s.streak >= 3 && !d.goal) {
      d.broken = true; s.streak = 0; s.passed++; s.score += 2 * (s.level + 1); s.events.push('smash');
      s.y = d.y; s.vy = -BOUNCE; return;
    }
    if (k === DANGER) { s.y = d.y; s.dead = true; s.events.push('die'); return; }
    s.y = d.y; s.vy = -BOUNCE; s.streak = 0; s.events.push('bounce');
    if (d.goal) { s.won = true; s.score += 10 * (s.level + 1); s.events.push('win'); }
    return;
  }
}

export function rotate(s: State, da: number) { if (s.dead || s.won) return; if (!s.started) s.started = true; s.rot += da; }
export function begin(s: State) { s.started = true; }
