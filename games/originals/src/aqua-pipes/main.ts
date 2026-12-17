import { Game, createI18n, createRng, drawButton, hit, roundRect, text, type Scene } from '@magic-games/game-engine';
import { E_, N_, S_, W_, connected, hint, newLevel, par, rotateCell, solved, type State } from './logic';

const W = 600, H = 1000, GX = 20, GY = 220, GS = 560;
const t = createI18n({
  en: { title: 'Aqua Pipes', help: 'Tap pipes to turn them and get water to every garden', level: 'Level {n}', moves: 'Moves {n} · Par {p}', done: 'All gardens watered!', next: 'Next level', hintB: 'Hint', resetB: 'Restart' },
  vi: { title: 'Aqua Pipes', help: 'Chạm để xoay ống, đưa nước tới mọi khu vườn', level: 'Màn {n}', moves: 'Lượt xoay {n} · Chuẩn {p}', done: 'Đã tưới xong mọi khu vườn!', next: 'Màn tiếp', hintB: 'Gợi ý', resetB: 'Chơi lại' },
});

new Game({
  id: 'aqua-pipes', title: 'Aqua Pipes', width: W, height: H,
  capabilities: { gamepad: false, keyboard: false },
  createScene(game): Scene {
    let level = game.getData<number>('level') ?? 0;
    const mk = (lv: number) => newLevel(lv, createRng(lv * 2654435761 % 4294967296 + 11));
    let s: State = mk(level), spin: number[] = Array(s.n * s.n).fill(0), started = false, doneT = 0, reported = false, flow = 0, p0 = par(s);
    const hintBtn = { x: 40, y: 860, w: 160, h: 64, label: t('hintB') }, resetBtn = { x: 220, y: 860, w: 160, h: 64, label: t('resetB') }, nextBtn = { x: 400, y: 860, w: 160, h: 64, label: t('next') };
    const load = (lv: number) => { level = lv; s = mk(lv); spin = Array(s.n * s.n).fill(0); doneT = 0; reported = false; p0 = par(s); };
    return {
      onPointer(p) {
        if (p.kind !== 'down') return;
        const win = solved(s);
        if (win) { if (doneT > 0.6 && hit(nextBtn, p.x, p.y)) load(level + 1); else if (hit(resetBtn, p.x, p.y)) load(level); return; }
        if (hit(hintBtn, p.x, p.y)) { const i = hint(s); if (i >= 0) { spin[i] = 1; game.sound.tone(660, 80, 'sine', 0.05); } return; }
        if (hit(resetBtn, p.x, p.y)) { load(level); return; }
        const cs = GS / s.n, c = Math.floor((p.x - GX) / cs), r = Math.floor((p.y - GY) / cs);
        if (c < 0 || r < 0 || c >= s.n || r >= s.n) return;
        const i = r * s.n + c;
        if (!started) { started = true; game.sdk.gameStart(); }
        if (rotateCell(s, i)) { spin[i] = 1; game.sound.tone(420, 35, 'triangle', 0.04); if (solved(s)) game.sound.chord([523, 659, 784, 1047], 420); }
      },
      update(dt) {
        flow = (flow + dt) % 1;
        for (let i = 0; i < spin.length; i++) spin[i] = Math.max(0, spin[i]! - dt * 8);
        if (solved(s)) {
          doneT += dt;
          if (!reported) { reported = true; game.setData('level', level + 1); const pts = Math.max(10, 100 + level * 20 - Math.max(0, s.moves - p0) * 2); game.recordScore(pts); game.sdk.gameOver(pts); }
        }
      },
      render(ctx) {
        const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#0C4A6E'); g.addColorStop(1, '#082F49');
        ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
        text(ctx, t('title'), 24, 50, 32, '#E0F2FE', 'left', 800);
        text(ctx, t('level', { n: level + 1 }), W - 24, 50, 22, '#7DD3FC', 'right', 800);
        text(ctx, t('help'), W / 2, 110, 17, '#BAE6FD', 'center', 600);
        text(ctx, t('moves', { n: s.moves, p: p0 }), W / 2, 170, 20, '#E0F2FE', 'center', 700);
        roundRect(ctx, GX - 8, GY - 8, GS + 16, GS + 16, 18); ctx.fillStyle = '#365314'; ctx.fill();
        const on = connected(s), cs = GS / s.n, win = solved(s);
        for (let i = 0; i < s.cells.length; i++) {
          const c = i % s.n, r = Math.floor(i / s.n), x = GX + c * cs, y = GY + r * cs, m = s.cells[i]!;
          ctx.fillStyle = (c + r) % 2 ? '#4D7C0F' : '#3F6212'; ctx.fillRect(x, y, cs, cs);
          if (s.locked[i]) { ctx.fillStyle = 'rgba(250,204,21,0.18)'; ctx.fillRect(x, y, cs, cs); }
          ctx.save(); ctx.translate(x + cs / 2, y + cs / 2); ctx.rotate(-spin[i]! * Math.PI / 2);
          const lw = cs * 0.26, half = cs / 2;
          const arms: [number, number][] = []; if (m & N_) arms.push([0, -half]); if (m & E_) arms.push([half, 0]); if (m & S_) arms.push([0, half]); if (m & W_) arms.push([-half, 0]);
          for (const pass of [0, 1]) {
            ctx.strokeStyle = pass === 0 ? '#1F2937' : on[i] ? (win ? '#38BDF8' : '#0EA5E9') : '#94A3B8';
            ctx.lineWidth = pass === 0 ? lw + 6 : lw; ctx.lineCap = 'butt';
            for (const [ax, ay] of arms) { ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(ax, ay); ctx.stroke(); }
            ctx.fillStyle = ctx.strokeStyle; ctx.beginPath(); ctx.arc(0, 0, (pass === 0 ? lw + 6 : lw) / 2, 0, 7); ctx.fill();
          }
          if (on[i]) { // flowing bubbles
            ctx.fillStyle = 'rgba(224,242,254,0.8)';
            for (const [ax, ay] of arms) { const k = flow; ctx.beginPath(); ctx.arc(ax * k, ay * k, lw * 0.14, 0, 7); ctx.fill(); }
          }
          ctx.restore();
          const leaf = armCount(m) === 1;
          if (i === s.src) { roundRect(ctx, x + cs * 0.22, y + cs * 0.22, cs * 0.56, cs * 0.56, cs * 0.12); ctx.fillStyle = '#0369A1'; ctx.fill(); ctx.strokeStyle = '#E0F2FE'; ctx.lineWidth = 3; ctx.stroke(); text(ctx, '💧', x + cs / 2, y + cs / 2 + cs * 0.12, cs * 0.32, '#fff', 'center', 400); }
          else if (leaf) flower(ctx, x + cs / 2, y + cs / 2, cs * 0.2, on[i]!);
        }
        drawButton(ctx, hintBtn, '#CA8A04'); drawButton(ctx, resetBtn, '#334155');
        if (win) {
          if (doneT > 0.3) text(ctx, t('done'), W / 2, 820, 26, '#86EFAC', 'center', 800);
          if (doneT > 0.6) drawButton(ctx, nextBtn, '#16A34A');
        }
      },
    };
  },
});

function armCount(m: number) { let k = 0; for (const b of [N_, E_, S_, W_]) if (m & b) k++; return k; }
function flower(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, wet: boolean) {
  for (let k = 0; k < 5; k++) { const a = k * Math.PI * 2 / 5 - Math.PI / 2; ctx.fillStyle = wet ? '#F472B6' : '#78716C'; ctx.beginPath(); ctx.arc(x + Math.cos(a) * r * 0.7, y + Math.sin(a) * r * 0.7, r * 0.55, 0, 7); ctx.fill(); }
  ctx.fillStyle = wet ? '#FDE047' : '#A8A29E'; ctx.beginPath(); ctx.arc(x, y, r * 0.45, 0, 7); ctx.fill();
}
