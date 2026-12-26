import { Game, createI18n, drawButton, hit, roundRect, text, type Scene } from '@magic-games/game-engine';
import { cleared, freeCars, generate, horizontal, stars, tap, type Car, type Dir, type Lot } from './logic';

const W = 600, H = 800, BOARD = 540, BX = 30, BY = 170;
const COLORS = ['#EF4444', '#F59E0B', '#10B981', '#3B82F6', '#8B5CF6', '#EC4899', '#14B8A6', '#F97316'];
const t = createI18n({
  en: { help: 'Tap a car to drive it out. Cars only go the way their arrow points!', honk: 'Blocked!', next: 'Next level', mistakes: 'Bumps {n}', restart: 'Restart', cleared: 'Lot cleared!' },
  vi: { help: 'Chạm vào xe để lái ra. Xe chỉ chạy theo hướng mũi tên!', honk: 'Bị chặn!', next: 'Màn tiếp', mistakes: 'Va chạm {n}', restart: 'Chơi lại', cleared: 'Bãi xe trống!' },
});

interface Anim { car: Car; t: number }

new Game({
  id: 'traffic-out', title: 'Traffic Out', width: W, height: H,
  capabilities: { gamepad: false },
  createScene(game): Scene {
    let level = Math.max(1, game.getData<number>('level') ?? 1);
    let lot: Lot = generate(level);
    let leaving: Anim[] = [];
    let shake: { car: Car; t: number } | null = null;
    let hintCar: Car | null = null, hintT = 0, done = false, started = false, total = game.getData<number>('stars') ?? 0;
    const cell = () => BOARD / lot.size;
    const restartBtn = { x: 30, y: 734, w: 160, h: 52, label: t('restart') };
    const hintBtn = { x: 220, y: 734, w: 160, h: 52, label: t('hint') };
    const nextBtn = { x: 200, y: 480, w: 200, h: 60, label: t('next') };

    const load = (n: number) => { level = n; lot = generate(level); leaving = []; shake = null; hintCar = null; done = false; game.setData('level', level); };
    return {
      onPointer(p) {
        if (p.kind !== 'up') return;
        if (done) { if (hit(nextBtn, p.x, p.y)) load(level + 1); return; }
        if (hit(restartBtn, p.x, p.y)) { load(level); return; }
        if (hit(hintBtn, p.x, p.y)) { hintCar = freeCars(lot)[0] ?? null; hintT = 1.6; return; }
        const s = cell(), gx = Math.floor((p.x - BX) / s), gy = Math.floor((p.y - BY) / s);
        if (gx < 0 || gy < 0 || gx >= lot.size || gy >= lot.size) return;
        if (!started) { started = true; game.sdk.gameStart(); }
        const r = tap(lot, gx, gy);
        if (r.kind === 'exit') { leaving.push({ car: r.car, t: 0 }); game.sound.tone(520, 120, 'triangle', 0.07, 900); if (hintCar === r.car) hintCar = null; }
        else if (r.kind === 'blocked') { shake = { car: r.car, t: 0.35 }; game.sound.tone(330, 90, 'square', 0.08); game.sound.tone(262, 90, 'square', 0.08); }
        if (cleared(lot)) {
          done = true; const st = stars(lot); total += st; game.setData('stars', total);
          game.recordScore(level * 10 + total); game.sdk.gameOver(level * 10 + total);
          game.sound.chord([523, 659, 784, 1047], 200);
        }
      },
      onKey(code) { if (done && (code === 'Space' || code === 'Enter')) load(level + 1); if (code === 'KeyR') load(level); },
      update(dt) {
        for (const a of leaving) a.t += dt;
        leaving = leaving.filter((a) => a.t < 0.6);
        if (shake && (shake.t -= dt) <= 0) shake = null;
        hintT = Math.max(0, hintT - dt);
      },
      render(ctx) {
        ctx.fillStyle = '#1E293B'; ctx.fillRect(0, 0, W, H);
        text(ctx, t('level', { n: level }), 30, 44, 30, '#F8FAFC', 'left', 900);
        text(ctx, `★ ${total}`, W - 30, 44, 24, '#FACC15', 'right', 900);
        text(ctx, t('mistakes', { n: lot.mistakes }), 30, 84, 16, lot.mistakes ? '#FCA5A5' : '#94A3B8', 'left', 700);
        text(ctx, t('help'), W / 2, 130, 15, '#CBD5E1', 'center', 600);
        // Asphalt with lane markings.
        ctx.fillStyle = '#334155'; roundRect(ctx, BX - 10, BY - 10, BOARD + 20, BOARD + 20, 18); ctx.fill();
        const s = cell();
        ctx.strokeStyle = 'rgba(248,250,252,0.08)'; ctx.lineWidth = 2;
        for (let i = 1; i < lot.size; i++) { ctx.beginPath(); ctx.moveTo(BX + i * s, BY); ctx.lineTo(BX + i * s, BY + BOARD); ctx.moveTo(BX, BY + i * s); ctx.lineTo(BX + BOARD, BY + i * s); ctx.stroke(); }
        ctx.save(); ctx.beginPath(); ctx.rect(BX - 10, BY - 10, BOARD + 20, BOARD + 20); ctx.clip();
        for (const c of lot.cars) if (!c.gone) {
          let ox = 0, oy = 0;
          if (shake && shake.car === c) { const k = Math.sin(shake.t * 60) * 5; if (horizontal(c.dir)) ox = k; else oy = k; }
          drawCar(ctx, c, s, ox, oy, hintT > 0 && hintCar === c ? hintT : 0);
        }
        for (const a of leaving) {
          const d = a.t * a.t * 3000, v: Record<Dir, [number, number]> = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
          ctx.globalAlpha = Math.max(0, 1 - a.t * 1.6); drawCar(ctx, a.car, s, v[a.car.dir][0] * d, v[a.car.dir][1] * d, 0); ctx.globalAlpha = 1;
        }
        ctx.restore();
        drawButton(ctx, restartBtn, '#475569');
        drawButton(ctx, hintBtn, '#0EA5E9');
        if (done) {
          ctx.fillStyle = 'rgba(15,23,42,0.82)'; ctx.fillRect(0, 0, W, H);
          text(ctx, t('cleared'), W / 2, 330, 40, '#F8FAFC', 'center', 900);
          const st = stars(lot);
          text(ctx, '★'.repeat(st) + '☆'.repeat(3 - st), W / 2, 410, 56, '#FACC15', 'center', 900);
          drawButton(ctx, nextBtn, '#22C55E');
        }
      },
    };
  },
});

