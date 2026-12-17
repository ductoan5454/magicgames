import { Game, createI18n, drawButton, hit, roundRect, text, type Scene } from '@magic-games/game-engine';
import { LAPS, TRACKS, newRace, place, step, type Car, type Race } from './logic';

const W = 600, H = 1000;
const t = createI18n({
  en: { lap: 'Lap {n}/{m}', pos: '{n}/4', go: 'GO!', harbor: 'Harbor Loop', canyon: 'Canyon Run', skyline: 'Skyline Circuit', pick: 'Pick a circuit', hold: 'Hold the left or right side to steer', place1: '1st place!', placeN: 'You finished {n}th', bestT: 'Best {t}', time: 'Time {t}', finalLap: 'Final lap!', menu: 'Circuits', retry: 'Race again' },
  vi: { lap: 'Vòng {n}/{m}', pos: '{n}/4', go: 'ĐUA!', harbor: 'Vòng cảng biển', canyon: 'Đường hẻm núi', skyline: 'Đường đua thành phố', pick: 'Chọn đường đua', hold: 'Giữ bên trái hoặc phải màn hình để lái', place1: 'Hạng nhất!', placeN: 'Bạn về hạng {n}', bestT: 'Tốt nhất {t}', time: 'Thời gian {t}', finalLap: 'Vòng cuối!', menu: 'Đường đua', retry: 'Đua lại' },
});
const fmt = (s: number) => `${Math.floor(s / 60)}:${(s % 60).toFixed(2).padStart(5, '0')}`;
const SKILL = [0.6, 0.75, 0.9];

