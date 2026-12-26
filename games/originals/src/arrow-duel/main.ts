import { Game, createI18n, overlay, roundRect, text, type Scene } from '@magic-games/game-engine';
import { GROUND, MAX_POWER, aiAim, bodyBox, createDuel, headPos, nextTurn, shoot, simulate, step, type Archer, type Duel } from './logic';

const W = 800, H = 450, SCALE = 0.72;
const t = createI18n({
  en: { you: 'You', foe: 'Rival {n}', wind: 'Wind', help: 'Drag back to draw the bow, let go to shoot', head: 'HEADSHOT! -{n}', hit: 'Hit! -{n}', miss: 'Missed', win: 'You won the duel!', lose: 'You were defeated', next: 'Tap for the next rival', aim: '{a}° · {p}%' },
  vi: { you: 'Bạn', foe: 'Đối thủ {n}', wind: 'Gió', help: 'Kéo ngược để giương cung, thả tay để bắn', head: 'TRÚNG ĐẦU! -{n}', hit: 'Trúng! -{n}', miss: 'Trượt rồi', win: 'Bạn thắng trận đấu!', lose: 'Bạn đã thua', next: 'Chạm để gặp đối thủ tiếp theo', aim: '{a}° · {p}%' },
});

new Game({
  id: 'arrow-duel', title: 'Arrow Duel', width: W, height: H,
  capabilities: { gamepad: false, keyboard: false },
  singleTouch: true,
  createScene(game): Scene {
    const seed = () => (Date.now() & 0x7fffffff) >>> 0;
    let round = 0, d: Duel = createDuel(round, seed());
    let drag: { x: number; y: number; cx: number; cy: number } | null = null;
    let camX = 0, acc = 0, wait = 0, aiDelay = 0, started = false, isBest = false;
    let popup: { text: string; color: string; t: number } | null = null;
    let stuck: Array<{ x: number; y: number; vx: number; vy: number; who: number }> = [];

    const aimFrom = (dr: { x: number; y: number; cx: number; cy: number }) => {
      const dx = dr.x - dr.cx, dy = dr.cy - dr.y; // pulling back and down aims forward and up
      const angle = Math.max(-0.3, Math.min(1.4, Math.atan2(dy, Math.max(1, dx))));
      const power = Math.min(MAX_POWER, Math.hypot(dx, dy) * 4.2);
      return { angle, power };
    };
    const newDuel = (r: number) => { round = r; d = createDuel(round, seed()); stuck = []; camX = 0; wait = 0; };

    return {
      onPointer(p) {
        if (d.over) { if (p.kind === 'up' && wait <= 0) { if (d.winner === 0) newDuel(round + 1); else { newDuel(0); isBest = false; } } return; }
        if (d.turn !== 0 || d.arrow) return;
        if (p.lost) { drag = null; return; }
        if (p.kind === 'down') drag = { x: p.x, y: p.y, cx: p.x, cy: p.y };
        if ((p.kind === 'move' || p.kind === 'release') && drag) { drag.cx = p.x; drag.cy = p.y; }
        if (p.kind === 'release' && drag) {
          const a = aimFrom(drag); drag = null;
          if (a.power < 200) return;
          if (!started) { started = true; game.sdk.gameStart(); }
          shoot(d, a.angle, a.power);
        }
      },
      update(dt) {
        acc += Math.min(dt, 0.1);
        while (acc >= 1 / 120) { acc -= 1 / 120; step(d, 1 / 120); }
        for (const e of d.events) {
          if (e.kind === 'shoot') game.sound.tone(800, 80, 'triangle', 0.06, 300);
          else if (e.kind === 'hit') {
            popup = { text: t(e.head ? 'head' : 'hit', { n: e.dmg }), color: e.who === 1 ? '#15803D' : '#B91C1C', t: 1.2 };
            game.sound.tone(e.head ? 180 : 240, 160, 'square', 0.1, 90);
          } else if (e.kind === 'miss') { popup = { text: t('miss'), color: '#7C2D12', t: 0.9 }; game.sound.tone(300, 60, 'sine', 0.05); }
          else if (e.kind === 'ko') {
            if (e.who === 1) { game.sound.chord([523, 659, 784, 1047], 300); }
            else { isBest = game.recordScore(round * 100); game.sdk.gameOver(round * 100); game.sound.tone(200, 600, 'sawtooth', 0.1, 70); }
          }
        }
        d.events = [];
        if (d.arrow && !d.arrow.live && wait <= 0) wait = 0.9;
        if (wait > 0) {
          wait -= dt;
          if (wait <= 0 && d.arrow && !d.over) {
            stuck.push({ x: d.arrow.x, y: d.arrow.y, vx: d.arrow.vx, vy: d.arrow.vy, who: d.arrow.owner });
            nextTurn(d); aiDelay = d.turn === 1 ? 1.0 : 0;
          }
        }
        if (!d.over && d.turn === 1 && !d.arrow) { aiDelay -= dt; if (aiDelay <= 0) { const a = aiAim(d); shoot(d, a.angle, a.power); } }
        // Camera: the shooter while aiming, the arrow while it flies.
        const focus = d.arrow ? d.arrow.x : d.archers[d.turn].x + (d.turn === 0 ? 260 : -260);
        const target = Math.max(0, focus - W / SCALE / 2);
        camX += (target - camX) * Math.min(1, dt * (d.arrow?.live ? 6 : 2.5));
        if (popup && (popup.t -= dt) <= 0) popup = null;
      },
      render(ctx) {
        const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#FDBA74'); g.addColorStop(0.6, '#FDE68A'); g.addColorStop(1, '#FEF3C7'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = 'rgba(180,83,9,0.25)'; ctx.beginPath(); ctx.moveTo(0, H);
        for (let x = 0; x <= W; x += 20) ctx.lineTo(x, 300 + Math.sin((x + camX * 0.3) / 120) * 30); ctx.lineTo(W, H); ctx.fill();
        ctx.save(); ctx.scale(SCALE, SCALE); ctx.translate(-camX, 0);
        ctx.fillStyle = '#78350F'; ctx.fillRect(camX - 50, GROUND, W / SCALE + 100, H / SCALE);
        for (const a of d.archers) { ctx.fillStyle = '#92400E'; ctx.fillRect(a.x - 40, a.y, 80, GROUND - a.y); ctx.fillStyle = '#A16207'; ctx.fillRect(a.x - 44, a.y, 88, 10); }
        for (const s of stuck) drawArrow(ctx, s.x, s.y, Math.atan2(s.vy, s.vx), s.who);
        d.archers.forEach((a, i) => drawArcher(ctx, a, i, i === d.turn && !d.arrow ? (i === 0 && drag ? aimFrom(drag).angle : 0.4) : 0.3));
        if (d.arrow) drawArrow(ctx, d.arrow.x, d.arrow.y, Math.atan2(d.arrow.vy, d.arrow.vx), d.arrow.owner);
        if (drag && d.turn === 0) {
          const a = aimFrom(drag);
          const path = simulate(d, a.angle, a.power, 0).path;
          path.slice(0, 16).forEach((pt, i) => { if (i % 2) return; ctx.fillStyle = `rgba(255,255,255,${0.9 - i * 0.05})`; ctx.beginPath(); ctx.arc(pt.x, pt.y, 5, 0, Math.PI * 2); ctx.fill(); });
        }
        ctx.restore();
        // HUD.
        const bar = (x: number, label: string, hp: number, max: number, color: string, alignRight: boolean) => {
          text(ctx, label, alignRight ? x + 200 : x, 22, 15, '#422006', alignRight ? 'right' : 'left', 800);
          ctx.fillStyle = 'rgba(0,0,0,0.2)'; roundRect(ctx, x, 34, 200, 14, 7); ctx.fill();
          ctx.fillStyle = color; roundRect(ctx, alignRight ? x + 200 * (1 - hp / max) : x, 34, 200 * (hp / max), 14, 7); ctx.fill();
        };
        bar(20, `${t('you')} · ${d.archers[0].hp}`, d.archers[0].hp, 100, '#22C55E', false);
        bar(W - 220, `${t('foe', { n: round + 1 })} · ${d.archers[1].hp}`, d.archers[1].hp, 100 + Math.min(100, round * 10), '#EF4444', true);
        const wv = d.wind;
        text(ctx, t('wind'), W / 2, 22, 13, '#422006', 'center', 800);
        ctx.strokeStyle = '#422006'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(W / 2 - wv * 0.3, 40); ctx.lineTo(W / 2 + wv * 0.3, 40); ctx.stroke();
        if (Math.abs(wv) > 5) { const s = Math.sign(wv); ctx.beginPath(); ctx.moveTo(W / 2 + wv * 0.3, 40); ctx.lineTo(W / 2 + wv * 0.3 - s * 8, 34); ctx.lineTo(W / 2 + wv * 0.3 - s * 8, 46); ctx.fillStyle = '#422006'; ctx.fill(); }
        if (drag) { const a = aimFrom(drag); text(ctx, t('aim', { a: Math.round((a.angle * 180) / Math.PI), p: Math.round((a.power / MAX_POWER) * 100) }), W / 2, H - 24, 18, '#422006', 'center', 800); }
        if (!started) text(ctx, t('help'), W / 2, 80, 16, '#422006', 'center', 700);
        if (popup) { ctx.globalAlpha = Math.min(1, popup.t * 2); text(ctx, popup.text, W / 2, 120, 30, popup.color, 'center', 900); ctx.globalAlpha = 1; }
        if (d.over && wait <= 0) {
          overlay(ctx, W, H, d.winner === 0 ? t('win') : t('lose'), d.winner === 0 ? t('next') : isBest ? t('newBest', { score: round * 100 }) : t('scoreN', { score: round * 100 }));
          if (d.winner !== 0) text(ctx, t('again'), W / 2, H / 2 + 56, 14, '#CBD5E1');
        }
      },
    };
  },
});

