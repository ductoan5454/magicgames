import { Game, createI18n, createRng, drawButton, hit, roundRect, text, type Scene } from '@magic-games/game-engine';
import { BOX_SLOTS, COLORS, SR, TRAY, covered, newLevel, screwAt, tapScrew, type State } from './logic';

const W = 600, H = 1000;
const t = createI18n({
  en: { title: 'Bolt Loose', level: 'Level {n}', hint: 'Unscrew bolts into the matching toolbox', blocked: 'Covered!', won: 'Level cleared!', lost: 'The tray is full', next: 'Next level', retry: 'Retry' },
  vi: { title: 'Bolt Loose', level: 'Màn {n}', hint: 'Tháo ốc bỏ vào hộp cùng màu', blocked: 'Bị che rồi!', won: 'Qua màn!', lost: 'Khay chờ đã đầy', next: 'Màn tiếp', retry: 'Chơi lại' },
});

new Game({
  id: 'bolt-loose', title: 'Bolt Loose', width: W, height: H,
  capabilities: { gamepad: false, keyboard: false },
  createScene(game): Scene {
    let level = game.getData<number>('level') ?? 0;
    let s: State = newLevel(level, createRng(level * 7919 + 17)), endT = 0, msg = 0, started = false, shake = { id: -1, t: 0 };
    const falling = new Map<number, { y: number; vy: number; r: number; vr: number }>();
    const nextBtn = { x: 150, y: 560, w: 300, h: 80, label: '' }, retryBtn = { x: 150, y: 560, w: 300, h: 80, label: '' };
    const restartBtn = { x: W - 76, y: 14, w: 60, h: 44, label: '↻' };
    const load = (lv: number, fresh = false) => { level = lv; s = newLevel(lv, createRng(fresh ? Date.now() >>> 0 : lv * 7919 + 17)); falling.clear(); endT = 0; started = false; };
    return {
      onPointer(p) {
        if (p.kind !== 'down') return;
        if (s.won) { if (endT > 0.5 && hit(nextBtn, p.x, p.y)) load(level + 1); return; }
        if (s.lost) { if (endT > 0.5 && hit(retryBtn, p.x, p.y)) load(level, true); return; }
        if (hit(restartBtn, p.x, p.y)) { load(level, true); return; }
        const id = screwAt(s, p.x, p.y);
        if (id < 0) return;
        if (!started) { started = true; game.sdk.gameStart(); }
        if (covered(s, s.screws[id]!)) { shake = { id, t: 0.3 }; msg = 0.8; game.sound.tone(150, 80, 'square', 0.04); return; }
        tapScrew(s, id);
        for (const e of s.events) {
          if (e === 'box') game.sound.tone(700, 60, 'triangle', 0.06, 900);
          else if (e === 'tray') game.sound.tone(420, 60, 'triangle', 0.05);
          else if (e === 'full') game.sound.chord([523, 784], 140);
          else if (e === 'win') { game.sound.chord([523, 659, 784, 1047], 400); game.setData('level', level + 1); game.recordScore(level + 1); game.sdk.gameOver(level + 1); }
          else if (e === 'lose') { game.sound.tone(200, 300, 'sawtooth', 0.06, 90); game.sdk.gameOver(level); }
        }
        s.events = [];
        s.plates.forEach((pl) => { if (pl.gone && !falling.has(pl.id)) falling.set(pl.id, { y: 0, vy: -120, r: 0, vr: (pl.id % 2 ? 1 : -1) * 2 }); });
      },
      update(dt) {
        dt = Math.min(dt, 0.05);
        for (const f of falling.values()) { f.vy += 1800 * dt; f.y += f.vy * dt; f.r += f.vr * dt; }
        if (s.won || s.lost) endT += dt;
        msg = Math.max(0, msg - dt); shake.t = Math.max(0, shake.t - dt);
      },
      render(ctx) {
        const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#1E293B'); g.addColorStop(1, '#0F172A');
        ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
        text(ctx, t('level', { n: level + 1 }), 24, 38, 26, '#F8FAFC', 'left', 800);
        drawButton(ctx, restartBtn, '#334155');
        // toolboxes
        s.boxes.forEach((b, i) => {
          const x = 50 + i * 270, y = 76;
          if (!b) { roundRect(ctx, x, y, 230, 96, 16); ctx.fillStyle = 'rgba(148,163,184,0.12)'; ctx.fill(); return; }
          roundRect(ctx, x, y, 230, 96, 16); ctx.fillStyle = COLORS[b.color]!; ctx.fill();
          ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.fillRect(x, y + 70, 230, 26);
          for (let k = 0; k < BOX_SLOTS; k++) { const cx = x + 45 + k * 70, cy = y + 42; hole(ctx, cx, cy); if (k < b.filled) screw(ctx, cx, cy, b.color); }
        });
        if (s.queue.length) text(ctx, `+${s.queue.length}`, W / 2, 128, 18, '#94A3B8', 'center', 700);
        // tray
        roundRect(ctx, 70, 200, 460, 84, 20); ctx.fillStyle = '#0B1220'; ctx.fill();
        for (let k = 0; k < TRAY; k++) { const cx = 116 + k * 92, cy = 242; hole(ctx, cx, cy); const id = s.tray[k]; if (id !== undefined) screw(ctx, cx, cy, s.screws[id]!.color); }
        if (s.tray.length >= TRAY - 1 && !s.lost) { roundRect(ctx, 70, 200, 460, 84, 20); ctx.strokeStyle = '#EF4444'; ctx.lineWidth = 3; ctx.stroke(); }
        // board
        roundRect(ctx, 20, 316, 560, 628, 22); ctx.fillStyle = '#334155'; ctx.fill();
        for (const p of s.plates) {
          const f = falling.get(p.id);
          ctx.save();
          if (f) { if (f.y > H) { ctx.restore(); continue; } ctx.translate(p.x + p.w / 2, p.y + p.h / 2 + f.y); ctx.rotate(f.r); ctx.translate(-(p.x + p.w / 2), -(p.y + p.h / 2)); }
          roundRect(ctx, p.x, p.y, p.w, p.h, 16);
          ctx.fillStyle = `hsla(${p.hue},55%,62%,0.88)`; ctx.fill();
          ctx.strokeStyle = `hsl(${p.hue},45%,38%)`; ctx.lineWidth = 3; ctx.stroke();
          for (const sc of s.screws) {
            if (sc.plate !== p.id) continue;
            hole(ctx, sc.x, sc.y);
            if (!sc.out) { const dx = shake.id === sc.id && shake.t > 0 ? Math.sin(shake.t * 60) * 4 : 0; screw(ctx, sc.x + dx, sc.y, sc.color); }
          }
          ctx.restore();
        }
        if (!started && !s.won) text(ctx, t('hint'), W / 2, 975, 18, '#CBD5E1', 'center', 600);
        if (msg > 0) { ctx.globalAlpha = Math.min(1, msg * 2); text(ctx, t('blocked'), W / 2, 975, 20, '#FCA5A5', 'center', 800); ctx.globalAlpha = 1; }
        if ((s.won || s.lost) && endT > 0.3) {
          ctx.fillStyle = 'rgba(2,6,23,0.72)'; ctx.fillRect(0, 0, W, H);
          text(ctx, s.won ? t('won') : t('lost'), W / 2, 440, 46, s.won ? '#86EFAC' : '#FCA5A5', 'center', 800);
          text(ctx, t('level', { n: level + 1 }), W / 2, 495, 22, '#E2E8F0', 'center', 600);
          if (endT > 0.5) { if (s.won) drawButton(ctx, { ...nextBtn, label: t('next') }, '#16A34A'); else drawButton(ctx, { ...retryBtn, label: t('retry') }, '#2563EB'); }
        }
      },
    };
  },
});

function hole(ctx: CanvasRenderingContext2D, x: number, y: number) {
  ctx.fillStyle = 'rgba(15,23,42,0.75)'; ctx.beginPath(); ctx.arc(x, y, SR + 3, 0, 7); ctx.fill();
}
function screw(ctx: CanvasRenderingContext2D, x: number, y: number, c: number) {
  ctx.fillStyle = COLORS[c]!; ctx.beginPath(); ctx.arc(x, y, SR, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, SR - 2, Math.PI * 1.1, Math.PI * 1.6); ctx.stroke();
  ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = 4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x - 7, y); ctx.lineTo(x + 7, y); ctx.moveTo(x, y - 7); ctx.lineTo(x, y + 7); ctx.stroke(); ctx.lineCap = 'butt';
}