new Game({
  id: 'neon-rally', title: 'Neon Rally', width: W, height: H,
  capabilities: { gamepad: false, keyboard: true },
  createScene(game): Scene {
    let r: Race | null = null, track = 0, steer = 0, keys = 0, held = new Map<number, number>(), banner: { s: string; t: number } | null = null, done = false, started = false, lastLap = 0;
    const trackBtns = TRACKS.map((d, i) => ({ x: 110, y: 330 + i * 120, w: 380, h: 88, label: t(d.name) }));
    const retryBtn = { x: 150, y: 560, w: 300, h: 70, label: t('retry') };
    const menuBtn = { x: 150, y: 650, w: 300, h: 62, label: t('menu') };
    const bestOf = (i: number) => game.getData<number>(`best_${i}`) ?? 0;

    const start = (i: number) => { track = i; r = newRace(i, SKILL[i]!); done = false; banner = { s: t('hold'), t: 3 }; lastLap = 0; if (!started) { started = true; game.sdk.gameStart(); } };

    return {
      onPointer(p) {
        if (!r) { if (p.kind === 'up') trackBtns.forEach((b, i) => { if (hit(b, p.x, p.y)) start(i); }); return; }
        if (done) {
          if (p.kind === 'up') { if (hit(retryBtn, p.x, p.y)) start(track); else if (hit(menuBtn, p.x, p.y)) r = null; }
          return;
        }
        // Each pointer contributes -1 (left half) or +1 (right half) while held.
        const id = (p as { pointerId?: number }).pointerId ?? 0;
        if (p.kind === 'down' || p.kind === 'move') { if (p.kind === 'down' || held.has(id)) held.set(id, p.x < W / 2 ? -1 : 1); }
        if (p.kind === 'release') held.delete(id);
      },
      onKey(k) { if (k === 'ArrowLeft' || k === 'KeyA') keys = -1; else if (k === 'ArrowRight' || k === 'KeyD') keys = 1; },
      onKeyUp(k) { if ((k === 'ArrowLeft' || k === 'KeyA') && keys < 0) keys = 0; if ((k === 'ArrowRight' || k === 'KeyD') && keys > 0) keys = 0; },
      update(dt) {
        if (banner && (banner.t -= dt) <= 0) banner = null;
        if (!r) return;
        let s = keys; for (const v of held.values()) s += v;
        const want = Math.max(-1, Math.min(1, s));
        steer += (want - steer) * Math.min(1, dt * 12);
        const before = r.countdown;
        const h = Math.min(dt, 0.05) / 2;
        step(r, h, steer); step(r, h, steer);
        if (before > 0 && Math.ceil(before) !== Math.ceil(r.countdown) && r.countdown > 0) game.sound.tone(440, 120, 'square', 0.06);
        for (const e of r.events) {
          if (e === 'go') { game.sound.tone(880, 260, 'square', 0.08); banner = { s: t('go'), t: 0.8 }; }
          else if (e === 'lap') { const me = r.cars[0]!; if (me.laps !== lastLap) { lastLap = me.laps; game.sound.chord([659, 880], 120); if (me.laps === LAPS - 1) banner = { s: t('finalLap'), t: 1.5 }; } }
          else if (e === 'wall') game.sound.tone(120, 80, 'sawtooth', 0.05);
          else if (e === 'bump') game.sound.tone(200, 50, 'square', 0.04);
          else if (e === 'finish') game.sound.chord(place(r) === 1 ? [523, 659, 784, 1047] : [523, 659], 260);
        }
        r.events = [];
        if (r.over && !done) {
          done = true;
          const me = r.cars[0]!, pl = place(r);
          if (me.finished) {
            const b = bestOf(track); if (!b || me.finished < b) game.setData(`best_${track}`, me.finished);
            const sc = Math.round((5 - pl) * 1000 + Math.max(0, 3000 - me.finished * 20) + track * 500);
            game.recordScore(sc); game.sdk.gameOver(sc);
          } else game.sdk.gameOver(0);
        }
      },
      render(ctx) {
        ctx.fillStyle = '#0B1020'; ctx.fillRect(0, 0, W, H);
        if (!r) {
          drawMenuBg(ctx);
          text(ctx, 'Neon Rally', W / 2, 220, 56, '#F8FAFC', 'center', 800);
          text(ctx, t('pick'), W / 2, 280, 22, '#CBD5E1', 'center', 600);
          trackBtns.forEach((b, i) => { drawButton(ctx, b, ['#DB2777', '#EA580C', '#4F46E5'][i]); const bt = bestOf(i); if (bt) text(ctx, t('bestT', { t: fmt(bt) }), W / 2, b.y + b.h + 20, 15, '#94A3B8', 'center', 600); });
          return;
        }
        const me = r.cars[0]!;
        ctx.save();
        ctx.translate(W / 2, H * 0.66); ctx.rotate(-me.h - Math.PI / 2); ctx.translate(-me.x, -me.y);
        // Ground grid
        ctx.strokeStyle = 'rgba(99,102,241,0.15)'; ctx.lineWidth = 2;
        const gx0 = Math.floor((me.x - 900) / 120) * 120, gy0 = Math.floor((me.y - 900) / 120) * 120;
        for (let x = gx0; x < me.x + 900; x += 120) { ctx.beginPath(); ctx.moveTo(x, me.y - 900); ctx.lineTo(x, me.y + 900); ctx.stroke(); }
        for (let y = gy0; y < me.y + 900; y += 120) { ctx.beginPath(); ctx.moveTo(me.x - 900, y); ctx.lineTo(me.x + 900, y); ctx.stroke(); }
        // Road
        const path = () => { ctx.beginPath(); r!.tr.pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y))); ctx.closePath(); };
        ctx.lineJoin = 'round';
        path(); ctx.strokeStyle = '#1E1B4B'; ctx.lineWidth = r.tr.width + 180; ctx.stroke();
        path(); ctx.strokeStyle = '#EC4899'; ctx.lineWidth = r.tr.width + 18; ctx.stroke();
        path(); ctx.setLineDash([30, 30]); ctx.strokeStyle = '#F8FAFC'; ctx.lineWidth = r.tr.width + 18; ctx.stroke(); ctx.setLineDash([]);
        path(); ctx.strokeStyle = '#1F2937'; ctx.lineWidth = r.tr.width; ctx.stroke();
        path(); ctx.setLineDash([24, 28]); ctx.strokeStyle = 'rgba(250,204,21,0.6)'; ctx.lineWidth = 4; ctx.stroke(); ctx.setLineDash([]);
        // Start line
        const a = r.tr.pts[0]!, b = r.tr.pts[1]!, hd = Math.atan2(b.y - a.y, b.x - a.x);
        ctx.save(); ctx.translate(a.x, a.y); ctx.rotate(hd);
        for (let i = 0; i < 10; i++) for (let j = 0; j < 2; j++) { ctx.fillStyle = (i + j) % 2 ? '#0F172A' : '#F8FAFC'; ctx.fillRect(j * 12 - 12, -r.tr.width / 2 + i * r.tr.width / 10, 12, r.tr.width / 10); }
        ctx.restore();
        for (const c of r.cars) drawCar(ctx, c);
        ctx.restore();
        // HUD
        ctx.fillStyle = 'rgba(2,6,23,0.7)'; roundRect(ctx, 12, 12, 330, 100, 14); ctx.fill();
        text(ctx, t('lap', { n: Math.min(LAPS, me.laps + 1), m: LAPS }), 30, 50, 24, '#F8FAFC', 'left', 800);
        text(ctx, fmt(r.time), 30, 92, 22, '#CBD5E1', 'left', 700);
        text(ctx, t('pos', { n: place(r) }), 320, 80, 46, place(r) === 1 ? '#FDE68A' : '#F8FAFC', 'right', 800);
        drawMinimap(ctx, r, W - 170, 12, 158);
        if (r.countdown > 0) text(ctx, String(Math.ceil(r.countdown)), W / 2, 420, 110, '#FDE68A', 'center', 800);
        if (banner) text(ctx, banner.s, W / 2, 170, banner.s.length > 12 ? 20 : 48, '#FDE68A', 'center', 800);
        // Steering hints
        if (!done) {
          ctx.globalAlpha = 0.35; ctx.fillStyle = '#F8FAFC';
          for (const [x, d] of [[60, -1], [W - 60, 1]] as const) { ctx.beginPath(); ctx.moveTo(x + d * 18, H - 80); ctx.lineTo(x - d * 14, H - 104); ctx.lineTo(x - d * 14, H - 56); ctx.closePath(); ctx.fill(); }
          ctx.globalAlpha = 1;
        }
        if (done) {
          ctx.fillStyle = 'rgba(2,6,23,0.78)'; ctx.fillRect(0, 0, W, H);
          const pl = place(r);
          text(ctx, pl === 1 ? t('place1') : t('placeN', { n: pl }), W / 2, 380, 46, pl === 1 ? '#FDE68A' : '#F8FAFC', 'center', 800);
          if (me.finished) text(ctx, t('time', { t: fmt(me.finished) }) + '   ·   ' + t('bestT', { t: fmt(bestOf(track) || me.finished) }), W / 2, 450, 20, '#CBD5E1', 'center', 600);
          text(ctx, `${t('best')}: ${game.best}`, W / 2, 500, 18, '#94A3B8', 'center', 600);
          drawButton(ctx, retryBtn, '#DB2777'); drawButton(ctx, menuBtn, '#334155');
        }
      },
    };
  },
});

