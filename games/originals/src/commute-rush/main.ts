import { Game, createI18n, drawButton, hit, overlay, roundRect, text, type Scene } from '@magic-games/game-engine';
import { BAYS, DX, DY, cells, makeLevel, tap, type Level, type Vehicle } from './logic';

const W = 600, H = 860;
const t = createI18n({
  en: { help: 'Tap a vehicle to drive it to a bay. Riders board their color!', waiting: '{n} waiting', full: 'All bays are full!', next: 'Tap for the next level', retry: 'Tap to try again', restart: 'Restart' },
  vi: { help: 'Chạm vào xe để lái ra bến. Khách sẽ lên xe cùng màu!', waiting: '{n} khách chờ', full: 'Bến đã kín chỗ!', next: 'Chạm để sang màn tiếp', retry: 'Chạm để chơi lại', restart: 'Chơi lại' },
});
const COLORS = ['#EF4444', '#3B82F6', '#22C55E', '#F59E0B', '#A855F7', '#EC4899'];
const DARK = ['#991B1B', '#1E3A8A', '#166534', '#92400E', '#581C87', '#9D174D'];

new Game({
  id: 'commute-rush', title: 'Commute Rush', width: W, height: H,
  capabilities: { gamepad: false, keyboard: false },
  createScene(game): Scene {
    let level = game.getData<number>('level') ?? 1;
    let l: Level = makeLevel(level, level * 7777 + 1);
    let started = false, endT = 0;
    let shake: { id: number; t: number } | null = null, flash: { id: number; t: number } | null = null;
    let anims: Array<{ v: Vehicle; t: number; kind: 'leave' | 'depart'; slot: number }> = [];
    const restartBtn = { x: W - 150, y: 20, w: 130, h: 44, label: t('restart') };

    const load = () => { l = makeLevel(level, level * 7777 + 1); endT = 0; anims = []; shake = flash = null; };
    const geo = () => { const cs = Math.min(540 / l.cols, 470 / l.rows); return { cs, ox: (W - cs * l.cols) / 2, oy: 330 + (480 - cs * l.rows) / 2 }; };
    const rectOf = (v: Vehicle) => {
      const { cs, ox, oy } = geo(), c = cells(v), xs = c.map((p) => p[0]), ys = c.map((p) => p[1]);
      return { x: ox + Math.min(...xs) * cs + 5, y: oy + Math.min(...ys) * cs + 5, w: (Math.max(...xs) - Math.min(...xs) + 1) * cs - 10, h: (Math.max(...ys) - Math.min(...ys) + 1) * cs - 10 };
    };

    function drawVehicle(ctx: CanvasRenderingContext2D, v: Vehicle, r: { x: number; y: number; w: number; h: number }, riders = -1) {
      ctx.fillStyle = 'rgba(0,0,0,0.25)'; roundRect(ctx, r.x + 3, r.y + 5, r.w, r.h, 14); ctx.fill();
      ctx.fillStyle = COLORS[v.color]!; roundRect(ctx, r.x, r.y, r.w, r.h, 14); ctx.fill();
      ctx.strokeStyle = DARK[v.color]!; ctx.lineWidth = 3; roundRect(ctx, r.x, r.y, r.w, r.h, 14); ctx.stroke();
      // Windshield at the head end.
      const horiz = v.dir === 1 || v.dir === 3, ws = 14;
      ctx.fillStyle = 'rgba(224,242,254,0.9)';
      if (v.dir === 0) roundRect(ctx, r.x + 8, r.y + 6, r.w - 16, ws, 5);
      else if (v.dir === 2) roundRect(ctx, r.x + 8, r.y + r.h - 6 - ws, r.w - 16, ws, 5);
      else if (v.dir === 1) roundRect(ctx, r.x + r.w - 6 - ws, r.y + 8, ws, r.h - 16, 5);
      else roundRect(ctx, r.x + 6, r.y + 8, ws, r.h - 16, 5);
      ctx.fill();
      // Seats.
      const n = v.cap, cx = r.x + r.w / 2, cy = r.y + r.h / 2;
      const per = Math.ceil(n / 2);
      for (let i = 0; i < n; i++) {
        const along = (Math.floor(i / 2) - (per - 1) / 2) * 16, across = i % 2 ? 8 : -8;
        const px = horiz ? cx - DX[v.dir]! * 8 + along : cx + across, py = horiz ? cy + across : cy - DY[v.dir]! * 8 + along;
        ctx.fillStyle = i < riders ? '#FFF7ED' : 'rgba(0,0,0,0.22)'; ctx.beginPath(); ctx.arc(px, py, 5.5, 0, 7); ctx.fill();
      }
      // Direction arrow.
      if (riders < 0) {
        const ax = cx + DX[v.dir]! * (horiz ? r.w / 2 - 30 : 0), ay = cy + DY[v.dir]! * (horiz ? 0 : r.h / 2 - 30);
        ctx.save(); ctx.translate(ax, ay); ctx.rotate((v.dir * Math.PI) / 2); ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); ctx.moveTo(0, -9); ctx.lineTo(8, 3); ctx.lineTo(-8, 3); ctx.fill(); ctx.restore();
      }
    }

    return {
      onPointer(p) {
        if (p.kind !== 'up') return;
        if (l.won) { if (endT > 0.5) { level++; game.setData('level', level); load(); } return; }
        if (l.lost) { if (endT > 0.5) load(); return; }
        if (hit(restartBtn, p.x, p.y)) { load(); return; }
        for (const v of l.vehicles) {
          if (v.out) continue;
          const r = rectOf(v);
          if (p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h) {
            if (!started) { started = true; game.sdk.gameStart(); }
            const slot = l.bays.indexOf(null);
            if (tap(l, v.id)) anims.push({ v, t: 0.3, kind: 'leave', slot });
            break;
          }
        }
      },
      update(dt) {
        for (const e of l.events) {
          if (e.kind === 'drive') game.sound.tone(300, 120, 'triangle', 0.06, 520);
          else if (e.kind === 'board') game.sound.tone(900 + Math.random() * 200, 30, 'sine', 0.03);
          else if (e.kind === 'depart') { game.sound.chord([523, 784], 140); const v = l.vehicles[e.id!]!; anims.push({ v, t: 0.45, kind: 'depart', slot: -1 }); }
          else if (e.kind === 'blocked') { shake = { id: e.id!, t: 0.3 }; flash = { id: e.blocker!, t: 0.5 }; game.sound.tone(130, 90, 'square', 0.05); }
          else if (e.kind === 'won') { game.sound.chord([523, 659, 784, 1047], 450); game.recordScore(level * 100 - l.moves); game.sdk.gameOver(level * 100); }
          else if (e.kind === 'lost') game.sound.tone(200, 500, 'sawtooth', 0.1, 80);
        }
        l.events = [];
        anims = anims.filter((a) => (a.t -= dt) > 0);
        if (shake && (shake.t -= dt) <= 0) shake = null;
        if (flash && (flash.t -= dt) <= 0) flash = null;
        if (l.won || l.lost) endT += dt;
      },
      render(ctx) {
        ctx.fillStyle = '#E0F2FE'; ctx.fillRect(0, 0, W, H);
        // Platform with the rider line.
        ctx.fillStyle = '#CBD5E1'; ctx.fillRect(0, 70, W, 100);
        ctx.fillStyle = '#94A3B8'; ctx.fillRect(0, 166, W, 6);
        text(ctx, t('level', { n: level }), 20, 46, 24, '#0F172A', 'left', 900);
        drawButton(ctx, restartBtn, '#475569');
        const waiting = l.queue.length - l.boarded;
        text(ctx, t('waiting', { n: waiting }), W / 2 + 30, 46, 16, '#334155', 'center', 700);
        for (let i = 0; i < Math.min(13, waiting); i++) {
          const c = l.queue[l.boarded + i]!, x = 40 + i * 42, y = 130 + (i === 0 ? -6 : 0);
          ctx.fillStyle = COLORS[c]!; roundRect(ctx, x - 13, y - 6, 26, 30, 10); ctx.fill();
          ctx.fillStyle = '#FDE68A'; ctx.beginPath(); ctx.arc(x, y - 16, 10, 0, 7); ctx.fill();
          ctx.fillStyle = '#1F2937'; ctx.fillRect(x - 4, y - 18, 2.5, 2.5); ctx.fillRect(x + 2, y - 18, 2.5, 2.5);
        }
        if (waiting > 13) text(ctx, `+${waiting - 13}`, W - 20, 136, 16, '#334155', 'right', 800);
        // Bays.
        for (let i = 0; i < BAYS; i++) {
          const x = 18 + i * 144, y = 190;
          ctx.strokeStyle = '#64748B'; ctx.setLineDash([8, 6]); ctx.lineWidth = 3; roundRect(ctx, x, y, 132, 110, 14); ctx.stroke(); ctx.setLineDash([]);
          const b = l.bays[i];
          const arriving = anims.find((a) => a.kind === 'leave' && a.slot === i);
          if (b) {
            const v = b.v, w = v.cap === 6 ? 120 : 100, h = 72;
            const r = { x: x + (132 - w) / 2, y: y + 19 + (arriving ? arriving.t * 200 : 0), w, h };
            drawVehicle(ctx, { ...v, dir: 0 } as Vehicle, r, b.riders);
          }
        }
        for (const a of anims) if (a.kind === 'depart') { ctx.globalAlpha = a.t / 0.45; text(ctx, '✓', W / 2, 250 - (0.45 - a.t) * 120, 40, COLORS[a.v.color]!, 'center', 900); ctx.globalAlpha = 1; }
        // Lot.
        const { cs, ox, oy } = geo();
        ctx.fillStyle = '#475569'; roundRect(ctx, ox - 12, oy - 12, cs * l.cols + 24, cs * l.rows + 24, 18); ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 2;
        for (let x = 0; x <= l.cols; x++) { ctx.beginPath(); ctx.moveTo(ox + x * cs, oy); ctx.lineTo(ox + x * cs, oy + l.rows * cs); ctx.stroke(); }
        for (let y = 0; y <= l.rows; y++) { ctx.beginPath(); ctx.moveTo(ox, oy + y * cs); ctx.lineTo(ox + l.cols * cs, oy + y * cs); ctx.stroke(); }
        for (const v of l.vehicles) {
          const leaving = anims.find((a) => a.kind === 'leave' && a.v === v);
          if (v.out && !leaving) continue;
          const r = rectOf(v);
          if (leaving) { const d = (0.3 - leaving.t) * 1600; r.x += DX[v.dir]! * d; r.y += DY[v.dir]! * d; ctx.globalAlpha = Math.max(0, leaving.t / 0.3); }
          if (shake?.id === v.id) r.x += Math.sin(shake.t * 60) * 5;
          drawVehicle(ctx, v, r);
          if (flash?.id === v.id && Math.floor(flash.t * 10) % 2) { ctx.strokeStyle = '#FDE047'; ctx.lineWidth = 5; roundRect(ctx, r.x - 3, r.y - 3, r.w + 6, r.h + 6, 16); ctx.stroke(); }
          ctx.globalAlpha = 1;
        }
        if (!started) text(ctx, t('help'), W / 2, H - 22, 16, '#0F172A', 'center', 700);
        if (l.won && endT > 0.4) { overlay(ctx, W, H, t('levelClear'), t('level', { n: level })); text(ctx, t('next'), W / 2, H / 2 + 60, 16, '#CBD5E1'); }
        if (l.lost && endT > 0.4) { overlay(ctx, W, H, t('full'), t('waiting', { n: waiting })); text(ctx, t('retry'), W / 2, H / 2 + 60, 16, '#CBD5E1'); }
      },
    };
  },
});
