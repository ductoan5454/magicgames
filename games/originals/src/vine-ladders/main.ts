import { Game, createI18n, createRng, drawButton, hit, roundRect, text, type Scene } from '@magic-games/game-engine';
import { GOAL, LADDERS, VINES, cell, newGame, roll, type State } from './logic';

const W = 600, H = 1000, C = 56, BX = 20, BY = 140;
const PCOL = ['#EF4444', '#3B82F6', '#F59E0B', '#A855F7'];
const t = createI18n({
  en: { title: 'Vines & Ladders', sub: 'Roll the die, climb ladders, dodge the vines', m1: 'You vs 1 CPU', m3: 'You vs 3 CPUs', h2: '2 players', h4: '4 players', you: 'You', cpu: 'CPU {n}', player: 'Player {n}', rollB: 'Roll', turn: "{p}'s turn", six: 'Six! Roll again', win: '{p} wins!', menu: 'Menu', replay: 'Play again' },
  vi: { title: 'Vines & Ladders', sub: 'Gieo xúc xắc, leo thang, tránh dây leo', m1: 'Bạn với 1 máy', m3: 'Bạn với 3 máy', h2: '2 người chơi', h4: '4 người chơi', you: 'Bạn', cpu: 'Máy {n}', player: 'Người {n}', rollB: 'Gieo', turn: 'Lượt {p}', six: 'Ra 6! Gieo tiếp', win: '{p} thắng!', menu: 'Menu', replay: 'Chơi lại' },
});
const MODES = [{ k: 'm1', n: 2, cpu: true }, { k: 'm3', n: 4, cpu: true }, { k: 'h2', n: 2, cpu: false }, { k: 'h4', n: 4, cpu: false }];
const center = (sq: number) => { if (sq <= 0) return { x: BX - 4, y: BY + 10 * C + 30 }; const c = cell(sq); return { x: BX + c.col * C + C / 2, y: BY + (9 - c.row) * C + C / 2 }; };

