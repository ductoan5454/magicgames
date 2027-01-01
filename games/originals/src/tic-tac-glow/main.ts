import { Game, createI18n, createRng, drawButton, hit, roundRect, text, type Button, type Scene } from '@magic-games/game-engine';
import { card, chunky, fit, label } from '../../lib/ui';
import { legal, newGame, play, think, type State } from './logic';

const t = createI18n({
  en: { title: 'Tic Tac Glow', classic: 'Classic 3×3', big: 'Super 9×9', p2: '2 players', you: 'You', cpu: 'Computer', x: 'Player X', o: 'Player O', draw: 'Draw!', win: 'You win!', lose: 'Computer wins!', wins: '{p} wins!', draws: 'Draws', next: 'Next round', rule: 'Three in a row wins', bigRule: 'Your square sends your rival to that board', play: 'Play', turn: '{p} to move', menu: 'Menu' },
  vi: { title: 'Cờ Ca-rô 3×3', classic: 'Cổ điển 3×3', big: 'Siêu cấp 9×9', p2: '2 người', you: 'Bạn', cpu: 'Máy', x: 'Người X', o: 'Người O', draw: 'Hoà!', win: 'Bạn thắng!', lose: 'Máy thắng!', wins: '{p} thắng!', draws: 'Hoà', next: 'Ván tiếp', rule: 'Ba ô thẳng hàng là thắng', bigRule: 'Ô bạn đánh quyết định bàn đối thủ phải đánh', play: 'Chơi', turn: 'Lượt {p}', menu: 'Menu' },
});
const X = '#22D3EE', O = '#FB7185', W = 560, H = 780;

