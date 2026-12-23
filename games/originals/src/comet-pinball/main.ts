import { Game, createI18n, createRng, hit, roundRect, text, type Button, type Scene } from '@magic-games/game-engine';
import { card, chunky, label } from '../../lib/ui';
import { R, TH, TW, autoplay, flip, newTable, release, step, tip, type State } from './logic';

const t = createI18n({
  en: { title: 'Comet Pinball', how: 'Left and right side of the screen (or ← →) flip', how2: 'Hold and let go to launch the ball', play: 'Play', again: 'Play again', over: 'Game over', hold: 'Hold, then let go', ball: 'Balls', bank: 'ALL TARGETS! {n}', mult: 'SCORE ×{n}', saved: 'BALL SAVED', drain: 'Lost ball' },
  vi: { title: 'Pinball Sao Chổi', how: 'Chạm nửa trái, nửa phải (hoặc phím ← →) để gạt', how2: 'Giữ rồi thả ra để bắn bóng', play: 'Chơi', again: 'Chơi lại', over: 'Hết bóng!', hold: 'Giữ, rồi thả tay', ball: 'Bóng', bank: 'TRÚNG HẾT BIA! {n}', mult: 'ĐIỂM ×{n}', saved: 'CỨU BÓNG', drain: 'Rơi bóng' },
});
type Ctx = CanvasRenderingContext2D;
function table(s: State): HTMLCanvasElement {
  const c = document.createElement('canvas'); c.width = TW * 2; c.height = TH * 2; const x = c.getContext('2d')!; x.scale(2, 2);
  const g = x.createLinearGradient(0, 0, 0, TH); g.addColorStop(0, '#2B1A6B'); g.addColorStop(0.5, '#1B1B5E'); g.addColorStop(1, '#0C1238'); x.fillStyle = g; x.beginPath(); x.moveTo(8, 880); x.lineTo(8, 220); x.ellipse(250, 220, 242, 214, 0, Math.PI, Math.PI * 2); x.lineTo(492, 890); x.lineTo(8, 890); x.fill(); x.save(); x.clip();
  let q = 11; const r = () => (q = (q * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 130; i++) { x.fillStyle = `rgba(255,255,255,${0.15 + r() * 0.6})`; x.beginPath(); x.arc(r() * 500, r() * 900, 0.5 + r() * 1.4, 0, 7); x.fill(); }
  const pl = (cx: number, cy: number, rr: number, a: string, b: string, ring?: string) => { const k = x.createRadialGradient(cx - rr * 0.35, cy - rr * 0.35, rr * 0.1, cx, cy, rr); k.addColorStop(0, a); k.addColorStop(1, b); x.fillStyle = k; x.beginPath(); x.arc(cx, cy, rr, 0, 7); x.fill(); if (ring) { x.strokeStyle = ring; x.lineWidth = 7; x.beginPath(); x.ellipse(cx, cy, rr * 1.7, rr * 0.42, -0.35, -0.35, Math.PI + 0.35); x.stroke(); } };
  x.globalAlpha = 0.5; pl(235, 610, 62, '#FDBA74', '#9A3412', 'rgba(254,215,170,0.6)'); pl(80, 180, 22, '#67E8F9', '#155E75'); pl(405, 480, 18, '#F0ABFC', '#86198F'); x.globalAlpha = 1;
  x.strokeStyle = 'rgba(253,224,71,0.22)'; x.lineWidth = 20; x.lineCap = 'round'; for (let i = 0; i < 4; i++) { x.globalAlpha = 1 - i * 0.22; x.beginPath(); x.arc(234, 860, 190 + i * 34, -Math.PI * 0.68, -Math.PI * 0.32); x.stroke(); } x.globalAlpha = 1; x.restore();
  const seg = (w: number, col: string) => { x.strokeStyle = col; x.lineWidth = w; x.lineJoin = x.lineCap = 'round'; x.beginPath(); for (const k of s.segs) if (k.kind === 'wall') { x.moveTo(k.ax, k.ay); x.lineTo(k.bx, k.by); } x.stroke(); };
  x.shadowColor = '#22D3EE'; x.shadowBlur = 14; seg(9, '#0891B2'); x.shadowBlur = 0; seg(5, '#67E8F9'); seg(1.8, '#ECFEFF');
  for (const m of [1, -1]) { x.fillStyle = 'rgba(244,63,94,0.28)'; const f = (a: number) => m === 1 ? a : 470 - a; x.beginPath(); x.moveTo(f(108), 590); x.lineTo(f(150), 684); x.lineTo(f(108), 658); x.fill(); }
  return c;
}
new Game({
  id: 'comet-pinball', title: 'Comet Pinball', width: 500, height: 900, fluid: true, capabilities: { gamepad: false },
  createScene(game): Scene {
    const rng = createRng(Date.now() >>> 0); let s = newTable(), phase: 'menu' | 'play' | 'end' = 'menu', clock = 0, since = 0, btn: Button | null = null, nb = false, shake = 0, msg = '', msgT = 0; const art = table(s), trail: { x: number; y: number }[] = [], pops: { x: number; y: number; s: string; t: number }[] = [], bits: { x: number; y: number; vx: number; vy: number; t: number; c: string }[] = [], sling = [0, 0]; const touch = new Map<string, 1 | -1>(); let ptr: 1 | -1 | 0 = 0;
    const begin = () => { if (phase === 'end' && since < 0.8) return; s = newTable(); phase = 'play'; since = 0; trail.length = 0; game.sdk.gameStart(); game.sound.chord([392, 523, 659], 110); };
    const press = (side: 1 | -1, down: boolean) => { if (phase !== 'play') return; if (s.ball.lane) { if (down) { if (s.ball.vy === 0) s.charging = true; } else release(s); } flip(s, side, down); };
    const say = (m: string) => { msg = m; msgT = 1.6; };
    // Second finger: the engine follows one pointer, so extra touches are read here to allow both flippers at once.
    const extra = (e: TouchEvent) => { if (phase !== 'play') return; const L = Array.from(e.touches).some((q) => q.clientX < innerWidth / 2), Rr = Array.from(e.touches).some((q) => q.clientX >= innerWidth / 2); if (!s.ball.lane) { flip(s, 1, L); flip(s, -1, Rr); } };
    for (const n of ['touchstart', 'touchend', 'touchcancel'] as const) game.canvas.addEventListener(n, extra, { passive: true });
    const side = (c: string): 1 | -1 | 0 => c === 'ArrowLeft' || c === 'KeyA' || c === 'KeyZ' ? 1 : c === 'ArrowRight' || c === 'KeyD' || c === 'Slash' ? -1 : 0;
    return {
      onKey(c) { const k = side(c); if (k && !touch.has(c)) { touch.set(c, k); press(k, true); } if ((c === 'Space' || c === 'ArrowDown' || c === 'Enter') && phase === 'play' && s.ball.lane && s.ball.vy === 0 && since > 0.1) s.charging = true; },
      onKeyUp(c) { const k = touch.get(c); if (k) { touch.delete(c); press(k, false); } if (c === 'Space' || c === 'ArrowDown' || c === 'Enter') release(s); },
      onAction() { if (phase !== 'play') begin(); },
      onPointer(p) { if (phase !== 'play') { if (p.kind === 'down' && btn && hit(btn, p.x, p.y)) begin(); return; } if (p.kind === 'down') { ptr = p.x < game.width / 2 ? 1 : -1; press(ptr, true); } else if (p.kind === 'release' && ptr) { press(ptr, false); ptr = 0; } },
      update(dt) {
        clock += dt; since += dt; shake = Math.max(0, shake - dt * 4); msgT = Math.max(0, msgT - dt); sling[0] = Math.max(0, sling[0]! - dt * 6); sling[1] = Math.max(0, sling[1]! - dt * 6);
        for (const l of [pops, bits]) for (let i = l.length - 1; i >= 0; i--) if ((l[i]!.t += dt) > 0.7) l.splice(i, 1); for (const b of bits) { b.x += b.vx * dt; b.y += b.vy * dt; }
        if (phase === 'end') return; if (phase === 'menu') { autoplay(s); if (s.over) s = newTable(); }
        step(s, rng, dt); trail.push({ x: s.ball.x, y: s.ball.y }); if (trail.length > 16) trail.shift(); const loud = phase === 'play';
        for (const e of s.events) {
          if (e.n && e.e !== 'mult' && e.e !== 'bank') pops.push({ x: e.x, y: e.y - 20, s: String(e.n), t: 0 }); const spark = (n: number, c: string[]) => { for (let i = 0; i < n; i++) { const a = rng() * 6.3, v = 60 + rng() * 220; bits.push({ x: e.x, y: e.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, c: c[i % c.length]! }); } };
          if (e.e === 'bump') { spark(10, ['#FDE047', '#FB7185', '#fff']); shake = 0.6; if (loud) game.sound.tone(500 + rng() * 300, 90, 'square', 0.06); } else if (e.e === 'sling') { sling[e.x < 235 ? 0 : 1] = 1; spark(6, ['#FB7185', '#fff']); if (loud) game.sound.tone(240, 80, 'sawtooth', 0.06); }
          if (!loud) continue; if (e.e === 'target') { game.sound.tone(880, 110, 'triangle', 0.14); spark(8, ['#4ADE80', '#fff']); } else if (e.e === 'lane') game.sound.tone(1100, 110, 'sine', 0.12); else if (e.e === 'bank') { say(t('bank', { n: e.n! })); game.sound.chord([523, 659, 784, 1047, 1319], 160); shake = 1; } else if (e.e === 'mult') { say(t('mult', { n: e.n! })); game.sound.chord([659, 880, 1175], 140); } else if (e.e === 'saved') { say(t('saved')); game.sound.chord([440, 660], 130); } else if (e.e === 'drain') { say(t('drain')); game.sound.tone(320, 550, 'sine', 0.16, 70); } else if (e.e === 'launch') game.sound.tone(180, 260, 'sawtooth', 0.08, 700); else if (e.e === 'flip') game.sound.tone(130, 35, 'square', 0.05); else if (e.e === 'wall') game.sound.tone(210, 25, 'sine', 0.05);
        }
        s.events = []; if (s.over && loud) { phase = 'end'; since = 0; nb = game.recordScore(s.score); game.sdk.gameOver(s.score); }
      },
      render(ctx: Ctx) {
        const { width: w, height: h } = game, ox = (w - TW) / 2, oy = (h - TH) / 2; const g = ctx.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#0B1030'); g.addColorStop(1, '#2A0F45'); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
        for (let i = 0; i < 60; i++) { ctx.fillStyle = `rgba(255,255,255,${0.2 + 0.25 * Math.sin(clock + i)})`; ctx.fillRect((i * 197.3) % w, (i * 331.7) % h, 2, 2); }
        ctx.save(); ctx.translate(ox + (rng() - 0.5) * shake * 6, oy + (rng() - 0.5) * shake * 6); ctx.drawImage(art, 0, 0, TW, TH);
        for (const l of s.lanes) { ctx.fillStyle = l.on ? '#FDE047' : 'rgba(255,255,255,0.18)'; ctx.shadowColor = '#FDE047'; ctx.shadowBlur = l.on ? 18 : 0; ctx.beginPath(); ctx.arc(l.x, l.y, 8, 0, 7); ctx.fill(); } ctx.shadowBlur = 0;
        for (const k of s.segs) if (k.kind === 'target') { const on = s.targets[k.id!] === 1; ctx.strokeStyle = on ? 'rgba(74,222,128,0.25)' : '#4ADE80'; ctx.lineWidth = 12; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(k.ax, k.ay); ctx.lineTo(k.bx, k.by); ctx.stroke(); } else if (k.kind === 'sling') { const f = sling[k.ax < 235 ? 0 : 1]!, m = k.ax < 235 ? 1 : -1; ctx.strokeStyle = f > 0 ? '#fff' : '#FB7185'; ctx.lineWidth = 9; ctx.shadowColor = '#FB7185'; ctx.shadowBlur = 12 + f * 16; ctx.beginPath(); ctx.moveTo(k.ax, k.ay); ctx.quadraticCurveTo((k.ax + k.bx) / 2 + m * f * 16, (k.ay + k.by) / 2, k.bx, k.by); ctx.stroke(); ctx.shadowBlur = 0; }
        s.bumpers.forEach((b, i) => { const c = [['#FB7185', '#9F1239'], ['#A78BFA', '#4C1D95'], ['#22D3EE', '#0E7490'], ['#FDBA74', '#9A3412'], ['#FDBA74', '#9A3412'], ['#FDE047', '#A16207']][i]!, rr = b.r * (1 + b.hit * 0.16); ctx.shadowColor = c[0]!; ctx.shadowBlur = 14 + b.hit * 30; ctx.fillStyle = c[1]!; ctx.beginPath(); ctx.arc(b.x, b.y, rr, 0, 7); ctx.fill(); ctx.shadowBlur = 0; ctx.lineWidth = rr * 0.2; ctx.strokeStyle = b.hit > 0.4 ? '#fff' : c[0]!; ctx.beginPath(); ctx.arc(b.x, b.y, rr * 0.88, 0, 7); ctx.stroke(); ctx.fillStyle = b.hit > 0.4 ? '#fff' : c[0]!; ctx.beginPath(); for (let k = 0; k < 10; k++) { const a = k * Math.PI / 5 - Math.PI / 2 + clock * 0.6, q = rr * (k % 2 ? 0.24 : 0.56); ctx.lineTo(b.x + Math.cos(a) * q, b.y + Math.sin(a) * q); } ctx.fill(); });
        for (const f of s.flippers) { const p = tip(f); ctx.lineCap = 'round'; for (const [lw, c, dy] of [[22, 'rgba(0,0,0,0.35)', 5], [20, '#B45309', 0], [15, '#FBBF24', -1], [5, '#FEF3C7', -3]] as const) { ctx.strokeStyle = c; ctx.lineWidth = lw; ctx.beginPath(); ctx.moveTo(f.x, f.y + dy); ctx.lineTo(p.x, p.y + dy); ctx.stroke(); } ctx.fillStyle = '#7C2D12'; ctx.beginPath(); ctx.arc(f.x, f.y, 5, 0, 7); ctx.fill(); }
        const py = 880; ctx.fillStyle = '#94A3B8'; roundRect(ctx, 460, 878 + s.charge * 8, 20, 8, 4); ctx.fill(); if (s.charging) { ctx.fillStyle = `hsl(${120 - s.charge * 120},85%,55%)`; roundRect(ctx, 494, py - 160 * s.charge, 6, 160 * s.charge + 2, 3); ctx.fill(); }
        trail.forEach((q, i) => { ctx.globalAlpha = i / trail.length * 0.4; ctx.fillStyle = '#67E8F9'; ctx.beginPath(); ctx.arc(q.x, q.y, R * (0.25 + i / trail.length * 0.7), 0, 7); ctx.fill(); }); ctx.globalAlpha = 1;
        const b = s.ball, bg = ctx.createRadialGradient(b.x - 4, b.y - 4, 1, b.x, b.y, R); bg.addColorStop(0, '#fff'); bg.addColorStop(0.5, '#CBD5E1'); bg.addColorStop(1, '#475569'); ctx.fillStyle = bg; ctx.beginPath(); ctx.arc(b.x, b.y, R, 0, 7); ctx.fill();
        for (const q of bits) { ctx.globalAlpha = 1 - q.t / 0.7; ctx.fillStyle = q.c; ctx.fillRect(q.x - 2.5, q.y - 2.5, 5, 5); } ctx.globalAlpha = 1; for (const q of pops) label(ctx, q.s, q.x, q.y - q.t * 40, 16, '#FDE047');
        if (phase === 'play') { label(ctx, s.score.toLocaleString('en-US'), 235, 545, 34); if (s.mult > 1) label(ctx, `×${s.mult}`, 235, 580, 22, '#FDE047'); for (let i = 0; i < s.balls; i++) { ctx.fillStyle = '#E2E8F0'; ctx.beginPath(); ctx.arc(235 - (s.balls - 1) * 11 + i * 22, 612, 7, 0, 7); ctx.fill(); } if (b.lane && b.vy === 0 && !s.charging) label(ctx, t('hold'), 235, 730, 21, '#A5F3FC'); if (msgT > 0) { ctx.globalAlpha = Math.min(1, msgT * 2); label(ctx, msg, 235, 505, 28, '#4ADE80'); ctx.globalAlpha = 1; } }
        ctx.restore(); btn = null;
        if (phase === 'menu') { ctx.fillStyle = 'rgba(6,8,30,0.6)'; ctx.fillRect(0, 0, w, h); label(ctx, t('title'), w / 2, h / 2 - 170, Math.min(66, w * 0.105), '#FDE047', 'center', '#7C2D12'); text(ctx, t('how'), w / 2, h / 2 - 95, 19, '#E0F2FE', 'center', 700); text(ctx, t('how2'), w / 2, h / 2 - 62, 19, '#E0F2FE', 'center', 700); btn = { x: w / 2 - 140, y: h / 2, w: 280, h: 74, label: t('play') }; chunky(ctx, btn, '#F43F5E', '#9F1239'); } else if (phase === 'end' && since > 0.8) btn = card(ctx, w, h, { title: t('over'), accent: '#7C3AED', shade: '#4C1D95', badge: nb ? t('newBest', { score: s.score }) : undefined, stats: [[t('score'), s.score.toLocaleString('en-US')], [t('best'), game.best.toLocaleString('en-US')]], button: t('again') }, (since - 0.8) * 3);
      },
    };
  },
});
