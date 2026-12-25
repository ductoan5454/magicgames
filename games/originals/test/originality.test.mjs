import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/** Names of other people's games: they never belong in our titles, tags or texts (docs/ORIGINALITY.md). */
const BRANDS = ['candy crush', 'saga', 'tetris', 'tetromino', 'bejeweled', 'pikachu', 'pokemon', 'pokémon', 'pac-man', 'pacman', 'uno', 'connect four', 'connect 4', 'battleship', 'doodle jump', 'picross', 'wordle', 'geometry dash', 'subway surfers', 'temple run', 'flappy bird', 'angry birds', 'mario', 'sonic', 'zelda', 'minecraft', 'among us', 'đuổi hình bắt chữ', 'mu online', 'võ lâm truyền kỳ', 'kiếm thế', 'onet', 'plants vs', 'rocket math', 'clock town'];
const src = join(import.meta.dirname, '..', 'src');
const word = (b) => new RegExp(`(?<![\\p{L}\\p{N}])${b}(?![\\p{L}\\p{N}])`, 'iu');

describe('originality', () => {
  for (const slug of readdirSync(src).filter((d) => existsSync(join(src, d, 'game.json')))) {
    it(`${slug} names no other game`, () => {
      const all = ['game.json', 'game.vi.json'].map((f) => join(src, slug, f)).filter(existsSync).map((f) => readFileSync(f, 'utf8')).join('\n');
      expect(BRANDS.filter((b) => word(b).test(`${slug}\n${all}`))).toEqual([]);
    });
  }
});
