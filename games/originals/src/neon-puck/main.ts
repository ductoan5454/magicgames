import { Game, createI18n, drawButton, hit, roundRect, text, type Scene } from '@magic-games/game-engine';
import { B, CORNER, GOAL, L, MAL, MID, PUCK, R, T, WIN, newMatch, step, type State } from './logic';

const W = 600, H = 1000;
const t = createI18n({
  en: { replay: 'Play again', title: 'Neon Puck', sub: 'Air hockey: first to 7 wins', drag: 'Drag your mallet to hit the puck', you: 'You', cpu: 'CPU', win: 'You win!', lose: 'CPU wins', menu: 'Menu', goal: 'GOAL!' },
  vi: { replay: 'Chơi lại', title: 'Neon Puck', sub: 'Khúc côn cầu trên bàn: ai đạt 7 bàn trước thắng', drag: 'Kéo chày để đánh đĩa', you: 'Bạn', cpu: 'Máy', win: 'Bạn thắng!', lose: 'Máy thắng', menu: 'Menu', goal: 'VÀO!' },
});
const LV = ['easy', 'medium', 'hard'] as const;
const LV_COL = ['#10B981', '#3B82F6', '#EF4444'];

new Game({
  id: 'neon-puck', title: 'Neon Puck', width: W, height: H,
  capabilities: { gamepad: false, keyboard: true },
  singleTouch: true,
  createScene(game): Scene {
    let s: State | null = null, endT = 0, flash = 0, flashWho = 0, reported = false;
    const keys = new Set<string>();
    const lvBtns = LV.map((k, i) => ({ x: 120, y: 470 + i * 110, w: 360, h: 84, label: t(k) }));
    const againBtn = { x: 120, y: 560, w: 360, h: 80, label: t('replay') }, menuBtn = { x: 120, y: 660, w: 360, h: 70, label: t('menu') };
    const wins = () => (game.getData<number[]>('wins') ?? [0, 0, 0]);
    const start = (lv: number) => { s = newMatch(lv); endT = 0; reported = false; game.sdk.gameStart(); };
    return {
      onPointer(p) {
        if (!s) { if (p.kind === 'up') lvBtns.forEach((b, i) => { if (hit(b, p.x, p.y)) start(i); }); return; }
        if (s.over) { if (p.kind === 'up' && endT > 0.6) { if (hit(againBtn, p.x, p.y)) start(s.level); else if (hit(menuBtn, p.x, p.y)) s = null; } return; }
        if (p.kind === 'down' || p.kind === 'move') s.target = { x: p.x, y: p.y - 30 };
      },
      onKey(c) { keys.add(c); },
      onKeyUp(c) { keys.delete(c); },
      onAction() { if (!s) start(1); else if (s.over && endT > 0.6) start(s.level); },
      update(dt) {
        dt = Math.min(dt, 0.05);
        flash = Math.max(0, flash - dt);
        if (!s) return;
        const kx = (keys.has('ArrowRight') || keys.has('KeyD') ? 1 : 0) - (keys.has('ArrowLeft') || keys.has('KeyA') ? 1 : 0);
        const ky = (keys.has('ArrowDown') || keys.has('KeyS') ? 1 : 0) - (keys.has('ArrowUp') || keys.has('KeyW') ? 1 : 0);
        if (kx || ky) s.target = { x: Math.max(L, Math.min(R, s.me.x + kx * 60)), y: Math.max(MID, Math.min(B, s.me.y + ky * 60)) };
        step(s, dt);
        for (const e of s.events) {
          if (e === 'hit') game.sound.tone(880, 30, 'square', 0.05);
          else if (e === 'wall') game.sound.tone(300, 25, 'triangle', 0.03);
          else if (e === 'goal') { flash = 1; flashWho = 0; game.sound.chord([523, 659, 784], 260); }
          else if (e === 'lose') { flash = 1; flashWho = 1; game.sound.tone(220, 280, 'sawtooth', 0.06, 110); }
        }
        s.events = [];
        if (s.over) {
          endT += dt;
          if (!reported) {
            reported = true;
            const pts = s.winner === 0 ? 100 * (s.level + 1) + 10 * (s.score[0] - s.score[1]) : s.score[0] * 5;
            if (s.winner === 0) { const w = wins(); w[s.level] = (w[s.level] ?? 0) + 1; game.setData('wins', w); }
            game.recordScore(pts); game.sdk.gameOver(pts);
          }
        }
      },
      render(ctx) {
        ctx.fillStyle = '#060814'; ctx.fillRect(0, 0, W, H);
        // rink
        ctx.fillStyle = '#0B1328'; roundRect(ctx, L, T, R - L, B - T, CORNER); ctx.fill();
        ctx.lineWidth = 4;
        ctx.shadowBlur = 16;
        ctx.strokeStyle = '#22D3EE'; ctx.shadowColor = '#22D3EE'; ctx.stroke();
        ctx.strokeStyle = 'rgba(244,114,182,0.7)'; ctx.shadowColor = '#F472B6';
        ctx.beginPath(); ctx.moveTo(L, MID); ctx.lineTo(R, MID); ctx.stroke();
        ctx.beginPath(); ctx.arc(300, MID, 80, 0, 7); ctx.stroke();
        ctx.beginPath(); ctx.arc(300, T, GOAL + 30, 0, Math.PI); ctx.stroke();
        ctx.beginPath(); ctx.arc(300, B, GOAL + 30, Math.PI, Math.PI * 2); ctx.stroke();
        ctx.lineWidth = 10; ctx.strokeStyle = '#FACC15'; ctx.shadowColor = '#FACC15';
        ctx.beginPath(); ctx.moveTo(300 - GOAL, T); ctx.lineTo(300 + GOAL, T); ctx.moveTo(300 - GOAL, B); ctx.lineTo(300 + GOAL, B); ctx.stroke();
        ctx.shadowBlur = 0;
        if (!s) {
          text(ctx, t('title'), W / 2, 250, 70, '#F8FAFC', 'center', 800);
          text(ctx, t('sub'), W / 2, 310, 20, '#A5F3FC', 'center', 600);
          text(ctx, t('drag'), W / 2, 345, 16, '#94A3B8', 'center', 500);
          const w = wins();
          lvBtns.forEach((b, i) => { drawButton(ctx, b, LV_COL[i]!); if (w[i]) text(ctx, `🏆 ${w[i]}`, b.x + b.w - 16, b.y + b.h - 14, 15, 'rgba(255,255,255,0.85)', 'right', 600); });
          return;
        }
        const mallet = (x: number, y: number, c: string) => {
          ctx.shadowColor = c; ctx.shadowBlur = 20; ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, MAL, 0, 7); ctx.fill(); ctx.shadowBlur = 0;
          ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.arc(x, y, MAL * 0.62, 0, 7); ctx.fill();
          ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, MAL * 0.42, 0, 7); ctx.fill();
        };
        mallet(s.ai.x, s.ai.y, '#F43F5E'); mallet(s.me.x, s.me.y, '#22D3EE');
        ctx.shadowColor = '#F8FAFC'; ctx.shadowBlur = 18; ctx.fillStyle = '#F8FAFC'; ctx.beginPath(); ctx.arc(s.puck.x, s.puck.y, PUCK, 0, 7); ctx.fill(); ctx.shadowBlur = 0;
        ctx.strokeStyle = '#94A3B8'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(s.puck.x, s.puck.y, PUCK * 0.6, 0, 7); ctx.stroke();
        text(ctx, `${t('cpu')} ${s.score[1]}`, W - 20, 36, 24, '#FDA4AF', 'right', 800);
        text(ctx, `${t('you')} ${s.score[0]}`, 20, H - 26, 24, '#A5F3FC', 'left', 800);
        text(ctx, `${t(LV[s.level]!)} · ${WIN}`, 20, 36, 16, '#64748B', 'left', 600);
        if (flash > 0 && !s.over) { ctx.globalAlpha = Math.min(1, flash * 1.5); text(ctx, t('goal'), W / 2, flashWho ? 300 : 700, 64, flashWho ? '#F43F5E' : '#22D3EE', 'center', 900); ctx.globalAlpha = 1; }
        if (s.over && endT > 0.3) {
          ctx.fillStyle = 'rgba(2,6,23,0.75)'; ctx.fillRect(0, 0, W, H);
          text(ctx, s.winner === 0 ? t('win') : t('lose'), W / 2, 380, 52, s.winner === 0 ? '#22D3EE' : '#F43F5E', 'center', 800);
          text(ctx, `${s.score[0]} – ${s.score[1]}`, W / 2, 460, 40, '#F8FAFC', 'center', 800);
          if (endT > 0.6) { drawButton(ctx, againBtn, '#2563EB'); drawButton(ctx, menuBtn, '#334155'); }
        }
      },
    };
  },
});
