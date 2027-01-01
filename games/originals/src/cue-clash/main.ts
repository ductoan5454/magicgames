import { Game, createI18n, createRng, drawButton, hit, roundRect, text, type Scene } from '@magic-games/game-engine';
import { MAX_POWER, POCKETS, POCKET_R, R, TX0, TX1, TY0, TY1, canPlace, cue, groupOf, moving, placeCue, plan, rack, remaining, step, strike, targets, type Group, type Plan, type Table } from './logic';

const W = 600, H = 980;
const t = createI18n({
  en: { you: 'You', cpu: 'CPU', p1: 'Player 1', p2: 'Player 2', solids: 'Solids', stripes: 'Stripes', open: 'Open table', inHand: 'Ball in hand: drag the white ball to place it', aim: 'Touch the table to aim, then pull the power bar and let go', turnOf: '{p} to shoot', thinking: 'CPU is thinking…', noHit: 'Foul: no ball hit', wrongBall: 'Foul: wrong ball first', noRail: 'Foul: no ball reached a cushion', scratch: 'Foul: white ball potted', wins: '{p} wins!', eightEarly: 'The 8 went down too early', vsCpu: 'vs CPU · {lvl}', twoP: '2 players', menu: 'Menu', pick: 'Choose a game', power: 'Power', nice: 'Nice shot!', groupsSet: '{p}: {g}' },
  vi: { you: 'Bạn', cpu: 'Máy', p1: 'Người 1', p2: 'Người 2', solids: 'Bi trơn', stripes: 'Bi sọc', open: 'Bàn mở', inHand: 'Bóng trong tay: kéo bi trắng để đặt', aim: 'Chạm lên bàn để ngắm, rồi kéo thanh lực và thả tay', turnOf: 'Lượt của {p}', thinking: 'Máy đang tính…', noHit: 'Phạm lỗi: không chạm bi nào', wrongBall: 'Phạm lỗi: chạm sai bi trước', noRail: 'Phạm lỗi: không bi nào chạm băng', scratch: 'Phạm lỗi: bi trắng rơi lỗ', wins: '{p} thắng!', eightEarly: 'Bi số 8 rơi quá sớm', vsCpu: 'Đấu với máy · {lvl}', twoP: '2 người chơi', menu: 'Menu', pick: 'Chọn chế độ', power: 'Lực', nice: 'Cú đánh đẹp!', groupsSet: '{p}: {g}' },
});

const COLORS = ['#F8FAFC', '#FACC15', '#2563EB', '#DC2626', '#7C3AED', '#F97316', '#16A34A', '#9F1239', '#0B0B0B'];
const ballColor = (id: number) => COLORS[id > 8 ? id - 8 : id]!;
const SKILL = [0.15, 0.55, 0.92];

