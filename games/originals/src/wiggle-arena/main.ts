import { Game, createI18n, createRng, roundRect, text, type Scene } from '@magic-games/game-engine';
import { ARENA_R, head, leaderboard, newWorld, radius, respawnPlayer, score, step, type Worm, type World } from './logic';

const W = 600, H = 1000;
const t = createI18n({
  en: { you: 'You', title: 'Wiggle Arena', sub: 'Eat glowing dots, grow longer and make rivals crash into you', how: 'Touch and drag to steer. Drag far from the centre to speed up.', length: 'Length {n}', rank: 'Rank {n}/{m}', killedBy: 'Eaten by {n}', wall: 'You hit the edge of the arena', crashed: 'You crashed', play: 'Tap to play', kills: 'Takedowns {n}' },
  vi: { you: 'Bạn', title: 'Wiggle Arena', sub: 'Ăn chấm sáng, dài ra và khiến đối thủ đâm vào bạn', how: 'Chạm và kéo để lái. Kéo xa tâm màn hình để tăng tốc.', length: 'Độ dài {n}', rank: 'Hạng {n}/{m}', killedBy: 'Bị {n} hạ gục', wall: 'Bạn đâm vào rìa đấu trường', crashed: 'Bạn bị đâm', play: 'Chạm để chơi', kills: 'Hạ gục {n}' },
});
const BOOST_DIST = 230;

