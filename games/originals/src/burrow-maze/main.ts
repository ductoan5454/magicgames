import { Game, createI18n, createRng, roundRect, text, type Scene } from '@magic-games/game-engine';
import { card, label } from '../../lib/ui';
import { DX, H as MH, W as MW, newLevel, pos, step, turn, type Dir, type State } from './logic';

const t = createI18n({
  en: { title: 'Burrow Maze', how: 'Swipe or use the arrow keys', how2: 'Eat every seed, dodge the foxes', how3: 'A golden carrot lets you chase them back', play: 'Tap to play', again: 'Play again', next: 'Next maze', over: 'Caught!', ready: 'Ready!' },
  vi: { title: 'Mê Cung Thỏ', how: 'Vuốt hoặc dùng phím mũi tên', how2: 'Ăn hết hạt, tránh bầy cáo', how3: 'Cà rốt vàng giúp thỏ đuổi ngược lại cáo', play: 'Chạm để chơi', again: 'Chơi lại', next: 'Mê cung tiếp', over: 'Bị bắt rồi!', ready: 'Sẵn sàng!' },
});
const T = 28, BW = MW * T, BH = MH * T, FOX = ['#EA580C', '#94A3B8', '#D6C7B0', '#8B4A2B'];
const THEME = [{ g: ['#0F3D2E', '#072A20'], hedge: '#2FA35B', dark: '#1B7A41', lite: '#6EE7A0' }, { g: ['#1E1B4B', '#110E33'], hedge: '#6D5BE8', dark: '#4634B8', lite: '#B4A9FF' }, { g: ['#4A1D3A', '#2A0F22'], hedge: '#E0559A', dark: '#A82E6C', lite: '#FFB0D4' }];

