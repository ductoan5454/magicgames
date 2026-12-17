import { Game, createI18n, createRng, drawButton, hit, roundRect, text, type Scene } from '@magic-games/game-engine';
import { N, aiPick, fire, newGame, randomBoard, sunk, type Board, type State } from './logic';

const W = 600, H = 1000, EC = 50, EX = 50, EY = 150, OC = 24, OX = 50, OY = 700;
const t = createI18n({
  en: { replay: 'Play again', title: 'Fleet Strike', sub: 'Find and sink the hidden enemy fleet', enemy: 'Enemy waters', yours: 'Your fleet', fire: 'Tap a square to fire', cpuTurn: 'Enemy is firing…', hitM: 'Hit! Fire again', sunkM: 'Ship sunk!', missM: 'Miss', win: 'Victory! Enemy fleet sunk', lose: 'Your fleet was sunk', reshuffle: 'Move my ships', menu: 'Menu', shots: 'Shots {n}' },
  vi: { replay: 'Chơi lại', title: 'Fleet Strike', sub: 'Tìm và đánh chìm hạm đội địch đang ẩn nấp', enemy: 'Vùng biển địch', yours: 'Hạm đội của bạn', fire: 'Chạm một ô để bắn', cpuTurn: 'Địch đang bắn…', hitM: 'Trúng! Bắn tiếp', sunkM: 'Đã đánh chìm một tàu!', missM: 'Trượt', win: 'Chiến thắng! Hạm đội địch đã chìm', lose: 'Hạm đội của bạn đã chìm', reshuffle: 'Xếp lại tàu', menu: 'Menu', shots: 'Phát bắn {n}' },
});
const LV = ['easy', 'medium', 'hard'] as const, LV_COL = ['#10B981', '#3B82F6', '#EF4444'];

new Game({
  id: 'fleet-strike', title: 'Fleet Strike', width: W, height: H,
  capabilities: { gamepad: false, keyboard: false },
  createScene(game): Scene {
    const rng = createRng(Date.now() >>> 0);
    let s: State | null = null, aiT = 0, msg = '', msgT = 0, shots = 0, endT = 0, reported = false;
    let fx: { x: number; y: number; t: number; hit: boolean }[] = [];
    const btns = LV.map((k, i) => ({ x: 120, y: 470 + i * 110, w: 360, h: 84, label: t(k) }));
    const shuffleBtn = { x: 330, y: 860, w: 230, h: 60, label: t('reshuffle') };
    const againBtn = { x: 330, y: 790, w: 230, h: 64, label: t('replay') }, menuBtn = { x: 330, y: 870, w: 230, h: 56, label: t('menu') };
    const start = (lv: number) => { s = newGame(rng, lv); shots = 0; fx = []; endT = 0; reported = false; msg = t('fire'); msgT = 99; game.sdk.gameStart(); };
    const shoot = (c: number, who: 0 | 1) => {
      if (!s) return;
      const r = fire(s, c); if (r === 'invalid') return;
      const x = who === 0 ? EX + (c % N) * EC + EC / 2 : OX + (c % N) * OC + OC / 2, y = who === 0 ? EY + Math.floor(c / N) * EC + EC / 2 : OY + Math.floor(c / N) * OC + OC / 2;
      fx.push({ x, y, t: 0, hit: r !== 'miss' });
      if (who === 0) { shots++; msg = r === 'miss' ? t('missM') : r === 'sunk' ? t('sunkM') : t('hitM'); msgT = 1.2; }
      if (r === 'miss') game.sound.tone(240, 120, 'sine', 0.04, 160);
      else if (r === 'hit') game.sound.tone(140, 180, 'sawtooth', 0.06, 60);
      else game.sound.chord(who === 0 ? [392, 523, 659] : [196, 165], 300);
      aiT = 0;
    };
    return {
      onPointer(p) {
        if (p.kind !== 'down') return;
        if (!s) { btns.forEach((b, i) => { if (hit(b, p.x, p.y)) start(i); }); return; }
        if (s.winner >= 0) { if (endT > 0.5) { if (hit(againBtn, p.x, p.y)) start(s.level); else if (hit(menuBtn, p.x, p.y)) s = null; } return; }
        if (shots === 0 && hit(shuffleBtn, p.x, p.y)) { s.boards[0] = randomBoard(rng); return; }
        if (s.turn !== 0) return;
        const c = Math.floor((p.x - EX) / EC), r = Math.floor((p.y - EY) / EC);
        if (c >= 0 && r >= 0 && c < N && r < N) shoot(r * N + c, 0);
      },
      update(dt) {
        msgT -= dt;
        for (const f of fx) f.t += dt; fx = fx.filter((f) => f.t < 0.8);
        if (!s) return;
        if (s.winner >= 0) {
          endT += dt;
          if (!reported) { reported = true; const pts = s.winner === 0 ? Math.max(10, (120 - shots) * (s.level + 1)) : 0; game.recordScore(pts); game.sdk.gameOver(pts); game.sound.chord(s.winner === 0 ? [523, 659, 784, 1047] : [262, 196], 500); }
          return;
        }
        if (s.turn === 1) { aiT += dt; if (aiT > 0.8) shoot(aiPick(s, rng), 1); }
      },
      render(ctx) {
        const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#0B2545'); g.addColorStop(1, '#13315C');
        ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
        if (!s) {
          text(ctx, t('title'), W / 2, 220, 64, '#E0F2FE', 'center', 800);
          text(ctx, t('sub'), W / 2, 280, 20, '#93C5FD', 'center', 600);
          for (let k = 0; k < 4; k++) { roundRect(ctx, 180 + k * 64, 340, 56, 26, 13); ctx.fillStyle = '#64748B'; ctx.fill(); }
          btns.forEach((b, i) => drawButton(ctx, b, LV_COL[i]!));
          return;
        }
        text(ctx, t('enemy'), EX, 60, 22, '#E0F2FE', 'left', 800);
        text(ctx, t('shots', { n: shots }), W - EX, 60, 18, '#93C5FD', 'right', 700);
        const status = s.winner >= 0 ? (s.winner === 0 ? t('win') : t('lose')) : s.turn === 1 ? t('cpuTurn') : msgT > 0 ? msg : t('fire');
        text(ctx, status, W / 2, 115, 22, s.winner === 0 ? '#86EFAC' : s.winner === 1 ? '#FCA5A5' : '#FDE68A', 'center', 800);
        grid(ctx, s.boards[1], EX, EY, EC, s.winner >= 0);
        text(ctx, t('yours'), OX, OY - 16, 18, '#E0F2FE', 'left', 800);
        grid(ctx, s.boards[0], OX, OY, OC, true);
        // fleet status of the enemy
        s.boards[1].ships.forEach((sh, i) => {
          const y = OY + 10 + i * 30, len = sh.cells.length, dead = sunk(s!.boards[1], i);
          for (let k = 0; k < len; k++) { roundRect(ctx, 340 + k * 26, y, 22, 18, 5); ctx.fillStyle = dead ? '#EF4444' : '#64748B'; ctx.fill(); }
        });
        if (shots === 0 && s.winner < 0) drawButton(ctx, shuffleBtn, '#0369A1');
        for (const f of fx) {
          const k = f.t / 0.8; ctx.globalAlpha = 1 - k;
          ctx.strokeStyle = f.hit ? '#F97316' : '#BAE6FD'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(f.x, f.y, 6 + k * 30, 0, 7); ctx.stroke();
          ctx.globalAlpha = 1;
        }
        if (s.winner >= 0 && endT > 0.5) { drawButton(ctx, againBtn, '#2563EB'); drawButton(ctx, menuBtn, '#334155'); }
      },
    };
  },
});

