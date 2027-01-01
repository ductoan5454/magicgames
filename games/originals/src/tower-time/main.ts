import { meadow, picture } from '../../lib/kidart';
import { kidsGame } from '../../lib/kids';
import { face, make, t, town } from './tasks';

kidsGame({
  id: 'tower-time', title: 'Tower Time', name: t('title'), how: t('how'), accent: '#0EA5E9', shade: '#075985',
  levels: [0, 1, 2, 3].map((i) => ({ name: t(`l${i}`), count: 8 })), make,
  backdrop(ctx, w, h, clock) {
    const n = town.hour, night = n < 6 || n >= 19, edge = n === 6 || n === 18;
    meadow(ctx, w, h, clock, night ? ['#1E2A6B', '#5B6CC4'] : edge ? ['#F59E8B', '#FDE3C1'] : ['#5EC8FF', '#DDF6FF'], night ? ['#4C7A6A', '#3B6A58', '#2C5747'] : ['#A3DC74', '#7CC957', '#5CB548'], 0.6);
    if (night) for (let i = 0; i < 40; i++) { ctx.fillStyle = `rgba(255,255,255,${0.4 + 0.4 * Math.sin(clock * 2 + i)})`; ctx.fillRect((i * 91.7) % w, (i * 47.3) % (h * 0.5), 2.5, 2.5); }
    picture(ctx, night ? 'moon' : 'sun', w - 52, 186, 72);
  },
  hero(ctx, clock) { face(ctx, 0, 0, 92, (clock * 14) % 720, false); picture(ctx, 'bird', 84, -72 + Math.sin(clock * 3) * 5, 58); },
});