function board(map: string[], level: number): HTMLCanvasElement {
  const c = document.createElement('canvas'); c.width = BW * 2; c.height = BH * 2; const x = c.getContext('2d')!; x.scale(2, 2);
  const th = THEME[(level - 1) % 3]!, wall = (i: number, j: number) => i >= 0 && i < MW && j >= 0 && j < MH && map[j]![i] === '#';
  x.fillStyle = 'rgba(255,255,255,0.035)'; for (let j = 0; j < MH; j++) for (let i = 0; i < MW; i++) if ((i + j) % 2) x.fillRect(i * T, j * T, T, T);
  const path = (inset: number, dy: number) => { x.beginPath(); for (let j = 0; j < MH; j++) for (let i = 0; i < MW; i++) if (wall(i, j)) { const a = i * T + inset, b = j * T + inset + dy, s = T - inset * 2; x.roundRect(a, b, s, s, 9); if (wall(i + 1, j)) x.rect(a + s / 2, b, T, s); if (wall(i, j + 1)) x.rect(a, b + s / 2, s, T); if (wall(i + 1, j) && wall(i, j + 1) && wall(i + 1, j + 1)) x.rect(a + s / 2, b + s / 2, T, T); } x.fill('nonzero'); };
  x.fillStyle = 'rgba(0,0,0,0.3)'; path(3, 6); x.fillStyle = th.dark; path(3, 2.5); x.fillStyle = th.hedge; path(3.5, -1); x.fillStyle = th.lite;
  let r = 7; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
  for (let j = 0; j < MH; j++) for (let i = 0; i < MW; i++) if (wall(i, j)) for (let k = 0; k < 2; k++) { x.globalAlpha = 0.25 + rnd() * 0.3; x.beginPath(); x.arc(i * T + 7 + rnd() * 14, j * T + 6 + rnd() * 13, 1.4 + rnd() * 1.6, 0, 7); x.fill(); if (rnd() < 0.07) { x.globalAlpha = 1; const fx = i * T + 14, fy = j * T + 12; for (let p = 0; p < 5; p++) { x.fillStyle = '#FFF1F2'; x.beginPath(); x.arc(fx + Math.cos(p * 1.257) * 3, fy + Math.sin(p * 1.257) * 3, 2.3, 0, 7); x.fill(); } x.fillStyle = '#FACC15'; x.beginPath(); x.arc(fx, fy, 1.8, 0, 7); x.fill(); x.fillStyle = th.lite; } }
  x.globalAlpha = 1; for (let j = 0; j < MH; j++) for (let i = 0; i < MW; i++) if (map[j]![i] === '-') { x.fillStyle = '#FDE68A'; x.roundRect(i * T, j * T + 10, T, 7, 3); x.beginPath(); x.roundRect(i * T, j * T + 10, T, 7, 3); x.fill(); }
  return c;
}
function rabbit(ctx: CanvasRenderingContext2D, x: number, y: number, dir: Dir, hop: number, s = 1): void {
  ctx.save(); ctx.translate(x, y - Math.abs(hop) * 4 * s); ctx.scale(dir === 3 ? -s : s, s);
  ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.ellipse(0, 12 + Math.abs(hop) * 4, 10, 3.5, 0, 0, 7); ctx.fill();
  const ear = (a: number) => { ctx.save(); ctx.rotate(a - hop * 0.18); ctx.fillStyle = '#F8FAFC'; ctx.beginPath(); ctx.ellipse(0, -15, 4, 10, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#FDA4AF'; ctx.beginPath(); ctx.ellipse(0, -14, 1.9, 7, 0, 0, 7); ctx.fill(); ctx.restore(); }; ear(-0.35); ear(0.2);
  ctx.fillStyle = '#F8FAFC'; ctx.beginPath(); ctx.arc(-10, 6, 4, 0, 7); ctx.fill(); ctx.beginPath(); ctx.arc(0, 1, 12, 0, 7); ctx.fill();
  ctx.fillStyle = '#0F172A'; const up = dir === 0; if (!up) { ctx.beginPath(); ctx.arc(3, -2, 2.2, 0, 7); ctx.arc(9, -2, 2, 0, 7); ctx.fill(); ctx.fillStyle = '#FB7185'; ctx.beginPath(); ctx.arc(7, 2.5, 1.7, 0, 7); ctx.fill(); ctx.fillStyle = 'rgba(251,113,133,0.4)'; ctx.beginPath(); ctx.arc(0, 4, 2.6, 0, 7); ctx.fill(); }
  ctx.restore();
}
function fox(ctx: CanvasRenderingContext2D, x: number, y: number, c: string, dir: Dir, clock: number, scare: number, eaten: boolean, s = 1): void {
  ctx.save(); ctx.translate(x, y + Math.sin(clock * 9) * 1.2); ctx.scale(s, s);
  const lx = DX[dir]! * 2, ly = dir === 0 ? -2 : dir === 2 ? 2 : 0;
  if (!eaten) {
    const body = scare > 0 ? (scare < 2 && Math.floor(clock * 6) % 2 ? '#F1F5F9' : '#C4B5FD') : c;
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.ellipse(0, 13, 10, 3.5, 0, 0, 7); ctx.fill();
    ctx.fillStyle = body; for (const k of [-1, 1]) { ctx.beginPath(); ctx.moveTo(k * 12, -14); ctx.lineTo(k * 13, 0); ctx.lineTo(k * 2, -9); ctx.fill(); }
    ctx.beginPath(); ctx.moveTo(-13, -3); ctx.quadraticCurveTo(0, -15, 13, -3); ctx.quadraticCurveTo(11, 8, 0, 14); ctx.quadraticCurveTo(-11, 8, -13, -3); ctx.fill();
    ctx.fillStyle = '#FFF7ED'; for (const k of [-1, 1]) { ctx.beginPath(); ctx.moveTo(k * 12.6, -1); ctx.quadraticCurveTo(k * 9, 9, 0, 14); ctx.quadraticCurveTo(k * 3, 4, k * 12.6, -1); ctx.fill(); }
    ctx.fillStyle = '#0F172A'; ctx.beginPath(); ctx.arc(0, 12, 2.4, 0, 7); ctx.fill();
  }
  for (const k of [-1, 1]) { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(k * 5, -2, 3.8, 0, 7); ctx.fill(); ctx.fillStyle = '#0F172A'; ctx.beginPath(); ctx.arc(k * 5 + (scare > 0 && !eaten ? Math.sin(clock * 20) : lx), -2 + (scare > 0 && !eaten ? 0 : ly), 1.9, 0, 7); ctx.fill(); }
  ctx.restore();
}
const carrot = (ctx: CanvasRenderingContext2D, x: number, y: number, s: number) => { ctx.save(); ctx.translate(x, y); ctx.rotate(0.5); ctx.scale(s, s); ctx.shadowColor = '#FDE047'; ctx.shadowBlur = 12; ctx.fillStyle = '#FBBF24'; ctx.beginPath(); ctx.moveTo(-5, -5); ctx.quadraticCurveTo(0, -9, 5, -5); ctx.quadraticCurveTo(4, 5, 0, 12); ctx.quadraticCurveTo(-4, 5, -5, -5); ctx.fill(); ctx.shadowBlur = 0; ctx.fillStyle = '#4ADE80'; for (const a of [-0.5, 0, 0.5]) { ctx.save(); ctx.translate(0, -6); ctx.rotate(a); ctx.beginPath(); ctx.ellipse(0, -5, 1.8, 5, 0, 0, 7); ctx.fill(); ctx.restore(); } ctx.restore(); };

new Game({
  id: 'burrow-maze', title: 'Burrow Maze', width: BW + 16, height: BH + 100, fluid: true, capabilities: { gamepad: true },
  singleTouch: true,
  createScene(game): Scene {
    const rng = createRng(Date.now() >>> 0);
    let s: State = newLevel(1), art = board(s.map, 1), phase: 'menu' | 'play' | 'end' = 'menu', clock = 0, since = 0, nb = false, chomp = 0;
    let from: { x: number; y: number } | null = null; const pops: { x: number; y: number; s: string; t: number }[] = [], bits: { x: number; y: number; vx: number; vy: number; t: number; c: string }[] = [];
    const load = (lv: number, lives: number, score: number) => { s = newLevel(lv, lives, score); art = board(s.map, lv); };
    const go = () => { if (since < 0.4) return; if (phase === 'menu') { load(1, 3, 0); phase = 'play'; game.sdk.gameStart(); } else if (phase === 'end') { if (s.won) load(s.level + 1, Math.min(5, s.lives + 1), s.score); else load(1, 3, 0); phase = 'play'; game.sdk.levelStart(s.level); } since = 0; game.sound.chord([392, 523, 659, 784], 110); };
    const steer = (d: Dir) => { if (phase === 'play') turn(s, d); };
    return {
      onDirection(d) { if (from === null) steer(({ up: 0, right: 1, down: 2, left: 3 } as const)[d]); },
      onAction() { if (phase !== 'play') go(); },
      onPointer(p) {
        if (p.kind === 'down') { if (phase !== 'play') go(); from = { x: p.x, y: p.y }; } else if (p.kind === 'move' && from) { const dx = p.x - from.x, dy = p.y - from.y; if (Math.max(Math.abs(dx), Math.abs(dy)) > 22) { steer(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : dy > 0 ? 2 : 0); from = { x: p.x, y: p.y }; } } else if (p.kind === 'release') setTimeout(() => { from = null; }, 0);
      },
      update(dt) {
        clock += dt; since += dt;
        for (const l of [pops, bits]) for (let i = l.length - 1; i >= 0; i--) if ((l[i]!.t += dt) > 0.9) l.splice(i, 1);
        for (const b of bits) { b.x += b.vx * dt; b.y += b.vy * dt; b.vy += 300 * dt; }
        if (phase !== 'play') return;
        step(s, rng, dt);
        for (const e of s.events) {
          const px = e.x * T + T / 2, py = e.y * T + T / 2, burst = (n: number, cs: string[]) => { for (let i = 0; i < n; i++) bits.push({ x: px, y: py, vx: (rng() - 0.5) * 260, vy: (rng() - 0.7) * 240, t: 0, c: cs[i % cs.length]! }); };
          if (e.n) pops.push({ x: px, y: py, s: String(e.n), t: 0 });
          if (e.e === 'seed') { chomp ^= 1; game.sound.tone(chomp ? 520 : 440, 45, 'triangle', 0.09); } else if (e.e === 'carrot') { game.sound.chord([523, 784, 1047], 120); burst(14, ['#FDE047', '#FBBF24']); } else if (e.e === 'fox') { game.sound.tone(300, 260, 'square', 0.07, 1200); burst(12, ['#C4B5FD', '#fff']); } else if (e.e === 'bonus') game.sound.chord([659, 880, 1175], 120);
          else if (e.e === 'caught') { game.sound.tone(620, 600, 'sawtooth', 0.1, 90); burst(20, ['#fff', '#FDA4AF']); } else if (e.e === 'clear') { game.sound.chord([523, 659, 784, 1047, 1319], 180); game.sdk.levelComplete(s.level, s.score); }
        }
        s.events = [];
        if (s.over || s.won) { phase = 'end'; since = 0; nb = game.recordScore(s.score); if (s.over) game.sdk.gameOver(s.score); }
      },
      render(ctx) {
        const { width: w, height: h } = game, th = THEME[(s.level - 1) % 3]!, ox = (w - BW) / 2, oy = (h - BH) / 2 + 26;
        const g = ctx.createRadialGradient(w / 2, h / 2, 60, w / 2, h / 2, Math.max(w, h) * 0.7); g.addColorStop(0, th.g[0]!); g.addColorStop(1, th.g[1]!); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
        ctx.save(); ctx.translate(ox, oy); ctx.drawImage(art, 0, 0, BW, BH);
        ctx.beginPath(); ctx.rect(0, -10, BW, BH + 20); ctx.clip();
        for (const k of s.seeds) { const x = (k % MW) * T + T / 2, y = Math.floor(k / MW) * T + T / 2; ctx.fillStyle = '#FEF3C7'; ctx.beginPath(); ctx.ellipse(x, y, 3.6, 2.8, 0.6, 0, 7); ctx.fill(); }
        for (const k of s.carrots) carrot(ctx, (k % MW) * T + T / 2, Math.floor(k / MW) * T + T / 2, 1 + Math.sin(clock * 5) * 0.12);
        if (s.bonus) { const x = s.bonus.x * T + T / 2, y = s.bonus.y * T + T / 2 + Math.sin(clock * 5) * 2; ctx.fillStyle = '#EF4444'; ctx.beginPath(); ctx.moveTo(x - 9, y - 5); ctx.quadraticCurveTo(x, y - 12, x + 9, y - 5); ctx.quadraticCurveTo(x + 7, y + 7, x, y + 11); ctx.quadraticCurveTo(x - 7, y + 7, x - 9, y - 5); ctx.fill(); ctx.fillStyle = '#FDE68A'; for (const [a, b] of [[-4, -2], [4, -2], [0, 3]]) ctx.fillRect(x + a!, y + b!, 2, 2.5); ctx.fillStyle = '#22C55E'; ctx.beginPath(); ctx.ellipse(x, y - 9, 7, 3, 0, 0, 7); ctx.fill(); }
        const draw = (x: number, y: number, f: (a: number, b: number) => void) => { f(x * T + T / 2, y * T + T / 2); if (x < 0.6) f((x + MW) * T + T / 2, y * T + T / 2); if (x > MW - 1.6) f((x - MW) * T + T / 2, y * T + T / 2); };
        const hp = pos(s.hero); draw(hp.x, hp.y, (a, b) => rabbit(ctx, a, b, s.hero.dir, s.hero.moving ? Math.sin(s.hero.p * Math.PI) : 0));
        for (const f of s.foxes) { const p = pos(f); draw(p.x, p.y, (a, b) => fox(ctx, a, b, FOX[f.id]!, f.dir, clock + f.id, f.mode === 'out' ? s.scare : 0, f.mode === 'eaten')); }
        for (const b of bits) { ctx.globalAlpha = 1 - b.t / 0.9; ctx.fillStyle = b.c; ctx.fillRect(b.x - 3, b.y - 3, 6, 6); } ctx.globalAlpha = 1;
        for (const p of pops) label(ctx, p.s, p.x, p.y - p.t * 30, 18, '#FDE047');
        ctx.restore();
        text(ctx, t('score'), ox + 4, oy - 66, 13, '#CBD5E1', 'left', 700); text(ctx, String(s.score), ox + 4, oy - 38, 32, '#fff', 'left', 900);
        text(ctx, t('level', { n: s.level }), w / 2, oy - 52, 20, th.lite, 'center', 900); for (let i = 0; i < s.lives; i++) rabbit(ctx, ox + BW - 18 - i * 32, oy - 38, 1, 0, 0.85);
        if (phase === 'play' && s.pause > 0.4) label(ctx, t('ready'), w / 2, oy + 11.5 * T, 30, '#FDE047');
        if (phase === 'menu') {
          ctx.fillStyle = 'rgba(4,12,20,0.62)'; ctx.fillRect(0, 0, w, h); const y = h / 2 - 210; label(ctx, t('title'), w / 2, y + 40, Math.min(70, w * 0.115), '#fff', 'center', '#166534');
          rabbit(ctx, w / 2 - 110, y + 160, 1, Math.sin(clock * 6), 3); FOX.forEach((c, i) => fox(ctx, w / 2 + 10 + i * 50, y + 165, c, 3, clock + i, 0, false, 1.5));
          [t('how'), t('how2'), t('how3')].forEach((l, i) => text(ctx, l, w / 2, y + 250 + i * 32, 19, '#E2E8F0', 'center', 600)); const k = 1 + Math.sin(clock * 4) * 0.03; ctx.fillStyle = '#22C55E'; roundRect(ctx, w / 2 - 130 * k, y + 370, 260 * k, 64, 32); ctx.fill(); text(ctx, t('play'), w / 2, y + 403, 26, '#fff', 'center', 900);
        } else if (phase === 'end' && since > 0.6) card(ctx, w, h, { title: t(s.won ? 'levelClear' : 'over'), accent: '#22C55E', shade: '#15803D', badge: nb ? t('newBest', { score: s.score }) : undefined, stats: [[t('score'), String(s.score)], [t('best'), String(game.best)]], button: t(s.won ? 'next' : 'again') }, (since - 0.6) * 3);
      },
    };
  },
});
