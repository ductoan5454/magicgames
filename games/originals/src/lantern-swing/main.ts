import { Game, createI18n, overlay, palette, roundRect, text, type Scene } from '@magic-games/game-engine';
import { FLOOR, createRun, distance, grab, release, score, step, target, type SwingState } from './logic';

const W = 600, H = 800;
const t = createI18n({
  en: { help: 'Hold to grab the nearest lantern, release to fly', dist: '{n} m', gems: 'Gems {n}' },
  vi: { help: 'Giữ để móc vào đèn lồng gần nhất, thả ra để bay', dist: '{n} m', gems: 'Ngọc {n}' },
});

new Game({
  id: 'lantern-swing', title: 'Lantern Swing', width: W, height: H,
  capabilities: { gamepad: true },
  createScene(game): Scene {
    let s: SwingState = createRun((Date.now() & 0xffffffff) >>> 0);
    let started = false, ended = false, isBest = false, holding = false, acc = 0, cam = 0, trail: Array<[number, number]> = [];
    const press = () => {
      if (ended) { s = createRun((Date.now() & 0xffffffff) >>> 0); ended = false; started = false; isBest = false; cam = 0; trail = []; return; }
      holding = true;
      if (!started) { started = true; s.vx = 260; game.sdk.gameStart(); }
      if (grab(s)) game.sound.tone(520, 40, 'triangle', 0.07);
    };
    const letGo = () => { holding = false; if (s.rope) { release(s); game.sound.tone(760, 30, 'sine', 0.05); } };
    return {
      onPointer(p) { if (p.kind === 'down') press(); if (p.kind === 'release' && !game.touching) letGo(); },
      onAction() { press(); },
      onKey(code) { if (code === 'ArrowUp' || code === 'KeyW') press(); },
      onKeyUp(code) { if (code === 'Space' || code === 'Enter' || code === 'ArrowUp' || code === 'KeyW') letGo(); },
      update(dt) {
        if (!started || ended) return;
        acc += dt;
        while (acc > 1 / 120) {
          acc -= 1 / 120;
          if (holding && !s.rope) { if (grab(s)) game.sound.tone(520, 40, 'triangle', 0.07); }
          const got = step(s, 1 / 120);
          if (got) game.sound.chord([880, 1175], 70);
        }
        trail.push([s.x, s.y]); if (trail.length > 24) trail.shift();
        cam += (s.x - 200 - cam) * Math.min(1, dt * 5);
        if (s.dead) { ended = true; const sc = score(s); isBest = game.recordScore(sc); game.sdk.gameOver(sc); game.sound.tone(200, 500, 'sawtooth', 0.12, 60); }
      },
      render(ctx) {
        const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#0B1030'); g.addColorStop(1, '#3B0F45'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
        // parallax hills
        ctx.fillStyle = '#1A1240';
        ctx.beginPath(); ctx.moveTo(0, H);
        for (let x = 0; x <= W; x += 20) ctx.lineTo(x, 640 + Math.sin((x + cam * 0.3) / 90) * 30); ctx.lineTo(W, H); ctx.fill();
        // floor of mist
        ctx.fillStyle = 'rgba(236,72,153,0.25)'; ctx.fillRect(0, FLOOR, W, H - FLOOR);
        const sx = (x: number) => x - cam;
        const aim = !s.rope ? target(s) : null;
        for (const a of s.anchors) {
          const x = sx(a.x); if (x < -40 || x > W + 40) continue;
          ctx.strokeStyle = 'rgba(250,204,21,0.25)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, a.y - 16); ctx.stroke();
          const glow = ctx.createRadialGradient(x, a.y, 2, x, a.y, 40); glow.addColorStop(0, 'rgba(253,224,71,0.8)'); glow.addColorStop(1, 'rgba(253,224,71,0)');
          ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(x, a.y, 40, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = a === aim ? '#FDE047' : '#F59E0B'; roundRect(ctx, x - 12, a.y - 16, 24, 32, 8); ctx.fill();
          ctx.fillStyle = '#B91C1C'; ctx.fillRect(x - 13, a.y - 18, 26, 5); ctx.fillRect(x - 13, a.y + 13, 26, 5);
          if (a === aim) { ctx.strokeStyle = 'rgba(253,224,71,0.6)'; ctx.setLineDash([6, 8]); ctx.beginPath(); ctx.moveTo(sx(s.x), s.y); ctx.lineTo(x, a.y); ctx.stroke(); ctx.setLineDash([]); }
        }
        for (const gm of s.gems) { if (gm.taken) continue; const x = sx(gm.x); if (x < -20 || x > W + 20) continue; ctx.fillStyle = '#22D3EE'; ctx.beginPath(); ctx.moveTo(x, gm.y - 12); ctx.lineTo(x + 10, gm.y); ctx.lineTo(x, gm.y + 12); ctx.lineTo(x - 10, gm.y); ctx.closePath(); ctx.fill(); }
        if (s.rope) { ctx.strokeStyle = '#FDE68A'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(sx(s.rope.x), s.rope.y); ctx.lineTo(sx(s.x), s.y); ctx.stroke(); }
        trail.forEach(([x, y], i) => { ctx.fillStyle = `rgba(196,181,253,${i / trail.length * 0.5})`; ctx.beginPath(); ctx.arc(sx(x), y, 4 + i / 6, 0, Math.PI * 2); ctx.fill(); });
        // the hero: a little wisp with a hood
        const px = sx(s.x), py = s.y;
        ctx.fillStyle = '#A78BFA'; ctx.beginPath(); ctx.arc(px, py, 16, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#F8FAFC'; ctx.beginPath(); ctx.arc(px + 5, py - 3, 4, 0, Math.PI * 2); ctx.arc(px - 4, py - 3, 4, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#0B1020'; ctx.beginPath(); ctx.arc(px + 6, py - 3, 2, 0, Math.PI * 2); ctx.arc(px - 3, py - 3, 2, 0, Math.PI * 2); ctx.fill();
        if (!started) {
          ctx.fillStyle = '#4C1D95'; roundRect(ctx, sx(60), 536, 120, 16, 6); ctx.fill();
          text(ctx, t('help'), W / 2, 700, 18, palette.text, 'center', 700);
          text(ctx, t('start'), W / 2, 730, 14, palette.muted);
        }
        text(ctx, t('dist', { n: distance(s) }), 24, 40, 28, palette.text, 'left', 900);
        text(ctx, t('gems', { n: s.gemsTaken }), 24, 72, 16, '#22D3EE', 'left', 700);
        text(ctx, `${t('best')}: ${game.best}`, W - 24, 40, 16, palette.muted, 'right');
        if (ended) overlay(ctx, W, H, t('gameOver'), isBest ? t('newBest', { score: score(s) }) : `${t('scoreN', { score: score(s) })} · ${t('again')}`);
      },
    };
  },
});
