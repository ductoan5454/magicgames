import { Game, createI18n, roundRect, text, type Scene } from '@magic-games/game-engine';
import { BALL_R, FOUL_Y, HEAD_Y, LANE_L, LANE_R, PIN_R, frameScores, knocked, marks, position, rack, release, step, type Pin, type Roll } from './logic';

const W = 600, H = 1060;
const t = createI18n({
  en: { help: 'Slide to line up, then swipe up to bowl. Curve the swipe to hook.', strike: 'STRIKE!', spare: 'SPARE!', gutter: 'Gutter ball', pins: '{n} pins', one: '1 pin', miss: 'Missed them all', final: 'Final score {n}', perfect: 'Perfect game!', frame: 'Frame {n}', double: 'DOUBLE!', turkey: 'TURKEY!' },
  vi: { help: 'Kéo ngang để căn bóng, rồi vuốt lên để ném. Vuốt cong để bóng xoáy.', strike: 'STRIKE!', spare: 'SPARE!', gutter: 'Bóng lọt rãnh', pins: '{n} ki', one: '1 ki', miss: 'Trượt hết', final: 'Tổng điểm {n}', perfect: 'Ván hoàn hảo!', frame: 'Frame {n}', double: 'DOUBLE!', turkey: 'TURKEY!' },
});

