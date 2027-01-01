import { runSweets, type Happening } from '../../lib/sweetscene';
import { COLS, LEVELS, ROWS, blocked, fall, hint, newLevel, pick, reshuffle, starsFor, tap, won, type Piece, type Pop, type State } from './logic';
import { COLORS, backdrop, basket, drawPiece, goalIcon } from './art';

let pending: Pop | null = null;
runSweets<Piece, State>({
  id: 'mochi-burst', title: 'Mochi Burst', name: { en: 'Mochi Burst', vi: 'Mochi Nổ Tung' }, cols: COLS, rows: ROWS, levels: LEVELS, input: 'tap',
  tips: { en: ['Tap two or more touching mochi of one kind', '5 make a rolling pin, 7 a steam pot, 9 a fan', 'Pop next to baskets to open them', 'Two helpers side by side are twice as strong', 'Fewer moves used, more stars earned', 'Pop once to unwrap the leaf, then once more'], vi: ['Chạm từ 2 bánh mochi giống nhau nằm cạnh nhau', '5 bánh ra cây cán, 7 ra nồi hấp, 9 ra quạt giấy', 'Nổ mochi cạnh giỏ tre để mở giỏ', 'Hai món đặc biệt đứng cạnh nhau sẽ mạnh gấp đôi', 'Dùng càng ít lượt càng nhiều sao', 'Nổ lần đầu để gỡ lá, lần nữa để ăn bánh'] },
  accent: '#F2607C', shade: '#9C2B4E', path: '#FFE3BF', colors: COLORS, tray: 'rgba(92,34,56,0.82)', trayAlt: 'rgba(108,44,66,0.86)',
  newLevel(level, seed) { pending = null; return newLevel(level, seed); }, near: () => false,
  act(s, i) { pending = tap(s, i); return !!pending; }, fall, won, stars: starsFor, hint: (s) => { const h = hint(s); return h === null ? null : [h]; }, reshuffle, pick, movable: (s, i) => !blocked(s, i),
  step(): Happening | null { const p = pending; pending = null; return p && { gone: p.gone, hits: [...p.boxes, ...p.leaves], made: p.made >= 0 ? [p.made] : [], beams: p.beams, gained: p.gained, cheer: p.gone.length >= 25 ? 5 : p.gone.length >= 14 ? 4 : p.size >= 7 ? 3 : 0 }; },
  backdrop, piece: drawPiece, over: (ctx, s, i, x, y, z) => { if (s.box[i]) basket(ctx, s.box[i]!, x, y, z); }, goal: goalIcon,
});
