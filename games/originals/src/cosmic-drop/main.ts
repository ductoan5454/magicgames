import { Game, createI18n, overlay, text, type Scene } from '@magic-games/game-engine';
import { DROP_Y, FLOOR, LEFT, LINE, MAX_LV, RADII, RIGHT, clampDropX, createDrop, drop, pileTop, step, type DropState } from './logic';

const W = 600, H = 800;
const NAMES = {
  en: ['Stardust', 'Pebble', 'Moonlet', 'Comet', 'Ice World', 'Rock World', 'Ocean World', 'Ringed World', 'Gas Giant', 'Sun', 'Galaxy'],
  vi: ['Bụi sao', 'Sỏi đá', 'Mặt trăng nhỏ', 'Sao chổi', 'Hành tinh băng', 'Hành tinh đá', 'Hành tinh đại dương', 'Hành tinh có vành', 'Hành tinh khí', 'Mặt trời', 'Thiên hà'],
};
const COLORS: Array<[string, string]> = [
  ['#E0E7FF', '#818CF8'], ['#D6D3D1', '#78716C'], ['#F1F5F9', '#94A3B8'], ['#A5F3FC', '#0891B2'], ['#E0F2FE', '#38BDF8'],
  ['#FDBA74', '#C2410C'], ['#6EE7B7', '#2563EB'], ['#FDE68A', '#B45309'], ['#F9A8D4', '#9333EA'], ['#FEF08A', '#F97316'], ['#C4B5FD', '#1E1B4B'],
];
const t = createI18n({
  en: { next: 'Next', goal: 'Largest: {name}', help: 'Move to aim, release or press Space to drop. Two of a kind fuse!' },
  vi: { next: 'Tiếp theo', goal: 'Lớn nhất: {name}', help: 'Di chuyển để ngắm, thả tay hoặc nhấn Space để thả. Hai vật giống nhau sẽ hợp nhất!' },
});
const lang = t('next') === 'Tiếp theo' ? 'vi' : 'en';

new Game({
  id: 'cosmic-drop', title: 'Cosmic Drop', width: W, height: H,
  capabilities: { gamepad: true },
  singleTouch: true,
  createScene(game): Scene {
    let s: DropState = createDrop((Date.now() & 0x7fffffff) >>> 0);
    let aim = W / 2, started = false, acc = 0, isBest = false, time = 0;
    let rings: Array<{ x: number; y: number; r: number; life: number; c: string }> = [];
    const stars = Array.from({ length: 70 }, (_, i) => [(i * 7919) % W, (i * 104729) % H, ((i * 31) % 3) + 1] as const);

    const doDrop = () => {
      if (s.over) { s = createDrop((Date.now() & 0x7fffffff) >>> 0); started = false; isBest = false; return; }
      if (!started) { started = true; game.sdk.gameStart(); }
      drop(s, aim);
    };
    return {
      onPointer(p) {
        if (p.kind === 'move' || p.kind === 'down') aim = p.x;
        if (p.kind === 'up') doDrop();
      },
      onDirection(d) { if (d === 'left') aim -= 24; if (d === 'right') aim += 24; if (d === 'down') doDrop(); aim = Math.max(LEFT, Math.min(RIGHT, aim)); },
      onAction() { doDrop(); },
      update(dt) {
        time += dt;
        acc += Math.min(dt, 0.1);
        while (acc >= 1 / 120) { acc -= 1 / 120; step(s, 1 / 120); }
        for (const e of s.events) {
          if (e.kind === 'merge') { rings.push({ x: e.x, y: e.y, r: RADII[e.lv]!, life: 0.5, c: COLORS[e.lv]![0] }); game.sound.tone(260 + e.lv * 70, 110, 'triangle', 0.09, 420 + e.lv * 80); }
          else if (e.kind === 'drop') game.sound.tone(500, 40, 'sine', 0.04);
          else if (e.kind === 'over') { isBest = game.recordScore(s.score); game.sdk.gameOver(s.score); game.sound.tone(200, 500, 'sawtooth', 0.1, 70); }
        }
        s.events = [];
        for (const r of rings) r.life -= dt;
        rings = rings.filter((r) => r.life > 0);
      },
      render(ctx) {
        const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#0B0B2B'); g.addColorStop(1, '#1E1048'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
        for (const [x, y, z] of stars) { ctx.globalAlpha = 0.3 + 0.25 * Math.sin(time * z + x); ctx.fillStyle = '#fff'; ctx.fillRect(x, y, z, z); }
        ctx.globalAlpha = 1;
        // Jar.
        ctx.fillStyle = 'rgba(148,163,184,0.08)'; ctx.fillRect(LEFT, LINE - 30, RIGHT - LEFT, FLOOR - LINE + 30);
        ctx.strokeStyle = 'rgba(203,213,225,0.55)'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(LEFT - 3, LINE - 40); ctx.lineTo(LEFT - 3, FLOOR + 3); ctx.lineTo(RIGHT + 3, FLOOR + 3); ctx.lineTo(RIGHT + 3, LINE - 40); ctx.stroke();
        const warn = pileTop(s) < LINE + 60;
        ctx.strokeStyle = s.danger > 0 ? `rgba(239,68,68,${0.5 + 0.5 * Math.sin(time * 14)})` : warn ? 'rgba(248,113,113,0.6)' : 'rgba(248,113,113,0.25)';
        ctx.setLineDash([10, 8]); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(LEFT, LINE); ctx.lineTo(RIGHT, LINE); ctx.stroke(); ctx.setLineDash([]);
        // Aim guide and the body about to drop.
        if (!s.over) {
          const ax = clampDropX(s.next, aim);
          ctx.strokeStyle = 'rgba(255,255,255,0.18)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(ax, DROP_Y); ctx.lineTo(ax, FLOOR); ctx.stroke();
          ctx.globalAlpha = s.cooldown > 0 ? 0.4 : 1; drawBody(ctx, ax, DROP_Y, s.next, time); ctx.globalAlpha = 1;
        }
        for (const o of s.bodies) drawBody(ctx, o.x, o.y, o.lv, time);
        for (const r of rings) { ctx.strokeStyle = r.c; ctx.globalAlpha = r.life * 2; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(r.x, r.y, r.r + (0.5 - r.life) * 70, 0, Math.PI * 2); ctx.stroke(); }
        ctx.globalAlpha = 1;
        // HUD.
        text(ctx, t('scoreN', { score: s.score }), 24, 34, 26, '#F8FAFC', 'left', 900);
        text(ctx, `${t('best')} ${Math.max(game.best, s.score)}`, 24, 64, 15, '#A5B4FC', 'left', 700);
        text(ctx, t('next'), W - 70, 24, 14, '#A5B4FC', 'center', 700);
        drawBody(ctx, W - 70, 66, s.after, time, Math.min(1, 24 / RADII[s.after]!));
        text(ctx, t('goal', { name: NAMES[lang][s.best]! }), W / 2, 30, 14, '#C7D2FE', 'center', 600);
        // Evolution strip.
        for (let i = 0; i <= MAX_LV; i++) drawBody(ctx, 150 + i * 30, 787, i, time, 8 / RADII[i]!);
        if (!started && !s.over) { text(ctx, t('help'), W / 2, 460, 16, '#E0E7FF', 'center', 600); }
        if (s.over) {
          overlay(ctx, W, H, t('gameOver'), isBest ? t('newBest', { score: s.score }) : t('scoreN', { score: s.score }));
          text(ctx, t('again'), W / 2, H / 2 + 60, 15, '#CBD5E1');
        }
      },
    };
  },
});

