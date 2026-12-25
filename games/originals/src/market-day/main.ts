import { meadow, picture } from '../../lib/kidart';
import { kidsGame } from '../../lib/kids';
import { awning, coin, make, t } from './tasks';

kidsGame({
  id: 'market-day', title: 'Market Day', name: t('title'), how: t('how'), accent: '#0D9488', shade: '#115E59',
  levels: [0, 1, 2, 3].map((i) => ({ name: t(`l${i}`), count: 8 })), make,
  backdrop: (ctx, w, h, clock) => meadow(ctx, w, h, clock, ['#FDBA74', '#FFF3DC'], ['#F5D08A', '#E9B96E', '#D9A050'], 0.62),
  hero(ctx, clock) { awning(ctx, { x: -130, y: -92, w: 260, h: 166 }); picture(ctx, 'apple', -78, 8, 68); picture(ctx, 'fish', 0, 10, 80); picture(ctx, 'bread', 80, 10, 68); coin(ctx, 5, -44, 82 + Math.sin(clock * 3) * 4, 62); coin(ctx, 10, 30, 84 + Math.sin(clock * 3 + 1) * 4, 66); },
});
