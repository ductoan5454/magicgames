import { Game, createI18n, overlay, roundRect, text, type Scene } from '@magic-games/game-engine';
import { FUEL_MAX, HEAD_Y, R, WB, createCar, ground, meters, score, step, wheelPos, type Car } from './logic';

const W = 800, H = 450;
const t = createI18n({
  en: { dist: '{n} m', coins: 'Coins {n}', fuel: 'Fuel', gas: 'GAS', brake: 'BRAKE', flip: 'Flip! +50', crashed: 'Ouch, head first!', empty: 'Out of fuel', help: 'Right / D: gas, Left / A: brake. In the air they tilt the car.', run: '{m} m · {c} coins · {f} flips' },
  vi: { dist: '{n} m', coins: 'Xu {n}', fuel: 'Xăng', gas: 'GA', brake: 'PHANH', flip: 'Lộn vòng! +50', crashed: 'Úi, cắm đầu rồi!', empty: 'Hết xăng', help: 'Phải / D: ga, Trái / A: phanh. Khi bay, hai nút giúp nghiêng xe.', run: '{m} m · {c} xu · {f} lần lộn' },
});

new Game({
  id: 'wobble-wheels', title: 'Wobble Wheels', width: W, height: H,
  capabilities: { gamepad: true },
  createScene(game): Scene {
    const seedNow = () => (Date.now() & 0x7fffffff) >>> 0;
    let car: Car = createCar(seedNow());
    let mode: 'ready' | 'play' | 'over' = 'ready';
    let acc = 0, camX = car.x - 250, camY = car.y - 260, isBest = false, flipMsg = 0, touchUi = false;
    // The driver's head sits on a spring, which is where the wobble comes from.
    let bob = 0, bobV = 0, lastVx = 0;
    const keys = new Set<string>();
    // Which pedal each finger is on. A finger may slide from one pedal to the other.
    const feet = new Map<number, 'gas' | 'brake'>();
    const hold = { get gas() { return [...feet.values()].includes('gas'); }, get brake() { return [...feet.values()].includes('brake'); } };
    let finalScore = 0;

    const throttle = () => {
      const g = hold.gas || keys.has('ArrowRight') || keys.has('KeyD') || keys.has('ArrowUp') || keys.has('KeyW');
      const b = hold.brake || keys.has('ArrowLeft') || keys.has('KeyA') || keys.has('ArrowDown') || keys.has('KeyS');
      return (g ? 1 : 0) - (b ? 1 : 0);
    };
    const start = () => {
      if (mode === 'over') { car = createCar(seedNow()); camX = car.x - 250; camY = car.y - 260; isBest = false; bob = 0; bobV = 0; }
      mode = 'play'; game.sdk.gameStart();
    };
    const gasBtn = { x: W - 120, y: H - 120, w: 104, h: 104 }, brakeBtn = { x: 16, y: H - 120, w: 104, h: 104 };

    return {
      onKey(code) { keys.add(code); if (mode !== 'play' && (code === 'Space' || code === 'Enter' || code === 'ArrowRight' || code === 'KeyD')) start(); },
      onKeyUp(code) { keys.delete(code); },
      onPointer(p) {
        const id = p.pointerId ?? 0;
        if (p.kind === 'release') { feet.delete(id); return; }
        if (p.pointerType !== 'mouse') touchUi = true;
        if (p.kind === 'down') {
          if (mode !== 'play') { start(); }
        }
        // Left half brakes, right half accelerates (the buttons are just the visible part of each half).
        if (p.kind === 'down' || (p.kind === 'move' && feet.has(id))) feet.set(id, p.x < W / 2 ? 'brake' : 'gas');
      },
      update(dt) {
        if (mode === 'play') {
          acc += Math.min(dt, 0.1);
          const th = throttle();
          while (acc >= 1 / 120) {
            acc -= 1 / 120;
            step(car, th, 1 / 120);
            for (const e of car.events) {
              if (e === 'coin') game.sound.tone(1320, 50, 'square', 0.04);
              else if (e === 'fuel') game.sound.chord([523, 784], 120);
              else if (e === 'flip') { flipMsg = 1.2; game.sound.chord([659, 880, 1047], 160); }
              else if (e === 'crash') game.sound.tone(160, 400, 'sawtooth', 0.12, 50);
              else if (e === 'empty') game.sound.tone(300, 400, 'triangle', 0.08, 120);
            }
            car.events = [];
            if (car.over) break;
          }
          if (car.over) { mode = 'over'; finalScore = score(car); isBest = game.recordScore(finalScore); game.sdk.gameOver(finalScore); }
        }
        // Head wobble: a damped spring pushed by the car's acceleration.
        const ax = (car.vx - lastVx) / Math.max(dt, 1e-3); lastVx = car.vx;
        bobV += (-bob * 140 - bobV * 7 - ax * 0.0025) * dt; bob += bobV * dt; bob = Math.max(-0.9, Math.min(0.9, bob));
        flipMsg = Math.max(0, flipMsg - dt);
        const lead = Math.max(-80, Math.min(160, car.vx * 0.25));
        camX += (car.x - 260 + lead - camX) * Math.min(1, dt * 4);
        camY += (car.y - 250 - camY) * Math.min(1, dt * 3);
      },
      render(ctx) {
        const sky = ctx.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#38BDF8'); sky.addColorStop(1, '#BAE6FD'); ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
        // Far hills (parallax).
        ctx.fillStyle = '#7DD3FC'; ctx.beginPath(); ctx.moveTo(0, H);
        for (let x = 0; x <= W; x += 16) ctx.lineTo(x, 250 + Math.sin((x + camX * 0.2) / 150) * 30 + Math.sin((x + camX * 0.2) / 61) * 10); ctx.lineTo(W, H); ctx.fill();
        ctx.fillStyle = '#4ADE80'; ctx.globalAlpha = 0.45; ctx.beginPath(); ctx.moveTo(0, H);
        for (let x = 0; x <= W; x += 16) ctx.lineTo(x, 300 + Math.sin((x + camX * 0.45) / 120 + 2) * 26); ctx.lineTo(W, H); ctx.fill(); ctx.globalAlpha = 1;

        ctx.save(); ctx.translate(-camX, -camY);
        // Ground.
        ctx.fillStyle = '#92400E'; ctx.beginPath(); ctx.moveTo(camX - 10, camY + H + 10);
        for (let x = camX - 10; x <= camX + W + 10; x += 8) ctx.lineTo(x, ground(car.seed, x)); ctx.lineTo(camX + W + 10, camY + H + 10); ctx.fill();
        ctx.strokeStyle = '#22C55E'; ctx.lineWidth = 10; ctx.lineJoin = 'round'; ctx.beginPath();
        for (let x = camX - 10; x <= camX + W + 10; x += 8) { const y = ground(car.seed, x) + 4; if (x === camX - 10) ctx.moveTo(x, y); else ctx.lineTo(x, y); }
        ctx.stroke();
        // Distance posts every 100 m.
        for (let m = Math.ceil((camX - 150) / 2000) * 2000; m < camX + W; m += 2000) {
          if (m <= 150) continue; const gy = ground(car.seed, m + 150);
          ctx.fillStyle = '#F8FAFC'; ctx.fillRect(m + 148, gy - 60, 4, 60); roundRect(ctx, m + 130, gy - 80, 44, 22, 5); ctx.fill();
          text(ctx, `${m / 20}`, m + 152, gy - 69, 13, '#0F172A', 'center', 800);
        }
        for (const p of car.pickups) {
          if (p.taken || p.x < camX - 40 || p.x > camX + W + 40) continue;
          const gy = ground(car.seed, p.x);
          if (p.kind === 'coin') { ctx.fillStyle = '#FACC15'; ctx.beginPath(); ctx.arc(p.x, gy - 46, 10, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#CA8A04'; ctx.fillRect(p.x - 2, gy - 52, 4, 12); }
          else { ctx.fillStyle = '#DC2626'; roundRect(ctx, p.x - 13, gy - 52, 26, 34, 5); ctx.fill(); ctx.fillStyle = '#FEF2F2'; text(ctx, '⛽', p.x, gy - 34, 16, '#fff'); }
        }
        drawCar(ctx, car, bob);
        ctx.restore();

        // HUD.
        text(ctx, t('dist', { n: meters(car) }), 20, 28, 26, '#0F172A', 'left', 900);
        text(ctx, t('coins', { n: car.coins }), 20, 56, 16, '#854D0E', 'left', 800);
        text(ctx, `${t('best')}: ${game.best}`, W - 20, 28, 16, '#0F172A', 'right', 700);
        const fw = 180, fx = W / 2 - fw / 2;
        ctx.fillStyle = 'rgba(15,23,42,0.35)'; roundRect(ctx, fx, 16, fw, 18, 9); ctx.fill();
        const f = car.fuel / FUEL_MAX;
        ctx.fillStyle = f > 0.3 ? '#22C55E' : f > 0.12 ? '#F59E0B' : '#EF4444'; roundRect(ctx, fx + 2, 18, Math.max(0, (fw - 4) * f), 14, 7); ctx.fill();
        text(ctx, t('fuel'), W / 2, 46, 13, '#0F172A', 'center', 800);
        if (flipMsg > 0) text(ctx, t('flip'), W / 2, 110, 30, '#F97316', 'center', 900);
        if (touchUi && mode === 'play') {
          for (const [b, label, on] of [[brakeBtn, t('brake'), hold.brake], [gasBtn, t('gas'), hold.gas]] as const) {
            ctx.globalAlpha = on ? 0.6 : 0.32; ctx.fillStyle = '#0F172A'; roundRect(ctx, b.x, b.y, b.w, b.h, 22); ctx.fill();
            ctx.globalAlpha = 1; text(ctx, label, b.x + b.w / 2, b.y + b.h / 2, 20, '#F8FAFC', 'center', 900);
          }
        }
        if (mode === 'ready') { overlay(ctx, W, H, 'Wobble Wheels', t('start')); text(ctx, t('help'), W / 2, H / 2 + 60, 15, '#CBD5E1'); }
        if (mode === 'over') {
          overlay(ctx, W, H, car.reason === 'fuel' ? t('empty') : t('crashed'), isBest ? t('newBest', { score: finalScore }) : t('scoreN', { score: finalScore }));
          text(ctx, t('run', { m: meters(car), c: car.coins, f: car.flips }), W / 2, H / 2 + 56, 16, '#CBD5E1');
          text(ctx, t('again'), W / 2, H / 2 + 86, 14, '#94A3B8');
        }
      },
    };
  },
});

function drawCar(ctx: CanvasRenderingContext2D, c: Car, bob: number) {
  for (const i of [0, 1] as const) {
    const w = wheelPos(c, i);
    // Suspension strut.
    ctx.strokeStyle = '#334155'; ctx.lineWidth = 4; ctx.beginPath();
    ctx.moveTo(c.x + Math.cos(c.a) * (i ? WB : -WB), c.y + Math.sin(c.a) * (i ? WB : -WB)); ctx.lineTo(w.x, w.y); ctx.stroke();
    ctx.fillStyle = '#1F2937'; ctx.beginPath(); ctx.arc(w.x, w.y, R, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#CBD5E1'; ctx.beginPath(); ctx.arc(w.x, w.y, R * 0.45, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#64748B'; ctx.lineWidth = 2; ctx.beginPath();
    for (let k = 0; k < 3; k++) { const a = c.spin + (k * Math.PI) / 3; ctx.moveTo(w.x - Math.cos(a) * R * 0.8, w.y - Math.sin(a) * R * 0.8); ctx.lineTo(w.x + Math.cos(a) * R * 0.8, w.y + Math.sin(a) * R * 0.8); }
    ctx.stroke();
  }
  ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(c.a);
  ctx.fillStyle = '#F97316'; roundRect(ctx, -WB - 14, -6, (WB + 14) * 2, 20, 8); ctx.fill();
  ctx.fillStyle = '#FDBA74'; roundRect(ctx, -WB - 10, -4, 22, 8, 3); ctx.fill();
  ctx.fillStyle = '#FDE047'; ctx.fillRect(WB + 8, 0, 6, 6);
  // Driver on a springy neck.
  ctx.save(); ctx.translate(-4, -6); ctx.rotate(bob);
  ctx.strokeStyle = '#475569'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, HEAD_Y + 18); ctx.stroke();
  ctx.fillStyle = '#FCD34D'; ctx.beginPath(); ctx.arc(0, HEAD_Y + 8, 11, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#2563EB'; ctx.beginPath(); ctx.arc(0, HEAD_Y + 5, 12, Math.PI, 0); ctx.fill();
  ctx.fillStyle = '#0F172A'; ctx.fillRect(3, HEAD_Y + 7, 3, 4); ctx.fillRect(-3, HEAD_Y + 7, 3, 4);
  ctx.restore();
  ctx.restore();
}
