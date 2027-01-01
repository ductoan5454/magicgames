import { createRng, randInt, shuffle, type Rng } from '@magic-games/game-engine';
import { THEMES } from './themes';

export interface Placed { word: string; x: number; y: number; dx: number; dy: number; found: boolean }
export interface Hunt { size: number; grid: string[][]; words: Placed[]; theme: string; level: number }

const EASY: Array<[number, number]> = [[1, 0], [0, 1]];
const MID: Array<[number, number]> = [[1, 0], [0, 1], [1, 1], [1, -1]];
const ALL: Array<[number, number]> = [[1, 0], [0, 1], [1, 1], [1, -1], [-1, 0], [0, -1], [-1, -1], [-1, 1]];

export function spec(level: number) {
  return {
    size: Math.min(12, 8 + Math.floor((level - 1) / 3)),
    count: Math.min(12, 5 + level),
    dirs: level <= 2 ? EASY : level <= 6 ? MID : ALL,
  };
}

export function generate(level: number, lang: 'en' | 'vi', seed = level * 40503 + (lang === 'vi' ? 7 : 0)): Hunt {
  const themes = THEMES[lang];
  const theme = themes[(level - 1) % themes.length]!;
  const { size, count, dirs } = spec(level);
  for (let attempt = 0; ; attempt++) {
    const rng: Rng = createRng((seed + attempt * 977) >>> 0);
    const pool = shuffle(rng, theme.words.filter((w) => w.length >= 3 && w.length <= size));
    const chosen = pool.slice(0, count).sort((a, b) => b.length - a.length);
    const grid: string[][] = Array.from({ length: size }, () => Array<string>(size).fill(''));
    const words: Placed[] = [];
    let ok = true;
    for (const word of chosen) {
      let placed = false;
      for (let t = 0; t < 300 && !placed; t++) {
        const [dx, dy] = dirs[randInt(rng, dirs.length)]!;
        const x = randInt(rng, size), y = randInt(rng, size);
        const ex = x + dx * (word.length - 1), ey = y + dy * (word.length - 1);
        if (ex < 0 || ey < 0 || ex >= size || ey >= size) continue;
        let fits = true;
        for (let i = 0; i < word.length && fits; i++) { const c = grid[y + dy * i]![x + dx * i]!; if (c && c !== word[i]) fits = false; }
        if (!fits) continue;
        for (let i = 0; i < word.length; i++) grid[y + dy * i]![x + dx * i] = word[i]!;
        words.push({ word, x, y, dx, dy, found: false });
        placed = true;
      }
      if (!placed) { ok = false; break; }
    }
    if (!ok && attempt < 200) continue;
    // Fill the gaps with letters from the theme so the decoys look plausible.
    const letters = theme.words.join('');
    const gaps: Array<[number, number]> = [];
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (!grid[y]![x]) gaps.push([x, y]);
    const h: Hunt = { size, grid, words, theme: theme.name, level };
    // Every word must appear exactly once, so a selection always maps to one answer: re-roll the filler until it does.
    for (let f = 0; f < 40; f++) {
      for (const [x, y] of gaps) grid[y]![x] = letters[randInt(rng, letters.length)]!;
      if (words.every((w) => occurrences(h, w.word) === 1)) return h;
    }
    if (attempt >= 200) return h;
  }
}

export function occurrences(h: Hunt, word: string): number {
  let n = 0;
  for (let y = 0; y < h.size; y++) for (let x = 0; x < h.size; x++) for (const [dx, dy] of ALL) {
    let i = 0;
    for (; i < word.length; i++) { const cx = x + dx * i, cy = y + dy * i; if (cx < 0 || cy < 0 || cx >= h.size || cy >= h.size || h.grid[cy]![cx] !== word[i]) break; }
    if (i === word.length) n++;
  }
  // A palindrome is counted twice (once each way).
  return word === [...word].reverse().join('') ? n / 2 : n;
}

/** The cells on the straight line from a to b, or null if a and b are not in a row, column or diagonal. */
export function line(ax: number, ay: number, bx: number, by: number): Array<[number, number]> | null {
  const dx = Math.sign(bx - ax), dy = Math.sign(by - ay), n = Math.max(Math.abs(bx - ax), Math.abs(by - ay));
  if (ax !== bx && ay !== by && Math.abs(bx - ax) !== Math.abs(by - ay)) return null;
  return Array.from({ length: n + 1 }, (_, i) => [ax + dx * i, ay + dy * i] as [number, number]);
}

export function select(h: Hunt, ax: number, ay: number, bx: number, by: number): Placed | null {
  const cells = line(ax, ay, bx, by);
  if (!cells || cells.length < 2) return null;
  const s = cells.map(([x, y]) => h.grid[y]![x]!).join('');
  const r = [...s].reverse().join('');
  const hitW = h.words.find((w) => !w.found && (w.word === s || w.word === r) && matchesPlace(w, cells));
  if (hitW) hitW.found = true;
  return hitW ?? null;
}

function matchesPlace(w: Placed, cells: Array<[number, number]>): boolean {
  const ends = [[w.x, w.y], [w.x + w.dx * (w.word.length - 1), w.y + w.dy * (w.word.length - 1)]];
  const a = cells[0]!, b = cells[cells.length - 1]!;
  return (a[0] === ends[0]![0] && a[1] === ends[0]![1] && b[0] === ends[1]![0] && b[1] === ends[1]![1]) ||
    (b[0] === ends[0]![0] && b[1] === ends[0]![1] && a[0] === ends[1]![0] && a[1] === ends[1]![1]);
}

export const solved = (h: Hunt) => h.words.every((w) => w.found);
