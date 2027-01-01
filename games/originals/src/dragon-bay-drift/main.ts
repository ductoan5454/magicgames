import { runKartGame, type Ride } from '../../lib/kartgame';
import type { Theme } from '../../lib/kart3d';
import { TRACKS } from './tracks';

const RIDES: Ride[] = [
  { name: 'k0', cost: 0, look: { style: 'bug', body: '#F43F5E', trim: '#FFF1F2', fur: '#F8B26A', ears: 'cat' }, stats: { top: 1, acc: 1, turn: 1.02, nitro: 1 } },
  { name: 'k1', cost: 150, look: { style: 'retro', body: '#10B981', trim: '#FEF3C7', fur: '#86EFAC', ears: 'frog' }, stats: { top: 0.995, acc: 1.3, turn: 1.08, nitro: 1.02 } },
  { name: 'k2', cost: 320, look: { style: 'beast', body: '#F59E0B', trim: '#1E293B', fur: '#A16207', ears: 'bear' }, stats: { top: 1.035, acc: 0.92, turn: 0.98, nitro: 1.06 } },
  { name: 'k3', cost: 600, look: { style: 'dart', body: '#3B82F6', trim: '#FDE047', fur: '#F8FAFC', ears: 'bunny' }, stats: { top: 1.03, acc: 1.15, turn: 1.1, nitro: 1.08 } },
  { name: 'k4', cost: 950, look: { style: 'dart', body: '#F97316', trim: '#FFFFFF', fur: '#EA580C', ears: 'fox' }, stats: { top: 1.05, acc: 1.2, turn: 1.08, nitro: 1.18 } },
  { name: 'k5', cost: 1500, look: { style: 'beast', body: '#7C3AED', trim: '#FBBF24', fur: '#34D399', ears: 'horn' }, stats: { top: 1.07, acc: 1.3, turn: 1.14, nitro: 1.28 } },
  { name: 'k6', cost: 2200, look: { style: 'retro', body: '#0F172A', trim: '#22D3EE', fur: '#E2E8F0', ears: 'cat' }, stats: { top: 1.075, acc: 1.45, turn: 1.18, nitro: 1.32 } },
];
const day = { sky: '#ffffff', ground: '#8FB3A0', intensity: 1.7 };
const THEMES: Theme[] = [
  {
    sky: ['#3FA9F5', '#DDF6FF'], fog: { color: '#CDEFFB', near: 130, far: 430 }, sun: { color: '#FFF3D6', intensity: 2.5, dir: [9, 17, -6] }, ambient: day,
    ground: ['#7CC96B', '#E9D8A0'], road: '#55606F', line: '#F8FAFC', curb: ['#EF4444', '#FFFFFF'], wall: ['#F8FAFC', '#0EA5E9'],
    land: { base: -9, hills: 2, water: { y: -1.6, color: '#1FA7B8' } }, sky3d: { colors: ['#F43F5E', '#FBBF24', '#38BDF8', '#A78BFA'], n: 7 },
    props: [{ kind: 'karst', n: 34, near: 24, far: 130, scale: [0.7, 1.5], onWater: true }, { kind: 'junk', n: 12, near: 22, far: 60, onWater: true, scale: [1, 1.5] }, { kind: 'palm', n: 60, near: 2.5, far: 11 }, { kind: 'rock', n: 26, near: 2, far: 12 }, { kind: 'hut', n: 9, near: 6, far: 11 }],
  },
  {
    sky: ['#7FB2E5', '#FBE9DD'], fog: { color: '#E4EBEA', near: 70, far: 290 }, sun: { color: '#FFE3BD', intensity: 2.2, dir: [12, 12, 5] }, ambient: { sky: '#F3F8FF', ground: '#6E8F7D', intensity: 1.6 },
    ground: ['#5FAE62', '#3F8B57'], road: '#5B5566', line: '#FFF7E6', curb: ['#F97316', '#FFF7ED'], wall: ['#A16207', '#D6A35C'],
    land: { base: 2, hills: 26 }, sky3d: { colors: ['#F59E0B', '#EC4899', '#FFFFFF'], n: 5 },
    props: [{ kind: 'pine', n: 230, near: 4, far: 90, scale: [0.8, 1.7] }, { kind: 'tree', n: 60, near: 3, far: 26 }, { kind: 'rock', n: 30, near: 2, far: 16 }, { kind: 'hut', n: 12, near: 9, far: 24 }],
  },
  {
    sky: ['#F2784B', '#FFE2A8'], fog: { color: '#FBCB98', near: 110, far: 400 }, sun: { color: '#FFD9A0', intensity: 2.7, dir: [-12, 11, 6] }, ambient: { sky: '#FFE7C7', ground: '#B0603A', intensity: 1.5 },
    ground: ['#E8935A', '#D26A3B'], road: '#6B5560', line: '#FFF3D6', curb: ['#0D9488', '#FFF7ED'], wall: ['#FFF3D6', '#DC2626'],
    land: { base: 0, hills: 22 }, sky3d: { colors: ['#0EA5E9', '#F43F5E', '#FDE047'], n: 8 },
    props: [{ kind: 'mesa', n: 24, near: 26, far: 120, scale: [0.8, 1.7] }, { kind: 'cactus', n: 70, near: 3, far: 45, scale: [0.8, 1.5] }, { kind: 'palm', n: 26, near: 3, far: 14 }, { kind: 'rock', n: 50, near: 2, far: 34, scale: [0.7, 1.9] }],
  },
  {
    sky: ['#0B0F2E', '#5B2A86'], fog: { color: '#3A2468', near: 80, far: 330 }, sun: { color: '#A8B4FF', intensity: 1.3, dir: [6, 16, 8] }, ambient: { sky: '#9AA5FF', ground: '#5B3A86', intensity: 1.55 },
    ground: ['#2C3A63', '#262B54'], road: '#39406B', line: '#FFD98A', curb: ['#FF5A9E', '#2DE2E6'], wall: ['#4C2F86', '#6D3FC0'], glowWall: '#FF9A4D',
    land: { base: 0, hills: 5 }, sky3d: { colors: ['#FF9D45', '#FFC45C', '#FF6F5E'], n: 46 }, stars: true,
    props: [{ kind: 'house', n: 64, near: 6, far: 14, scale: [0.95, 1.3] }, { kind: 'lanterns', n: 46, near: 1.6, far: 2.6, scale: [0.9, 1.1] }, { kind: 'tower', n: 34, near: 34, far: 110, scale: [0.9, 1.6] }, { kind: 'tree', n: 40, near: 3, far: 20 }],
  },
];

runKartGame({
  id: 'dragon-bay-drift', title: 'Dragon Bay Drift', tracks: TRACKS, themes: THEMES, rides: RIDES, nitro: true, accent: '#E11D48', shade: '#9F1239',
  rivals: ['Mango', 'Pixel', 'Bolt', 'Sesame', 'Comet', 'Juno'],
  words: {
    en: { title: 'Dragon Bay Drift', bay: 'Dragon Bay', pines: 'Pine Mist', dunes: 'Red Dunes', lantern: 'Lantern Night', k0: 'Ladybird', k1: 'Lily Pad', k2: 'Grizzly', k3: 'Blue Dart', k4: 'Ember Tail', k5: 'Thunder Horn', k6: 'Night Cat' },
    vi: { title: 'Vịnh Rồng Drift', bay: 'Vịnh Rồng', pines: 'Đồi Thông Sương', dunes: 'Đồi Cát Đỏ', lantern: 'Đêm Hoa Đăng', k0: 'Bọ Rùa', k1: 'Lá Sen', k2: 'Gấu Nâu', k3: 'Mũi Tên Xanh', k4: 'Đuôi Cáo Lửa', k5: 'Sừng Sấm', k6: 'Mèo Đêm' },
  },
});