new Game({
  id: 'wiggle-arena', title: 'Wiggle Arena', width: W, height: H,
  capabilities: { gamepad: false, keyboard: true },
  createScene(game): Scene {
    const rng = createRng(Date.now() >>> 0);
    let wd: World = newWorld(rng, t('you'));
    let mode: 'title' | 'play' | 'dead' = 'title', steer: number | null = null, boost = false, keys = { l: false, r: false, b: false }, deathMsg = '', finalScore = 0, deadT = 0, zoom = 1, ptr: { x: number; y: number } | null = null;
    const me = () => wd.worms[0]!;

    return {
      onPointer(p) {
        if (mode === 'title') { if (p.kind === 'up') { mode = 'play'; game.sdk.gameStart(); } return; }
        if (mode === 'dead') { if (p.kind === 'up' && deadT > 0.8) { respawnPlayer(wd, t('you')); mode = 'play'; game.sdk.gameStart(); } return; }
        if (p.kind === 'down' || p.kind === 'move') {
          if (p.kind === 'move' && !ptr && p.pointerType !== 'mouse') return;
          ptr = { x: p.x, y: p.y };
        }
        if (p.kind === 'release' && p.pointerType !== 'mouse') ptr = null;
        if (p.kind === 'release' && p.pointerType === 'mouse') boost = false;
      },
      onKey(k) { if (k === 'ArrowLeft' || k === 'KeyA') keys.l = true; if (k === 'ArrowRight' || k === 'KeyD') keys.r = true; if (k === 'Space' || k === 'ArrowUp') keys.b = true; if (mode !== 'play' && (k === 'Space' || k === 'Enter')) { if (mode === 'dead') respawnPlayer(wd, t('you')); mode = 'play'; } },
      onKeyUp(k) { if (k === 'ArrowLeft' || k === 'KeyA') keys.l = false; if (k === 'ArrowRight' || k === 'KeyD') keys.r = false; if (k === 'Space' || k === 'ArrowUp') keys.b = false; },
      update(dt) {
        dt = Math.min(dt, 0.05);
        const m = me();
        if (mode === 'play' && m.alive) {
          if (ptr) { const dx = ptr.x - W / 2, dy = ptr.y - H / 2; if (Math.hypot(dx, dy) > 12) steer = Math.atan2(dy, dx); boost = Math.hypot(dx, dy) > BOOST_DIST; }
          else boost = false;
          if (keys.l || keys.r) steer = m.dir + (keys.r ? 1 : -1) * 0.6;
          if (keys.b) boost = true;
        }
        step(wd, dt, mode === 'play' ? steer : null, mode === 'play' && boost);
        for (const e of wd.events) {
          if (e.kind === 'eat' && rng() < 0.3) game.sound.tone(700 + rng() * 300, 25, 'sine', 0.03);
          if (e.kind === 'death' && e.id !== m.id && e.by === m.id) game.sound.chord([523, 784], 160);
          if (e.kind === 'death' && e.id === m.id && mode === 'play') {
            mode = 'dead'; deadT = 0; finalScore = score(m);
            const k = wd.worms.find(w => w.id === e.by);
            deathMsg = k ? t('killedBy', { n: k.name }) : Math.hypot(head(m).x, head(m).y) > ARENA_R - 60 ? t('wall') : t('crashed');
            game.recordScore(finalScore); game.sdk.gameOver(finalScore);
            game.sound.tone(200, 400, 'sawtooth', 0.07, 80);
          }
        }
        wd.events = [];
        if (mode === 'dead') deadT += dt;
        const want = 1 - Math.min(0.35, (m.mass - 10) / 900);
        zoom += (want - zoom) * Math.min(1, dt * 2);
      },
      render(ctx) {
        const m = me(), h = head(m);
        ctx.fillStyle = '#0B1026'; ctx.fillRect(0, 0, W, H);
        ctx.save(); ctx.translate(W / 2, H / 2); ctx.scale(zoom, zoom); ctx.translate(-h.x, -h.y);
        // Hex-dot floor
        const vw = W / zoom / 2 + 60, vh = H / zoom / 2 + 60;
        ctx.fillStyle = 'rgba(129,140,248,0.16)';
        for (let x = Math.floor((h.x - vw) / 50) * 50; x < h.x + vw; x += 50) for (let y = Math.floor((h.y - vh) / 44) * 44; y < h.y + vh; y += 44) { const ox = (Math.round(y / 44) % 2) * 25; ctx.beginPath(); ctx.arc(x + ox, y, 3, 0, 7); ctx.fill(); }
        // Arena edge
        ctx.strokeStyle = '#F43F5E'; ctx.lineWidth = 14; ctx.beginPath(); ctx.arc(0, 0, ARENA_R, 0, 7); ctx.stroke();
        ctx.fillStyle = 'rgba(244,63,94,0.08)'; ctx.beginPath(); ctx.arc(0, 0, ARENA_R + 600, 0, 7); ctx.arc(0, 0, ARENA_R, 0, 7, true); ctx.fill();
        // Food
        for (const f of wd.food) {
          if (Math.abs(f.x - h.x) > vw || Math.abs(f.y - h.y) > vh) continue;
          const r = 3 + Math.min(6, f.v);
          ctx.fillStyle = `hsla(${f.hue},90%,60%,0.25)`; ctx.beginPath(); ctx.arc(f.x, f.y, r * 2.2, 0, 7); ctx.fill();
          ctx.fillStyle = `hsl(${f.hue},90%,65%)`; ctx.beginPath(); ctx.arc(f.x, f.y, r, 0, 7); ctx.fill();
        }
        // Worms (smaller first so big ones draw on top)
        for (const w of [...wd.worms].filter(w => w.alive).sort((a, b) => a.mass - b.mass)) drawWorm(ctx, w, h, vw, vh);
        ctx.restore();
        // HUD
        if (mode !== 'title') {
          const lb = leaderboard(wd);
          ctx.fillStyle = 'rgba(2,6,23,0.6)'; roundRect(ctx, W - 210, 12, 198, 30 + Math.min(5, lb.length) * 26, 12); ctx.fill();
          lb.slice(0, 5).forEach((w, i) => {
            const mine = w === m;
            text(ctx, `${i + 1}. ${w.name}`, W - 198, 38 + i * 26, 16, mine ? '#FDE68A' : '#E2E8F0', 'left', mine ? 800 : 600);
            text(ctx, String(score(w)), W - 22, 38 + i * 26, 16, mine ? '#FDE68A' : '#94A3B8', 'right', 700);
          });
          if (m.alive) {
            text(ctx, t('length', { n: score(m) }), 20, 40, 22, '#F8FAFC', 'left', 800);
            text(ctx, t('rank', { n: lb.indexOf(m) + 1, m: lb.length }), 20, 68, 16, '#CBD5E1', 'left', 600);
            if (m.kills) text(ctx, t('kills', { n: m.kills }), 20, 92, 16, '#FCA5A5', 'left', 600);
          }
          // Minimap
          const mx = 80, my = H - 80, mr = 62;
          ctx.fillStyle = 'rgba(2,6,23,0.6)'; ctx.beginPath(); ctx.arc(mx, my, mr, 0, 7); ctx.fill();
          ctx.strokeStyle = 'rgba(244,63,94,0.7)'; ctx.lineWidth = 2; ctx.stroke();
          for (const w of lb.slice(0, 5)) { if (w === m) continue; ctx.fillStyle = `hsl(${w.hue},80%,60%)`; ctx.beginPath(); ctx.arc(mx + head(w).x / ARENA_R * mr, my + head(w).y / ARENA_R * mr, 3, 0, 7); ctx.fill(); }
          if (m.alive) { ctx.fillStyle = '#FDE68A'; ctx.beginPath(); ctx.arc(mx + h.x / ARENA_R * mr, my + h.y / ARENA_R * mr, 5, 0, 7); ctx.fill(); }
          // Boost ring hint while steering
          if (ptr && mode === 'play') { ctx.strokeStyle = boost ? 'rgba(253,230,138,0.5)' : 'rgba(255,255,255,0.12)'; ctx.lineWidth = 2; ctx.setLineDash([8, 10]); ctx.beginPath(); ctx.arc(W / 2, H / 2, BOOST_DIST, 0, 7); ctx.stroke(); ctx.setLineDash([]); }
        }
        if (mode === 'title') {
          ctx.fillStyle = 'rgba(2,6,23,0.55)'; ctx.fillRect(0, 0, W, H);
          text(ctx, t('title'), W / 2, 380, 58, '#F8FAFC', 'center', 800);
          text(ctx, t('sub'), W / 2, 430, 18, '#FDE68A', 'center', 600);
          text(ctx, t('how'), W / 2, 470, 16, '#CBD5E1', 'center', 600);
          text(ctx, t('play'), W / 2, 560, 24, '#F8FAFC', 'center', 800);
          if (game.best) text(ctx, `${t('best')}: ${game.best}`, W / 2, 600, 18, '#94A3B8', 'center', 600);
        }
        if (mode === 'dead') {
          ctx.fillStyle = 'rgba(2,6,23,0.6)'; ctx.fillRect(0, 0, W, H);
          text(ctx, deathMsg, W / 2, 400, 30, '#FCA5A5', 'center', 800);
          text(ctx, t('scoreN', { score: finalScore }), W / 2, 460, 26, '#F8FAFC', 'center', 700);
          text(ctx, `${t('best')}: ${game.best}`, W / 2, 500, 18, '#CBD5E1', 'center', 600);
          if (deadT > 0.8) text(ctx, t('play'), W / 2, 580, 22, '#FDE68A', 'center', 800);
        }
      },
    };
  },
});

