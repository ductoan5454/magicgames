import { describe, expect, it } from 'vitest';
import { createRng } from '@magic-games/game-engine';
import { bestColor, canPlay, choose, deal, draw, makeDeck, pass, play, top, type State } from '../src/hue-clash/logic';
const total = (s: State) => s.hands.flat().length + s.deck.length + s.pile.length;
describe('hue clash', () => {
  it('the deck has 108 cards and every round finishes without losing a card', () => {
    expect(makeDeck()).toHaveLength(108);
    for (let seed = 1; seed <= 40; seed++) {
      const r = createRng(seed), s = deal(r); let n = 0;
      while (s.winner < 0 && n++ < 3000) { const c = choose(s); if (c) expect(play(s, c, bestColor(s.hands[s.turn]!), r)).toBe(true); else { const d = draw(s, r); if (d && !choose(s)) pass(s); } expect(total(s)).toBe(108); s.events = []; }
      expect(s.winner).toBeGreaterThanOrEqual(0);
    }
  });
  it('action cards skip, turn the direction and make the next player draw', () => {
    const r = createRng(2), s = deal(r); s.color = 1; s.pile.push({ id: 900, c: 1, k: 5 });
    const skip = { id: 901, c: 1, k: 'skip' as const }, two = { id: 902, c: 1, k: 'plus2' as const }, turn = { id: 903, c: 1, k: 'turn' as const };
    s.hands[0]!.push(skip); play(s, skip, 0, r); expect(s.turn).toBe(2);
    s.hands[2]!.push(turn); play(s, turn, 0, r); expect(s.dir).toBe(-1); expect(s.turn).toBe(1);
    s.hands[1]!.push(two); play(s, two, 0, r); expect(s.hands[0]).toHaveLength(9); expect(s.turn).toBe(3);
  });
  it('refuses cards that do not match and lets wild cards name a colour', () => {
    const r = createRng(3), s = deal(r); s.color = 0; s.pile.push({ id: 900, c: 0, k: 1 });
    const bad = { id: 901, c: 2, k: 7 }, wild = { id: 902, c: 4, k: 'wild' as const }; s.hands[0]!.push(bad, wild);
    expect(canPlay(s, bad)).toBe(false); expect(play(s, bad, 0, r)).toBe(false); expect(play(s, wild, 3, r)).toBe(true); expect(s.color).toBe(3); expect(top(s)).toBe(wild);
  });
});
