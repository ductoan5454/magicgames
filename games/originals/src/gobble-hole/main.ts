import { Game, createI18n, createRng, roundRect, text, type Scene } from '@magic-games/game-engine';
import { MAP, ROUND, newWorld, over, ranking, step, type Hole, type Thing, type World } from './logic';

const W = 600, H = 1000;
const t = createI18n({
  en: { you: 'You', title: 'Gobble Hole', sub: 'Swallow the city in two minutes', how: 'Drag anywhere to move. Small things first, then cars, houses and towers.', play: 'Tap to play', time: '{t}', win: 'You are the biggest hole!', place: 'You finished #{n}', eaten: 'Swallowed by {n}!' },
  vi: { you: 'Bạn', title: 'Gobble Hole', sub: 'Nuốt trọn thành phố trong hai phút', how: 'Kéo ở bất kỳ đâu để di chuyển. Nuốt đồ nhỏ trước, rồi xe, nhà và cao ốc.', play: 'Chạm để chơi', time: '{t}', win: 'Bạn là hố đen lớn nhất!', place: 'Bạn về hạng {n}', eaten: 'Bị {n} nuốt mất!' },
});

new Game({
  id: 'gobble-hole', title: 'Gobble Hole', width: W, height: H,
  capabilities: { gamepad: false, keyboard: true },
  createScene(game): Scene {
    const rng = createRng(Date.now() >>> 0);
    const names = () => [t('you'), 'Pip', 'Bolt', 'Mochi'];
    let wd: World = newWorld(rng, names());
    let mode: 'title' | 'play' | 'end' = 'title', origin: { x: number; y: number } | null = null, mv: { x: number; y: number } | null = null, keys = { x: 0, y: 0 }, zoom = 1.2, banner: { s: string; t: number } | null = null, endT = 0, scored = false;
    const me = () => wd.holes[0]!;

    return {
      onPointer(p) {
        if (mode === 'title') { if (p.kind === 'up') { mode = 'play'; game.sdk.gameStart(); } return; }
        if (mode === 'end') { if (p.kind === 'up' && endT > 1) { wd = newWorld(rng, names()); mode = 'play'; scored = false; game.sdk.gameStart(); } return; }
        if (p.kind === 'down') { origin = { x: p.x, y: p.y }; mv = { x: 0, y: 0 }; }
        if (p.kind === 'move' && origin) mv = { x: (p.x - origin.x) / 70, y: (p.y - origin.y) / 70 };
        if (p.kind === 'release') { origin = null; mv = null; }
      },
      onKey(k) { if (k === 'ArrowLeft' || k === 'KeyA') keys.x = -1; if (k === 'ArrowRight' || k === 'KeyD') keys.x = 1; if (k === 'ArrowUp' || k === 'KeyW') keys.y = -1; if (k === 'ArrowDown' || k === 'KeyS') keys.y = 1; if (mode === 'title' && (k === 'Space' || k === 'Enter')) mode = 'play'; },
      onKeyUp(k) { if (['ArrowLeft', 'KeyA', 'ArrowRight', 'KeyD'].includes(k)) keys.x = 0; if (['ArrowUp', 'KeyW', 'ArrowDown', 'KeyS'].includes(k)) keys.y = 0; },
      update(dt) {
        dt = Math.min(dt, 0.05);
        if (mode === 'play') {
          const m = keys.x || keys.y ? keys : mv;
          step(wd, dt, m);
          for (const e of wd.events) {
            if (e.kind === 'gulp' && e.hole === 0) game.sound.tone(Math.max(120, 700 - (e.value ?? 1) * 12), 50 + (e.value ?? 1) * 4, 'sine', 0.06, 200);
            if (e.kind === 'eatHole' && e.hole === 0) { game.sound.chord([392, 523, 659], 200); }
            if (e.kind === 'eatHole' && e.value === 0) { banner = { s: t('eaten', { n: wd.holes[e.hole]!.name }), t: 2 }; game.sound.tone(150, 300, 'sawtooth', 0.07); }
          }
          wd.events = [];
          if (over(wd)) { mode = 'end'; endT = 0; }
        } else if (mode === 'title') step(wd, 0, null);
        if (mode === 'end') {
          endT += dt;
          if (!scored) { scored = true; const pl = ranking(wd).indexOf(me()) + 1, sc = me().score * 10 + (5 - pl) * 250; game.recordScore(sc); game.sdk.gameOver(sc); game.sound.chord(pl === 1 ? [523, 659, 784, 1047] : [440, 554], 300); }
        }
        if (banner && (banner.t -= dt) <= 0) banner = null;
        const want = Math.max(0.32, Math.min(1.25, 52 / (me().r + 18)));
        zoom += (want - zoom) * Math.min(1, dt * 1.5);
      },
      render(ctx) {
        const m = me();
        ctx.fillStyle = '#374151'; ctx.fillRect(0, 0, W, H);
        ctx.save(); ctx.translate(W / 2, H / 2); ctx.scale(zoom, zoom); ctx.translate(-m.x, -m.y);
        const vw = W / zoom / 2 + 120, vh = H / zoom / 2 + 120;
        // City ground: blocks of grass/pavement between roads
        for (let bx = 0; bx < MAP; bx += 300) for (let by = 0; by < MAP; by += 300) {
          if (bx > m.x + vw || bx + 300 < m.x - vw || by > m.y + vh || by + 300 < m.y - vh) continue;
          ctx.fillStyle = '#CBD5E1'; ctx.fillRect(bx + 24, by + 24, 252, 252);
          ctx.fillStyle = ((bx + by) / 300) % 3 === 0 ? '#86EFAC' : '#E2E8F0'; ctx.fillRect(bx + 34, by + 34, 232, 232);
          ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 3; ctx.setLineDash([18, 18]);
          ctx.beginPath(); ctx.moveTo(bx, by + 12); ctx.lineTo(bx + 300, by + 12); ctx.moveTo(bx + 12, by); ctx.lineTo(bx + 12, by + 300); ctx.stroke(); ctx.setLineDash([]);
        }
        ctx.strokeStyle = '#111827'; ctx.lineWidth = 20; ctx.strokeRect(-10, -10, MAP + 20, MAP + 20);
        // Holes under things
        for (const h of wd.holes) if (h.alive) drawHole(ctx, h);
        for (const th of wd.things) {
          if (Math.abs(th.x - m.x) > vw || Math.abs(th.y - m.y) > vh) continue;
          if (th.falling) {
            const k = Math.min(1, th.falling / 0.45);
            ctx.save(); ctx.translate(th.x + (th.vx - th.x) * k, th.y + (th.vy - th.y) * k); ctx.scale(1 - k * 0.8, 1 - k * 0.8); ctx.rotate(k * 2); ctx.globalAlpha = 1 - k * 0.6;
            drawThing(ctx, { ...th, x: 0, y: 0 }); ctx.restore();
          } else drawThing(ctx, th);
        }
        for (const h of wd.holes) if (h.alive) text(ctx, h.name, h.x, h.y - h.r - 10, Math.max(14, 16 / zoom), h.bot ? '#F8FAFC' : '#FDE68A', 'center', 800);
        ctx.restore();
        // HUD
        const left = Math.max(0, ROUND - wd.time);
        ctx.fillStyle = 'rgba(2,6,23,0.7)'; roundRect(ctx, W / 2 - 70, 12, 140, 50, 14); ctx.fill();
        text(ctx, `${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, '0')}`, W / 2, 47, 28, left < 15 ? '#FCA5A5' : '#F8FAFC', 'center', 800);
        const rk = ranking(wd);
        ctx.fillStyle = 'rgba(2,6,23,0.6)'; roundRect(ctx, W - 186, 12, 174, 128, 12); ctx.fill();
        rk.forEach((h, i) => { const mine = h === m; text(ctx, `${i + 1}. ${h.name}`, W - 174, 38 + i * 28, 16, mine ? '#FDE68A' : '#E2E8F0', 'left', mine ? 800 : 600); text(ctx, String(h.score), W - 24, 38 + i * 28, 16, mine ? '#FDE68A' : '#94A3B8', 'right', 700); });
        if (banner) text(ctx, banner.s, W / 2, 110, 22, '#FCA5A5', 'center', 800);
        if (origin && mv) { ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(origin.x, origin.y, 50, 0, 7); ctx.stroke(); ctx.fillStyle = 'rgba(255,255,255,0.45)'; const L = Math.min(1, Math.hypot(mv.x, mv.y)), a = Math.atan2(mv.y, mv.x); ctx.beginPath(); ctx.arc(origin.x + Math.cos(a) * L * 50, origin.y + Math.sin(a) * L * 50, 18, 0, 7); ctx.fill(); }
        if (mode === 'title') {
          ctx.fillStyle = 'rgba(2,6,23,0.6)'; ctx.fillRect(0, 0, W, H);
          text(ctx, t('title'), W / 2, 380, 60, '#F8FAFC', 'center', 800);
          text(ctx, t('sub'), W / 2, 430, 20, '#FDE68A', 'center', 700);
          text(ctx, t('how'), W / 2, 470, 15, '#CBD5E1', 'center', 600);
          text(ctx, t('play'), W / 2, 560, 24, '#F8FAFC', 'center', 800);
          if (game.best) text(ctx, `${t('best')}: ${game.best}`, W / 2, 600, 18, '#94A3B8', 'center', 600);
        }
        if (mode === 'end') {
          const pl = rk.indexOf(m) + 1;
          ctx.fillStyle = 'rgba(2,6,23,0.72)'; ctx.fillRect(0, 0, W, H);
          text(ctx, pl === 1 ? t('win') : t('place', { n: pl }), W / 2, 380, 34, pl === 1 ? '#FDE68A' : '#F8FAFC', 'center', 800);
          rk.forEach((h, i) => text(ctx, `${i + 1}. ${h.name}  ·  ${h.score}`, W / 2, 440 + i * 34, 20, h === m ? '#FDE68A' : '#CBD5E1', 'center', 700));
          text(ctx, `${t('best')}: ${game.best}`, W / 2, 610, 18, '#94A3B8', 'center', 600);
          if (endT > 1) text(ctx, t('again'), W / 2, 660, 18, '#E2E8F0', 'center', 600);
        }
      },
    };
  },
});

