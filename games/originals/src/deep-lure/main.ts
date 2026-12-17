import { Game, createI18n, createRng, drawButton, hit, roundRect, text, type Scene } from '@magic-games/game-engine';
import { ARMOR, HOOK_R, LINE, capacity, finishTrip, haul, lineLen, maxed, newSave, price, startTrip, step, buy, type Fish, type Save, type Trip, type Upgrade } from './logic';

const W = 600, H = 1000, SURF = 300; // screen y of the water surface at the dock
const t = createI18n({
  en: { cast: 'Cast the line', line: 'Line', hook: 'Hook', armor: 'Lure shield', depth: '{n} m', cap: 'Holds {n} fish', shield: 'Shrugs off {n} bumps', max: 'MAX', haul: 'Today\'s haul', coinsN: '+{n} coins', tapGo: 'Tap to continue', steer: 'Drag left and right to dodge fish on the way down', up: 'Reeling in: catch everything you can!', sting: 'Jellyfish sting! A fish got away', bestD: 'Deepest {n} m', total: 'Coins earned {n}', minnow: 'Minnow', perch: 'Perch', snapper: 'Snapper', jelly: 'Jellyfish', tuna: 'Tuna', angler: 'Anglerfish', eel: 'Glow eel', koi: 'Golden koi', empty: 'Nothing this time. Dodge more fish on the way down!' },
  vi: { cast: 'Thả câu', line: 'Dây câu', hook: 'Lưỡi câu', armor: 'Khiên mồi', depth: '{n} m', cap: 'Chứa {n} con', shield: 'Chịu được {n} lần chạm', max: 'TỐI ĐA', haul: 'Mẻ cá hôm nay', coinsN: '+{n} xu', tapGo: 'Chạm để tiếp tục', steer: 'Kéo sang trái phải để né cá khi thả mồi xuống', up: 'Đang kéo lên: bắt hết cá trên đường!', sting: 'Bị sứa chích! Một con cá đã thoát', bestD: 'Sâu nhất {n} m', total: 'Tổng xu kiếm được {n}', minnow: 'Cá trích', perch: 'Cá rô', snapper: 'Cá hồng', jelly: 'Sứa', tuna: 'Cá ngừ', angler: 'Cá đèn lồng', eel: 'Lươn phát sáng', koi: 'Cá chép vàng', empty: 'Chưa được con nào. Hãy né cá nhiều hơn khi thả xuống!' },
});
const m = (px: number) => Math.round(px / 10);

