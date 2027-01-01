import { runSweets, type Happening } from '../../lib/sweetscene';
import { COLS, LEVELS, ROWS, blast, blocked, fall, hint, near, newLevel, pick, reshuffle, starsFor, swap, won, type Piece, type State } from './logic';
import { COLORS, backdrop, drawPiece, foam, goalIcon, shell } from './art';

runSweets<Piece, State>({
  id: 'taffy-tides', title: 'Taffy Tides', name: { en: 'Taffy Tides', vi: 'Biển Kẹo' }, cols: COLS, rows: ROWS, levels: LEVELS, input: 'swap',
  tips: { en: ['Drag a sweet to swap it: line up three', 'Four in a row makes a wave, a square makes a boat', 'Match on top of the foam to wash it away', 'Swap two helpers for a big splash', 'Five in a row makes a rainbow pearl', 'Match next to shells to crack them'], vi: ['Kéo viên kẹo để đổi chỗ, xếp 3 viên thẳng hàng', 'Xếp 4 viên tạo sóng, xếp ô vuông tạo thuyền giấy', 'Ghép kẹo ngay trên bọt biển để rửa sạch', 'Đổi chỗ hai viên đặc biệt để nổ thật lớn', 'Xếp 5 viên tạo ngọc trai cầu vồng', 'Ghép kẹo cạnh vỏ sò để đập vỡ'] },
  accent: '#FF7F6B', shade: '#B23A4B', path: '#FBE3AE', colors: COLORS, tray: 'rgba(8,62,92,0.86)', trayAlt: 'rgba(14,78,110,0.9)',
  newLevel, near, act: swap, fall, won, stars: starsFor, hint, reshuffle, pick, movable: (s, i) => !blocked(s, i),
  step(s): Happening | null { const b = blast(s); return b && { gone: b.gone, hits: [...b.shells, ...b.foam], made: b.made, beams: b.beams, gained: b.gained }; },
  backdrop, under: (ctx, s, i, x, y, z, clock) => { if (s.foam[i]) foam(ctx, s.foam[i]!, i, x, y, z, clock); }, piece: drawPiece, over: (ctx, s, i, x, y, z) => { if (s.shell[i]) shell(ctx, s.shell[i]!, x, y, z); }, goal: goalIcon,
});
