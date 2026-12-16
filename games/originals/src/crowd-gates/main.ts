import { Game, createI18n, overlay, roundRect, text, type Scene } from '@magic-games/game-engine';
import { ROAD, good, label, makeRun, sawX, score, step, type Run } from './logic';

const W = 600, H = 860, PY = 650;
const t = createI18n({
  en: { help: 'Drag left and right. Grow your crowd through the gates!', guard: 'Guard {n}', win: 'Fortress taken!', lose: 'Not enough people', next: 'Tap for the next level', retry: 'Tap to try again' },
  vi: { help: 'Kéo sang trái, phải. Đi qua cổng để đám đông đông hơn!', guard: 'Lính gác {n}', win: 'Chiếm được pháo đài!', lose: 'Không đủ người', next: 'Chạm để sang màn tiếp', retry: 'Chạm để chơi lại' },
});

function people(ctx: CanvasRenderingContext2D, cx: number, cy: number, n: number, color: string, phase: number) {
  const shown = Math.min(n, 160);
  for (let i = 0; i < shown; i++) {
    const a = i * 2.39996, rad = 6.5 * Math.sqrt(i), x = cx + Math.cos(a) * rad, y = cy + Math.sin(a) * rad * 0.8;
    const bob = Math.sin(phase * 14 + i) * 1.5;
    ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y + bob, 5, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.beginPath(); ctx.arc(x - 1.5, y - 1.5 + bob, 1.6, 0, 7); ctx.fill();
  }
  return 6.5 * Math.sqrt(shown) + 6;
}

