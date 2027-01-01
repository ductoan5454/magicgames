import { meadow, picture } from '../../lib/kidart';
import { LANG, kidsGame } from '../../lib/kids';
import { LESSONS } from './logic';
import { ROUND, make, t, wagon } from './tasks';

kidsGame({
  id: 'letter-wagons', title: 'Letter Wagons', name: t('title'), how: t('how'), accent: '#EF4444', shade: '#991B1B',
  levels: LESSONS[LANG].map((_, i) => ({ name: t(`l${i}`), count: ROUND })), make,
  backdrop: (ctx, w, h, clock) => meadow(ctx, w, h, clock, ['#38BDF8', '#E0F7FF'], ['#BEE58A', '#8FD35F', '#66BB4A'], 0.6),
  hero(ctx, clock) { const b = Math.sin(clock * 9) * 1.5; [...'ABC'].forEach((c, i) => wagon(ctx, -148 + i * 62, 48 + (i % 2 ? b : -b), 64, ['#F43F5E', '#3B82F6', '#22C55E'][i]!, c, true, false, clock)); picture(ctx, 'train', 86, 26 + b, 104); picture(ctx, 'bird', -30, -52 + Math.sin(clock * 3) * 7, 66); },
});
