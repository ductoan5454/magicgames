import { Game, createI18n, createRng, drawButton, hit, roundRect, text, type Scene } from '@magic-games/game-engine';
import { BAR, HALF_W, STAGES, cpuDive, cpuShot, goals, newMatch, nextKicker, resolveShot, scoreFor, swipeToShot, winner, type Match, type Outcome, type Pt } from './logic';

const W = 600, H = 1000;
const t = createI18n({
  en: { you: 'You', cpu: 'Rivals', quarter: 'Quarter-final', semi: 'Semi-final', final: 'Final', shoot: 'Swipe the ball towards the goal', keep: 'Tap where you want to dive', goal: 'GOAL!', save: 'SAVED!', post: 'Off the post!', miss: 'Missed!', saved: 'Great save!', conceded: 'Goal for the rivals', win: 'You win the shoot-out!', lose: 'Knocked out', champ: 'Champions!', next: 'Next round', play: 'Play', title: 'Penalty Clash', sub: 'Win three shoot-outs to lift the cup', sudden: 'Sudden death' },
  vi: { you: 'Bạn', cpu: 'Đối thủ', quarter: 'Tứ kết', semi: 'Bán kết', final: 'Chung kết', shoot: 'Vuốt quả bóng về phía khung thành', keep: 'Chạm vào chỗ bạn muốn bay người', goal: 'VÀO!', save: 'BỊ CẢN PHÁ!', post: 'Trúng cột dọc!', miss: 'Ra ngoài!', saved: 'Cản phá xuất sắc!', conceded: 'Đối thủ ghi bàn', win: 'Bạn thắng loạt sút luân lưu!', lose: 'Bị loại', champ: 'Vô địch!', next: 'Vòng tiếp theo', play: 'Chơi', title: 'Penalty Clash', sub: 'Thắng ba loạt luân lưu để nâng cúp', sudden: 'Đá luân lưu kiểu cái chết bất ngờ' },
});

const GX = 300, GLY = 400, PX = 62; // goal centre x, goal line y, pixels per metre
const sx = (x: number) => GX + x * PX, sy = (y: number) => GLY - y * PX;
const BALL0 = { x: 300, y: 840 };

type Phase = 'title' | 'aim' | 'fly' | 'runup' | 'shown' | 'end';

