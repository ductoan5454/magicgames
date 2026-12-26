import { createRng } from '@magic-games/game-engine';
import type { Puzzle } from './puzzles';

export interface WordState { puzzle: Puzzle; letters: string[]; slots: Array<number | null>; revealed: Set<number>; solved: boolean; wrong: boolean }
const ALPHA = 'abcdefghijklmnopqrstuvwxyz';

/** Letters of the answer (no spaces) plus random extra letters, shuffled; the bank has at least `min` tiles. */
export function createWord(puzzle: Puzzle, seed: number, min = 14): WordState {
  const rng = createRng(seed);
  const target = puzzle.answer.replace(/ /g, '').split('');
  const bank = [...target];
  const size = Math.max(min, Math.ceil((target.length + 3) / 7) * 7);
  while (bank.length < size) bank.push(ALPHA[Math.floor(rng() * 26)]!);
  for (let i = bank.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [bank[i], bank[j]] = [bank[j]!, bank[i]!]; }
  return { puzzle, letters: bank, slots: Array(target.length).fill(null), revealed: new Set(), solved: false, wrong: false };
}

export const target = (s: WordState) => s.puzzle.answer.replace(/ /g, '');
const used = (s: WordState) => new Set(s.slots.filter((x): x is number => x !== null));

/** Puts bank tile i into the first empty slot. */
export function pickTile(s: WordState, i: number): boolean {
  if (s.solved || used(s).has(i)) return false;
  const slot = s.slots.findIndex((x) => x === null);
  if (slot < 0) return false;
  s.slots[slot] = i; check(s); return true;
}
/** Removes the tile from a slot (revealed hint letters stay). */
export function clearSlot(s: WordState, slot: number): void {
  if (s.solved || s.revealed.has(slot)) return;
  s.slots[slot] = null; s.wrong = false;
}
function check(s: WordState) {
  if (s.slots.some((x) => x === null)) { s.wrong = false; return; }
  const guess = s.slots.map((i) => s.letters[i!]).join('');
  s.solved = guess === target(s); s.wrong = !s.solved;
}
/** Hint: fills one wrong or empty slot with the right letter. */
export function reveal(s: WordState): boolean {
  if (s.solved) return false;
  const t = target(s);
  const slot = s.slots.findIndex((x, k) => !s.revealed.has(k) && (x === null || s.letters[x] !== t[k]));
  if (slot < 0) return false;
  // free a bank tile with the needed letter (take it from a non-revealed slot if necessary)
  const want = t[slot]!;
  let tile = s.letters.findIndex((l, i) => l === want && !used(s).has(i));
  if (tile < 0) {
    const k = s.slots.findIndex((x, j) => x !== null && !s.revealed.has(j) && s.letters[x] === want && j !== slot);
    if (k < 0) return false;
    tile = s.slots[k]!; s.slots[k] = null;
  }
  s.slots[slot] = tile; s.revealed.add(slot); check(s); return true;
}
export const levelOrder = (count: number, seed: number) => {
  const rng = createRng(seed), o = Array.from({ length: count }, (_, i) => i);
  for (let i = o.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [o[i], o[j]] = [o[j]!, o[i]!]; }
  return o;
};
