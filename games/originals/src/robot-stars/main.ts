import { meadow, picture } from '../../lib/kidart';
import { kidsGame } from '../../lib/kids';
import { command, make, robot, t } from './tasks';

kidsGame({
  id: 'robot-stars', title: 'Robot Star Path', name: t('title'), how: t('how'), accent: '#0EA5E9', shade: '#0C4A6E',
  levels: [0, 1, 2, 3].map((i) => ({ name: t(`l${i}`), count: 8 })), make,
  backdrop: (ctx, w, h, clock) => meadow(ctx, w, h, clock, ['#6EE7C5', '#E6FFF6'], ['#8FD694', '#6CC07A', '#4FA968'], 0.58),
  hero(ctx, clock) { robot(ctx, -22, -8 + Math.sin(clock * 3) * 4, 150, 1, true, false); picture(ctx, 'star', 88, -34 + Math.sin(clock * 4) * 5, 72); (['R', 'x3', 'U'] as const).forEach((o, i) => command(ctx, o, { x: -96 + i * 66, y: 66, w: 56, h: 48 })); },
});