new Game({
  id: 'cue-clash', title: 'Cue Clash', width: W, height: H,
  capabilities: { gamepad: false, keyboard: false },
  singleTouch: true,
  createScene(game): Scene {
    const rng = createRng(Date.now() >>> 0);
    let tb: Table = rack(rng);
    let mode: -1 | 0 | 1 | 2 | 3 = -1; // -1 menu, 0..2 vs CPU level, 3 two players
    let angle = -Math.PI / 2, power = 0, grab: 'aim' | 'power' | 'cue' | null = null, acc = 0;
    let msg: { s: string; t: number } | null = null, cpuT = 0, cpuPlan: Plan | null = null, over = false, started = false;
    let anim: { from: number; to: number; k: number } | null = null;
    const BAR = { x: TX0, y: TY1 + 52, w: TX1 - TX0, h: 40 };
    const menuBtn = { x: W - 108, y: 14, w: 94, h: 40, label: t('menu') };
    const modeBtns = [0, 1, 2, 3].map(i => ({ x: 150, y: 330 + i * 84, w: 300, h: 64, label: i < 3 ? t('vsCpu', { lvl: t(['easy', 'medium', 'hard'][i]!) }) : t('twoP') }));
    const name = (p: 0 | 1) => (mode === 3 ? t(p ? 'p2' : 'p1') : t(p ? 'cpu' : 'you'));
    const cpuTurn = () => mode >= 0 && mode < 3 && tb.turn === 1;
    const say = (s: string, d = 2.2) => { msg = { s, t: d }; };
    const newGame = (m: typeof mode) => { mode = m; tb = rack(rng); angle = -Math.PI / 2; power = 0; over = false; cpuPlan = null; msg = null; started = false; };

    /** First thing the aim line touches: a ball (with its ghost position) or a cushion. */
    const ray = () => {
      const c = cue(tb), dx = Math.cos(angle), dy = Math.sin(angle);
      let best = Infinity, ball = -1;
      for (const b of tb.balls) {
        if (b.potted || b.id === 0) continue;
        const fx = b.x - c.x, fy = b.y - c.y, along = fx * dx + fy * dy;
        if (along <= 0) continue;
        const perp2 = fx * fx + fy * fy - along * along, r2 = 4 * R * R;
        if (perp2 > r2) continue;
        const d = along - Math.sqrt(r2 - perp2);
        if (d < best) { best = d; ball = b.id; }
      }
      const wall = Math.min(dx > 0 ? (TX1 - R - c.x) / dx : dx < 0 ? (TX0 + R - c.x) / dx : Infinity, dy > 0 ? (TY1 - R - c.y) / dy : dy < 0 ? (TY0 + R - c.y) / dy : Infinity);
      if (wall < best) { best = wall; ball = -1; }
      return { x: c.x + dx * best, y: c.y + dy * best, ball };
    };

    const shoot = (a: number, p: number) => {
      if (!started) { started = true; game.sdk.gameStart(); }
      if (strike(tb, a, p)) game.sound.tone(180 + (p / MAX_POWER) * 260, 60, 'triangle', 0.1);
    };

    const afterShot = (wasTurn: 0 | 1) => {
      if (tb.winner >= 0) {
        over = true;
        const humanWon = mode === 3 || tb.winner === 0;
        game.sound.chord(humanWon ? [523, 659, 784, 1047] : [392, 330, 262], 260);
        if (mode >= 0 && mode < 3) {
          const sc = tb.winner === 0 ? Math.max(100, (mode + 1) * 1000 - tb.shots[0] * 15 + remaining(tb, tb.groups[1] ?? 'stripes') * 60) : 0;
          if (sc > 0) game.recordScore(sc);
          game.sdk.gameOver(sc);
        } else game.sdk.gameOver(0);
        return;
      }
      if (tb.lastFoul) { say(t(tb.lastFoul)); game.sound.tone(150, 200, 'sawtooth', 0.06); return; }
      const g = tb.groups[wasTurn];
      if (g && tb.events.includes('groups')) say(t('groupsSet', { p: name(wasTurn), g: t(g) }));
      else if (tb.turn === wasTurn && tb.events.includes('pot')) say(t('nice'), 1.2);
    };

    return {
      onPointer(p) {
        if (mode === -1) {
          if (p.kind === 'up') modeBtns.forEach((b, i) => { if (hit(b, p.x, p.y)) newGame(i as typeof mode); });
          return;
        }
        if (p.kind === 'up' && hit(menuBtn, p.x, p.y)) { mode = -1; return; }
        if (over) { if (p.kind === 'up' && p.y > 300) newGame(mode); return; }
        if (moving(tb) || tb.shot || cpuTurn() || anim) return;
        const c = cue(tb);
        if (p.kind === 'down') {
          if (tb.inHand && Math.hypot(p.x - c.x, p.y - c.y) < 44) grab = 'cue';
          else if (p.y >= BAR.y - 16 && p.y <= BAR.y + BAR.h + 16) { grab = 'power'; power = Math.max(0, Math.min(1, (p.x - BAR.x) / BAR.w)); }
          else if (p.y > 70 && p.y < TY1 + 30) { grab = 'aim'; angle = Math.atan2(p.y - c.y, p.x - c.x); }
        }
        if (p.kind === 'move' && grab) {
          if (grab === 'cue') { if (canPlace(tb, p.x, p.y)) placeCue(tb, p.x, p.y); }
          else if (grab === 'power') power = Math.max(0, Math.min(1, (p.x - BAR.x) / BAR.w));
          else if (Math.hypot(p.x - c.x, p.y - c.y) > 6) angle = Math.atan2(p.y - c.y, p.x - c.x);
        }
        if (p.kind === 'release') {
          if (grab === 'power' && !p.lost && power > 0.04) shoot(angle, power * MAX_POWER);
          if (grab === 'power') power = 0;
          grab = null;
        }
      },
      update(dt) {
        if (mode === -1) return;
        acc += Math.min(dt, 0.1);
        if (tb.shot) {
          const was = tb.turn;
          while (acc >= 1 / 120 && tb.shot) { acc -= 1 / 120; step(tb, 1 / 120); }
          for (const e of tb.events) {
            if (e === 'pot') game.sound.tone(520, 90, 'sine', 0.09, 260);
            else if (e === 'click') game.sound.tone(900, 25, 'square', 0.05);
            else if (e === 'tick') game.sound.tone(1200, 15, 'square', 0.025);
          }
          if (!tb.shot) afterShot(was);
          tb.events = [];
        } else acc = 0;
        if (msg && (msg.t -= dt) <= 0) msg = null;
        // CPU: think, slide the aim to the chosen angle, then shoot.
        if (!over && cpuTurn() && !tb.shot) {
          cpuT += dt;
          if (!cpuPlan && cpuT > 0.6) {
            cpuPlan = plan(tb, rng, SKILL[mode]!);
            if (cpuPlan.place) placeCue(tb, cpuPlan.place.x, cpuPlan.place.y);
            let to = cpuPlan.angle; while (to - angle > Math.PI) to -= Math.PI * 2; while (to - angle < -Math.PI) to += Math.PI * 2;
            anim = { from: angle, to, k: 0 };
          }
          if (anim) {
            anim.k = Math.min(1, anim.k + dt * 1.6);
            const e = anim.k < 0.5 ? 2 * anim.k * anim.k : 1 - (-2 * anim.k + 2) ** 2 / 2;
            angle = anim.from + (anim.to - anim.from) * e;
            power = cpuPlan ? Math.min(1, anim.k * 1.3) * (cpuPlan.power / MAX_POWER) : 0;
            if (anim.k >= 1 && cpuPlan) { anim = null; power = 0; shoot(cpuPlan.angle, cpuPlan.power); cpuPlan = null; cpuT = 0; }
          }
        } else cpuT = 0;
      },
      render(ctx) {
        ctx.fillStyle = '#0B1220'; ctx.fillRect(0, 0, W, H);
        // Rails and cloth
        ctx.fillStyle = '#5B3A1E'; roundRect(ctx, TX0 - 34, TY0 - 34, TX1 - TX0 + 68, TY1 - TY0 + 68, 26); ctx.fill();
        ctx.fillStyle = '#7A4E2A'; roundRect(ctx, TX0 - 26, TY0 - 26, TX1 - TX0 + 52, TY1 - TY0 + 52, 20); ctx.fill();
        const g = ctx.createRadialGradient(W / 2, (TY0 + TY1) / 2, 60, W / 2, (TY0 + TY1) / 2, 520);
        g.addColorStop(0, '#0E7C6B'); g.addColorStop(1, '#075247');
        ctx.fillStyle = g; ctx.fillRect(TX0 - 8, TY0 - 8, TX1 - TX0 + 16, TY1 - TY0 + 16);
        ctx.strokeStyle = 'rgba(255,255,255,0.12)'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(TX0, TY0 + (TY1 - TY0) * 0.75); ctx.lineTo(TX1, TY0 + (TY1 - TY0) * 0.75); ctx.stroke();
        ctx.fillStyle = '#E7D6B5';
        for (const s of [0.125, 0.375, 0.625, 0.875]) for (const side of [TX0 - 18, TX1 + 18]) { ctx.beginPath(); ctx.arc(side, TY0 + (TY1 - TY0) * s, 3, 0, 7); ctx.fill(); }
        for (const s of [0.25, 0.5, 0.75]) for (const yy of [TY0 - 18, TY1 + 18]) { ctx.beginPath(); ctx.arc(TX0 + (TX1 - TX0) * s, yy, 3, 0, 7); ctx.fill(); }
        for (const pk of POCKETS) { ctx.fillStyle = '#020617'; ctx.beginPath(); ctx.arc(pk.x, pk.y, POCKET_R, 0, 7); ctx.fill(); }
        // Aim guide
        const myTurn = mode >= 0 && !over && !tb.shot && !moving(tb) && !cue(tb).potted;
        if (myTurn) {
          const c = cue(tb), r = ray();
          ctx.setLineDash([6, 6]); ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(c.x, c.y); ctx.lineTo(r.x, r.y); ctx.stroke(); ctx.setLineDash([]);
          ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.beginPath(); ctx.arc(r.x, r.y, R, 0, 7); ctx.stroke();
          if (r.ball >= 0) {
            const b = tb.balls.find(x => x.id === r.ball)!, nx = b.x - r.x, ny = b.y - r.y, L = Math.hypot(nx, ny) || 1;
            const legal = targets(tb).includes(r.ball);
            const len = mode === 0 ? 150 : mode === 2 ? 50 : 90;
            ctx.strokeStyle = legal ? 'rgba(250,204,21,0.9)' : 'rgba(239,68,68,0.9)';
            ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(b.x + (nx / L) * len, b.y + (ny / L) * len); ctx.stroke();
          }
          // Cue stick behind the ball, pulled back with power
          const back = 18 + power * 70, dx = Math.cos(angle), dy = Math.sin(angle);
          ctx.lineCap = 'round';
          ctx.strokeStyle = '#E9C893'; ctx.lineWidth = 8; ctx.beginPath(); ctx.moveTo(c.x - dx * back, c.y - dy * back); ctx.lineTo(c.x - dx * (back + 260), c.y - dy * (back + 260)); ctx.stroke();
          ctx.strokeStyle = '#1F2937'; ctx.lineWidth = 10; ctx.beginPath(); ctx.moveTo(c.x - dx * (back + 190), c.y - dy * (back + 190)); ctx.lineTo(c.x - dx * (back + 260), c.y - dy * (back + 260)); ctx.stroke();
          ctx.strokeStyle = '#60A5FA'; ctx.lineWidth = 8; ctx.beginPath(); ctx.moveTo(c.x - dx * back, c.y - dy * back); ctx.lineTo(c.x - dx * (back + 6), c.y - dy * (back + 6)); ctx.stroke();
          ctx.lineCap = 'butt';
        }
        // Balls
        for (const b of tb.balls) if (!b.potted) drawBall(ctx, b.id, b.x, b.y, R);
        if (tb.inHand && myTurn && !cpuTurn()) { const c = cue(tb); ctx.strokeStyle = '#FACC15'; ctx.lineWidth = 2; ctx.setLineDash([4, 4]); ctx.beginPath(); ctx.arc(c.x, c.y, R + 10, 0, 7); ctx.stroke(); ctx.setLineDash([]); }
        // HUD
        for (const pl of [0, 1] as const) {
          const x = pl ? W - 230 : 14, active = tb.turn === pl && !over;
          ctx.fillStyle = active ? '#1D4ED8' : '#1E293B'; roundRect(ctx, x, 14, pl ? 110 : 216, 40, 10); ctx.fill();
          text(ctx, name(pl), x + 12, 41, 18, '#F8FAFC', 'left', 700);
          const gr = tb.groups[pl];
          const ids = gr ? tb.balls.filter(b => !b.potted && groupOf(b.id) === gr).map(b => b.id) : [];
          ids.forEach((id, i) => drawBall(ctx, id, (pl ? W - 230 : 14) + 10 + i * 24, 72, 9));
          if (!gr) text(ctx, t('open'), (pl ? W - 230 : 14) + 4, 78, 14, '#94A3B8', 'left', 600);
        }
        drawButton(ctx, menuBtn, '#334155');
        const status = over ? t('wins', { p: name(tb.winner as 0 | 1) }) : msg ? msg.s : cpuTurn() ? t('thinking') : tb.inHand ? t('inHand') : t('turnOf', { p: name(tb.turn) });
        text(ctx, !started && !over && !msg && mode >= 0 ? t('aim') : status, W / 2, BAR.y + BAR.h + 32, 17, msg || over ? '#FDE68A' : '#CBD5E1', 'center', 700);
        // Power bar
        ctx.fillStyle = '#1E293B'; roundRect(ctx, BAR.x, BAR.y, BAR.w, BAR.h, 12); ctx.fill();
        const pg = ctx.createLinearGradient(BAR.x, 0, BAR.x + BAR.w, 0); pg.addColorStop(0, '#22C55E'); pg.addColorStop(0.6, '#FACC15'); pg.addColorStop(1, '#EF4444');
        if (power > 0) { ctx.fillStyle = pg; roundRect(ctx, BAR.x, BAR.y, Math.max(24, BAR.w * power), BAR.h, 12); ctx.fill(); }
        text(ctx, `${t('power')} ${Math.round(power * 100)}%`, W / 2, BAR.y + 27, 16, '#F8FAFC', 'center', 700);
        if (over) {
          ctx.fillStyle = 'rgba(2,6,23,0.72)'; ctx.fillRect(0, 0, W, H);
          text(ctx, t('wins', { p: name(tb.winner as 0 | 1) }), W / 2, 420, 40, '#FDE68A', 'center', 800);
          if (tb.lastFoul === 'eight') text(ctx, t('eightEarly'), W / 2, 466, 20, '#FCA5A5', 'center', 600);
          if (mode < 3 && tb.winner === 0) text(ctx, t('best') + ': ' + game.best, W / 2, 510, 20, '#E2E8F0', 'center', 600);
          text(ctx, t('again'), W / 2, 580, 18, '#CBD5E1', 'center', 600);
        }
        if (mode === -1) {
          ctx.fillStyle = 'rgba(2,6,23,0.82)'; ctx.fillRect(0, 0, W, H);
          text(ctx, 'Cue Clash', W / 2, 220, 52, '#F8FAFC', 'center', 800);
          text(ctx, t('pick'), W / 2, 280, 22, '#CBD5E1', 'center', 600);
          modeBtns.forEach((b, i) => drawButton(ctx, b, i === 3 ? '#7C3AED' : ['#16A34A', '#2563EB', '#DC2626'][i]));
          for (let i = 1; i <= 15; i += 2) drawBall(ctx, i, 90 + (i - 1) * 30, 720, 13);
        }
      },
    };
  },
});

function drawBall(ctx: CanvasRenderingContext2D, id: number, x: number, y: number, r: number) {
  ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.arc(x + 2, y + 3, r, 0, 7); ctx.fill();
  const stripe = id > 8;
  ctx.fillStyle = stripe ? '#F8FAFC' : ballColor(id); ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
  if (stripe) {
    ctx.save(); ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.clip();
    ctx.fillStyle = ballColor(id); ctx.fillRect(x - r, y - r * 0.55, r * 2, r * 1.1); ctx.restore();
  }
  if (id > 0 && r >= 9) {
    ctx.fillStyle = '#F8FAFC'; ctx.beginPath(); ctx.arc(x, y, r * 0.5, 0, 7); ctx.fill();
    ctx.fillStyle = '#0F172A'; ctx.font = `700 ${Math.round(r * 0.62)}px system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(String(id), x, y + 0.5); ctx.textBaseline = 'alphabetic';
  }
  ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.beginPath(); ctx.arc(x - r * 0.35, y - r * 0.4, r * 0.28, 0, 7); ctx.fill();
}

export type { Group };
