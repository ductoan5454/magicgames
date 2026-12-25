import { Game, createI18n, palette, text, overlay, type Scene } from '@magic-games/game-engine';
import { createWisp, score, step, VIEW_H as H, VIEW_W as W, WISP_R, WISP_X, type WispState } from './logic';

/** In-game text: this game's own lines; Score, Best, Level and the like come from the engine in every portal language. */
const tr = createI18n({
  en: {"sparks": "Sparks {n}", "hold": "Hold to rise, release to sink · press to start", "fly": "Press to fly again"},
  vi: {"sparks": "Tia sáng {n}", "hold": "Giữ để bay lên, thả để hạ xuống · nhấn để bắt đầu", "fly": "Nhấn để bay lại"},
});


const HOLD_KEYS = new Set(['Space', 'ArrowUp', 'KeyW', 'Enter']);

new Game({
  id: 'wisp-glide', title: 'Wisp Glide', width: W, height: H,
  capabilities: { gamepad: false },
  createScene(game): Scene {
    let s: WispState = createWisp(Date.now() & 0xffffffff);
    let phase: 'ready' | 'flying' | 'over' = 'ready';
    let pointerHeld = false, keysHeld = new Set<string>(), clock = 0, overAt = 0, lastSparks = 0;
    let trail: Array<{ x: number; y: number }> = [];
    let isBest = false;

    const holding = () => pointerHeld || keysHeld.size > 0;
    const press = () => {
      if (phase === 'ready') { phase = 'flying'; game.sdk.gameStart(); }
      else if (phase === 'over' && clock - overAt > 0.6) { s = createWisp(Date.now() & 0xffffffff); trail = []; lastSparks = 0; phase = 'ready'; }
    };

    return {
      onPointer(p) {
        if (p.kind === 'down') { pointerHeld = true; press(); }
        if (p.kind === 'release') pointerHeld = game.touching > 0;
      },
      onKey(code) { if (HOLD_KEYS.has(code)) { keysHeld.add(code); press(); } },
      onKeyUp(code) { keysHeld.delete(code); },
      update(dt) {
        clock += dt;
        if (phase !== 'flying') return;
        step(s, dt, holding());
        trail.push({ x: s.dist + WISP_X, y: s.y });
        if (trail.length > 18) trail.shift();
        if (s.sparks > lastSparks) { lastSparks = s.sparks; game.sound.tone(880, 60, 'triangle', 0.1); }
        if (!s.alive) {
          phase = 'over'; overAt = clock;
          const total = score(s);
          isBest = game.recordScore(total);
          game.sdk.gameOver(total);
          game.sound.tone(140, 400, 'sawtooth', 0.15, 40);
        }
      },
      render(ctx) {
        const g = ctx.createLinearGradient(0, 0, 0, H);
        g.addColorStop(0, '#0F172A'); g.addColorStop(1, '#1E1B4B');
        ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
        const sx = (x: number) => x - s.dist;
        // Cave walls
        for (const side of ['top', 'bottom'] as const) {
          ctx.beginPath();
          ctx.moveTo(sx(s.firstCol * 20), side === 'top' ? 0 : H);
          s.cols.forEach((c, i) => ctx.lineTo(sx((s.firstCol + i) * 20), c[side]));
          ctx.lineTo(sx((s.firstCol + s.cols.length - 1) * 20), side === 'top' ? 0 : H);
          ctx.closePath();
          ctx.fillStyle = '#312E81'; ctx.fill();
          ctx.strokeStyle = '#8B5CF6'; ctx.lineWidth = 3; ctx.stroke();
        }
        // Crystals
        for (const c of s.crystals) {
          const x = sx(c.x);
          if (x < -40 || x > W + 40) continue;
          ctx.fillStyle = '#22D3EE';
          ctx.beginPath(); ctx.moveTo(x, c.y - c.r * 1.3); ctx.lineTo(x + c.r, c.y); ctx.lineTo(x, c.y + c.r * 1.3); ctx.lineTo(x - c.r, c.y); ctx.closePath(); ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.beginPath(); ctx.moveTo(x, c.y - c.r * 1.3); ctx.lineTo(x + c.r * 0.4, c.y); ctx.lineTo(x, c.y); ctx.closePath(); ctx.fill();
        }
        // Sparks
        for (const p of s.pickups) {
          if (p.taken) continue;
          const x = sx(p.x), r = 7 + Math.sin(clock * 6 + p.x) * 1.5;
          ctx.fillStyle = '#FDE68A';
          ctx.beginPath();
          for (let k = 0; k < 8; k++) { const a = (k * Math.PI) / 4, rr = k % 2 ? r * 0.45 : r; ctx[k ? 'lineTo' : 'moveTo'](x + Math.cos(a) * rr, p.y + Math.sin(a) * rr); }
          ctx.closePath(); ctx.fill();
        }
        // Wisp with a fading trail
        trail.forEach((t, i) => {
          ctx.fillStyle = `rgba(196,181,253,${(i / trail.length) * 0.35})`;
          ctx.beginPath(); ctx.arc(sx(t.x), t.y, WISP_R * (0.4 + (i / trail.length) * 0.6), 0, Math.PI * 2); ctx.fill();
        });
        if (s.alive || phase !== 'over') {
          const glow = ctx.createRadialGradient(WISP_X, s.y, 2, WISP_X, s.y, WISP_R * 2.4);
          glow.addColorStop(0, 'rgba(255,255,255,0.95)'); glow.addColorStop(0.4, 'rgba(167,139,250,0.8)'); glow.addColorStop(1, 'rgba(167,139,250,0)');
          ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(WISP_X, s.y, WISP_R * 2.4, 0, Math.PI * 2); ctx.fill();
        }
        text(ctx, `${score(s)}`, W / 2, 34, 28, palette.text, 'center', 800);
        text(ctx, tr('sparks', { n: s.sparks }), W - 16, 30, 16, '#FDE68A', 'right', 700);
        text(ctx, `${tr('best')} ${game.best}`, 16, 30, 16, palette.muted, 'left');
        if (phase === 'ready') overlay(ctx, W, H, 'Wisp Glide', tr('hold'));
        if (phase === 'over') overlay(ctx, W, H, isBest ? tr('newBest', { score: score(s) }) : tr('scoreN', { score: score(s) }), tr('fly'));
      },
    };
  },
});
