import { Game, createI18n, drawButton, hit, roundRect, text, type Scene } from '@magic-games/game-engine';
import { ORDER, R, cpuThrow, newMatch, plan, throwAt, type Hit, type State } from './logic';

const W = 600, H = 1000, CX = 300, CY = 440, BR = 230, LEGS = 2;
const t = createI18n({
  en: { replay: 'Play again', title: 'Double Out Darts', sub: '501 down, finish on a double. First to 2 legs.', you: 'You', cpu: 'CPU', aimHelp: 'Hold to aim, drag to adjust, release to throw', suggest: 'Aim: {s}', bust: 'BUST!', legWin: '{p} wins the leg!', matchWin: '{p} wins the match!', tapGo: 'Tap to continue', menu: 'Menu', legs: 'Legs' },
  vi: { replay: 'Chơi lại', title: 'Double Out Darts', sub: 'Trừ từ 501, kết thúc bằng ô đôi. Thắng 2 ván trước.', you: 'Bạn', cpu: 'Máy', aimHelp: 'Giữ để ngắm, kéo để chỉnh, thả tay để phóng', suggest: 'Nên nhắm: {s}', bust: 'QUÁ ĐIỂM!', legWin: '{p} thắng ván!', matchWin: '{p} thắng trận!', tapGo: 'Chạm để tiếp tục', menu: 'Menu', legs: 'Ván' },
});
const LV = ['easy', 'medium', 'hard'] as const, LV_COL = ['#10B981', '#3B82F6', '#EF4444'];

