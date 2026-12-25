import { kidsGame } from '../../lib/kids';
import { ROUND, factFor, make, planet, rocket, t } from './tasks';

kidsGame({
  id: 'rocket-math', title: 'Rocket Math', name: t('title'), how: t('how'), accent: '#6366F1', shade: '#3730A3',
  levels: [0, 1, 2, 3, 4].map((i) => ({ name: t(`l${i}`), count: ROUND })), make, ending: factFor,
  backdrop(ctx, w, h, clock) {
    const g = ctx.createLinearGradient(0, 0, w * 0.4, h); g.addColorStop(0, '#1E1B5E'); g.addColorStop(0.6, '#5B2A9D'); g.addColorStop(1, '#C0458F'); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 90; i++) { const x = (i * 97.3 + clock * (3 + i % 4) * -4) % (w + 10); ctx.fillStyle = `rgba(255,255,255,${0.35 + 0.5 * Math.abs(Math.sin(clock + i))})`; ctx.beginPath(); ctx.arc(x < 0 ? x + w + 10 : x, (i * 61.7) % h, 1 + (i % 3) * 0.8, 0, 7); ctx.fill(); }
  },
  hero(ctx, clock) { planet(ctx, 3, 62, -42, 36); planet(ctx, 1, -84, 52, 24); planet(ctx, 0, 94, 62, 15); rocket(ctx, -14, 8 + Math.sin(clock * 2) * 7, 150, 0.35, 0.6 + 0.3 * Math.sin(clock * 18)); },
});