function drawCar(ctx: CanvasRenderingContext2D, c: Car, s: number, ox: number, oy: number, glow: number) {
  const hz = horizontal(c.dir);
  const x = BX + c.x * s + ox + 5, y = BY + c.y * s + oy + 5;
  const w = (hz ? c.len : 1) * s - 10, h = (hz ? 1 : c.len) * s - 10;
  if (glow > 0) { ctx.strokeStyle = `rgba(250,204,21,${0.5 + 0.5 * Math.sin(glow * 12)})`; ctx.lineWidth = 5; roundRect(ctx, x - 4, y - 4, w + 8, h + 8, 14); ctx.stroke(); }
  ctx.fillStyle = 'rgba(0,0,0,0.3)'; roundRect(ctx, x + 3, y + 5, w, h, 12); ctx.fill();
  ctx.fillStyle = COLORS[c.color]!; roundRect(ctx, x, y, w, h, 12); ctx.fill();
  // Windshield on the front end.
  ctx.fillStyle = 'rgba(224,242,254,0.85)';
  const ws = s * 0.22;
  if (c.dir === 'right') roundRect(ctx, x + w - ws - 8, y + 6, ws, h - 12, 5);
  else if (c.dir === 'left') roundRect(ctx, x + 8, y + 6, ws, h - 12, 5);
  else if (c.dir === 'down') roundRect(ctx, x + 6, y + h - ws - 8, w - 12, ws, 5);
  else roundRect(ctx, x + 6, y + 8, w - 12, ws, 5);
  ctx.fill();
  // Arrow.
  const cx = x + w / 2, cy = y + h / 2, a = s * 0.2;
  const ang = { right: 0, down: Math.PI / 2, left: Math.PI, up: -Math.PI / 2 }[c.dir];
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(ang);
  ctx.fillStyle = '#F8FAFC'; ctx.beginPath(); ctx.moveTo(a, 0); ctx.lineTo(-a * 0.5, -a * 0.8); ctx.lineTo(-a * 0.5, a * 0.8); ctx.closePath(); ctx.fill();
  ctx.restore();
}