new Game({
  id: 'strike-lane', title: 'Strike Lane', width: W, height: H,
  capabilities: { gamepad: false, keyboard: true },
  singleTouch: true,
  createScene(game): Scene {
    let rolls: number[] = [], pins: Pin[] = rack(), roll: Roll | null = null, ballX = 300, wait = 0, msg: string | null = null, over = false, started = false, standingBefore = 10;
    let gesture: { x0: number; y0: number; pts: { x: number; y: number; t: number }[]; throwing: boolean } | null = null;

    const reset = () => { rolls = []; pins = rack(); roll = null; ballX = 300; over = false; msg = null; };
    const bowl = (vx: number, vy: number, spin: number) => {
      if (!started) { started = true; game.sdk.gameStart(); }
      standingBefore = pins.filter(p => !p.down).length;
      roll = release(pins, ballX, vx, vy, spin);
      game.sound.tone(90, 400, 'triangle', 0.08, 70);
    };

    const finishRoll = () => {
      if (!roll) return;
      const n = knocked(roll);
      const pos = position(rolls)!;
      rolls.push(n);
      const fresh = pos.fresh;
      // Message
      if (roll.ball.gutter && n === 0) msg = t('gutter');
      else if (fresh && n === 10) {
        const streak = (() => { let k = 0; for (let i = rolls.length - 1; i >= 0 && rolls[i] === 10; i--) k++; return k; })();
        msg = streak >= 3 ? t('turkey') : streak === 2 ? t('double') : t('strike');
      } else if (!fresh && n === standingBefore) msg = t('spare');
      else msg = n === 0 ? t('miss') : n === 1 ? t('one') : t('pins', { n });
      if (msg === t('strike') || msg === t('double') || msg === t('turkey') || msg === t('spare')) game.sound.chord([523, 659, 784, 1047], 240);
      wait = 1.3;
      // Next setup: clear fallen pins, or a fresh rack when the frame (or tenth-frame ball) is fresh.
      const next = position(rolls);
      if (!next) { over = true; const sc = frameScores(rolls).at(-1) ?? 0; game.recordScore(sc); game.sdk.gameOver(sc); return; }
      pins = next.fresh ? rack() : roll.pins.filter(p => !p.down).map(p => ({ ...p, vx: 0, vy: 0 }));
    };

    return {
      onPointer(p) {
        if (over) { if (p.kind === 'up') reset(); return; }
        if (roll || wait > 0) return;
        if (p.lost) { gesture = null; return; }
        if (p.kind === 'down' && p.y > 700) gesture = { x0: p.x, y0: p.y, pts: [{ x: p.x, y: p.y, t: performance.now() }], throwing: false };
        else if (p.kind === 'move' && gesture) {
          gesture.pts.push({ x: p.x, y: p.y, t: performance.now() });
          if (!gesture.throwing && gesture.y0 - p.y > 40) { gesture.throwing = true; gesture.pts = gesture.pts.slice(-2); }
          if (!gesture.throwing) ballX = Math.max(LANE_L + BALL_R, Math.min(LANE_R - BALL_R, p.x));
        } else if (p.kind === 'release' && gesture) {
          const g = gesture; gesture = null;
          if (!g.throwing || g.pts.length < 2) return;
          const a = g.pts[0]!, b = g.pts[g.pts.length - 1]!;
          const tail = g.pts.filter(q => b.t - q.t < 120), q0 = tail[0] ?? a;
          const dt = Math.max(16, b.t - q0.t) / 1000;
          let vx = (b.x - q0.x) / dt * 0.5, vy = (b.y - q0.y) / dt * 0.9;
          if (vy > -150) vy = -150;
          // Hook: how far the middle of the swipe bowed away from the straight line.
          const dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy) || 1;
          let bow = 0; for (const q of g.pts) { const d = ((q.x - a.x) * dy - (q.y - a.y) * dx) / L; if (Math.abs(d) > Math.abs(bow)) bow = d; }
          vx = Math.max(-160, Math.min(160, vx));
          bowl(vx, vy, Math.max(-90, Math.min(90, bow * 1.4)));
        }
      },
      onKey(k) {
        if (over) { if (k === 'Space' || k === 'Enter') reset(); return; }
        if (roll || wait > 0) return;
        if (k === 'ArrowLeft') ballX = Math.max(LANE_L + BALL_R, ballX - 8);
        if (k === 'ArrowRight') ballX = Math.min(LANE_R - BALL_R, ballX + 8);
        if (k === 'Space' || k === 'ArrowUp') bowl(0, -950, 0);
      },
      update(dt) {
        if (wait > 0) { wait -= dt; if (wait <= 0) { msg = null; roll = null; } }
        if (!roll || roll.settled) return;
        const steps = Math.round(Math.min(dt, 0.05) * 240);
        for (let i = 0; i < steps && !roll.settled; i++) step(roll, 1 / 240);
        for (const e of roll.events) {
          if (e === 'crash') game.sound.tone(180, 140, 'sawtooth', 0.08);
          else if (e === 'clack') game.sound.tone(900 + Math.random() * 300, 30, 'square', 0.03);
          else if (e === 'gutter') game.sound.tone(110, 200, 'triangle', 0.05);
        }
        roll.events = [];
        if (roll.settled) finishRoll();
      },
      render(ctx) {
        ctx.fillStyle = '#111827'; ctx.fillRect(0, 0, W, H);
        // Neighbouring lanes, dimmed, to frame ours
        ctx.globalAlpha = 0.28;
        for (const off of [-290, 290]) {
          ctx.fillStyle = '#374151'; ctx.fillRect(LANE_L - 34 + off, 90, LANE_R - LANE_L + 68, H - 90);
          ctx.fillStyle = '#D6A461'; ctx.fillRect(LANE_L + off, 90, LANE_R - LANE_L, FOUL_Y - 90);
          ctx.fillStyle = '#F8FAFC'; for (const p of rack()) { ctx.beginPath(); ctx.arc(p.x0 + off, p.y0, PIN_R, 0, 7); ctx.fill(); }
        }
        ctx.globalAlpha = 1;
        // Gutters and lane
        ctx.fillStyle = '#374151'; ctx.fillRect(LANE_L - 34, 90, 34, FOUL_Y - 90); ctx.fillRect(LANE_R, 90, 34, FOUL_Y - 90);
        const g = ctx.createLinearGradient(LANE_L, 0, LANE_R, 0); g.addColorStop(0, '#D6A461'); g.addColorStop(0.5, '#E9C38A'); g.addColorStop(1, '#D6A461');
        ctx.fillStyle = g; ctx.fillRect(LANE_L, 90, LANE_R - LANE_L, FOUL_Y - 90);
        ctx.strokeStyle = 'rgba(120,72,30,0.18)'; ctx.lineWidth = 1;
        for (let x = LANE_L; x <= LANE_R; x += 10) { ctx.beginPath(); ctx.moveTo(x, 90); ctx.lineTo(x, FOUL_Y); ctx.stroke(); }
        ctx.fillStyle = '#0F172A'; ctx.fillRect(LANE_L - 34, 60, LANE_R - LANE_L + 68, 50); // pit
        // Targeting arrows and dots
        ctx.fillStyle = '#7C2D12';
        for (let i = 0; i < 7; i++) { const x = LANE_L + 25 + i * 25, y = 700 - Math.abs(i - 3) * 22; ctx.beginPath(); ctx.moveTo(x, y - 14); ctx.lineTo(x - 6, y + 6); ctx.lineTo(x + 6, y + 6); ctx.closePath(); ctx.fill(); }
        for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.arc(LANE_L + 40 + i * 30, 860, 3, 0, 7); ctx.fill(); }
        ctx.fillStyle = '#B91C1C'; ctx.fillRect(LANE_L - 34, FOUL_Y, LANE_R - LANE_L + 68, 4);
        // Approach
        ctx.fillStyle = '#C08A4C'; ctx.fillRect(LANE_L - 34, FOUL_Y + 4, LANE_R - LANE_L + 68, H - FOUL_Y);
        // Pins (spots faintly) and ball
        ctx.fillStyle = 'rgba(120,72,30,0.25)';
        for (const p of rack()) { ctx.beginPath(); ctx.arc(p.x0, p.y0, 3, 0, 7); ctx.fill(); }
        const shown = roll ? roll.pins : pins;
        for (const p of shown) if (p.down) drawPin(ctx, p, true);
        for (const p of shown) if (!p.down) drawPin(ctx, p, false);
        const b = roll?.ball;
        if (b && b.live) drawBall(ctx, b.x, b.y);
        if (!roll && wait <= 0 && !over) {
          drawBall(ctx, ballX, FOUL_Y + 30);
          ctx.setLineDash([6, 8]); ctx.strokeStyle = 'rgba(15,23,42,0.35)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(ballX, FOUL_Y); ctx.lineTo(ballX, HEAD_Y + 30); ctx.stroke(); ctx.setLineDash([]);
          if (gesture?.throwing) { ctx.strokeStyle = 'rgba(253,230,138,0.8)'; ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.beginPath(); gesture.pts.forEach((q, i) => (i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y))); ctx.stroke(); }
          if (rolls.length < 2) text(ctx, t('help'), W / 2, H - 22, 15, '#FEF3C7', 'center', 600);
        }
        // Scoreboard
        drawSheet(ctx, rolls);
        if (msg) {
          const big = msg === t('strike') || msg === t('spare') || msg === t('double') || msg === t('turkey');
          ctx.fillStyle = big ? 'rgba(220,38,38,0.92)' : 'rgba(15,23,42,0.85)'; roundRect(ctx, 120, 470, 360, big ? 100 : 70, 18); ctx.fill();
          text(ctx, msg, W / 2, big ? 538 : 516, big ? 54 : 28, '#F8FAFC', 'center', 800);
        }
        if (over) {
          ctx.fillStyle = 'rgba(2,6,23,0.78)'; ctx.fillRect(0, 120, W, H - 120);
          const sc = frameScores(rolls).at(-1) ?? 0;
          text(ctx, sc === 300 ? t('perfect') : t('final', { n: sc }), W / 2, 460, 42, '#FDE68A', 'center', 800);
          text(ctx, `${t('best')}: ${game.best}`, W / 2, 520, 22, '#E2E8F0', 'center', 600);
          text(ctx, t('again'), W / 2, 590, 18, '#CBD5E1', 'center', 600);
        }
      },
    };
  },
});

