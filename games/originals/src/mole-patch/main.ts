import { Game, createI18n, createRng, hit, text, type Button, type Scene } from '@magic-games/game-engine';
import { card, chunky, fit, label, pill } from '../../lib/ui';
import { HOLES, height, newRound, step, whack, type Kind } from './logic';

const t = createI18n({
  en: { title: 'Mole Patch', how: 'Bonk the moles, helmets need two hits', how2: 'Leave the baby chicks alone!', play: 'Play', again: 'Play again', time: 'Time is up!', lost: 'Poor chicks!', bonked: 'Bonked', combo: 'Best combo', x: 'Combo {n}' },
  vi: { title: 'Đập Chuột Chũi', how: 'Đập chuột chũi, con đội mũ phải đập hai lần', how2: 'Đừng đập trúng gà con!', play: 'Chơi', again: 'Chơi lại', time: 'Hết giờ!', lost: 'Tội nghiệp gà con!', bonked: 'Đã đập', combo: 'Liên hoàn', x: 'Liên hoàn {n}' },
});
type C = CanvasRenderingContext2D;
function critter(x: C, kind: Kind, hp: number, dizzy: boolean, clock: number): void {
  const e = (a: number, b: number, rx: number, ry: number, c: string, r = 0) => { x.fillStyle = c; x.beginPath(); x.ellipse(a, b, rx, ry, r, 0, 7); x.fill(); };
  if (kind === 'chick') { e(0, -34, 36, 40, '#FDE047'); e(-9, -46, 12, 16, 'rgba(255,255,255,0.35)'); x.fillStyle = '#F97316'; x.beginPath(); x.moveTo(-9, -36); x.lineTo(9, -36); x.lineTo(0, -25); x.fill(); e(-34, -22, 9, 16, '#FACC15', 0.4); e(34, -22, 9, 16, '#FACC15', -0.4); x.strokeStyle = '#F59E0B'; x.lineWidth = 4; x.lineCap = 'round'; for (const k of [-1, 0, 1]) { x.beginPath(); x.moveTo(0, -72); x.lineTo(k * 9, -84); x.stroke(); } } else {
    const [a, b] = kind === 'gold' ? ['#FBBF24', '#FEF3C7'] : ['#8B5E3C', '#D9B08C']; e(0, -36, 42, 48, a!); e(-14, -56, 9, 14, 'rgba(255,255,255,0.18)', 0.4); e(0, -24, 25, 26, b!); e(0, -42, 17, 11, '#FBCFE8'); e(0, -46, 8, 6, '#F43F5E'); e(-2, -48, 2.5, 1.8, '#fff'); x.fillStyle = '#fff'; x.fillRect(-7, -31, 6.4, 9); x.fillRect(0.6, -31, 6.4, 9);
    e(-36, -8, 11, 14, a!, 0.5); e(36, -8, 11, 14, a!, -0.5); for (const k of [-1, 1]) for (let i = 0; i < 3; i++) e(k * (30 + i * 5), 2, 2.4, 4, '#FFF7ED');
    if (kind === 'hat' && hp > 1) { x.fillStyle = '#EAB308'; x.beginPath(); x.arc(0, -66, 34, Math.PI, 0); x.fill(); x.fillStyle = '#CA8A04'; x.beginPath(); x.roundRect(-42, -69, 84, 9, 4); x.fill(); x.fillStyle = '#FDE047'; x.beginPath(); x.roundRect(-6, -100, 12, 32, 5); x.fill(); }
    if (kind === 'gold') { x.fillStyle = '#fff'; for (let i = 0; i < 4; i++) { const q = clock * 3 + i * 1.57, px = Math.cos(q) * 48, py = -44 + Math.sin(q) * 44; x.beginPath(); x.moveTo(px, py - 7); x.lineTo(px + 2, py - 2); x.lineTo(px + 7, py); x.lineTo(px + 2, py + 2); x.lineTo(px, py + 7); x.lineTo(px - 2, py + 2); x.lineTo(px - 7, py); x.lineTo(px - 2, py - 2); x.fill(); } }
  }
  const ey = kind === 'chick' ? -48 : -60; x.strokeStyle = '#0F172A'; x.lineWidth = 3.5; x.lineCap = 'round';
  for (const k of [-1, 1]) { const ex = k * 15; if (dizzy) { x.beginPath(); x.moveTo(ex - 5, ey - 5); x.lineTo(ex + 5, ey + 5); x.moveTo(ex + 5, ey - 5); x.lineTo(ex - 5, ey + 5); x.stroke(); } else { e(ex, ey, 6, 7, '#0F172A'); e(ex + 2, ey - 2.5, 2.2, 2.4, '#fff'); } }
}
new Game({
  id: 'mole-patch', title: 'Mole Patch', width: 560, height: 760, fluid: true, capabilities: { gamepad: false },
  createScene(game): Scene {
    const rng = createRng(Date.now() >>> 0); let s = newRound(), phase: 'menu' | 'play' | 'end' = 'menu', clock = 0, since = 0, btn: Button | null = null, nb = false, shake = 0; const pops: { x: number; y: number; s: string; t: number; c: string }[] = [], bits: { x: number; y: number; vx: number; vy: number; t: number; c: string }[] = [], swing: { x: number; y: number; t: number }[] = []; const mouse = { x: 0, y: 0, on: false };
    const area = () => { const u = Math.min(game.width / 3.25, (game.height - 170) / 3.35, 230); return { u, x: game.width / 2 - u, y: Math.max(230, 150 + (game.height - 150 - u * 3 * 0.92) / 2 + u * 0.62) }; };
    const hole = (i: number) => { const a = area(); return { x: a.x + (i % 3) * a.u, y: a.y + Math.floor(i / 3) * a.u * 0.92, k: a.u / 128 }; };
    const begin = () => { if (phase === 'end' && since < 0.8) return; s = newRound(); phase = 'play'; since = 0; game.sdk.gameStart(); game.sound.chord([392, 523, 659], 100); };
    const bonk = (i: number) => { const p = hole(i); swing.push({ x: p.x, y: p.y - 60 * p.k, t: 0 }); whack(s, i); };
    return {
      onKey(c) { if (phase !== 'play') return; const m = /^(?:Numpad|Digit)([1-9])$/.exec(c); if (m) { const n = Number(m[1]) - 1; bonk(c.startsWith('N') ? (2 - Math.floor(n / 3)) * 3 + n % 3 : n); } const q = ['KeyQ', 'KeyW', 'KeyE', 'KeyA', 'KeyS', 'KeyD', 'KeyZ', 'KeyX', 'KeyC'].indexOf(c); if (q >= 0) bonk(q); },
      onAction() { if (phase !== 'play') begin(); },
      onPointer(p) { mouse.x = p.x; mouse.y = p.y; mouse.on = p.pointerType === 'mouse'; if (p.kind !== 'down') return; if (phase !== 'play') { if (btn && hit(btn, p.x, p.y)) begin(); return; } let b = -1, bd = Infinity; for (let i = 0; i < HOLES; i++) { const q = hole(i), d = Math.hypot(p.x - q.x, (p.y - q.y + 40 * q.k) * 0.9); if (d < bd) { bd = d; b = i; } } if (bd < area().u * 0.56) bonk(b); },
      update(dt) {
        clock += dt; since += dt; shake = Math.max(0, shake - dt * 4); for (const l of [pops, bits, swing]) for (let i = l.length - 1; i >= 0; i--) if ((l[i]!.t += dt) > 0.7) l.splice(i, 1); for (const b of bits) { b.x += b.vx * dt; b.y += b.vy * dt; b.vy += 700 * dt; }
        if (phase === 'end') return; const was = s.over; step(s, rng, dt); if (phase === 'menu' && s.time < 2) s = newRound();
        for (const e of s.events) {
          if (phase === 'menu') continue; const p = hole(e.hole), burst = (n: number, c: string[]) => { for (let i = 0; i < n; i++) bits.push({ x: p.x, y: p.y - 60 * p.k, vx: (rng() - 0.5) * 460, vy: -rng() * 380, t: 0, c: c[i % c.length]! }); };
          if (e.n) pops.push({ x: p.x, y: p.y - 100 * p.k, s: e.n > 0 ? `+${e.n}` : String(e.n), t: 0, c: e.n > 0 ? '#FDE047' : '#FCA5A5' });
          if (e.e === 'bonk') { game.sound.tone(190 + Math.min(12, s.combo) * 24, 90, 'square', 0.1, 90); burst(10, ['#fff', '#FDE047']); shake = 0.6; } else if (e.e === 'gold') { game.sound.chord([784, 1047, 1319], 110); burst(22, ['#FBBF24', '#FEF3C7']); shake = 0.8; } else if (e.e === 'clank') { game.sound.tone(1400, 70, 'triangle', 0.14, 900); burst(6, ['#EAB308']); } else if (e.e === 'chick') { game.sound.tone(900, 340, 'sine', 0.16, 300); burst(14, ['#FDE047', '#fff']); shake = 1; } else if (e.e === 'miss') game.sound.tone(130, 60, 'sine', 0.1);
        }
        s.events = []; if (!was && s.over && phase === 'play') { phase = 'end'; since = 0; nb = game.recordScore(s.score); game.sdk.gameOver(s.score); game.sound.chord([659, 523, 392], 180); }
      },
      render(ctx) {
        const { width: w, height: h } = game, A = area(); game.canvas.style.cursor = mouse.on && phase === 'play' ? 'none' : 'default'; const top = A.y - A.u * 0.78; let g = ctx.createLinearGradient(0, 0, 0, top); g.addColorStop(0, '#5EC8FF'); g.addColorStop(1, '#D9F5FF'); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = '#fff'; for (let i = 0; i < 5; i++) { const x = ((i * 260 + clock * 9) % (w + 220)) - 110, y = 34 + (i % 3) * 34; ctx.beginPath(); ctx.arc(x, y, 20, 0, 7); ctx.arc(x + 24, y - 9, 25, 0, 7); ctx.arc(x + 52, y, 19, 0, 7); ctx.fill(); } ctx.fillStyle = '#8BD66B'; for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.ellipse(i * w / 5, top + 16, w * 0.16, 52, 0, 0, 7); ctx.fill(); }
        ctx.save(); ctx.translate((rng() - 0.5) * shake * 8, (rng() - 0.5) * shake * 8); g = ctx.createLinearGradient(0, top, 0, h); g.addColorStop(0, '#7CCB55'); g.addColorStop(1, '#3F9142'); ctx.fillStyle = g; ctx.fillRect(-10, top, w + 20, h); ctx.fillStyle = 'rgba(255,255,255,0.09)'; for (let i = 0; i < 8; i += 2) ctx.fillRect(-10, top + i * (h - top) / 8, w + 20, (h - top) / 8);
        for (let i = 0; i < 46; i++) { const x = (i * 173.7) % w, y = top + 14 + (i * 97.3) % (h - top - 10); if (i % 4) { ctx.strokeStyle = 'rgba(30,100,40,0.35)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x - 4, y - 8); ctx.lineTo(x, y); ctx.lineTo(x + 5, y - 9); ctx.stroke(); } else { for (let p = 0; p < 5; p++) { ctx.fillStyle = i % 8 ? '#fff' : '#F9A8D4'; ctx.beginPath(); ctx.arc(x + Math.cos(p * 1.257) * 4, y + Math.sin(p * 1.257) * 4, 3, 0, 7); ctx.fill(); } ctx.fillStyle = '#FACC15'; ctx.beginPath(); ctx.arc(x, y, 2.6, 0, 7); ctx.fill(); } }
        for (let i = 0; i < HOLES; i++) {
          const p = hole(i); ctx.save(); ctx.translate(p.x, p.y); ctx.scale(p.k, p.k); const el = (y: number, rx: number, ry: number, c: string) => { ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(0, y, rx, ry, 0, 0, 7); ctx.fill(); }; el(5, 60, 25, 'rgba(20,60,20,0.35)'); el(0, 58, 24, '#8A5A34'); el(-3, 50, 19, '#3B2213'); el(1, 46, 15, '#1F110A');
          const c = s.up.find((q) => q.hole === i); if (c) { const k = height(c); ctx.save(); ctx.beginPath(); ctx.rect(-80, -170, 160, 172); ctx.ellipse(0, 1, 47, 16, 0, 0, Math.PI); ctx.clip(); ctx.translate(0, 8 + (1 - k) * 105); if (c.hit) ctx.scale(1 + (1 - k) * 0.25, 0.75 + k * 0.1); critter(ctx, c.kind, c.hp, c.hit > 0, clock); ctx.restore(); }
          ctx.strokeStyle = '#A9713F'; ctx.lineWidth = 11; ctx.lineCap = 'round'; ctx.beginPath(); ctx.ellipse(0, 1, 53, 21, 0, 0.16, Math.PI - 0.16); ctx.stroke(); ctx.restore();
        }
        for (const b of bits) { ctx.globalAlpha = 1 - b.t / 0.7; ctx.fillStyle = b.c; ctx.fillRect(b.x, b.y, 8, 8); } ctx.globalAlpha = 1; for (const p of pops) label(ctx, p.s, p.x, p.y - p.t * 60, 34, p.c); ctx.restore();
        const mallet = (x: number, y: number, a: number) => { ctx.save(); ctx.translate(x + 46, y + 34); ctx.rotate(a); ctx.fillStyle = '#B45309'; ctx.beginPath(); ctx.roundRect(-52, -7, 78, 14, 7); ctx.fill(); ctx.fillStyle = '#EF4444'; ctx.beginPath(); ctx.roundRect(-86, -34, 42, 68, 10); ctx.fill(); ctx.fillStyle = '#FCA5A5'; ctx.fillRect(-86, -22, 42, 8); ctx.fillStyle = '#FDE047'; ctx.fillRect(-86, 12, 42, 8); ctx.restore(); };
        if (phase === 'play') { const q = swing[swing.length - 1]; if (q && q.t < 0.2) mallet(q.x, q.y - 14, 0.9 - Math.min(1, q.t * 14) * 1.1); else if (mouse.on) mallet(mouse.x, mouse.y - 30, 0.8); }
        btn = null; if (phase !== 'menu') { pill(ctx, String(s.score), 16, 40, { size: 26 }); label(ctx, String(Math.ceil(s.time)), w / 2, 48, s.time < 10 ? 58 + Math.sin(clock * 10) * 4 : 56, s.time < 10 ? '#FCA5A5' : '#fff'); for (let i = 0; i < 3; i++) { ctx.save(); ctx.translate(w - 34 - i * 46, 60); ctx.scale(0.45, 0.45); ctx.globalAlpha = i < s.lives ? 1 : 0.25; critter(ctx, 'chick', 1, i >= s.lives, clock); ctx.restore(); } if (s.combo > 2) label(ctx, t('x', { n: s.combo }), w / 2, 104, 26, '#FDE047'); }
        if (phase === 'menu') { ctx.fillStyle = 'rgba(8,40,20,0.45)'; ctx.fillRect(0, 0, w, h); const y = h / 2 - 170; label(ctx, t('title'), w / 2, y, fit(ctx, t('title'), Math.min(w - 50, 680), 78), '#fff', 'center', '#9A3412'); text(ctx, t('how'), w / 2, y + 74, fit(ctx, t('how'), w - 40, 22), '#fff', 'center', 800); text(ctx, t('how2'), w / 2, y + 108, 22, '#FDE68A', 'center', 800); (['mole', 'hat', 'gold', 'chick'] as Kind[]).forEach((k, i) => { ctx.save(); ctx.translate(w / 2 + (i - 1.5) * 116, y + 245 + Math.sin(clock * 4 + i) * 5); critter(ctx, k, 2, false, clock); ctx.restore(); }); btn = { x: w / 2 - 140, y: y + 290, w: 280, h: 74, label: t('play') }; chunky(ctx, btn, '#F59E0B', '#B45309'); } else if (phase === 'end' && since > 0.8) btn = card(ctx, w, h, { title: t(s.lives > 0 ? 'time' : 'lost'), accent: '#22C55E', shade: '#15803D', badge: nb ? t('newBest', { score: s.score }) : undefined, stats: [[t('score'), String(s.score)], [t('bonked'), String(s.bonked)], [t('combo'), String(s.best)]], button: t('again') }, (since - 0.8) * 3);
      },
    };
  },
});
