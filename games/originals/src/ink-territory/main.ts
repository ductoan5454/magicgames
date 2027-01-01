import { Game, createI18n, overlay, roundRect, text, type Scene } from '@magic-games/game-engine';
import { DX, DY, N, WIN_SHARE, createWorld, score, share, steer, step, type Dir, type World } from './logic';

const W = 600, H = 860, C = 18;
const t = createI18n({
  en: { help: 'Swipe or use the arrow keys to turn. Leave your land, loop around, come back home to claim it!', you: 'You', goal: 'Goal {n}%', won: 'The map is yours!', cut: 'You cut {name}!', lost: 'Your trail was cut', crashed: 'You crashed', kills: 'Knock-outs {n}', top: 'Best {n}%' },
  vi: { help: 'Vuốt hoặc dùng phím mũi tên để rẽ. Ra khỏi đất của mình, vẽ một vòng rồi quay về để chiếm đất!', you: 'Bạn', goal: 'Mục tiêu {n}%', won: 'Bản đồ là của bạn!', cut: 'Bạn đã cắt {name}!', lost: 'Đường mực của bạn bị cắt', crashed: 'Bạn bị đâm', kills: 'Hạ gục {n}', top: 'Cao nhất {n}%' },
});
const NAMES = ['', 'Blot', 'Splash', 'Doodle', 'Smudge', 'Squiggle', 'Dot'];
const COLORS = ['#F43F5E', '#3B82F6', '#22C55E', '#F59E0B', '#A855F7', '#14B8A6', '#EC4899'];
const LAND = ['#FDA4AF', '#93C5FD', '#86EFAC', '#FCD34D', '#D8B4FE', '#5EEAD4', '#F9A8D4'];
const DIRS: Record<string, Dir> = { up: 0, right: 1, down: 2, left: 3 };