function drawHole(ctx: CanvasRenderingContext2D, h: Hole) {
  const g = ctx.createRadialGradient(h.x, h.y, h.r * 0.2, h.x, h.y, h.r);
  g.addColorStop(0, '#000'); g.addColorStop(0.8, '#020617'); g.addColorStop(1, '#1E293B');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(h.x, h.y, h.r, 0, 7); ctx.fill();
  ctx.strokeStyle = `hsl(${h.hue},90%,60%)`; ctx.lineWidth = Math.max(3, h.r * 0.08); ctx.beginPath(); ctx.arc(h.x, h.y, h.r, 0, 7); ctx.stroke();
}

function drawThing(ctx: CanvasRenderingContext2D, th: Thing) {
  const { x, y, r } = th;
  ctx.save(); ctx.translate(x, y); ctx.rotate(th.ang);
  ctx.fillStyle = 'rgba(0,0,0,0.12)'; ctx.beginPath(); ctx.ellipse(3, 4, r * 0.75, r * 0.7, 0, 0, 7); ctx.fill();
  switch (th.kind) {
    case 'cone': ctx.fillStyle = '#F97316'; ctx.beginPath(); ctx.moveTo(0, -r); ctx.lineTo(r, r); ctx.lineTo(-r, r); ctx.fill(); ctx.fillStyle = '#fff'; ctx.fillRect(-r * 0.5, 0, r, 2); break;
    case 'hydrant': ctx.fillStyle = '#DC2626'; ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fill(); ctx.fillStyle = '#FCA5A5'; ctx.beginPath(); ctx.arc(0, 0, r * 0.4, 0, 7); ctx.fill(); break;
    case 'person': ctx.fillStyle = `hsl(${th.hue},70%,55%)`; ctx.beginPath(); ctx.ellipse(0, 0, r, r * 0.7, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#F2C29B'; ctx.beginPath(); ctx.arc(0, 0, r * 0.45, 0, 7); ctx.fill(); break;
    case 'bench': ctx.fillStyle = '#92400E'; roundRect(ctx, -r, -r * 0.4, r * 2, r * 0.8, 3); ctx.fill(); break;
    case 'bush': ctx.fillStyle = '#16A34A'; for (const [dx, dy] of [[-0.4, 0], [0.4, 0], [0, -0.4], [0, 0.3]]) { ctx.beginPath(); ctx.arc(dx! * r, dy! * r, r * 0.6, 0, 7); ctx.fill(); } break;
    case 'lamp': ctx.fillStyle = '#64748B'; ctx.beginPath(); ctx.arc(0, 0, r * 0.5, 0, 7); ctx.fill(); ctx.fillStyle = '#FDE68A'; ctx.beginPath(); ctx.arc(r * 0.6, 0, r * 0.4, 0, 7); ctx.fill(); break;
    case 'tree': ctx.fillStyle = '#166534'; ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fill(); ctx.fillStyle = '#22C55E'; ctx.beginPath(); ctx.arc(-r * 0.25, -r * 0.25, r * 0.6, 0, 7); ctx.fill(); break;
    case 'car': case 'van': {
      const L = r * 1.6, Wd = r * (th.kind === 'van' ? 1.0 : 0.85);
      ctx.fillStyle = `hsl(${th.hue},70%,50%)`; roundRect(ctx, -L / 2, -Wd / 2, L, Wd, 6); ctx.fill();
      ctx.fillStyle = '#BAE6FD'; roundRect(ctx, L * 0.12, -Wd * 0.38, L * 0.22, Wd * 0.76, 3); ctx.fill();
      ctx.fillStyle = 'rgba(15,23,42,0.6)'; roundRect(ctx, -L * 0.3, -Wd * 0.38, L * 0.36, Wd * 0.76, 3); ctx.fill();
      break;
    }
    case 'kiosk': ctx.fillStyle = '#FDE68A'; ctx.fillRect(-r * 0.8, -r * 0.8, r * 1.6, r * 1.6); for (let i = 0; i < 4; i++) { ctx.fillStyle = i % 2 ? '#EF4444' : '#F8FAFC'; ctx.fillRect(-r * 0.8 + i * r * 0.4, -r * 0.8, r * 0.4, r * 0.6); } break;
    case 'bus': ctx.fillStyle = '#FACC15'; roundRect(ctx, -r, -r * 0.42, r * 2, r * 0.84, 8); ctx.fill(); ctx.fillStyle = '#0F172A'; for (let i = 0; i < 6; i++) ctx.fillRect(-r * 0.85 + i * r * 0.3, -r * 0.3, r * 0.2, r * 0.6); break;
    case 'house': {
      const q = r * 0.75;
      ctx.fillStyle = `hsl(${th.hue % 40},65%,42%)`; ctx.fillRect(-q, -q, q * 2, q * 2);
      ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.beginPath(); ctx.moveTo(-q, -q); ctx.lineTo(q, -q); ctx.lineTo(q * 0.6, 0); ctx.lineTo(-q * 0.6, 0); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-q * 0.6, 0); ctx.lineTo(q * 0.6, 0); ctx.moveTo(-q, -q); ctx.lineTo(-q * 0.6, 0); ctx.lineTo(-q, q); ctx.moveTo(q, -q); ctx.lineTo(q * 0.6, 0); ctx.lineTo(q, q); ctx.stroke();
      ctx.fillStyle = '#78716C'; ctx.fillRect(q * 0.3, -q * 0.8, q * 0.25, q * 0.3);
      break;
    }
    case 'tower': ctx.fillStyle = '#475569'; ctx.fillRect(-r * 0.75, -r * 0.75, r * 1.5, r * 1.5); ctx.fillStyle = '#93C5FD'; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) ctx.fillRect(-r * 0.6 + i * r * 0.32, -r * 0.6 + j * r * 0.32, r * 0.2, r * 0.2); break;
  }
  ctx.restore();
}