new Game({
  id: 'penalty-clash', title: 'Penalty Clash', width: W, height: H,
  capabilities: { gamepad: false, keyboard: false },
  singleTouch: true,
  createScene(game): Scene {
    const rng = createRng(Date.now() >>> 0);
    let stage = 0, m: Match = newMatch(), phase: Phase = 'title';
    let totalGoals = 0, totalSaves = 0, stagesWon = 0;
    // current kick
    let shot: Pt = { x: 0, y: 0 }, quick = 0.5, curve = 0, dive: Pt = { x: 0, y: 1 }, diveT = 0, kickT = 0, flightT = 0.7, clock = 0;
    let keeperTap: { p: Pt; at: number } | null = null, youKick = true, last: Outcome | null = null, msgT = 0;
    let swipe: { pts: { x: number; y: number; t: number }[] } | null = null;
    const btn = { x: 170, y: 600, w: 260, h: 66, label: '' };

    const startKick = () => {
      const w = winner(m);
      if (w) { phase = 'end'; if (w === 'you') stagesWon++; finish(w); return; }
      youKick = nextKicker(m) === 'you';
      clock = 0; keeperTap = null; last = null; dive = { x: 0, y: 1 }; diveT = 0;
      if (youKick) phase = 'aim';
      else {
        const s = cpuShot(rng, STAGES[stage]!.taker); shot = s.aim; quick = s.quick; curve = (rng() - 0.5) * 80;
        flightT = 0.95 - quick * 0.4; kickT = 1.1; phase = 'runup';
      }
    };
    const finish = (w: 'you' | 'cpu') => {
      const done = w === 'cpu' || stage === STAGES.length - 1;
      if (done) {
        const sc = scoreFor(stagesWon, totalGoals, totalSaves);
        game.recordScore(sc); game.sdk.gameOver(sc);
      }
      game.sound.chord(w === 'you' ? [523, 659, 784, 1047] : [330, 262, 196], 300);
    };
    const settle = () => {
      let o: Outcome;
      if (youKick) { o = resolveShot(shot, dive, quick); m.you.push(o); if (o === 'goal') totalGoals++; }
      else {
        // Where the player's keeper actually got to by the time the ball arrived.
        const arrive = kickT + flightT;
        let kp: Pt = { x: 0, y: 1 };
        if (keeperTap) { const k = Math.min(1, Math.max(0, (arrive - keeperTap.at) / 0.38)); kp = { x: keeperTap.p.x * k, y: 1 + (keeperTap.p.y - 1) * k }; }
        o = resolveShot(shot, kp, quick); m.cpu.push(o); if (o === 'save') totalSaves++;
        dive = kp;
      }
      last = o; msgT = 1.5; phase = 'shown';
      if ((youKick && o === 'goal') || (!youKick && o !== 'goal')) game.sound.chord([523, 784], 200); else game.sound.tone(200, 260, 'sawtooth', 0.06);
    };

    /** Ball position on screen at flight progress k (0..1). */
    const ballAt = (k: number) => {
      const ex = sx(shot.x), ey = sy(shot.y);
      const lift = Math.sin(Math.PI * k) * (30 + shot.y * 25);
      return { x: BALL0.x + (ex - BALL0.x) * k + Math.sin(Math.PI * k) * curve * 0.6, y: BALL0.y + (ey - BALL0.y) * (1 - (1 - k) * (1 - k)) - lift, r: 20 - 12 * k };
    };

    return {
      onPointer(p) {
        if (phase === 'title') { if (p.kind === 'up') { game.sdk.gameStart(); stage = 0; stagesWon = 0; totalGoals = 0; totalSaves = 0; m = newMatch(); startKick(); } return; }
        if (phase === 'end') {
          if (p.kind === 'up' && hit(btn, p.x, p.y)) {
            const w = winner(m);
            if (w === 'you' && stage < STAGES.length - 1) { stage++; m = newMatch(stage % 2 ? 'cpu' : 'you'); startKick(); }
            else phase = 'title';
          }
          return;
        }
        if (phase === 'aim') {
          if (p.lost) swipe = null;
          else if (p.kind === 'down' && Math.hypot(p.x - BALL0.x, p.y - BALL0.y) < 110) swipe = { pts: [{ x: p.x, y: p.y, t: performance.now() }] };
          else if (p.kind === 'move' && swipe) swipe.pts.push({ x: p.x, y: p.y, t: performance.now() });
          else if (p.kind === 'release' && swipe) {
            const pts = swipe.pts, a = pts[0]!, b = { x: p.x, y: p.y, t: performance.now() }; swipe = null;
            const dx = b.x - a.x, dy = b.y - a.y;
            if (dy > -50) return;
            // Curve: how far the swipe bowed away from a straight line, signed.
            let bow = 0; const L = Math.hypot(dx, dy) || 1;
            for (const q of pts) { const d = ((q.x - a.x) * dy - (q.y - a.y) * dx) / L; if (Math.abs(d) > Math.abs(bow)) bow = d; }
            const s = swipeToShot(dx, dy, b.t - a.t, -bow, rng);
            shot = s.aim; quick = s.quick; curve = -bow;
            flightT = 0.95 - quick * 0.45; clock = 0; kickT = 0;
            dive = cpuDive(rng, shot, STAGES[stage]!.keeper);
            phase = 'fly'; game.sound.tone(160, 80, 'triangle', 0.12);
          }
          return;
        }
        if ((phase === 'runup' || phase === 'fly') && !youKick && !keeperTap && p.kind === 'down') {
          const gx = (p.x - GX) / PX, gy = Math.max(0.15, Math.min(2.6, (GLY - p.y) / PX));
          keeperTap = { p: { x: Math.max(-HALF_W, Math.min(HALF_W, gx)), y: p.y > GLY + 40 ? 0.4 : gy }, at: clock };
        }
      },
      update(dt) {
        if (phase === 'title' || phase === 'end' || phase === 'aim') return;
        clock += dt;
        if (phase === 'runup' && clock >= kickT) { phase = 'fly'; game.sound.tone(160, 80, 'triangle', 0.12); }
        if (phase === 'fly' && youKick) diveT = Math.min(1, Math.max(0, (clock - 0.12) / 0.38));
        if (phase === 'fly' && !youKick && keeperTap) diveT = Math.min(1, Math.max(0, (clock - keeperTap.at) / 0.38));
        if (phase === 'fly' && clock >= kickT + flightT) settle();
        if (phase === 'shown' && (msgT -= dt) <= 0) startKick();
      },
      render(ctx) {
        // Sky, stands and pitch
        const sky = ctx.createLinearGradient(0, 0, 0, 240); sky.addColorStop(0, '#0F172A'); sky.addColorStop(1, '#1E3A8A');
        ctx.fillStyle = sky; ctx.fillRect(0, 0, W, 240);
        for (let r = 0; r < 4; r++) for (let i = 0; i < 40; i++) { ctx.fillStyle = ['#F43F5E', '#FACC15', '#38BDF8', '#F8FAFC', '#A3E635'][(i * 7 + r * 3) % 5]!; ctx.globalAlpha = 0.5; ctx.beginPath(); ctx.arc(8 + i * 15 + (r % 2) * 7, 150 + r * 18, 4, 0, 7); ctx.fill(); }
        ctx.globalAlpha = 1;
        ctx.fillStyle = '#1F7A3A'; ctx.fillRect(0, 230, W, H - 230);
        for (let i = 0; i < 8; i++) { ctx.fillStyle = i % 2 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.04)'; ctx.fillRect(0, 230 + i * 100, W, 100); }
        ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(0, GLY); ctx.lineTo(W, GLY); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(sx(-HALF_W - 1.8), GLY); ctx.lineTo(sx(-HALF_W - 3), 520); ctx.lineTo(sx(HALF_W + 3), 520); ctx.lineTo(sx(HALF_W + 1.8), GLY); ctx.stroke();
        ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(BALL0.x, BALL0.y + 16, 6, 3, 0, 0, 7); ctx.fill();
        // Goal: net then frame
        ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fillRect(sx(-HALF_W), sy(BAR), HALF_W * 2 * PX, BAR * PX);
        ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 1;
        for (let x = -HALF_W; x <= HALF_W; x += 0.35) { ctx.beginPath(); ctx.moveTo(sx(x), sy(BAR)); ctx.lineTo(sx(x), GLY); ctx.stroke(); }
        for (let y = 0; y <= BAR; y += 0.35) { ctx.beginPath(); ctx.moveTo(sx(-HALF_W), sy(y)); ctx.lineTo(sx(HALF_W), sy(y)); ctx.stroke(); }
        ctx.strokeStyle = '#F8FAFC'; ctx.lineWidth = 8; ctx.beginPath(); ctx.moveTo(sx(-HALF_W), GLY); ctx.lineTo(sx(-HALF_W), sy(BAR)); ctx.lineTo(sx(HALF_W), sy(BAR)); ctx.lineTo(sx(HALF_W), GLY); ctx.stroke();
        // Keeper (CPU in red when you shoot, you in yellow when keeping)
        const kp = { x: dive.x * diveT, y: 1 + (dive.y - 1) * diveT };
        const tgt = !youKick && keeperTap ? keeperTap.p : dive;
        const kpos = !youKick && keeperTap ? { x: tgt.x * diveT, y: 1 + (tgt.y - 1) * diveT } : kp;
        drawKeeper(ctx, sx(kpos.x), sy(kpos.y), (kpos.x / HALF_W) * 1.2, youKick ? '#DC2626' : '#FACC15');
        // Kicker during CPU run-up
        if (!youKick && (phase === 'runup' || phase === 'fly')) {
          const k = Math.min(1, clock / kickT), side = shot.x > 0 ? -1 : 1;
          const hint = stage === 0 ? side : 0;
          drawKicker(ctx, BALL0.x + (40 + hint * 30) * (1 - k) - 30 * (1 - k), BALL0.y + 60 + 80 * (1 - k));
        }
        // Ball
        let bp = { x: BALL0.x, y: BALL0.y, r: 20 };
        if (phase === 'fly') bp = ballAt(Math.min(1, (clock - kickT) / flightT));
        if (phase === 'shown') {
          const end = ballAt(1);
          if (last === 'goal') bp = { x: end.x, y: end.y - 6, r: 8 };
          else if (last === 'save') bp = { x: end.x + (end.x > GX ? 60 : -60), y: end.y + 90, r: 11 };
          else bp = end;
        }
        drawBall(ctx, bp.x, bp.y, bp.r);
        if (phase === 'aim' && swipe) { const lastPts = swipe.pts; ctx.strokeStyle = 'rgba(253,230,138,0.7)'; ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.beginPath(); lastPts.forEach((q, i) => (i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y))); ctx.stroke(); }
        // Scoreboard
        ctx.fillStyle = 'rgba(2,6,23,0.85)'; roundRect(ctx, 12, 12, W - 24, 116, 14); ctx.fill();
        text(ctx, t(STAGES[stage]!.name) + (m.you.length > 5 || m.cpu.length > 5 ? ` · ${t('sudden')}` : ''), W / 2, 40, 18, '#FDE68A', 'center', 700);
        for (const [row, who] of [[0, 'you'], [1, 'cpu']] as const) {
          const list = m[who], y = 72 + row * 36;
          text(ctx, t(who), 30, y + 6, 18, '#F8FAFC', 'left', 700);
          const n = Math.max(5, list.length);
          for (let i = 0; i < n; i++) {
            const o = list[i], x = 150 + i * (Math.min(34, 300 / n));
            ctx.fillStyle = o === undefined ? '#334155' : o === 'goal' ? '#22C55E' : '#EF4444';
            ctx.beginPath(); ctx.arc(x, y, 10, 0, 7); ctx.fill();
          }
          text(ctx, String(goals(list)), W - 34, y + 7, 24, '#F8FAFC', 'right', 800);
        }
        // Prompts and results
        if (phase === 'aim') text(ctx, t('shoot'), W / 2, 940, 20, '#F8FAFC', 'center', 700);
        if ((phase === 'runup' || phase === 'fly') && !youKick && !keeperTap) text(ctx, t('keep'), W / 2, 940, 20, '#FDE68A', 'center', 700);
        if (phase === 'shown' && last) {
          const good = youKick ? last === 'goal' : last !== 'goal';
          const s = youKick ? t(last) : last === 'goal' ? t('conceded') : last === 'save' ? t('saved') : t(last);
          ctx.fillStyle = good ? 'rgba(22,163,74,0.9)' : 'rgba(185,28,28,0.9)'; roundRect(ctx, 90, 560, 420, 80, 18); ctx.fill();
          text(ctx, s, W / 2, 612, 34, '#F8FAFC', 'center', 800);
        }
        if (phase === 'end') {
          const w = winner(m);
          ctx.fillStyle = 'rgba(2,6,23,0.75)'; ctx.fillRect(0, 0, W, H);
          const champ = w === 'you' && stage === STAGES.length - 1;
          text(ctx, champ ? t('champ') : w === 'you' ? t('win') : t('lose'), W / 2, 440, champ ? 48 : 32, w === 'you' ? '#FDE68A' : '#FCA5A5', 'center', 800);
          text(ctx, `${goals(m.you)} - ${goals(m.cpu)}`, W / 2, 510, 40, '#F8FAFC', 'center', 800);
          btn.label = w === 'you' && !champ ? t('next') : t('newGame');
          drawButton(ctx, btn, '#16A34A');
          if (w !== 'you' || champ) text(ctx, t('scoreN', { score: scoreFor(stagesWon, totalGoals, totalSaves) }) + `  ·  ${t('best')}: ${game.best}`, W / 2, 720, 18, '#CBD5E1', 'center', 600);
        }
        if (phase === 'title') {
          ctx.fillStyle = 'rgba(2,6,23,0.7)'; ctx.fillRect(0, 0, W, H);
          text(ctx, t('title'), W / 2, 470, 54, '#F8FAFC', 'center', 800);
          text(ctx, t('sub'), W / 2, 520, 20, '#FDE68A', 'center', 600);
          text(ctx, t('start'), W / 2, 600, 18, '#CBD5E1', 'center', 600);
          if (game.best) text(ctx, `${t('best')}: ${game.best}`, W / 2, 640, 18, '#94A3B8', 'center', 600);
        }
      },
    };
  },
});