function drawArrow(ctx: CanvasRenderingContext2D, x: number, y: number, ang: number, who: number) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
  ctx.strokeStyle = '#3F2A14'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-38, 0); ctx.lineTo(0, 0); ctx.stroke();
  ctx.fillStyle = '#64748B'; ctx.beginPath(); ctx.moveTo(4, 0); ctx.lineTo(-6, -5); ctx.lineTo(-6, 5); ctx.fill();
  ctx.fillStyle = who === 0 ? '#22C55E' : '#EF4444'; ctx.fillRect(-40, -4, 8, 8);
  ctx.restore();
}

function drawArcher(ctx: CanvasRenderingContext2D, a: Archer, i: number, aim: number) {
  const col = i === 0 ? '#166534' : '#991B1B', f = a.facing;
  const h = headPos(a), b = bodyBox(a);
  if (a.hp <= 0) { ctx.save(); ctx.translate(a.x, a.y); ctx.rotate(f * -1.4); ctx.translate(-a.x, -a.y); }
  ctx.strokeStyle = col; ctx.lineWidth = 7; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(a.x, b.y + 6); ctx.lineTo(a.x, a.y - 20); ctx.moveTo(a.x, a.y - 20); ctx.lineTo(a.x - 10, a.y); ctx.moveTo(a.x, a.y - 20); ctx.lineTo(a.x + 10, a.y); ctx.stroke();
  // Bow arm.
  const ax = a.x + f * Math.cos(aim) * 26, ay = b.y + 14 - Math.sin(aim) * 26;
  ctx.beginPath(); ctx.moveTo(a.x, b.y + 14); ctx.lineTo(ax, ay); ctx.stroke();
  const dir = f > 0 ? -aim : Math.PI + aim;
  ctx.strokeStyle = '#78350F'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(ax - Math.cos(dir) * 10, ay - Math.sin(dir) * 10, 22, dir - 1.2, dir + 1.2); ctx.stroke();
  ctx.fillStyle = '#FCD34D'; ctx.beginPath(); ctx.arc(h.x, h.y, 13, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = col; ctx.beginPath(); ctx.arc(h.x, h.y - 3, 14, Math.PI, 0); ctx.fill();
  ctx.fillStyle = '#0F172A'; ctx.fillRect(h.x + f * 4 - 1.5, h.y - 2, 3, 4);
  if (a.hp <= 0) ctx.restore();
}