new Game({
  id: 'deep-lure', title: 'Deep Lure', width: W, height: H,
  capabilities: { gamepad: false, keyboard: true },
  createScene(game): Scene {
    const rng = createRng(Date.now() >>> 0);
    const save: Save = { ...newSave(), ...(game.getData<Save>('save') ?? {}) };
    let mode: 'dock' | 'trip' | 'tally' = 'dock', trip: Trip | null = null, steerX: number | null = null, keys = 0, cam = 0, msg: { s: string; t: number } | null = null, lastHaul = 0, started = false, tm = 0;
    const castBtn = { x: 150, y: 880, w: 300, h: 76, label: t('cast') };
    const rows: { id: Upgrade; y: number }[] = [{ id: 'line', y: 560 }, { id: 'hook', y: 660 }, { id: 'armor', y: 760 }];
    const buyBox = (y: number) => ({ x: 400, y: y + 14, w: 170, h: 60 });
    const persist = () => game.setData('save', save);
    const toY = (y: number) => SURF + y - cam;

    const cast = () => {
      if (!started) { started = true; game.sdk.gameStart(); }
      trip = startTrip(save, rng); mode = 'trip'; cam = 0; steerX = null; msg = { s: t('steer'), t: 2.5 };
      game.sound.tone(500, 160, 'sine', 0.08, 200);
    };

    return {
      onPointer(p) {
        if (mode === 'dock') {
          if (p.kind !== 'up') return;
          if (hit(castBtn, p.x, p.y)) { cast(); return; }
          for (const r of rows) if (hit(buyBox(r.y), p.x, p.y) && buy(save, r.id)) { persist(); game.sound.chord([659, 880], 120); }
          return;
        }
        if (mode === 'tally') { if (p.kind === 'up') mode = 'dock'; return; }
        if (p.kind === 'down' || p.kind === 'move') steerX = p.x;
        if (p.kind === 'release') steerX = null;
      },
      onKey(k) { if (k === 'ArrowLeft' || k === 'KeyA') keys = -1; else if (k === 'ArrowRight' || k === 'KeyD') keys = 1; else if ((k === 'Space' || k === 'Enter') && mode !== 'trip') { if (mode === 'dock') cast(); else mode = 'dock'; } },
      onKeyUp(k) { if (['ArrowLeft', 'KeyA', 'ArrowRight', 'KeyD'].includes(k)) keys = 0; },
      update(dt) {
        tm += dt;
        if (msg && (msg.t -= dt) <= 0) msg = null;
        if (mode !== 'trip' || !trip) return;
        const target = keys && trip ? trip.x + keys * 200 : steerX;
        const before = trip.phase;
        step(trip, save, Math.min(dt, 0.05), target);
        if (before === 'down' && trip.phase === 'up') { msg = { s: t('up'), t: 1.8 }; }
        for (const e of trip.events) {
          if (e === 'catch') game.sound.tone(700 + trip.caught.length * 30, 50, 'triangle', 0.06);
          else if (e === 'bump' || e === 'bottom') game.sound.tone(220, 120, 'square', 0.05);
          else if (e === 'shield') game.sound.tone(900, 60, 'sine', 0.06);
          else if (e === 'sting') { msg = { s: t('sting'), t: 1.6 }; game.sound.tone(160, 200, 'sawtooth', 0.06); }
        }
        trip.events = [];
        cam += (Math.max(0, trip.y - 360) - cam) * Math.min(1, dt * 8);
        if (trip.phase === 'done') {
          lastHaul = finishTrip(trip, save); persist();
          game.recordScore(lastHaul); game.sdk.gameOver(lastHaul);
          mode = 'tally'; game.sound.chord(lastHaul ? [523, 659, 784] : [330, 262], 220);
        }
      },
      render(ctx) {
        // Sky
        const sky = ctx.createLinearGradient(0, 0, 0, SURF); sky.addColorStop(0, '#38BDF8'); sky.addColorStop(1, '#BAE6FD');
        ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
        // Water darkens with depth
        const top = toY(0);
        const dk = Math.min(1, cam / 2200);
        const wg = ctx.createLinearGradient(0, Math.max(top, 0), 0, H);
        wg.addColorStop(0, mix('#0EA5E9', '#082F49', dk)); wg.addColorStop(1, mix('#075985', '#020617', Math.min(1, dk + 0.3)));
        ctx.fillStyle = wg; ctx.fillRect(0, Math.max(0, top), W, H);
        if (top > -20) {
          ctx.fillStyle = '#FDE68A'; ctx.beginPath(); ctx.arc(480, top - 190, 40, 0, 7); ctx.fill();
          drawBoat(ctx, 300, top, tm);
          ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 3; ctx.beginPath();
          for (let x = 0; x <= W; x += 10) ctx.lineTo(x, top + Math.sin(x / 30 + tm * 2) * 3); ctx.stroke();
        }
        // Bubbles / particles for depth feel
        ctx.fillStyle = 'rgba(255,255,255,0.12)';
        for (let i = 0; i < 30; i++) { const y = ((i * 137 - cam * 0.6) % H + H) % H; ctx.beginPath(); ctx.arc((i * 211) % W, y, 2 + (i % 3), 0, 7); ctx.fill(); }
        // Line bottom marker
        if (trip && mode === 'trip') {
          const by = toY(trip.maxDepth + 40);
          if (by < H) { ctx.fillStyle = '#1C1917'; ctx.fillRect(0, by, W, H - by); }
          for (const f of trip.fish) if (!f.caught || trip.caught.includes(f)) { const y = toY(f.y); if (y > -60 && y < H + 60) drawFish(ctx, f, f.x, y, tm, trip.caught.includes(f)); }
          // Line and lure
          const hy = toY(trip.y);
          ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(330, toY(0) - 60); ctx.lineTo(trip.x, hy - HOOK_R); ctx.stroke();
          drawLure(ctx, trip.x, hy, trip.phase === 'up', trip.armor);
          // HUD
          ctx.fillStyle = 'rgba(2,6,23,0.6)'; roundRect(ctx, 12, 12, W - 24, 64, 14); ctx.fill();
          text(ctx, t('depth', { n: m(trip.y) }), 30, 54, 26, '#F8FAFC', 'left', 800);
          drawFish(ctx, { sp: { id: 'icon', minD: 0, maxD: 0, value: 0, size: 14, speed: 0, color: '#FDE68A' }, x: 0, y: 0, dir: 1, caught: false, phase: 0 }, W / 2 - 50, 45, 0, false);
          text(ctx, `${trip.caught.length}/${capacity(save)}`, W / 2 - 24, 54, 24, '#FDE68A', 'left', 800);
          coin(ctx, W - 110, 45, 11); text(ctx, `${haul(trip)}`, W - 90, 54, 24, '#FCD34D', 'left', 800);
          if (msg) text(ctx, msg.s, W / 2, 112, 18, '#F8FAFC', 'center', 700);
        }
        if (mode === 'dock') {
          ctx.fillStyle = 'rgba(2,6,23,0.65)'; roundRect(ctx, 20, 440, W - 40, 420, 20); ctx.fill();
          coin(ctx, 52, 486); text(ctx, String(save.coins), 76, 496, 30, '#FDE68A', 'left', 800);
          text(ctx, t('bestD', { n: m(save.best) }), W - 40, 494, 18, '#CBD5E1', 'right', 600);
          for (const r of rows) {
            const lvl = save[r.id], sub = r.id === 'line' ? t('depth', { n: m(lineLen(save)) }) : r.id === 'hook' ? t('cap', { n: capacity(save) }) : t('shield', { n: ARMOR[save.armor]! });
            text(ctx, t(r.id), 44, r.y + 40, 22, '#F8FAFC', 'left', 800);
            text(ctx, sub, 44, r.y + 68, 16, '#94A3B8', 'left', 600);
            const tot = r.id === 'line' ? LINE.length : r.id === 'hook' ? 8 : ARMOR.length;
            for (let i = 0; i < tot - 1; i++) { ctx.fillStyle = i < lvl ? '#22C55E' : '#334155'; roundRect(ctx, 230 + i * (150 / (tot - 1)), r.y + 34, 150 / (tot - 1) - 3, 10, 3); ctx.fill(); }
            const b = buyBox(r.y), mx = maxed(save, r.id), ok = !mx && save.coins >= price(save, r.id);
            ctx.fillStyle = mx ? '#334155' : ok ? '#16A34A' : '#475569'; roundRect(ctx, b.x, b.y, b.w, b.h, 12); ctx.fill();
            if (mx) text(ctx, t('max'), b.x + b.w / 2, b.y + 38, 20, '#F8FAFC', 'center', 800);
            else { coin(ctx, b.x + 36, b.y + 30, 10); text(ctx, String(price(save, r.id)), b.x + 54, b.y + 38, 20, '#F8FAFC', 'left', 800); }
          }
          drawButton(ctx, castBtn, '#F97316');
        }
        if (mode === 'tally' && trip) {
          ctx.fillStyle = 'rgba(2,6,23,0.8)'; ctx.fillRect(0, 0, W, H);
          text(ctx, t('haul'), W / 2, 220, 34, '#F8FAFC', 'center', 800);
          const counts = new Map<string, { f: Fish; n: number }>();
          for (const f of trip.caught) { const c = counts.get(f.sp.id); if (c) c.n++; else counts.set(f.sp.id, { f, n: 1 }); }
          let y = 290;
          for (const { f, n } of [...counts.values()].sort((a, b) => b.f.sp.value - a.f.sp.value)) {
            drawFish(ctx, { ...f, dir: 1 }, 150, y, 0, false);
            text(ctx, `${t(f.sp.id)} ×${n}`, 200, y + 7, 20, '#E2E8F0', 'left', 700);
            text(ctx, String(f.sp.value * n), 470, y + 7, 20, '#FDE68A', 'right', 800);
            y += 56;
            if (y > 760) break;
          }
          if (!trip.caught.length) text(ctx, t('empty'), W / 2, 320, 18, '#CBD5E1', 'center', 600);
          text(ctx, t('coinsN', { n: lastHaul }), W / 2, 830, 34, '#FDE68A', 'center', 800);
          text(ctx, t('tapGo'), W / 2, 900, 18, '#CBD5E1', 'center', 600);
        }
      },
    };
  },
});