function drawBall(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  ctx.fillStyle = '#F8FAFC'; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
  ctx.fillStyle = '#0F172A';
  ctx.beginPath(); for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + i * 2 * Math.PI / 5; const px = x + Math.cos(a) * r * 0.38, py = y + Math.sin(a) * r * 0.38; i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); } ctx.fill();
  ctx.strokeStyle = '#94A3B8'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.stroke();
}
function drawKeeper(ctx: CanvasRenderingContext2D, x: number, y: number, tilt: number, color: string) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(tilt);
  ctx.fillStyle = color; roundRect(ctx, -16, -30, 32, 46, 10); ctx.fill();
  ctx.fillStyle = '#1F2937'; ctx.fillRect(-14, 14, 11, 34); ctx.fillRect(3, 14, 11, 34);
  ctx.strokeStyle = color; ctx.lineWidth = 9; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-14, -24); ctx.lineTo(-38, -48); ctx.moveTo(14, -24); ctx.lineTo(38, -48); ctx.stroke();
  ctx.fillStyle = '#F8FAFC'; ctx.beginPath(); ctx.arc(-40, -50, 7, 0, 7); ctx.arc(40, -50, 7, 0, 7); ctx.fill();
  ctx.fillStyle = '#F2C29B'; ctx.beginPath(); ctx.arc(0, -42, 12, 0, 7); ctx.fill();
  ctx.restore();
}
function drawKicker(ctx: CanvasRenderingContext2D, x: number, y: number) {
  ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.ellipse(x, y + 40, 26, 9, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#2563EB'; roundRect(ctx, x - 22, y - 40, 44, 56, 12); ctx.fill();
  ctx.fillStyle = '#F8FAFC'; ctx.fillRect(x - 20, y + 14, 16, 26); ctx.fillRect(x + 4, y + 14, 16, 26);
  ctx.fillStyle = '#7C4A2D'; ctx.beginPath(); ctx.arc(x, y - 56, 16, 0, 7); ctx.fill();
}