new Game({
  id: 'double-out-darts', title: 'Double Out Darts', width: W, height: H,
  capabilities: { gamepad: false, keyboard: false },
  singleTouch: true,
  createScene(game): Scene {
    let s: State | null = null, aiming = false, ax = 0, ay = -0.6, lx = 0, ly = 0, holdT = 0, time = 0, cpuT = 0, shown: { x: number; y: number; hit: Hit; p: number }[] = [];
    let pop = '', popT = 0, legOver = false, endT = 0, reported = false, starter: 0 | 1 = 0;
    const btns = LV.map((k, i) => ({ x: 120, y: 470 + i * 110, w: 360, h: 84, label: t(k) }));
    const againBtn = { x: 120, y: 560, w: 360, h: 80, label: t('replay') }, menuBtn = { x: 120, y: 660, w: 360, h: 70, label: t('menu') };
    const name = (p: number) => (p === 0 ? t('you') : t('cpu'));
    const matchOver = () => !!s && (s.legs[0] >= LEGS || s.legs[1] >= LEGS);
    const start = (lv: number) => { s = newMatch(lv); starter = 0; shown = []; legOver = false; endT = 0; reported = false; game.sdk.gameStart(); };
    const nextLeg = () => { if (!s) return; const legs = s.legs, lv = s.level; starter = starter === 0 ? 1 : 0; s = newMatch(lv); s.legs = legs; s.turn = starter; shown = []; legOver = false; endT = 0; };
    const sway = (): [number, number] => { const st = holdT < 1 ? 1 - holdT * 0.6 : holdT < 2.6 ? 0.4 : 0.4 + (holdT - 2.6) * 0.6, a = st * 0.16; return [a * (Math.sin(time * 1.4) * 0.7 + Math.sin(time * 3.3) * 0.3), a * (Math.cos(time * 1.9) * 0.7 + Math.sin(time * 2.6) * 0.3)]; };
    const after = (h: Hit, p: number, x: number, y: number) => {
      if (!s) return;
      if (shown.length && shown[shown.length - 1]!.p !== p) shown = [];
      if (shown.length >= 3) shown = [];
      shown.push({ x, y, hit: h, p });
      game.sound.tone(h.score ? 700 : 200, 50, 'square', 0.04);
      if (s.history.length && s.history[s.history.length - 1]!.bust && s.darts.length === 0 && s.history[s.history.length - 1]!.p === p) { pop = t('bust'); popT = 1.2; game.sound.tone(180, 250, 'sawtooth', 0.05, 90); }
      else { pop = h.label; popT = 0.8; }
      if (s.winner >= 0) { s.legs[s.winner as 0 | 1]++; legOver = true; game.sound.chord(s.winner === 0 ? [523, 659, 784, 1047] : [330, 262], 420); }
    };
    return {
      onPointer(p) {
        if (!s) { if (p.kind === 'down') btns.forEach((b, i) => { if (hit(b, p.x, p.y)) start(i); }); return; }
        if (legOver) {
          if (p.kind !== 'down' || endT < 0.6) return;
          if (matchOver()) { if (hit(againBtn, p.x, p.y)) start(s.level); else if (hit(menuBtn, p.x, p.y)) s = null; }
          else nextLeg();
          return;
        }
        if (s.turn !== 0) return;
        if (p.kind === 'down') { aiming = true; holdT = 0; lx = p.x; ly = p.y; }
        else if (p.kind === 'move' && aiming) { ax = Math.max(-1.2, Math.min(1.2, ax + (p.x - lx) / BR * 0.6)); ay = Math.max(-1.2, Math.min(1.2, ay + (p.y - ly) / BR * 0.6)); lx = p.x; ly = p.y; }
        else if ((p.kind === 'up' || p.kind === 'release') && aiming) {
          aiming = false;
          if (p.lost) return;
          const [sx, sy] = sway(), k = holdT < 0.25 ? 2.5 : 1, x = ax + sx * k, y = ay + sy * k;
          after(throwAt(s, x, y), 0, x, y);
        }
      },
      update(dt) {
        time += dt; popT = Math.max(0, popT - dt);
        if (aiming) holdT += dt;
        if (!s) return;
        if (legOver) {
          endT += dt;
          if (matchOver() && !reported) { reported = true; const pts = s.legs[0] >= LEGS ? 100 * (s.level + 1) + 20 * (LEGS - s.legs[1]) : s.legs[0] * 20; game.recordScore(pts); game.sdk.gameOver(pts); }
          return;
        }
        if (s.turn === 1) { cpuT += dt; if (cpuT > 0.75) { cpuT = 0; const h = cpuThrow(s, Math.random); after(h, 1, s.last.x, s.last.y); } }
        else cpuT = 0;
      },
      render(ctx) {
        ctx.fillStyle = '#1C1917'; ctx.fillRect(0, 0, W, H);
        const g = ctx.createRadialGradient(CX, CY, 50, CX, CY, 520); g.addColorStop(0, '#44403C'); g.addColorStop(1, '#1C1917'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
        if (!s) {
          text(ctx, t('title'), W / 2, 220, 50, '#FDE68A', 'center', 800);
          text(ctx, t('sub'), W / 2, 275, 18, '#E7E5E4', 'center', 600);
          board(ctx, W / 2, 360, 60);
          btns.forEach((b, i) => drawButton(ctx, b, LV_COL[i]!));
          return;
        }
        // scoreboard
        for (const p of [0, 1] as const) {
          const x = 20 + p * 290; roundRect(ctx, x, 20, 270, 100, 16); ctx.fillStyle = s.turn === p && !legOver ? '#FEF3C7' : 'rgba(255,255,255,0.12)'; ctx.fill();
          const c = s.turn === p && !legOver ? '#1C1917' : '#F5F5F4';
          text(ctx, name(p), x + 18, 50, 18, c, 'left', 700);
          text(ctx, String(s.rem[p]), x + 18, 100, 42, c, 'left', 900);
          text(ctx, `${t('legs')} ${s.legs[p]}`, x + 252, 50, 16, c, 'right', 700);
        }
        board(ctx, CX, CY, BR);
        for (const d of shown) dart(ctx, CX + d.x * BR, CY + d.y * BR, d.p);
        // aim
        if (s.turn === 0 && !legOver) {
          const [sx, sy] = aiming ? sway() : [0, 0], x = CX + (ax + sx) * BR, y = CY + (ay + sy) * BR;
          ctx.strokeStyle = aiming ? '#22D3EE' : 'rgba(34,211,238,0.6)'; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.arc(x, y, 12, 0, 7); ctx.moveTo(x - 22, y); ctx.lineTo(x - 6, y); ctx.moveTo(x + 6, y); ctx.lineTo(x + 22, y); ctx.moveTo(x, y - 22); ctx.lineTo(x, y - 6); ctx.moveTo(x, y + 6); ctx.lineTo(x, y + 22); ctx.stroke();
          const [v, m] = plan(s.rem[0]);
          text(ctx, t('suggest', { s: v === 25 ? 'BULL' : (m === 3 ? 'T' : m === 2 ? 'D' : '') + v }), W / 2, 760, 20, '#FDE68A', 'center', 700);
          text(ctx, t('aimHelp'), W / 2, 790, 16, '#D6D3D1', 'center', 600);
        }
        // current turn darts
        const cur = shown.filter((d) => d.p === (legOver ? s!.winner : shown.length ? shown[shown.length - 1]!.p : 0));
        for (let i = 0; i < 3; i++) {
          const x = 120 + i * 130; roundRect(ctx, x, 830, 110, 60, 12); ctx.fillStyle = 'rgba(255,255,255,0.1)'; ctx.fill();
          if (cur[i]) text(ctx, cur[i]!.hit.label, x + 55, 868, 24, '#F5F5F4', 'center', 800);
        }
        if (popT > 0) { ctx.globalAlpha = Math.min(1, popT * 2); text(ctx, pop, W / 2, 156, 34, pop === t('bust') ? '#F87171' : '#FDE68A', 'center', 900); ctx.globalAlpha = 1; }
        if (legOver && endT > 0.4) {
          ctx.fillStyle = 'rgba(12,10,9,0.75)'; ctx.fillRect(0, 0, W, H);
          const mo = matchOver(), w = s.winner;
          text(ctx, mo ? t('matchWin', { p: name(w) }) : t('legWin', { p: name(w) }), W / 2, 420, 38, w === 0 ? '#86EFAC' : '#FCA5A5', 'center', 800);
          text(ctx, `${s.legs[0]} – ${s.legs[1]}`, W / 2, 485, 32, '#F5F5F4', 'center', 800);
          if (endT > 0.6) { if (mo) { drawButton(ctx, againBtn, '#2563EB'); drawButton(ctx, menuBtn, '#44403C'); } else text(ctx, t('tapGo'), W / 2, 560, 20, '#E7E5E4', 'center', 700); }
        }
      },
    };
  },
});

function board(ctx: CanvasRenderingContext2D, cx: number, cy: number, br: number) {
  ctx.fillStyle = '#0C0A09'; ctx.beginPath(); ctx.arc(cx, cy, br * 1.18, 0, 7); ctx.fill();
  const ring = (r0: number, r1: number, colA: string, colB: string) => {
    for (let k = 0; k < 20; k++) {
      const a0 = (k * 18 - 9 - 90) * Math.PI / 180, a1 = a0 + Math.PI / 10;
      ctx.fillStyle = k % 2 ? colB : colA; ctx.beginPath(); ctx.arc(cx, cy, r1 * br, a0, a1); ctx.arc(cx, cy, r0 * br, a1, a0, true); ctx.closePath(); ctx.fill();
    }
  };
  ring(R.outer, R.tIn, '#1C1917', '#F5F0E1'); ring(R.tIn, R.tOut, '#DC2626', '#16A34A'); ring(R.tOut, R.dIn, '#1C1917', '#F5F0E1'); ring(R.dIn, R.dOut, '#DC2626', '#16A34A');
  ctx.fillStyle = '#16A34A'; ctx.beginPath(); ctx.arc(cx, cy, R.outer * br, 0, 7); ctx.fill();
  ctx.fillStyle = '#DC2626'; ctx.beginPath(); ctx.arc(cx, cy, R.bull * br, 0, 7); ctx.fill();
  if (br > 100) ORDER.forEach((v, k) => { const a = (k * 18 - 90) * Math.PI / 180; text(ctx, String(v), cx + Math.cos(a) * br * 1.09, cy + Math.sin(a) * br * 1.09 + 7, 20, '#F5F5F4', 'center', 800); });
}
function dart(ctx: CanvasRenderingContext2D, x: number, y: number, p: number) {
  ctx.strokeStyle = '#A8A29E'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 14, y + 26); ctx.stroke();
  ctx.fillStyle = p === 0 ? '#22D3EE' : '#F97316'; ctx.beginPath(); ctx.moveTo(x + 12, y + 22); ctx.lineTo(x + 24, y + 30); ctx.lineTo(x + 16, y + 38); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#FAFAF9'; ctx.beginPath(); ctx.arc(x, y, 3, 0, 7); ctx.fill();
}
