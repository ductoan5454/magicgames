import { Game, createI18n, createRng, hit, roundRect, text, type Button, type Scene } from '@magic-games/game-engine';
import { card, chunky, fit, label, pill } from '../../lib/ui';
import { drawGood } from './goods';
import { hint, move, newLevel, reshuffle, tick, undo, type State } from './logic';

const t = createI18n({
  en: { title: 'Shelf Sort', how: 'Drag goods to a free spot on another shelf', how2: 'Three of a kind side by side are sold', play: 'Play', next: 'Next level', again: 'Try again', over: 'Time is up!', left: 'Left', combo: 'Combo ×{n}', stuck: 'No free spots! Shuffled.' },
  vi: { title: 'Xếp Hàng Lên Kệ', how: 'Kéo món hàng sang chỗ trống trên kệ khác', how2: 'Ba món giống nhau cạnh nhau là bán được', play: 'Chơi', next: 'Màn tiếp', again: 'Thử lại', over: 'Hết giờ rồi!', left: 'Còn lại', combo: 'Liên hoàn ×{n}', stuck: 'Hết chỗ trống! Đã xáo trộn.' },
});
new Game({
  id: 'shelf-sort', title: 'Shelf Sort', width: 560, height: 800, fluid: true, capabilities: { gamepad: false, keyboard: false },
  singleTouch: true,
  createScene(game): Scene {
    const rng = createRng(Date.now() >>> 0); let level = game.getData<number>('level') ?? 1, s: State = newLevel(level, rng), phase: 'menu' | 'play' | 'end' = 'menu', clock = 0, since = 0, btn: Button | null = null, helps = { hint: 3, mix: 2 }, tip: [number, number] | null = null, tipT = 0, note = '', noteT = 0, nb = false;
    let drag: { from: number; x: number; y: number; sx: number; sy: number; kind: number; picked: boolean } | null = null, pick = -1;
    const pops: { x: number; y: number; t: number; kind: number; n: number }[] = [], bits: { x: number; y: number; vx: number; vy: number; t: number; c: string }[] = []; let tools: { b: Button; n: string; f: () => void }[] = [];
    const grid = () => {
      const rows = Math.ceil(s.shelves.length / s.cols), aw = Math.min(game.width - 24, 900), ah = game.height - 250, sw = Math.min((aw - (s.cols - 1) * 12) / s.cols, (ah / rows - 14) * 1.55, 290), sh = Math.min(sw / 1.42, ah / rows - 14), w = sw * s.cols + 12 * (s.cols - 1), h = rows * (sh + 14);
      return { sw, sh, x: (game.width - w) / 2, y: 118 + (ah - h) / 2 };
    };
    const slot = (i: number) => { const g = grid(), q = Math.floor(i / 3); return { x: g.x + (q % s.cols) * (g.sw + 12) + g.sw * (0.18 + 0.32 * (i % 3)), y: g.y + Math.floor(q / s.cols) * (g.sh + 14) + g.sh - 13, k: Math.min(g.sw / 205, g.sh / 118) }; };
    const slotAt = (x: number, y: number) => { let b = -1, bd = Infinity; const g = grid(); for (let i = 0; i < s.shelves.length * 3; i++) { const p = slot(i), dx = Math.abs(x - p.x), dy = Math.abs(y - (p.y - g.sh * 0.4)); if (dx < g.sw * 0.18 && dy < g.sh * 0.58 && dx + dy < bd) { bd = dx + dy; b = i; } } return b; };
    /** Dropping on a shelf counts even when the exact spot is taken: the nearest free one is used. */
    const freeNear = (i: number) => { if (i < 0) return -1; const q = Math.floor(i / 3), r = s.shelves[q]![0]!; if (r[i % 3]! < 0) return i; const f = [0, 1, 2].filter((k) => r[k]! < 0).sort((a, b) => Math.abs(a - i % 3) - Math.abs(b - i % 3))[0]; return f === undefined ? -1 : q * 3 + f; };
    const load = (lv: number, score: number) => { level = lv; s = newLevel(lv, rng, score); helps = { hint: 3, mix: 2 }; tip = null; pick = -1; drag = null; };
    const begin = () => { if (phase === 'end') { if (s.won) load(level + 1, s.score); else load(level, 0); } phase = 'play'; since = 0; game.sdk.gameStart(); game.sdk.levelStart(level); game.sound.chord([523, 659, 784], 100); };
    const say = (m: string) => { note = m; noteT = 1.6; };
    const go = (from: number, to: number) => {
      const r = move(s, from, to); tip = null; if (!r) { game.sound.tone(170, 80, 'square', 0.04); return; } game.sound.tone(420, 60, 'triangle', 0.14);
      for (const q of r.cleared) { const p = slot(q * 3 + 1); pops.push({ x: p.x, y: p.y, t: 0, kind: r.kind, n: 30 * s.combo }); for (let i = 0; i < 26; i++) { const a = rng() * 6.3, v = 80 + rng() * 260; bits.push({ x: p.x, y: p.y - 40, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 80, t: 0, c: ['#FDE047', '#F472B6', '#38BDF8', '#4ADE80', '#fff'][i % 5]! }); } game.sound.chord([523 + s.combo * 40, 659 + s.combo * 40, 784 + s.combo * 40], 120); }
      if (s.won) { game.setData('level', level + 1); nb = game.recordScore(s.score); since = 0; phase = 'end'; game.sdk.levelComplete(level, s.score); game.sound.chord([523, 659, 784, 1047, 1319], 200); } else if (!s.shelves.some((q) => q[0]!.some((v) => v < 0))) { reshuffle(s, rng); say(t('stuck')); }
    };
    const front = (i: number) => i < 0 ? -1 : s.shelves[Math.floor(i / 3)]![0]![i % 3]!;
    return {
      onAction() { if (phase !== 'play' && (phase === 'menu' || since > 1)) begin(); },
      onPointer(p) {
        if (phase !== 'play') { if (p.kind === 'down' && btn && hit(btn, p.x, p.y)) begin(); return; }
        if (p.kind === 'down') {
          const b = tools.find((q) => hit(q.b, p.x, p.y)); if (b) { b.f(); return; }
          const i = slotAt(p.x, p.y), k = front(i);
          if (pick >= 0 && k < 0) { const to = freeNear(i), f = pick; pick = -1; if (to >= 0) go(f, to); return; }
          if (k >= 0) { const q = slot(i); drag = { from: i, x: p.x, y: p.y, sx: q.x - p.x, sy: q.y - p.y, kind: k, picked: pick === i }; pick = -1; game.sound.tone(600, 40, 'sine', 0.1); } else pick = -1;
        } else if (p.kind === 'move' && drag) { drag.x = p.x; drag.y = p.y; } else if (p.kind === 'release' && drag) {
          const d = drag, home = slot(d.from), px = d.x + d.sx, py = d.y + d.sy; drag = null;
          if (Math.hypot(px - home.x, py - home.y) < 14) { pick = d.picked ? -1 : d.from; return; } // a tap selects; the next tap on a free spot moves it
          const over = slotAt(px, py - 30), to = freeNear(over >= 0 ? over : slotAt(d.x, d.y)); if (to >= 0 && to !== d.from) go(d.from, to); else game.sound.tone(260, 60, 'sine', 0.08);
        }
      },
      update(dt) {
        clock += dt; since += dt; noteT = Math.max(0, noteT - dt); tipT = Math.max(0, tipT - dt); if (tipT === 0) tip = null; for (const l of [pops, bits]) for (let i = l.length - 1; i >= 0; i--) if ((l[i]!.t += dt) > 1) l.splice(i, 1); for (const b of bits) { b.x += b.vx * dt; b.y += b.vy * dt; b.vy += 500 * dt; }
        if (phase === 'play') { const was = Math.ceil(s.limit - s.time); tick(s, dt); const now = Math.ceil(s.limit - s.time); if (now !== was && now <= 5 && now > 0) game.sound.tone(880, 60, 'square', 0.05); if (s.over) { phase = 'end'; since = 0; drag = null; nb = game.recordScore(s.score); game.sdk.gameOver(s.score); game.sound.tone(300, 500, 'sine', 0.14, 90); } }
      },
      render(ctx) {
        const { width: w, height: h } = game, G = grid(); let g = ctx.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#FFD9A0'); g.addColorStop(1, '#FF9F7A'); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = 'rgba(255,255,255,0.13)'; for (let i = 0; i * 64 < w + h; i++) { ctx.beginPath(); ctx.moveTo(i * 64, 0); ctx.lineTo(i * 64 + 32, 0); ctx.lineTo(i * 64 + 32 - h, h); ctx.lineTo(i * 64 - h, h); ctx.fill(); }
        const base = slot(0).k;
        s.shelves.forEach((q, si) => {
          const x = G.x + (si % s.cols) * (G.sw + 12), y = G.y + Math.floor(si / s.cols) * (G.sh + 14); ctx.fillStyle = 'rgba(120,50,20,0.3)'; roundRect(ctx, x - 2, y + 5, G.sw + 4, G.sh + 6, 16); ctx.fill(); ctx.fillStyle = '#B45F2E'; roundRect(ctx, x, y, G.sw, G.sh, 14); ctx.fill();
          g = ctx.createLinearGradient(0, y, 0, y + G.sh); g.addColorStop(0, '#6B2F17'); g.addColorStop(1, '#A35A32'); ctx.fillStyle = g; roundRect(ctx, x + 7, y + 7, G.sw - 14, G.sh - 20, 9); ctx.fill();
          q[1]?.forEach((k, j) => { if (k >= 0) { const p = slot(si * 3 + j); drawGood(ctx, k, p.x + 5, p.y - 11, p.k * 0.9, true); } });
          ctx.fillStyle = '#E08A4C'; roundRect(ctx, x - 3, y + G.sh - 15, G.sw + 6, 17, 7); ctx.fill(); ctx.fillStyle = '#F6B27A'; roundRect(ctx, x, y + G.sh - 14, G.sw, 5, 3); ctx.fill();
          if (q.length > 1) for (let i = 1; i < q.length; i++) { ctx.fillStyle = '#FFF3E0'; ctx.beginPath(); ctx.arc(x + G.sw - 10 - (i - 1) * 11, y + G.sh - 5, 3.6, 0, 7); ctx.fill(); }
          q[0]!.forEach((k, j) => { const i = si * 3 + j, p = slot(i); if (k < 0) { if (drag || pick >= 0) { ctx.strokeStyle = 'rgba(255,236,179,0.75)'; ctx.lineWidth = 2.5; ctx.setLineDash([6, 6]); roundRect(ctx, p.x - G.sw * 0.13, p.y - G.sh * 0.66, G.sw * 0.26, G.sh * 0.64, 9); ctx.stroke(); ctx.setLineDash([]); } return; } if (drag?.from === i) return; const up = pick === i ? 10 + Math.sin(clock * 8) * 3 : tip?.[0] === i ? Math.abs(Math.sin(clock * 7)) * 14 : 0; drawGood(ctx, k, p.x, p.y - up, p.k); });
          if (tip && Math.floor(tip[1] / 3) === si) { const p = slot(tip[1]); ctx.strokeStyle = '#FDE047'; ctx.lineWidth = 4; roundRect(ctx, p.x - G.sw * 0.14, p.y - G.sh * 0.7, G.sw * 0.28, G.sh * 0.7, 10); ctx.stroke(); }
        });
        if (drag) drawGood(ctx, drag.kind, drag.x + drag.sx, drag.y + drag.sy - 14, base * 1.15);
        for (const p of pops) { for (const k of [-1, 0, 1]) { ctx.globalAlpha = Math.max(0, 1 - p.t * 2); drawGood(ctx, p.kind, p.x + k * 40 * (1 - Math.min(1, p.t * 3)), p.y - p.t * 60, base * (1 + p.t)); } ctx.globalAlpha = Math.max(0, 1 - p.t); label(ctx, `+${p.n}`, p.x, p.y - 50 - p.t * 60, 34, '#FDE047'); ctx.globalAlpha = 1; }
        for (const b of bits) { ctx.globalAlpha = 1 - b.t; ctx.fillStyle = b.c; ctx.fillRect(b.x, b.y, 8, 8); } ctx.globalAlpha = 1; btn = null; tools = [];
        if (phase === 'menu') {
          ctx.fillStyle = 'rgba(80,30,10,0.55)'; ctx.fillRect(0, 0, w, h); const y = h / 2 - 210; label(ctx, t('title'), w / 2, y, fit(ctx, t('title'), Math.min(w - 50, 700), 74), '#fff', 'center', '#C2410C'); [0, 14, 8, 13, 16].forEach((k, i) => drawGood(ctx, k, w / 2 + (i - 2) * 88, y + 165 - Math.abs(Math.sin(clock * 3 + i * 0.7)) * 16, 1.2)); text(ctx, t('how'), w / 2, y + 215, fit(ctx, t('how'), w - 40, 21), '#fff', 'center', 700); text(ctx, t('how2'), w / 2, y + 248, fit(ctx, t('how2'), w - 40, 21), '#fff', 'center', 700); pill(ctx, t('level', { n: level }), w / 2, y + 296, { align: 'center', size: 20 }); btn = { x: w / 2 - 140, y: y + 336, w: 280, h: 74, label: t('play') }; chunky(ctx, btn, '#22C55E', '#15803D'); return;
        }
        const left = Math.max(0, Math.ceil(s.limit - s.time)), hot = left <= 10 && phase === 'play'; pill(ctx, t('level', { n: level }), 14, 34, { size: 19 }); label(ctx, `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`, w / 2, 38, hot ? 46 + Math.sin(clock * 10) * 3 : 44, hot ? '#FCA5A5' : '#fff'); pill(ctx, `${t('score')} ${s.score}`, w - 14, 34, { size: 19, align: 'right' });
        const bw = Math.min(420, w - 60); ctx.fillStyle = 'rgba(120,50,20,0.35)'; roundRect(ctx, (w - bw) / 2, 74, bw, 16, 8); ctx.fill(); ctx.fillStyle = '#22C55E'; roundRect(ctx, (w - bw) / 2, 74, Math.max(16, bw * (1 - s.left / s.total)), 16, 8); ctx.fill(); if (s.combo > 1 && phase === 'play') label(ctx, t('combo', { n: s.combo }), w / 2, 108, 22, '#FDE047');
        const y = h - 88, mk = (i: number, lab: string, n: number, c: string, d: string, f: () => void) => { const b = { x: w / 2 - 246 + i * 168, y, w: 156, h: 56, label: lab }; ctx.globalAlpha = n ? 1 : 0.45; chunky(ctx, b, c, d); ctx.globalAlpha = 1; if (n < 90) { ctx.fillStyle = '#EF4444'; ctx.beginPath(); ctx.arc(b.x + 148, y + 4, 14, 0, 7); ctx.fill(); text(ctx, String(n), b.x + 148, y + 5, 16, '#fff', 'center', 900); } tools.push({ b, n: lab, f }); };
        mk(0, t('undo'), s.undo.length ? 99 : 0, '#6366F1', '#3730A3', () => { if (undo(s)) game.sound.tone(300, 70, 'sine', 0.12); }); mk(1, t('hint'), helps.hint, '#F59E0B', '#B45309', () => { if (helps.hint > 0) { tip = hint(s); if (tip) { helps.hint--; tipT = 4; game.sound.chord([659, 880], 90); } } }); mk(2, t('shuffle'), helps.mix, '#EC4899', '#9D174D', () => { if (helps.mix > 0) { helps.mix--; reshuffle(s, rng); game.sound.tone(500, 260, 'triangle', 0.12, 900); } });
        if (noteT > 0) label(ctx, note, w / 2, h / 2, fit(ctx, note, w - 40, 30), '#FDE047');
        if (phase === 'end' && since > 0.9) btn = card(ctx, w, h, { title: t(s.won ? 'levelClear' : 'over'), accent: '#22C55E', shade: '#15803D', badge: nb ? t('newBest', { score: s.score }) : undefined, stats: s.won ? [[t('score'), String(s.score)], [t('time', { t: '' }).trim(), `${Math.floor(s.time)}s`]] : [[t('score'), String(s.score)], [t('left'), String(s.left)]], button: t(s.won ? 'next' : 'again') }, (since - 0.9) * 3);
      },
    };
  },
});