new Game({
  id: 'vine-ladders', title: 'Vines & Ladders', width: W, height: H,
  capabilities: { gamepad: false, keyboard: true },
  createScene(game): Scene {
    const rng = createRng(Date.now() >>> 0);
    let s: State | null = null, mode = 0, disp: { x: number; y: number }[] = [], queue: { p: number; pts: { x: number; y: number }[]; dur: number; snd: string }[] = [];
    let qt = 0, cpuT = 0, dieShow = 1, dieSpin = 0, endT = 0, reported = false;
    const btns = MODES.map((m, i) => ({ x: 120, y: 450 + i * 100, w: 360, h: 78, label: t(m.k) }));
    const rollBtn = { x: 360, y: 860, w: 200, h: 90, label: t('rollB') };
    const againBtn = { x: 120, y: 860, w: 170, h: 70, label: t('replay') }, menuBtn = { x: 310, y: 860, w: 170, h: 70, label: t('menu') };
    const isCpu = (p: number) => MODES[mode]!.cpu && p > 0;
    const name = (p: number) => (MODES[mode]!.cpu ? (p === 0 ? t('you') : t('cpu', { n: p })) : t('player', { n: p + 1 }));
    const start = (m: number) => { mode = m; s = newGame(MODES[m]!.n); disp = s.pos.map(() => center(0)); queue = []; endT = 0; reported = false; game.sdk.gameStart(); };
    const doRoll = () => {
      if (!s || queue.length || s.winner >= 0) return;
      const d = roll(s, rng); dieShow = d; dieSpin = 0.4;
      game.sound.tone(300, 60, 'square', 0.04);
      for (const e of s.events) {
        if (e.kind === 'move') { const pts = []; for (let k = 1; k <= d; k++) { const sq = e.from + k; pts.push(center(sq > GOAL ? 2 * GOAL - sq : sq)); } queue.push({ p: e.p, pts, dur: 0.14, snd: 'step' }); }
        else if (e.kind === 'ladder' || e.kind === 'vine') queue.push({ p: e.p, pts: [center(e.to)], dur: 0.6, snd: e.kind });
        else if (e.kind === 'win') queue.push({ p: e.p, pts: [], dur: 0.1, snd: 'win' });
      }
      s.events = []; qt = 0;
    };
    return {
      onPointer(p) {
        if (p.kind !== 'down') return;
        if (!s) { btns.forEach((b, i) => { if (hit(b, p.x, p.y)) start(i); }); return; }
        if (s.winner >= 0 && !queue.length) { if (endT > 0.5) { if (hit(againBtn, p.x, p.y)) start(mode); else if (hit(menuBtn, p.x, p.y)) s = null; } return; }
        if (!isCpu(s.turn) && hit(rollBtn, p.x, p.y)) doRoll();
      },
      onAction() { if (!s) start(0); else if (s.winner < 0 && !isCpu(s.turn)) doRoll(); else if (s.winner >= 0 && !queue.length && endT > 0.5) start(mode); },
      update(dt) {
        dieSpin = Math.max(0, dieSpin - dt);
        if (!s) return;
        if (queue.length) {
          const q = queue[0]!;
          if (!q.pts.length) { queue.shift(); if (q.snd === 'win') game.sound.chord([523, 659, 784, 1047], 500); return; }
          qt += dt;
          const from = disp[q.p]!, to = q.pts[0]!, k = Math.min(1, qt / q.dur);
          if (k >= 1) {
            disp[q.p] = { ...to }; q.pts.shift(); qt = 0;
            if (q.snd === 'step') game.sound.tone(500 + q.pts.length * 20, 25, 'triangle', 0.03);
            else if (q.snd === 'ladder') game.sound.tone(400, 300, 'sine', 0.06, 900);
            else if (q.snd === 'vine') game.sound.tone(700, 350, 'sawtooth', 0.04, 160);
            if (!q.pts.length) queue.shift();
          } else { disp[q.p] = { x: from.x + (to.x - from.x) * (q.snd === 'step' ? k : k * k), y: from.y + (to.y - from.y) * (q.snd === 'step' ? k : k * k) - (q.snd === 'step' ? Math.sin(k * Math.PI) * 14 : 0) }; }
          return;
        }
        if (s.winner >= 0) {
          endT += dt;
          if (!reported) { reported = true; if (MODES[mode]!.cpu) { const pts = s.winner === 0 ? 100 * (MODES[mode]!.n - 1) : 0; game.recordScore(pts); game.sdk.gameOver(pts); } }
          return;
        }
        if (isCpu(s.turn)) { cpuT += dt; if (cpuT > 0.7) { cpuT = 0; doRoll(); } }
      },
      render(ctx) {
        ctx.fillStyle = '#ECFCCB'; ctx.fillRect(0, 0, W, H);
        if (!s) {
          text(ctx, t('title'), W / 2, 220, 58, '#166534', 'center', 800);
          text(ctx, t('sub'), W / 2, 275, 20, '#3F6212', 'center', 600);
          die(ctx, W / 2 - 40, 320, 80, 5);
          btns.forEach((b, i) => drawButton(ctx, b, ['#16A34A', '#0EA5E9', '#F59E0B', '#A855F7'][i]!));
          return;
        }
        // board
        for (let r = 0; r < 10; r++) for (let c = 0; c < 10; c++) {
          const sq = r * 10 + (r % 2 === 0 ? c : 9 - c) + 1, x = BX + c * C, y = BY + (9 - r) * C;
          ctx.fillStyle = (r + c) % 2 ? '#FEF3C7' : '#FDE68A'; ctx.fillRect(x, y, C, C);
          text(ctx, String(sq), x + 5, y + 14, 12, '#92400E', 'left', 700);
        }
        ctx.strokeStyle = '#92400E'; ctx.lineWidth = 3; ctx.strokeRect(BX, BY, C * 10, C * 10);
        text(ctx, '🏁', center(100).x, center(100).y + 8, 24, '#000', 'center', 400);
        for (const [a, b] of Object.entries(LADDERS)) ladder(ctx, center(+a), center(b));
        for (const [a, b] of Object.entries(VINES)) vine(ctx, center(+a), center(b));
        // tokens
        disp.forEach((d, p) => {
          const off = s!.players > 1 ? [[-10, -10], [10, -10], [-10, 10], [10, 10]][p]! : [0, 0];
          ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.ellipse(d.x + off[0]! + 2, d.y + off[1]! + 12, 11, 5, 0, 0, 7); ctx.fill();
          ctx.fillStyle = PCOL[p]!; ctx.beginPath(); ctx.arc(d.x + off[0]!, d.y + off[1]!, 13, 0, 7); ctx.fill();
          ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 3; ctx.stroke();
        });
        // HUD
        for (let p = 0; p < s.players; p++) {
          const x = 20 + p * 142; roundRect(ctx, x, 30, 132, 70, 14); ctx.fillStyle = s.turn === p && s.winner < 0 ? '#FFFFFF' : 'rgba(255,255,255,0.5)'; ctx.fill();
          if (s.turn === p && s.winner < 0) { ctx.strokeStyle = PCOL[p]!; ctx.lineWidth = 4; ctx.stroke(); }
          ctx.fillStyle = PCOL[p]!; ctx.beginPath(); ctx.arc(x + 22, 65, 11, 0, 7); ctx.fill();
          text(ctx, name(p), x + 40, 58, 15, '#1F2937', 'left', 700);
          text(ctx, String(s.pos[p]), x + 40, 84, 20, '#1F2937', 'left', 800);
        }
        const msg = s.winner >= 0 && !queue.length ? t('win', { p: name(s.winner) }) : s.extra && !queue.length ? t('six') : t('turn', { p: name(s.turn) });
        text(ctx, msg, 30, 790, 26, s.winner >= 0 && !queue.length ? PCOL[s.winner]! : '#166534', 'left', 800);
        die(ctx, 230, 850, 100, dieSpin > 0 ? 1 + Math.floor(Math.random() * 6) : dieShow);
        if (s.winner < 0 && !isCpu(s.turn)) drawButton(ctx, rollBtn, queue.length ? '#94A3B8' : PCOL[s.turn]!);
        if (s.winner >= 0 && !queue.length && endT > 0.5) { ctx.fillStyle = 'rgba(236,252,203,0.9)'; ctx.fillRect(0, 840, W, 160); drawButton(ctx, againBtn, '#16A34A'); drawButton(ctx, menuBtn, '#334155'); }
      },
    };
  },
});

