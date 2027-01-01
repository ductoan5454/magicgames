import type { Rng } from '@magic-games/game-engine';
export type Kind = 'mole' | 'hat' | 'gold' | 'chick';
export interface Critter { hole: number; kind: Kind; t: number; stay: number; hp: number; hit: number }
export interface State { time: number; score: number; combo: number; best: number; lives: number; up: Critter[]; next: number; bonked: number; over: boolean; events: { e: 'bonk' | 'clank' | 'gold' | 'chick' | 'miss' | 'escape' | 'up'; hole: number; n?: number }[] }
export const HOLES = 9, RISE = 0.16;
export const newRound = (): State => ({ time: 60, score: 0, combo: 0, best: 0, lives: 3, up: [], next: 0.6, bonked: 0, over: false, events: [] });
/** 0..1: how far a critter is out of its hole. */
export const height = (c: Critter) => c.hit > 0 ? Math.max(0, 1 - c.hit * 4) : Math.max(0, Math.min(1, c.t / RISE, (c.stay - c.t) / RISE));
export function step(s: State, rng: Rng, dt: number): void {
  if (s.over) return;
  s.time -= dt; if (s.time <= 0) { s.time = 0; s.over = true; return; }
  const k = 1 - s.time / 60;
  for (const c of s.up) { if (c.hit > 0) c.hit += dt; else { c.t += dt; if (c.t >= c.stay && c.kind !== 'chick') { s.combo = 0; s.events.push({ e: 'escape', hole: c.hole }); } } }
  s.up = s.up.filter((c) => c.hit < 0.28 && (c.hit > 0 || c.t < c.stay));
  s.next -= dt;
  if (s.next <= 0 && s.up.length < 2 + Math.floor(k * 3)) {
    const free = Array.from({ length: HOLES }, (_, i) => i).filter((i) => !s.up.some((c) => c.hole === i)), r = rng(), kind: Kind = r < 0.08 ? 'gold' : r < 0.2 + k * 0.06 ? 'chick' : r < 0.38 + k * 0.12 ? 'hat' : 'mole';
    const stay = (kind === 'gold' ? 0.85 : kind === 'hat' ? 1.9 : 1.55) - k * 0.55;
    s.up.push({ hole: free[Math.floor(rng() * free.length)]!, kind, t: 0, stay, hp: kind === 'hat' ? 2 : 1, hit: 0 }); s.next = 0.78 - k * 0.42 + rng() * 0.25; s.events.push({ e: 'up', hole: s.up[s.up.length - 1]!.hole });
  }
}
export function whack(s: State, hole: number): boolean {
  if (s.over) return false;
  const c = s.up.find((q) => q.hole === hole && q.hit === 0 && height(q) > 0.25);
  if (!c) { s.combo = 0; s.events.push({ e: 'miss', hole }); return false; }
  if (--c.hp > 0) { c.t = Math.min(c.t, RISE); s.events.push({ e: 'clank', hole }); return true; }
  c.hit = 0.001;
  if (c.kind === 'chick') { s.combo = 0; s.lives--; s.score = Math.max(0, s.score - 50); s.events.push({ e: 'chick', hole, n: -50 }); if (s.lives <= 0) s.over = true; return true; }
  s.combo++; s.best = Math.max(s.best, s.combo); s.bonked++;
  const n = ({ mole: 10, hat: 25, gold: 60 } as const)[c.kind] * Math.min(5, 1 + Math.floor(s.combo / 5)); s.score += n; if (c.kind === 'gold') s.time = Math.min(60, s.time + 2);
  s.events.push({ e: c.kind === 'gold' ? 'gold' : 'bonk', hole, n }); return true;
}
