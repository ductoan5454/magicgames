import { LANG, kidsGame, star } from '../../lib/kids';
import { GLYPHS, SETS } from './logic';
import { drawGlyph, make, t } from './tasks';

kidsGame({
  id: 'letter-trace', title: 'Trace and Write', name: t('title'), how: t('how'), accent: '#8B5CF6', shade: '#5B21B6',
  levels: SETS[LANG].map((s, i) => ({ name: t(`l${i}`), count: s.length })), make,
  backdrop(ctx, w, h, clock) {
    const g = ctx.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#A78BFA'); g.addColorStop(1, '#F472B6'); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    ['A', '3', 'B', '7', 'C', '5', 'E', '2', 'S', '8'].forEach((c, i) => { ctx.save(); ctx.globalAlpha = 0.16; ctx.translate(((i * 0.37 + 0.06) % 1) * w, ((i * 0.23 + 0.05) % 1) * h + Math.sin(clock + i) * 8); ctx.rotate(Math.sin(i * 2) * 0.35); ctx.scale(0.75, 0.75); ctx.translate(-50, -70); drawGlyph(ctx, GLYPHS[c]!, '#fff', 20); ctx.restore(); });
  },
  hero(ctx, clock) {
    ctx.fillStyle = '#FFFDF5'; ctx.beginPath(); ctx.roundRect(-112, -84, 224, 168, 24); ctx.fill(); const parts: [string, string, number][] = [['A', '#F43F5E', -58], ['2', '#0EA5E9', 50]];
    for (const [c, col, x] of parts) { ctx.save(); ctx.translate(x - 42, -58); ctx.scale(0.84, 0.84); drawGlyph(ctx, GLYPHS[c]!, col, 20); ctx.restore(); }
    const s = GLYPHS['2']![0]!, p = s[Math.floor((clock * 26) % s.length)]!; star(ctx, 8 + p.x * 0.84, -58 + p.y * 0.84, 13, '#FDE047');
  },
});
