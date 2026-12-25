import { meadow, picture, type Picture } from '../../lib/kidart';
import { kidsGame } from '../../lib/kids';
import { BINS } from './logic';
import { ROUND, bin, make, t } from './tasks';

const mix = (a: string, b: string, k: number): string => `rgb(${[1, 3, 5].map((i) => { const p = parseInt(a.slice(i, i + 2), 16), q = parseInt(b.slice(i, i + 2), 16); return Math.round(p + (q - p) * k); }).join(',')})`;
let shown = 0.5;
kidsGame({
  id: 'eco-sort', title: 'Green Park Sorters', name: t('title'), how: t('how'), accent: '#22C55E', shade: '#166534',
  levels: BINS.map((_, i) => ({ name: t(`l${i}`), count: ROUND })), make, ending: () => t('end'),
  // The park wakes up as the child sorts: the sky clears, the grass greens, flowers and animals come back.
  backdrop(ctx, w, h, clock, progress) {
    shown += (progress - shown) * 0.04; const k = Math.max(0, Math.min(1, shown));
    meadow(ctx, w, h, clock, [mix('#8E99A8', '#38BDF8', k), mix('#D6D3CC', '#E0F7FF', k)], [mix('#B5AE8E', '#A3DC74', k), mix('#9C956F', '#7CC957', k), mix('#857E5A', '#5CB548', k)], 0.5);
    (['tree', 'flower', 'tree', 'flower', 'bird', 'flower', 'rabbit', 'tree', 'flower', 'turtle'] as Picture[]).forEach((p, i) => { const e = Math.max(0, Math.min(1, k * 11 - i)); if (e > 0) picture(ctx, p, ((i * 0.37 + 0.05) % 1) * w, h * (0.54 + (i % 3) * 0.06), (p === 'tree' ? 90 : 52) * e); });
  },
  hero(ctx, clock) { BINS[1]!.forEach((b, i) => bin(ctx, b, { x: -138 + i * 94, y: -6, w: 88, h: 104 }, i === 1 ? 0.5 + 0.5 * Math.sin(clock * 3) : 0)); picture(ctx, 'bottle', -88, -58, 62, -0.2); picture(ctx, 'peel', 2, -62 + Math.sin(clock * 3) * 8, 66); picture(ctx, 'wrapper', 92, -56, 62, 0.2); },
});