new Game({
  id: 'ink-territory', title: 'Ink Territory', width: W, height: H,
  capabilities: { gamepad: false, keyboard: true },
  createScene(game): Scene {
    const seed = () => (Date.now() & 0x7fffffff) >>> 0;
    let w: World = createWorld(seed());
    let started = false, endT = 0, isBest = false, reason = '';
    let toast: { s: string; t: number } | null = null;

    const restart = () => { w = createWorld(seed()); started = false; endT = 0; isBest = false; reason = ''; };
    const turn = (d: Dir) => {
      if (w.over) { if (endT > 0.8) restart(); return; }
      if (!started) { started = true; game.sdk.gameStart(); }
      steer(w.players[0]!, d);
    };

    return {
      onDirection(dir) { const d = DIRS[dir as string]; if (d !== undefined) turn(d); },
      onPointer(p) { if (p.kind === 'up' && w.over && endT > 0.8) restart(); },
      onAction() { if (w.over && endT > 0.8) restart(); },
      update(dt) {
        if (started) step(w, Math.min(dt, 0.05));
        for (const e of w.events) {
          if (e.kind === 'capture' && e.who === 0) game.sound.chord([523, 659, 784], 140);
          else if (e.kind === 'cut' && e.by === 0) { toast = { s: t('cut', { name: NAMES[e.who]! }), t: 1.6 }; game.sound.chord([784, 988], 160); }
          else if ((e.kind === 'cut' || e.kind === 'die') && e.who === 0) reason = e.kind === 'cut' ? t('lost') : t('crashed');
        }
        w.events = [];
        if (w.over) {
          if (endT === 0) { isBest = game.recordScore(score(w)); game.sdk.gameOver(score(w)); if (w.won) game.sound.chord([523, 659, 784, 1047], 500); else game.sound.tone(200, 500, 'sawtooth', 0.1, 70); }
          endT += dt;
        }
        if (toast && (toast.t -= dt) <= 0) toast = null;
      },
      render(ctx) {
        const me = w.players[0]!;
        const fx = me.x + (me.alive && started ? DX[me.dir]! * Math.min(1, me.acc) : 0), fy = me.y + (me.alive && started ? DY[me.dir]! * Math.min(1, me.acc) : 0);
        const camX = fx * C + C / 2 - W / 2, camY = fy * C + C / 2 - H / 2;
        ctx.fillStyle = '#0F172A'; ctx.fillRect(0, 0, W, H);
        ctx.save(); ctx.translate(-camX, -camY);
        ctx.fillStyle = '#F8FAFC'; ctx.fillRect(0, 0, N * C, N * C);
        const x0 = Math.max(0, Math.floor(camX / C)), x1 = Math.min(N - 1, Math.ceil((camX + W) / C)), y0 = Math.max(0, Math.floor(camY / C)), y1 = Math.min(N - 1, Math.ceil((camY + H) / C));
        ctx.fillStyle = 'rgba(148,163,184,0.18)';
        for (let x = x0; x <= x1; x++) ctx.fillRect(x * C, y0 * C, 1, (y1 - y0 + 1) * C);
        for (let y = y0; y <= y1; y++) ctx.fillRect(x0 * C, y * C, (x1 - x0 + 1) * C, 1);
        for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
          const i = y * N + x, o = w.owner[i]!, tr = w.trail[i]!;
          if (o) { ctx.fillStyle = LAND[o - 1]!; ctx.fillRect(x * C, y * C, C, C); }
          if (tr) { ctx.fillStyle = COLORS[tr - 1]!; ctx.globalAlpha = 0.6; ctx.fillRect(x * C + 3, y * C + 3, C - 6, C - 6); ctx.globalAlpha = 1; }
        }
        // Land edges get a darker rim so shapes read clearly.
        for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
          const o = w.owner[y * N + x]!; if (!o) continue;
          ctx.fillStyle = COLORS[o - 1]!;
          if (y === 0 || w.owner[(y - 1) * N + x] !== o) ctx.fillRect(x * C, y * C, C, 2);
          if (y === N - 1 || w.owner[(y + 1) * N + x] !== o) ctx.fillRect(x * C, y * C + C - 2, C, 2);
          if (x === 0 || w.owner[y * N + x - 1] !== o) ctx.fillRect(x * C, y * C, 2, C);
          if (x === N - 1 || w.owner[y * N + x + 1] !== o) ctx.fillRect(x * C + C - 2, y * C, 2, C);
        }
        ctx.strokeStyle = '#334155'; ctx.lineWidth = 4; ctx.strokeRect(-2, -2, N * C + 4, N * C + 4);
        for (const p of w.players) {
          if (!p.alive) continue;
          const a = started ? Math.min(1, p.acc) : 0, hx = (p.x + DX[p.dir]! * a) * C + C / 2, hy = (p.y + DY[p.dir]! * a) * C + C / 2;
          ctx.fillStyle = 'rgba(0,0,0,0.2)'; ctx.beginPath(); ctx.arc(hx + 2, hy + 3, C * 0.7, 0, 7); ctx.fill();
          ctx.fillStyle = COLORS[p.id]!; ctx.beginPath(); ctx.arc(hx, hy, C * 0.7, 0, 7); ctx.fill();
          ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.stroke();
          ctx.fillStyle = '#fff'; const ex = DX[p.dir]! * 4, ey = DY[p.dir]! * 4;
          ctx.beginPath(); ctx.arc(hx + ex - DY[p.dir]! * 4, hy + ey + DX[p.dir]! * 4 - 0, 3, 0, 7); ctx.arc(hx + ex + DY[p.dir]! * 4, hy + ey - DX[p.dir]! * 4, 3, 0, 7); ctx.fill();
          text(ctx, p.bot ? NAMES[p.id]! : t('you'), hx, hy - C - 4, 13, '#0F172A', 'center', 800);
        }
        ctx.restore();
        // HUD: my share, goal, leaderboard.
        const mine = share(w, 0);
        ctx.fillStyle = 'rgba(15,23,42,0.78)'; roundRect(ctx, 14, 14, 200, 74, 14); ctx.fill();
        text(ctx, `${(mine * 100).toFixed(1)}%`, 30, 52, 30, LAND[0]!, 'left', 900);
        text(ctx, `${t('goal', { n: WIN_SHARE * 100 })} · ${t('kills', { n: me.kills })}`, 30, 76, 12, '#CBD5E1', 'left', 700);
        ctx.fillStyle = 'rgba(15,23,42,0.6)'; ctx.fillRect(14, 96, 200, 6); ctx.fillStyle = COLORS[0]!; ctx.fillRect(14, 96, 200 * Math.min(1, mine / WIN_SHARE), 6);
        const board = w.players.map((p) => ({ p, s: share(w, p.id) })).filter((r) => r.p.alive).sort((a, b) => b.s - a.s).slice(0, 5);
        ctx.fillStyle = 'rgba(15,23,42,0.7)'; roundRect(ctx, W - 184, 14, 170, 24 + board.length * 22, 12); ctx.fill();
        board.forEach((r, i) => { text(ctx, `${i + 1}. ${r.p.bot ? NAMES[r.p.id] : t('you')}`, W - 170, 36 + i * 22, 14, COLORS[r.p.id]!, 'left', 800); text(ctx, `${(r.s * 100).toFixed(1)}%`, W - 26, 36 + i * 22, 13, '#E2E8F0', 'right', 700); });
        // Minimap.
        const mm = 110, mx = W - mm - 14, my = H - mm - 14, k = mm / N;
        ctx.fillStyle = 'rgba(248,250,252,0.85)'; ctx.fillRect(mx, my, mm, mm);
        for (let y = 0; y < N; y += 2) for (let x = 0; x < N; x += 2) { const o = w.owner[y * N + x]!; if (o) { ctx.fillStyle = COLORS[o - 1]!; ctx.fillRect(mx + x * k, my + y * k, k * 2, k * 2); } }
        ctx.strokeStyle = '#0F172A'; ctx.lineWidth = 2; ctx.strokeRect(mx, my, mm, mm);
        ctx.fillStyle = '#0F172A'; ctx.beginPath(); ctx.arc(mx + me.x * k, my + me.y * k, 3, 0, 7); ctx.fill();
        if (toast) { ctx.globalAlpha = Math.min(1, toast.t); text(ctx, toast.s, W / 2, 150, 24, '#BE123C', 'center', 900); ctx.globalAlpha = 1; }
        if (!started) { ctx.fillStyle = 'rgba(15,23,42,0.82)'; roundRect(ctx, 30, H - 220, W - 60, 90, 18); ctx.fill(); const words = t('help').split(' '); let line = '', y = H - 186; for (const wd of words) { if ((line + wd).length > 44) { text(ctx, line.trim(), W / 2, y, 16, '#F8FAFC', 'center', 700); line = ''; y += 24; } line += wd + ' '; } text(ctx, line.trim(), W / 2, y, 16, '#F8FAFC', 'center', 700); }
        if (w.over && endT > 0.5) {
          overlay(ctx, W, H, w.won ? t('won') : reason || t('gameOver'), isBest ? t('newBest', { score: score(w) }) : t('scoreN', { score: score(w) }));
          text(ctx, `${t('top', { n: (me.best * 100).toFixed(1) })} · ${t('kills', { n: me.kills })}`, W / 2, H / 2 + 56, 17, '#CBD5E1');
          text(ctx, t('again'), W / 2, H / 2 + 88, 15, '#94A3B8');
        }
      },
    };
  },
});