function drawWorm(ctx: CanvasRenderingContext2D, w: Worm, cam: { x: number; y: number }, vw: number, vh: number) {
  const r = radius(w);
  for (let i = w.pts.length - 1; i >= 0; i--) {
    const p = w.pts[i]!;
    if (Math.abs(p.x - cam.x) > vw + r || Math.abs(p.y - cam.y) > vh + r) continue;
    const light = 52 + ((Math.floor(i / 3) % 2) ? 8 : 0);
    ctx.fillStyle = `hsl(${w.hue},85%,${light}%)`;
    ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 7); ctx.fill();
  }
  const h = w.pts[0]!, a = w.dir;
  if (w.boost) { ctx.strokeStyle = `hsla(${w.hue},90%,70%,0.6)`; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(h.x, h.y, r + 5, 0, 7); ctx.stroke(); }
  for (const s of [-1, 1]) {
    const ex = h.x + Math.cos(a) * r * 0.35 + Math.cos(a + Math.PI / 2) * s * r * 0.45, ey = h.y + Math.sin(a) * r * 0.35 + Math.sin(a + Math.PI / 2) * s * r * 0.45;
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(ex, ey, r * 0.36, 0, 7); ctx.fill();
    ctx.fillStyle = '#0F172A'; ctx.beginPath(); ctx.arc(ex + Math.cos(a) * r * 0.12, ey + Math.sin(a) * r * 0.12, r * 0.18, 0, 7); ctx.fill();
  }
  if (r > 9) text(ctx, w.name, h.x, h.y - r - 10, 13, 'rgba(248,250,252,0.85)', 'center', 700);
}