function drawBall(ctx: CanvasRenderingContext2D, x: number, y: number) {
  ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.arc(x + 3, y + 4, BALL_R, 0, 7); ctx.fill();
  const g = ctx.createRadialGradient(x - 5, y - 6, 2, x, y, BALL_R); g.addColorStop(0, '#60A5FA'); g.addColorStop(1, '#1E3A8A');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, BALL_R, 0, 7); ctx.fill();
  ctx.fillStyle = '#0F172A'; for (const [dx, dy] of [[-4, -5], [3, -6], [-1, 1]]) { ctx.beginPath(); ctx.arc(x + dx!, y + dy!, 2.2, 0, 7); ctx.fill(); }
}
function drawPin(ctx: CanvasRenderingContext2D, p: Pin, down: boolean) {
  if (down) {
    const a = Math.atan2(p.vy || 1, p.vx || 0.3) + p.id;
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(a);
    ctx.fillStyle = '#E5E7EB'; ctx.beginPath(); ctx.ellipse(0, 0, PIN_R * 1.9, PIN_R * 0.8, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#DC2626'; ctx.fillRect(PIN_R * 0.6, -PIN_R * 0.6, 3, PIN_R * 1.2);
    ctx.restore(); return;
  }
  ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.arc(p.x + 2, p.y + 3, PIN_R, 0, 7); ctx.fill();
  ctx.fillStyle = '#F8FAFC'; ctx.beginPath(); ctx.arc(p.x, p.y, PIN_R, 0, 7); ctx.fill();
  ctx.strokeStyle = '#DC2626'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(p.x, p.y, PIN_R * 0.6, 0, 7); ctx.stroke();
}
function drawSheet(ctx: CanvasRenderingContext2D, rolls: number[]) {
  const ms = marks(rolls), sc = frameScores(rolls), cur = position(rolls);
  const x0 = 8, w = 58, y = 6;
  for (let f = 0; f < 10; f++) {
    const fw = f === 9 ? W - 16 - 9 * w : w, x = x0 + f * w;
    ctx.fillStyle = cur && cur.frame === f ? '#1D4ED8' : '#1E293B'; ctx.fillRect(x, y, fw - 2, 50);
    text(ctx, String(f + 1), x + 4, y + 13, 10, '#94A3B8', 'left', 700);
    const m = ms[f] ?? [];
    m.forEach((s, k) => text(ctx, s, x + fw - 10 - (m.length - 1 - k) * 16, y + 16, 14, s === 'X' || s === '/' ? '#FDE68A' : '#F8FAFC', 'center', 800));
    const v = sc[f];
    if (v !== null && v !== undefined) text(ctx, String(v), x + fw / 2, y + 44, 16, '#F8FAFC', 'center', 800);
  }
}
