import { describe, expect, it } from 'vitest';
import { aiMove, createGame, legalMoves, makeMove, status, undoMove, type ChessState } from '../src/chess-duel/logic';

function fromFen(fen: string): ChessState {
  const [board, side, cast, ep] = fen.split(' ');
  const map: Record<string, number> = { p: 1, n: 2, b: 3, r: 4, q: 5, k: 6 };
  const b: number[] = [];
  for (const ch of board!.replace(/\//g, '')) { if (/\d/.test(ch)) b.push(...Array(Number(ch)).fill(0)); else b.push((ch === ch.toUpperCase() ? 1 : -1) * map[ch.toLowerCase()]!); }
  const epSq = ep === '-' ? -1 : (8 - Number(ep![1])) * 8 + ep!.charCodeAt(0) - 97;
  return { b, side: side === 'w' ? 1 : -1, castling: { wk: cast!.includes('K'), wq: cast!.includes('Q'), bk: cast!.includes('k'), bq: cast!.includes('q') }, ep: epSq, history: [], halfmove: 0 };
}
function perft(s: ChessState, d: number): number {
  if (d === 0) return 1;
  let n = 0;
  for (const m of legalMoves(s)) { makeMove(s, m); n += perft(s, d - 1); undoMove(s); }
  return n;
}

describe('chess-duel', () => {
  it('perft from the start position', () => {
    const s = createGame();
    expect(perft(s, 1)).toBe(20);
    expect(perft(s, 2)).toBe(400);
    expect(perft(s, 3)).toBe(8902);
  });

  it('perft on a tricky position with castling, en passant and promotions', () => {
    const s = fromFen('r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq -');
    expect(perft(s, 1)).toBe(48);
    expect(perft(s, 2)).toBe(2039);
  });

  it('en passant and promotion positions', () => {
    expect(perft(fromFen('8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - -'), 3)).toBe(2812);
    expect(perft(fromFen('n1n5/PPPk4/8/8/8/8/4Kppp/5N1N b - -'), 2)).toBeGreaterThan(100);
  });

  it('detects mate and stalemate', () => {
    expect(status(fromFen('rnb1kbnr/pppp1ppp/8/4p3/6Pq/5P2/PPPPP2P/RNBQKBNR w KQkq -'))).toBe('checkmate');
    expect(status(fromFen('7k/5Q2/6K1/8/8/8/8/8 b - -'))).toBe('stalemate');
    expect(status(fromFen('8/8/4k3/8/8/3K4/8/8 w - -'))).toBe('draw');
  });

  it('the computer takes a hanging queen and finds mate in one', () => {
    const s = fromFen('4k3/8/8/3q4/8/8/3R4/4K3 w - -');
    expect(aiMove(s, 1, () => 0.5)!.to).toBe(27);
    const m = fromFen('6k1/5ppp/8/8/8/8/5PPP/R5K1 w - -');
    const best = aiMove(m, 1, () => 0.5)!;
    makeMove(m, best);
    expect(status(m)).toBe('checkmate');
  });
});