new Game({
  id: 'crowd-gates', title: 'Crowd Gates', width: W, height: H,
  capabilities: { gamepad: false, keyboard: true },
  createScene(game): Scene {
    let level = game.getData<number>('level') ?? 1;
    let r: Run = makeRun(level, level * 4241 + 7);
    let started = false, endT = 0, target = ROAD / 2, dragFrom: { px: number; tx: number } | null = null, time = 0;
    const keys = new Set<string>();
    let pops: Array<{ s: string; c: string; t: number }> = [];
    const load = () => { r = makeRun(level, level * 4241 + 7); started = false; endT = 0; target = ROAD / 2; pops = []; };

    return {
      onPointer(p) {
        if (r.over) { if (p.kind === 'up' && endT > 0.7) { if (r.won) { level++; game.setData('level', level); } load(); } return; }
        if (p.kind === 'down') { dragFrom = { px: p.x, tx: target }; if (!started) { started = true; game.sdk.gameStart(); } }
        else if ((p.kind === 'move' || p.kind === 'long') && dragFrom) target = dragFrom.tx + (p.x - dragFrom.px) * 1.3;
        else if (p.kind === 'up' || p.kind === 'release') dragFrom = null;
      },
      onKey(c) { keys.add(c); if (!started && !r.over) { started = true; game.sdk.gameStart(); } },
      onKeyUp(c) { keys.delete(c); },
      onAction() { if (r.over && endT > 0.7) { if (r.won) { level++; game.setData('level', level); } load(); } },
      update(dt) {
        time += dt;
        if (keys.has('ArrowLeft') || keys.has('KeyA')) target -= 520 * dt;
        if (keys.has('ArrowRight') || keys.has('KeyD')) target += 520 * dt;
        target = Math.max(0, Math.min(ROAD, target));
        if (started) step(r, Math.min(dt, 0.05), target);
        for (const e of r.events) {
          if (e.kind === 'gate') { pops.push({ s: `${e.delta! >= 0 ? '+' : ''}${e.delta}`, c: e.delta! >= 0 ? '#22C55E' : '#EF4444', t: 0.9 }); game.sound.tone(e.delta! >= 0 ? 700 : 240, 120, 'triangle', 0.07, e.delta! >= 0 ? 1000 : 160); }
          else if (e.kind === 'fight') { pops.push({ s: String(e.delta), c: '#EF4444', t: 0.9 }); game.sound.tone(160, 200, 'sawtooth', 0.06, 90); }
          else if (e.kind === 'saw') { pops.push({ s: String(e.delta), c: '#F97316', t: 0.9 }); game.sound.tone(900, 120, 'square', 0.05, 400); }
          else if (e.kind === 'win') { game.recordScore(score(r)); game.sdk.gameOver(score(r)); game.sound.chord([523, 659, 784, 1047], 500); }
          else if (e.kind === 'lose') { game.sdk.gameOver(0); game.sound.tone(200, 500, 'sawtooth', 0.1, 70); }
        }
        r.events = [];
        pops = pops.filter((p) => (p.t -= dt) > 0);
        if (r.over) endT += dt;
      },
      render(ctx) {
        // Grass, road, scrolling dashes.
        ctx.fillStyle = '#4ADE80'; ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#94A3B8'; ctx.fillRect(20, 0, W - 40, H);
        ctx.fillStyle = '#CBD5E1'; ctx.fillRect(14, 0, 6, H); ctx.fillRect(W - 20, 0, 6, H);
        const off = r.z % 80;
        ctx.fillStyle = 'rgba(255,255,255,0.6)'; for (let y = -80 + off; y < H; y += 80) ctx.fillRect(W / 2 - 3, y, 6, 40);
        const sy = (z: number) => PY - (z - r.z);
        // Fortress.
        const fy = sy(r.length);
        if (fy > -200) {
          ctx.fillStyle = '#78716C'; ctx.fillRect(120, fy - 150, 360, 150);
          for (let i = 0; i < 6; i++) ctx.fillRect(120 + i * 66, fy - 180, 36, 30);
          ctx.fillStyle = '#44403C'; roundRect(ctx, 260, fy - 90, 80, 90, 40); ctx.fill();
          ctx.fillStyle = '#EF4444'; ctx.fillRect(296, fy - 240, 4, 60); ctx.beginPath(); ctx.moveTo(300, fy - 240); ctx.lineTo(340, fy - 226); ctx.lineTo(300, fy - 212); ctx.fill();
          ctx.fillStyle = 'rgba(15,23,42,0.8)'; roundRect(ctx, 220, fy - 140, 160, 40, 12); ctx.fill();
          text(ctx, t('guard', { n: r.guard }), 300, fy - 112, 20, '#FECACA', 'center', 900);
        }
        for (const th of r.things) {
          const y = sy(th.z);
          if (y < -80 || y > H + 80) continue;
          if (th.kind === 'gates') {
            if (th.done) continue;
            for (const [side, op] of [['l', th.left], ['r', th.right]] as const) {
              const x = side === 'l' ? 28 : W / 2 + 6, w = W / 2 - 34, col = good(op) ? '#3B82F6' : '#EF4444';
              ctx.fillStyle = col; ctx.globalAlpha = 0.35; ctx.fillRect(x, y - 26, w, 52); ctx.globalAlpha = 1;
              ctx.fillStyle = col; ctx.fillRect(x, y - 30, 8, 60); ctx.fillRect(x + w - 8, y - 30, 8, 60); ctx.fillRect(x, y - 30, w, 6);
              text(ctx, label(op), x + w / 2, y + 12, 34, '#FFFFFF', 'center', 900);
            }
          } else if (th.kind === 'squad') {
            if (th.done) continue;
            people(ctx, W / 2, y, th.n, '#DC2626', time);
            ctx.fillStyle = 'rgba(127,29,29,0.85)'; roundRect(ctx, W / 2 - 34, y - 70, 68, 30, 10); ctx.fill();
            text(ctx, String(th.n), W / 2, y - 48, 18, '#FFFFFF', 'center', 900);
          } else {
            const x = sawX(th, r.z);
            ctx.save(); ctx.translate(x, y); ctx.rotate(time * 12);
            ctx.fillStyle = '#E5E7EB'; ctx.beginPath();
            for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2, rr = i % 2 ? th.w / 2 : th.w / 2 - 10; ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
            ctx.fill(); ctx.fillStyle = '#6B7280'; ctx.beginPath(); ctx.arc(0, 0, 10, 0, 7); ctx.fill(); ctx.restore();
          }
        }
        // The crowd.
        const rad = people(ctx, r.x, PY, Math.max(1, r.count), '#2563EB', time);
        ctx.fillStyle = 'rgba(30,58,138,0.9)'; roundRect(ctx, r.x - 36, PY - rad - 40, 72, 32, 10); ctx.fill();
        text(ctx, String(r.count), r.x, PY - rad - 16, 20, '#FFFFFF', 'center', 900);
        pops.forEach((p, i) => { ctx.globalAlpha = Math.min(1, p.t * 2); text(ctx, p.s, r.x + 60, PY - rad - 50 - i * 26 - (0.9 - p.t) * 40, 26, p.c, 'center', 900); ctx.globalAlpha = 1; });
        // HUD.
        ctx.fillStyle = 'rgba(15,23,42,0.75)'; roundRect(ctx, 30, 20, W - 60, 46, 14); ctx.fill();
        text(ctx, t('level', { n: level }), 50, 51, 20, '#F8FAFC', 'left', 900);
        ctx.fillStyle = 'rgba(255,255,255,0.2)'; ctx.fillRect(200, 38, 340, 10);
        ctx.fillStyle = '#FACC15'; ctx.fillRect(200, 38, 340 * Math.min(1, r.z / r.length), 10);
        if (!started) { ctx.fillStyle = 'rgba(15,23,42,0.8)'; roundRect(ctx, 50, 380, W - 100, 60, 16); ctx.fill(); text(ctx, t('help'), W / 2, 416, 16, '#F8FAFC', 'center', 700); }
        if (r.over && endT > 0.6) {
          overlay(ctx, W, H, r.won ? t('win') : t('lose'), r.won ? t('scoreN', { score: score(r) }) : `${r.count} / ${r.guard + 1}`);
          text(ctx, r.won ? t('next') : t('retry'), W / 2, H / 2 + 60, 16, '#CBD5E1');
        }
      },
    };
  },
});