function drawCar(ctx: CanvasRenderingContext2D, c: Car) {
  ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(c.h);
  ctx.shadowColor = c.color; ctx.shadowBlur = 18;
  ctx.fillStyle = c.color; roundRect(ctx, -22, -12, 44, 24, 7); ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#0F172A'; roundRect(ctx, -2, -9, 14, 18, 4); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.fillRect(18, -10, 4, 5); ctx.fillRect(18, 5, 4, 5);
  ctx.fillStyle = '#111827'; ctx.fillRect(-16, -15, 10, 4); ctx.fillRect(-16, 11, 10, 4); ctx.fillRect(8, -15, 10, 4); ctx.fillRect(8, 11, 10, 4);
  if (c.id === 0) { ctx.strokeStyle = '#F8FAFC'; ctx.lineWidth = 2; roundRect(ctx, -24, -14, 48, 28, 8); ctx.stroke(); }
  ctx.restore();
}

function drawMinimap(ctx: CanvasRenderingContext2D, r: Race, x: number, y: number, size: number) {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const p of r.tr.pts) { minX = Math.min(minX, p.x); minY = Math.min(minY, p.y); maxX = Math.max(maxX, p.x); maxY = Math.max(maxY, p.y); }
  const k = (size - 20) / Math.max(maxX - minX, maxY - minY);
  ctx.fillStyle = 'rgba(2,6,23,0.7)'; roundRect(ctx, x, y, size, size, 14); ctx.fill();
  ctx.strokeStyle = '#64748B'; ctx.lineWidth = 3; ctx.beginPath();
  r.tr.pts.forEach((p, i) => { const px = x + 10 + (p.x - minX) * k, py = y + 10 + (p.y - minY) * k; i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); });
  ctx.closePath(); ctx.stroke();
  for (const c of [...r.cars].reverse()) { ctx.fillStyle = c.color; ctx.beginPath(); ctx.arc(x + 10 + (c.x - minX) * k, y + 10 + (c.y - minY) * k, c.id === 0 ? 6 : 4, 0, 7); ctx.fill(); }
}

function drawMenuBg(ctx: CanvasRenderingContext2D) {
  ctx.strokeStyle = 'rgba(99,102,241,0.18)'; ctx.lineWidth = 2;
  for (let x = 0; x < W; x += 60) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
  for (let y = 0; y < H; y += 60) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
}
