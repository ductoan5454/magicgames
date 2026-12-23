import { Game, createI18n, createRng, hit, roundRect, text, type Button, type Scene } from '@magic-games/game-engine';
import { card, chunky, fit, label, pill } from '../../lib/ui';
import { drawPicture } from './art';
import { at, make, type Puzzle } from './logic';

const t = createI18n({
  en: { title: 'Spot Five', how: 'Find 5 differences between the two pictures', how2: 'Three wrong taps and the level restarts', play: 'Play', next: 'Next picture', again: 'Try again', over: 'Too many misses!', fast: 'Time bonus' },
  vi: { title: 'Tìm 5 Điểm Khác', how: 'Tìm 5 điểm khác nhau giữa hai bức tranh', how2: 'Chạm sai 3 lần là phải chơi lại màn', play: 'Chơi', next: 'Tranh tiếp', again: 'Thử lại', over: 'Chạm sai nhiều quá!', fast: 'Thưởng nhanh' },
});
new Game({
  id: 'spot-five', title: 'Spot Five', width: 560, height: 640, fluid: true, capabilities: { gamepad: false, keyboard: false },
  createScene(game): Scene {
    const rng = createRng(Date.now() >>> 0); let level = game.getData<number>('level') ?? 1, p: Puzzle, art: HTMLCanvasElement[] = [], phase: 'menu' | 'play' | 'end' = 'menu', won = false, clock = 0, since = 0, time = 0, bonus = 0, misses = 0, hints = 2, btn: Button | null = null, hb: Button | null = null, nb = false, tip: { i: number; t: number } | null = null; const wrong: { x: number; y: number; t: number }[] = [], ring = [9, 9, 9, 9, 9];
    const paint = (parts: Puzzle['a'], th: Puzzle['theme']) => { const c = document.createElement('canvas'); c.width = 1200; c.height = 900; const x = c.getContext('2d')!; x.scale(3, 3); drawPicture(x, th, parts); return c; };
    const load = () => { p = make(level, rng); art = [paint(p.a, p.theme), paint(p.b, p.theme)]; misses = 0; hints = 2; time = 0; wrong.length = 0; tip = null; won = false; ring.fill(9); }; load();
    /** Side by side on wide screens, one above the other on phones. */
    const panels = () => { const w = game.width, h = game.height, wide = w > h, top = 92, bot = 92, k = wide ? Math.min((w - 42) / 800, (h - top - bot) / 300) : Math.min((w - 24) / 400, (h - top - bot - 14) / 600), pw = 400 * k, ph = 300 * k, y0 = top + (h - top - bot - (wide ? ph : ph * 2 + 14)) / 2; return wide ? [{ x: w / 2 - pw - 7, y: y0, k }, { x: w / 2 + 7, y: y0, k }] : [{ x: (w - pw) / 2, y: y0, k }, { x: (w - pw) / 2, y: y0 + ph + 14, k }]; };
    const begin = () => { if (phase === 'end') { if (won) level++; load(); } phase = 'play'; since = 0; game.sdk.gameStart(); game.sdk.levelStart(level); game.sound.chord([523, 659, 784], 100); };
    const found = (i: number) => {
      p.diffs[i]!.found = true; ring[i] = 0; tip = null; const n = p.diffs.filter((d) => d.found).length; game.sound.chord([523 + n * 60, 784 + n * 60], 130);
      if (n === 5) { won = true; bonus = Math.max(0, 300 - Math.floor(time) * 4); phase = 'end'; since = 0; game.setData('level', level + 1); const sum = (game.getData<number>('sum') ?? 0) + 500 + bonus; game.setData('sum', sum); nb = game.recordScore(sum); game.sdk.levelComplete(level, sum); game.sound.chord([523, 659, 784, 1047, 1319], 200); }
    };
    return {
      onAction() { if (phase === 'menu' || (phase === 'end' && since > 1.4)) begin(); },
      onPointer(q) {
        if (q.kind !== 'down') return; if (phase !== 'play') { if (btn && hit(btn, q.x, q.y)) begin(); return; }
        if (hb && hit(hb, q.x, q.y)) { if (hints > 0 && !tip) { hints--; tip = { i: p.diffs.findIndex((d) => !d.found), t: 0 }; game.sound.chord([659, 880], 90); } return; }
        for (const a of panels()) { const x = (q.x - a.x) / a.k, y = (q.y - a.y) / a.k; if (x < 0 || y < 0 || x > 400 || y > 300) continue; const i = at(p, x, y); if (i >= 0) found(i); else if (!p.diffs.some((d) => d.found && Math.hypot(d.x - x, d.y - y) < d.r + 8)) { wrong.push({ x: q.x, y: q.y, t: 0 }); misses++; game.sound.tone(200, 160, 'sawtooth', 0.07, 110); if (misses >= 3) { phase = 'end'; since = 0; won = false; game.sdk.gameOver(game.getData<number>('sum') ?? 0); } } }
      },
      update(dt) { clock += dt; since += dt; if (phase === 'play') time += dt; for (let i = 0; i < 5; i++) if (ring[i]! < 9) ring[i]! += dt; if (tip && (tip.t += dt) > 3) tip = null; for (let i = wrong.length - 1; i >= 0; i--) if ((wrong[i]!.t += dt) > 0.8) wrong.splice(i, 1); },
      render(ctx) {
        const { width: w, height: h } = game, g = ctx.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#7C3AED'); g.addColorStop(1, '#DB2777'); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h); ctx.fillStyle = 'rgba(255,255,255,0.06)'; for (let i = 0; i < 40; i++) { ctx.beginPath(); ctx.arc((i * 137) % w, (i * 211) % h, 14 + (i % 4) * 9, 0, 7); ctx.fill(); }
        const P = panels(); P.forEach((a, n) => {
          const W = 400 * a.k, H = 300 * a.k; ctx.fillStyle = '#fff'; roundRect(ctx, a.x - 5, a.y - 5, W + 10, H + 10, 18); ctx.fill(); ctx.save(); roundRect(ctx, a.x, a.y, W, H, 14); ctx.clip(); ctx.drawImage(art[n]!, a.x, a.y, W, H); ctx.restore();
          p.diffs.forEach((d, i) => { if (d.found || (phase === 'end' && !won)) { const k = Math.min(1, ring[i]! * 3); ctx.strokeStyle = 'rgba(255,255,255,0.95)'; ctx.lineWidth = 8; ctx.beginPath(); ctx.arc(a.x + d.x * a.k, a.y + d.y * a.k, (d.r + 5) * a.k, -1.57, -1.57 + 6.29 * k); ctx.stroke(); ctx.strokeStyle = d.found ? '#22C55E' : '#EF4444'; ctx.lineWidth = 4.5; ctx.stroke(); } });
          if (tip) { const d = p.diffs[tip.i]; if (d) { ctx.strokeStyle = `rgba(253,224,71,${0.5 + 0.5 * Math.sin(clock * 9)})`; ctx.lineWidth = 6; ctx.setLineDash([12, 9]); ctx.beginPath(); ctx.arc(a.x + d.x * a.k, a.y + d.y * a.k, (d.r + 22 - tip.t * 5) * a.k, 0, 7); ctx.stroke(); ctx.setLineDash([]); } }
        });
        for (const q of wrong) { ctx.globalAlpha = 1 - q.t / 0.8; ctx.strokeStyle = '#EF4444'; ctx.lineCap = 'round'; ctx.lineWidth = 9; const s = 16; ctx.beginPath(); ctx.moveTo(q.x - s, q.y - s); ctx.lineTo(q.x + s, q.y + s); ctx.moveTo(q.x + s, q.y - s); ctx.lineTo(q.x - s, q.y + s); ctx.stroke(); } ctx.globalAlpha = 1; btn = hb = null;
        pill(ctx, t('level', { n: level }), 14, 42, { size: 20 }); p.diffs.map((d) => d.found).sort((a, b) => Number(b) - Number(a)).forEach((f, i) => { const x = w / 2 - 72 + i * 36; ctx.fillStyle = f ? '#22C55E' : 'rgba(255,255,255,0.25)'; ctx.beginPath(); ctx.arc(x, 42, 14, 0, 7); ctx.fill(); if (f) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x - 6, 42); ctx.lineTo(x - 1, 47); ctx.lineTo(x + 7, 37); ctx.stroke(); } });
        for (let i = 0; i < 3; i++) { const x = w - 30 - i * 32, y = 40; ctx.fillStyle = i < 3 - misses ? '#FDA4AF' : 'rgba(255,255,255,0.2)'; ctx.beginPath(); ctx.moveTo(x, y + 12); ctx.bezierCurveTo(x - 24, y - 6, x - 9, y - 19, x, y - 7); ctx.bezierCurveTo(x + 9, y - 19, x + 24, y - 6, x, y + 12); ctx.fill(); }
        if (phase === 'play') { hb = { x: w / 2 - 90, y: h - 74, w: 180, h: 54, label: `${t('hint')} (${hints})` }; ctx.globalAlpha = hints ? 1 : 0.4; chunky(ctx, hb, '#F59E0B', '#B45309'); ctx.globalAlpha = 1; }
        if (phase === 'menu') { ctx.fillStyle = 'rgba(40,10,70,0.62)'; ctx.fillRect(0, 0, w, h); const y = h / 2 - 120; label(ctx, t('title'), w / 2, y, fit(ctx, t('title'), Math.min(w - 50, 700), 78), '#fff', 'center', '#86198F'); text(ctx, t('how'), w / 2, y + 74, fit(ctx, t('how'), w - 40, 22), '#fff', 'center', 700); text(ctx, t('how2'), w / 2, y + 106, fit(ctx, t('how2'), w - 40, 18), '#FBCFE8', 'center', 700); btn = { x: w / 2 - 140, y: y + 150, w: 280, h: 74, label: t('play') }; chunky(ctx, btn, '#22C55E', '#15803D'); } else if (phase === 'end' && since > 1.4) btn = card(ctx, w, h, { title: t(won ? 'levelClear' : 'over'), accent: '#7C3AED', shade: '#4C1D95', badge: nb && won ? `+${500 + bonus}` : undefined, stats: won ? [[t('time', { t: '' }).trim(), `${Math.floor(time)}s`], [t('fast'), `+${bonus}`], [t('score'), String(game.best)]] : undefined, button: t(won ? 'next' : 'again') }, (since - 1.4) * 3);
      },
    };
  },
});
