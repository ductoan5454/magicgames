import { meadow, picture } from '../../lib/kidart';
import { kidsGame } from '../../lib/kids';
import { make, t } from './tasks';

kidsGame({
  id: 'number-picnic', title: 'Number Picnic', name: t('title'), how: t('how'), accent: '#F97316', shade: '#C2410C',
  levels: [0, 1, 2, 3, 4].map((i) => ({ name: t(`l${i}`), count: 9 })), make,
  backdrop: (ctx, w, h, clock) => meadow(ctx, w, h, clock),
  hero(ctx, clock) { picture(ctx, 'rabbit', 0, -8 + Math.sin(clock * 3) * 4, 165); picture(ctx, 'carrot', -84, 52, 74, -0.2); picture(ctx, 'apple', 86, 58, 66); picture(ctx, 'strawberry', 44, 74, 50); },
});