function mix(a: string, b: string, k: number): string {
  const pa = [1, 3, 5].map(i => parseInt(a.slice(i, i + 2), 16)), pb = [1, 3, 5].map(i => parseInt(b.slice(i, i + 2), 16));
  return `rgb(${pa.map((v, i) => Math.round(v + (pb[i]! - v) * k)).join(',')})`;
}
function coin(ctx: CanvasRenderingContext2D, x: number, y: number, r = 14) {
  ctx.fillStyle = '#F59E0B'; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
  ctx.fillStyle = '#FDE68A'; ctx.beginPath(); ctx.arc(x, y, r * 0.6, 0, 7); ctx.fill();
}
function drawBoat(ctx: CanvasRenderingContext2D, x: number, y: number, tm: number) {
  const b = Math.sin(tm * 2) * 3;
  ctx.fillStyle = '#B45309'; ctx.beginPath(); ctx.moveTo(x - 90, y - 30 + b); ctx.lineTo(x + 90, y - 30 + b); ctx.lineTo(x + 66, y + 6 + b); ctx.lineTo(x - 66, y + 6 + b); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#F8FAFC'; ctx.fillRect(x - 40, y - 70 + b, 50, 40);
  ctx.fillStyle = '#F97316'; ctx.beginPath(); ctx.arc(x - 10, y - 88 + b, 14, 0, 7); ctx.fill();
  ctx.strokeStyle = '#78350F'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(x + 10, y - 40 + b); ctx.lineTo(x + 30, y - 60 + b); ctx.stroke();
}
function drawLure(ctx: CanvasRenderingContext2D, x: number, y: number, up: boolean, armor: number) {
  ctx.fillStyle = up ? '#FDE68A' : '#F43F5E'; ctx.beginPath(); ctx.ellipse(x, y - 4, 9, 13, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = '#E2E8F0'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y + 10, 7, 0, Math.PI); ctx.stroke();
  if (armor > 0) { ctx.strokeStyle = 'rgba(125,211,252,0.8)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, HOOK_R + 8, 0, 7); ctx.stroke(); }
}
function drawFish(ctx: CanvasRenderingContext2D, f: Fish, x: number, y: number, tm: number, hooked: boolean) {
  const s = f.sp.size;
  ctx.save(); ctx.translate(x, y);
  if (hooked) ctx.rotate(-Math.PI / 2);
  if (f.sp.jelly) {
    const p = Math.sin(tm * 3 + f.phase) * 3;
    ctx.fillStyle = f.sp.color; ctx.globalAlpha = 0.85; ctx.beginPath(); ctx.arc(0, 0, s, Math.PI, 0); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = f.sp.color; ctx.lineWidth = 2; for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(i * 6, 0); ctx.quadraticCurveTo(i * 6 + p, 14, i * 6, 26 + p); ctx.stroke(); }
    ctx.restore(); return;
  }
  ctx.scale(f.dir, 1);
  const wig = Math.sin(tm * 10 + f.phase) * 4;
  ctx.fillStyle = f.sp.color; ctx.beginPath(); ctx.ellipse(0, 0, s, s * 0.5, 0, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-s * 0.8, 0); ctx.lineTo(-s * 1.45, -s * 0.45 + wig); ctx.lineTo(-s * 1.45, s * 0.45 + wig); ctx.closePath(); ctx.fill();
  if (f.sp.id === 'angler') { ctx.strokeStyle = f.sp.color; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(s * 0.4, -s * 0.4); ctx.quadraticCurveTo(s * 0.9, -s * 1.2, s * 1.1, -s * 0.6); ctx.stroke(); ctx.fillStyle = '#FDE68A'; ctx.beginPath(); ctx.arc(s * 1.1, -s * 0.6, 4, 0, 7); ctx.fill(); }
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(s * 0.55, -s * 0.12, Math.max(3, s * 0.16), 0, 7); ctx.fill();
  ctx.fillStyle = '#0F172A'; ctx.beginPath(); ctx.arc(s * 0.6, -s * 0.12, Math.max(1.5, s * 0.08), 0, 7); ctx.fill();
  ctx.restore();
}