new Game({
  id: 'tic-tac-glow', title: 'Tic Tac Glow', width: W, height: H, fluid: true, capabilities: { gamepad: false },
  createScene(game): Scene {
    const rng = createRng(Date.now() >>> 0);
    let big = game.getData<boolean>('big') ?? false, foe = game.getData<number>('foe') ?? 0, s: State = newGame(big), menu = true, first: 1 | 2 = 1, wait = 0, endT = 0, clock = 0, started = false;
    const tally = [0, 0, 0], pop = new Map<number, number>(), bpop = new Map<number, number>(), cursor = { i: 4, on: false };
    let buttons: { b: Button; f: () => void }[] = [];
    const stars = Array.from({ length: 70 }, () => ({ x: rng(), y: rng(), r: 0.5 + rng() * 1.6, p: rng() * 6 }));
    const bits: { x: number; y: number; vx: number; vy: number; t: number; c: string }[] = [];
    const name = (p: number) => foe === 3 ? t(p === 1 ? 'x' : 'o') : t(p === 1 ? 'you' : 'cpu');
    const begin = () => { s = newGame(big, first); pop.clear(); bpop.clear(); endT = 0; wait = 0.5; menu = false; if (!started) { started = true; game.sdk.gameStart(); } game.setData('big', big); game.setData('foe', foe); };
    const put = (i: number) => {
      const old = s; s = play(s, i); pop.set(i, 0); game.sound.tone(old.turn === 1 ? 620 : 460, 90, 'triangle', 0.16); wait = foe === 3 ? 0 : 0.45;
      if (s.big) { const b = Math.floor(i / 9); if (s.boards[b] && !old.boards[b]) { bpop.set(b, 0); game.sound.chord([523, 784], 120); } }
      if (s.over) {
        endT = 0.001; tally[s.over === 3 ? 1 : s.over === 1 ? 0 : 2]!++; first = first === 1 ? 2 : 1;
        if (s.over === 1 || (s.over === 2 && foe === 3)) { game.sound.chord([523, 659, 784, 1047], 200); for (let k = 0; k < 70; k++) bits.push({ x: game.width / 2, y: game.height / 2, vx: (rng() - 0.5) * 900, vy: -rng() * 800, t: 0, c: [X, O, '#FDE047', '#A78BFA'][k % 4]! }); } else game.sound.tone(260, 320, 'sine', 0.14, 150);
        if (foe !== 3) { const wins = (game.getData<number>('wins') ?? 0) + (s.over === 1 ? (big ? 3 : 1) * (foe + 1) : 0); game.setData('wins', wins); game.recordScore(wins); game.sdk.gameOver(wins); }
      }
    };
    const human = () => !s.over && (foe === 3 || s.turn === 1);
    const area = () => { const size = Math.min(game.width - 36, game.height - 290, 620); return { x: (game.width - size) / 2, y: Math.max(150, (game.height - size) / 2), size }; };
    const cellBox = (i: number) => {
      const a = area(); if (!s.big) { const c = a.size / 3; return { x: a.x + (i % 3) * c, y: a.y + Math.floor(i / 3) * c, w: c, h: c }; }
      const B = a.size / 3, b = Math.floor(i / 9), k = i % 9, c = (B - 20) / 3; return { x: a.x + (b % 3) * B + 10 + (k % 3) * c, y: a.y + Math.floor(b / 3) * B + 10 + Math.floor(k / 3) * c, w: c, h: c };
    };
    const mark = (ctx: CanvasRenderingContext2D, v: number, x: number, y: number, r: number, p: number, lw: number) => {
      ctx.save(); ctx.lineCap = 'round'; ctx.lineWidth = lw; ctx.strokeStyle = v === 1 ? X : O; ctx.shadowColor = ctx.strokeStyle; ctx.shadowBlur = lw * 1.4; ctx.beginPath();
      if (v === 1) { const a = Math.min(1, p * 2), b = Math.max(0, p * 2 - 1); ctx.moveTo(x - r, y - r); ctx.lineTo(x - r + 2 * r * a, y - r + 2 * r * a); if (b > 0) { ctx.moveTo(x + r, y - r); ctx.lineTo(x + r - 2 * r * b, y - r + 2 * r * b); } } else ctx.arc(x, y, r * 1.08, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, p));
      ctx.stroke(); ctx.restore();
    };
    return {
      onPointer(p) {
        if (p.kind !== 'down') return; cursor.on = false;
        const b = buttons.find((q) => hit(q.b, p.x, p.y)); if (b) { b.f(); return; }
        if (menu || !human()) return;
        const i = legal(s).find((k) => hit(cellBox(k), p.x, p.y)); if (i !== undefined) put(i);
      },
      onDirection(d) {
        if (menu || s.over) return;
        const n = s.big ? 9 : 3, to = (i: number) => s.big ? [Math.floor(i / 9) % 3 * 3 + i % 3, Math.floor(i / 27) * 3 + Math.floor(i % 9 / 3)] as const : [i % 3, Math.floor(i / 3)] as const, back = (x: number, y: number) => s.big ? (Math.floor(y / 3) * 3 + Math.floor(x / 3)) * 9 + (y % 3) * 3 + x % 3 : y * 3 + x;
        let [x, y] = to(cursor.i % s.cells.length); if (cursor.on) { x = (x + (d === 'right' ? 1 : d === 'left' ? n - 1 : 0)) % n; y = (y + (d === 'down' ? 1 : d === 'up' ? n - 1 : 0)) % n; } cursor.on = true; cursor.i = back(x, y);
      },
      onAction() { if (menu) begin(); else if (s.over) { if (endT > 0.8) begin(); } else if (cursor.on && human() && legal(s).includes(cursor.i)) put(cursor.i); else cursor.on = true; },
      update(dt) {
        clock += dt; for (const m of [pop, bpop]) for (const [k, v] of m) m.set(k, v + dt);
        for (let i = bits.length - 1; i >= 0; i--) { const b = bits[i]!; b.t += dt; b.vy += 1100 * dt; b.x += b.vx * dt; b.y += b.vy * dt; if (b.t > 1.8) bits.splice(i, 1); }
        if (s.over) endT += dt; else if (!menu && !human() && (wait -= dt) <= 0) put(think(s, foe, rng));
      },
      render(ctx) {
        const { width: w, height: h } = game; buttons = [];
        const g = ctx.createRadialGradient(w / 2, h * 0.42, 40, w / 2, h * 0.42, Math.max(w, h) * 0.75); g.addColorStop(0, '#312E81'); g.addColorStop(0.55, '#1B1647'); g.addColorStop(1, '#0B0A24'); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
        for (const q of stars) { ctx.globalAlpha = 0.35 + 0.35 * Math.sin(clock * 1.5 + q.p); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(q.x * w, q.y * h, q.r, 0, 7); ctx.fill(); } ctx.globalAlpha = 1;
        const add = (b: Button, on: boolean, f: () => void, c = '#6366F1', d = '#3730A3') => { chunky(ctx, b, on ? c : '#334155', on ? d : '#1E293B', on ? '#fff' : '#94A3B8'); buttons.push({ b, f }); };
        if (menu) {
          const y = (h - 640) / 2; label(ctx, t('title'), w / 2, y + 60, fit(ctx, t('title'), Math.min(w - 40, 640), 72), '#fff', 'center', '#4C1D95');
          mark(ctx, 1, w / 2 - 75, y + 175, 34, Math.min(1, clock * 1.5), 15); mark(ctx, 2, w / 2 + 75, y + 175, 34, Math.min(1, clock * 1.5), 15);
          add({ x: w / 2 - 250, y: y + 260, w: 242, h: 66, label: t('classic') }, !big, () => { big = false; }, '#06B6D4', '#0E7490'); add({ x: w / 2 + 8, y: y + 260, w: 242, h: 66, label: t('big') }, big, () => { big = true; }, '#06B6D4', '#0E7490');
          text(ctx, t(big ? 'bigRule' : 'rule'), w / 2, y + 354, 18, '#C7D2FE', 'center', 600);
          [t('easy'), t('medium'), t('hard'), t('p2')].forEach((n, i) => add({ x: w / 2 - 250 + i * 127, y: y + 390, w: 119, h: 58, label: n }, foe === i, () => { foe = i; }, '#8B5CF6', '#5B21B6'));
          add({ x: w / 2 - 150, y: y + 500, w: 300, h: 78, label: t('play') }, true, begin, '#F43F5E', '#9F1239'); return;
        }
        const a = area();
        ([[1, w / 2 - a.size / 2, tally[0]], [2, w / 2 + a.size / 2 - 170, tally[2]]] as const).forEach(([p, x, n]) => { const on = !s.over && s.turn === p; ctx.fillStyle = on ? 'rgba(255,255,255,0.16)' : 'rgba(255,255,255,0.06)'; roundRect(ctx, x, a.y - 118, 170, 74, 20); ctx.fill(); if (on) { ctx.strokeStyle = p === 1 ? X : O; ctx.lineWidth = 3; ctx.stroke(); } mark(ctx, p, x + 36, a.y - 81, 13, 1, 6); text(ctx, name(p), x + 66, a.y - 96, fit(ctx, name(p), 96, 16), '#CBD5E1', 'left', 700); text(ctx, String(n), x + 66, a.y - 70, 28, '#fff', 'left', 900); });
        text(ctx, t('draws'), w / 2, a.y - 96, 14, '#94A3B8', 'center', 700); text(ctx, String(tally[1]), w / 2, a.y - 70, 24, '#E2E8F0', 'center', 900);
        ctx.fillStyle = 'rgba(15,12,50,0.65)'; roundRect(ctx, a.x - 8, a.y - 8, a.size + 16, a.size + 16, 28); ctx.fill();
        const ok = new Set(human() ? legal(s) : []), third = a.size / 3;
        if (s.big) for (let b = 0; b < 9; b++) { const live = !s.over && !s.boards[b] && (s.next < 0 || s.next === b); ctx.fillStyle = live ? `rgba(${s.turn === 1 ? '34,211,238' : '251,113,133'},${0.14 + Math.sin(clock * 4) * 0.04})` : 'rgba(255,255,255,0.03)'; roundRect(ctx, a.x + (b % 3) * third + 5, a.y + Math.floor(b / 3) * third + 5, third - 10, third - 10, 14); ctx.fill(); }
        ctx.strokeStyle = '#A5B4FC'; ctx.lineCap = 'round'; ctx.lineWidth = s.big ? 5 : 8; ctx.shadowColor = '#818CF8'; ctx.shadowBlur = 12; ctx.beginPath(); for (const k of [1, 2]) { ctx.moveTo(a.x + third * k, a.y + 14); ctx.lineTo(a.x + third * k, a.y + a.size - 14); ctx.moveTo(a.x + 14, a.y + third * k); ctx.lineTo(a.x + a.size - 14, a.y + third * k); } ctx.stroke(); ctx.shadowBlur = 0;
        if (s.big) { ctx.strokeStyle = 'rgba(165,180,252,0.4)'; ctx.lineWidth = 2; ctx.beginPath(); for (let b = 0; b < 9; b++) { if (s.boards[b]) continue; const c = (third - 20) / 3, x = a.x + (b % 3) * third + 10, y = a.y + Math.floor(b / 3) * third + 10; for (const k of [1, 2]) { ctx.moveTo(x + c * k, y + 3); ctx.lineTo(x + c * k, y + c * 3 - 3); ctx.moveTo(x + 3, y + c * k); ctx.lineTo(x + c * 3 - 3, y + c * k); } } ctx.stroke(); }
        s.cells.forEach((v, i) => {
          const c = cellBox(i), dim = s.big && s.boards[Math.floor(i / 9)]! > 0;
          if (cursor.on && cursor.i === i) { ctx.strokeStyle = ok.has(i) ? '#FDE047' : '#64748B'; ctx.lineWidth = 3; roundRect(ctx, c.x + 4, c.y + 4, c.w - 8, c.h - 8, 10); ctx.stroke(); }
          if (!v) return; ctx.globalAlpha = dim ? 0.2 : 1; mark(ctx, v, c.x + c.w / 2, c.y + c.h / 2, c.w * 0.24, Math.min(1, (pop.get(i) ?? 1) * 4), c.w * 0.1); ctx.globalAlpha = 1;
        });
        if (s.big) s.boards.forEach((v, b) => { if (v === 1 || v === 2) mark(ctx, v, a.x + (b % 3 + 0.5) * third, a.y + (Math.floor(b / 3) + 0.5) * third, third * 0.28, Math.min(1, (bpop.get(b) ?? 1) * 3), third * 0.1); });
        if (s.line) { const k = Math.min(1, endT * 3), p = (i: number) => [a.x + (i % 3 + 0.5) * third, a.y + (Math.floor(i / 3) + 0.5) * third] as const, [x0, y0] = p(s.line[0]!), [x1, y1] = p(s.line[2]!); ctx.strokeStyle = '#FDE047'; ctx.lineWidth = 12; ctx.shadowColor = '#FDE047'; ctx.shadowBlur = 24; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x0 + (x1 - x0) * k, y0 + (y1 - y0) * k); ctx.stroke(); ctx.shadowBlur = 0; }
        if (!s.over) text(ctx, t('turn', { p: name(s.turn) }), w / 2, a.y + a.size + 38, 22, s.turn === 1 ? X : O, 'center', 800);
        const mb = { x: w / 2 - 60, y: Math.min(h - 54, a.y + a.size + 66), w: 120, h: 42, label: t('menu') }; if (!s.over || endT < 0.9) { drawButton(ctx, mb, 'rgba(255,255,255,0.14)'); buttons.push({ b: mb, f: () => { menu = true; tally.fill(0); first = 1; } }); }
        for (const b of bits) { ctx.fillStyle = b.c; ctx.globalAlpha = Math.max(0, 1 - b.t / 1.8); ctx.fillRect(b.x, b.y, 9, 9); } ctx.globalAlpha = 1;
        if (s.over && endT > 0.9) { const b = card(ctx, w, h, { title: s.over === 3 ? t('draw') : foe === 3 ? t('wins', { p: name(s.over) }) : t(s.over === 1 ? 'win' : 'lose'), accent: '#6366F1', shade: '#3730A3', stats: [[name(1), String(tally[0])], [t('draws'), String(tally[1])], [name(2), String(tally[2])]], button: t('next') }, (endT - 0.9) * 3); buttons = [{ b, f: begin }]; }
      },
    };
  },
});