function die(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, n: number) {
  roundRect(ctx, x, y, s, s, s * 0.18); ctx.fillStyle = '#FFFFFF'; ctx.fill(); ctx.strokeStyle = '#1F2937'; ctx.lineWidth = 3; ctx.stroke();
  const P: Record<number, [number, number][]> = { 1: [[1, 1]], 2: [[0, 0], [2, 2]], 3: [[0, 0], [1, 1], [2, 2]], 4: [[0, 0], [2, 0], [0, 2], [2, 2]], 5: [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2]], 6: [[0, 0], [0, 1], [0, 2], [2, 0], [2, 1], [2, 2]] };
  ctx.fillStyle = '#1F2937';
  for (const [i, j] of P[n]!) { ctx.beginPath(); ctx.arc(x + s * (0.25 + i * 0.25), y + s * (0.25 + j * 0.25), s * 0.08, 0, 7); ctx.fill(); }
}
function ladder(ctx: CanvasRenderingContext2D, a: { x: number; y: number }, b: { x: number; y: number }) {
  const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy), nx = -dy / len * 9, ny = dx / len * 9;
  ctx.strokeStyle = '#78350F'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(a.x + nx, a.y + ny); ctx.lineTo(b.x + nx, b.y + ny); ctx.moveTo(a.x - nx, a.y - ny); ctx.lineTo(b.x - nx, b.y - ny); ctx.stroke();
  ctx.lineWidth = 3;
  for (let k = 0.08; k < 1; k += 22 / len) { const x = a.x + dx * k, y = a.y + dy * k; ctx.beginPath(); ctx.moveTo(x + nx, y + ny); ctx.lineTo(x - nx, y - ny); ctx.stroke(); }
  ctx.lineCap = 'butt';
}
function vine(ctx: CanvasRenderingContext2D, a: { x: number; y: number }, b: { x: number; y: number }) {
  const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy), nx = -dy / len, ny = dx / len;
  ctx.strokeStyle = '#15803D'; ctx.lineWidth = 7; ctx.lineCap = 'round'; ctx.beginPath();
  for (let k = 0; k <= 1.0001; k += 0.02) { const w = Math.sin(k * Math.PI * 4) * 12, x = a.x + dx * k + nx * w, y = a.y + dy * k + ny * w; k ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
  ctx.stroke(); ctx.lineCap = 'butt';
  ctx.fillStyle = '#22C55E';
  for (let k = 0.15; k < 1; k += 0.25) { const w = Math.sin(k * Math.PI * 4) * 12, x = a.x + dx * k + nx * w, y = a.y + dy * k + ny * w; ctx.beginPath(); ctx.ellipse(x + nx * 9, y + ny * 9, 8, 4, Math.atan2(ny, nx), 0, 7); ctx.fill(); }
  ctx.fillStyle = '#DC2626'; ctx.beginPath(); ctx.arc(a.x, a.y, 7, 0, 7); ctx.fill();
}