function drawBody(ctx: CanvasRenderingContext2D, x: number, y: number, lv: number, time: number, scale = 1) {
  const r = RADII[lv]! * scale, [light, dark] = COLORS[lv]!;
  if (lv === 9) { const glow = ctx.createRadialGradient(x, y, r * 0.6, x, y, r * 1.35); glow.addColorStop(0, 'rgba(253,224,71,0.5)'); glow.addColorStop(1, 'rgba(253,224,71,0)'); ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(x, y, r * 1.35, 0, Math.PI * 2); ctx.fill(); }
  const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.1, x, y, r);
  g.addColorStop(0, light); g.addColorStop(1, dark);
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  ctx.save(); ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.clip();
  if (lv === 1 || lv === 2 || lv === 5) { ctx.fillStyle = 'rgba(0,0,0,0.18)'; for (const [a, b, c] of [[0.3, -0.2, 0.22], [-0.35, 0.3, 0.16], [0.2, 0.45, 0.12]] as const) { ctx.beginPath(); ctx.arc(x + a * r, y + b * r, c * r, 0, Math.PI * 2); ctx.fill(); } }
  if (lv === 6) { ctx.fillStyle = '#16A34A'; ctx.beginPath(); ctx.ellipse(x - r * 0.3, y - r * 0.1, r * 0.35, r * 0.22, 0.4, 0, Math.PI * 2); ctx.fill(); ctx.beginPath(); ctx.ellipse(x + r * 0.35, y + r * 0.35, r * 0.25, r * 0.15, -0.3, 0, Math.PI * 2); ctx.fill(); }
  if (lv === 8) { ctx.fillStyle = 'rgba(255,255,255,0.18)'; for (let k = -2; k <= 2; k++) ctx.fillRect(x - r, y + k * r * 0.32 - r * 0.07, r * 2, r * 0.12); }
  if (lv === 10) { ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = Math.max(1, r * 0.06); ctx.beginPath(); for (let a = 0; a < 12; a += 0.15) { const rr = (a / 12) * r * 0.9; const px = x + Math.cos(a + time * 0.6) * rr, py = y + Math.sin(a + time * 0.6) * rr * 0.8; if (a === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py); } ctx.stroke(); }
  ctx.restore();
  if (lv === 3) { ctx.fillStyle = 'rgba(165,243,252,0.35)'; ctx.beginPath(); ctx.moveTo(x - r * 0.6, y - r * 0.7); ctx.lineTo(x - r * 2.1, y - r * 1.5); ctx.lineTo(x - r * 0.9, y - r * 0.2); ctx.fill(); }
  if (lv === 7) { ctx.strokeStyle = 'rgba(254,243,199,0.85)'; ctx.lineWidth = Math.max(1.5, r * 0.09); ctx.beginPath(); ctx.ellipse(x, y, r * 1.25, r * 0.32, -0.35, 0, Math.PI * 2); ctx.stroke(); }
  // Little face: everything up here is friendly.
  if (scale === 1 && r > 18) {
    ctx.fillStyle = 'rgba(15,23,42,0.75)';
    ctx.beginPath(); ctx.arc(x - r * 0.25, y - r * 0.05, r * 0.07, 0, Math.PI * 2); ctx.arc(x + r * 0.25, y - r * 0.05, r * 0.07, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(15,23,42,0.75)'; ctx.lineWidth = Math.max(1.5, r * 0.05); ctx.beginPath(); ctx.arc(x, y + r * 0.12, r * 0.16, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
  }
}