function grid(ctx: CanvasRenderingContext2D, b: Board, x0: number, y0: number, c: number, showShips: boolean) {
  ctx.fillStyle = '#1E4E8C'; ctx.fillRect(x0, y0, c * N, c * N);
  for (let i = 0; i < N * N; i++) {
    const x = x0 + (i % N) * c, y = y0 + Math.floor(i / N) * c, o = b.owner[i]!, sh = b.shots[i];
    if (o >= 0 && (showShips || (sh === 2 && sunk(b, o)))) { roundRect(ctx, x + 2, y + 2, c - 4, c - 4, c * 0.2); ctx.fillStyle = sunk(b, o) ? '#7F1D1D' : '#64748B'; ctx.fill(); }
    if (sh === 1) { ctx.fillStyle = '#BFDBFE'; ctx.beginPath(); ctx.arc(x + c / 2, y + c / 2, c * 0.12, 0, 7); ctx.fill(); }
    if (sh === 2) { ctx.strokeStyle = '#F97316'; ctx.lineWidth = Math.max(2, c * 0.1); ctx.beginPath(); ctx.moveTo(x + c * 0.25, y + c * 0.25); ctx.lineTo(x + c * 0.75, y + c * 0.75); ctx.moveTo(x + c * 0.75, y + c * 0.25); ctx.lineTo(x + c * 0.25, y + c * 0.75); ctx.stroke(); }
  }
  ctx.strokeStyle = 'rgba(191,219,254,0.25)'; ctx.lineWidth = 1;
  for (let k = 0; k <= N; k++) { ctx.beginPath(); ctx.moveTo(x0 + k * c, y0); ctx.lineTo(x0 + k * c, y0 + N * c); ctx.moveTo(x0, y0 + k * c); ctx.lineTo(x0 + N * c, y0 + k * c); ctx.stroke(); }
}
