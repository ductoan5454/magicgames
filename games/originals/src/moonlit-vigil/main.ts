import { Game, createI18n, overlay, roundRect, text, type Scene } from '@magic-games/game-engine';
import { DAWN, MAX_LV, PLAYER_R, choose, createRun, magnetR, maxHp, novaRadius, orbAngle, orbCount, orbRadius, score, step, xpNeed, type Enemy, type Run, type UpgradeId } from './logic';

const W = 600, H = 860;
const t = createI18n({
  en: {
    help: 'Drag anywhere (or WASD / arrows) to move. Your spells fire by themselves.',
    pick: 'Level {n}! Choose a blessing', dawn: 'Dawn has come!', survived: 'Survived {m}:{s}', kills: '{n} creatures', elite: 'A Night Warden approaches!',
    bolt: 'Star Bolt', bolt_d: 'Fires at the nearest creature. More bolts, then piercing.',
    orbs: 'Moon Orbs', orbs_d: 'Orbs circle you and strike what they touch.',
    nova: 'Lunar Nova', nova_d: 'A pulse that hurts and pushes back nearby creatures.',
    thorns: 'Bramble Ward', thorns_d: 'Hurts creatures that stand close to you.',
    heart: 'Hearty', heart_d: '+25 max health and heal 25.',
    boots: 'Swift Steps', boots_d: '+10% move speed.',
    magnet: 'Starlight Pull', magnet_d: 'Collect sparks from further away.',
    focus: 'Focus', focus_d: 'Spells recharge 10% faster.',
    might: 'Might', might_d: '+15% spell damage.',
    mend: 'Moonmend', mend_d: 'Slowly regain health.',
    newTag: 'NEW', lv: 'Lv {n}',
  },
  vi: {
    help: 'Kéo ở bất kỳ đâu (hoặc WASD / phím mũi tên) để di chuyển. Phép tự bắn.',
    pick: 'Lên cấp {n}! Chọn một phước lành', dawn: 'Bình minh đã tới!', survived: 'Sống sót {m}:{s}', kills: 'Hạ {n} quái', elite: 'Trùm Gác Đêm đang tới!',
    bolt: 'Tia Sao', bolt_d: 'Bắn vào quái gần nhất. Nâng cấp thêm tia, rồi xuyên thấu.',
    orbs: 'Cầu Trăng', orbs_d: 'Các quả cầu xoay quanh, đánh mọi thứ chạm vào.',
    nova: 'Sóng Nguyệt', nova_d: 'Xung lực gây sát thương và đẩy lùi quái gần.',
    thorns: 'Gai Bảo Hộ', thorns_d: 'Gây sát thương cho quái đứng sát bạn.',
    heart: 'Tim Khỏe', heart_d: '+25 máu tối đa và hồi 25 máu.',
    boots: 'Bước Nhanh', boots_d: '+10% tốc độ chạy.',
    magnet: 'Hút Ánh Sao', magnet_d: 'Hút tia sáng từ xa hơn.',
    focus: 'Tập Trung', focus_d: 'Phép hồi nhanh hơn 10%.',
    might: 'Sức Mạnh', might_d: '+15% sát thương phép.',
    mend: 'Trăng Chữa Lành', mend_d: 'Hồi máu từ từ.',
    newTag: 'MỚI', lv: 'Cấp {n}',
  },
});

const ICON: Record<UpgradeId, string> = { bolt: '#FDE047', orbs: '#93C5FD', nova: '#C4B5FD', thorns: '#4ADE80', heart: '#F87171', boots: '#FDBA74', magnet: '#67E8F9', focus: '#F0ABFC', might: '#FB923C', mend: '#86EFAC' };
const COL: Record<Enemy['kind'], string> = { wisp: '#A78BFA', bat: '#475569', slime: '#22C55E', golem: '#78716C', elite: '#BE123C' };
const card = (i: number) => ({ x: 50, y: 250 + i * 150, w: W - 100, h: 130 });

new Game({
  id: 'moonlit-vigil', title: 'Moonlit Vigil', width: W, height: H,
  capabilities: { gamepad: false, keyboard: true },
  createScene(game): Scene {
    const seed = () => (Date.now() & 0x7fffffff) >>> 0;
    let r: Run = createRun(seed());
    let started = false, isBest = false, endT = 0, banner: { s: string; t: number } | null = null;
    let joy: { x: number; y: number; cx: number; cy: number } | null = null;
    const keys = new Set<string>();
    let armed = false; // a card is only picked by a fresh tap, never by lifting the finger that was steering
    let pops: Array<{ x: number; y: number; t: number }> = [];

    const restart = () => { r = createRun(seed()); started = false; isBest = false; endT = 0; joy = null; };
    const pick = (i: number) => { const c = r.choices?.[i]; if (c) { choose(r, c); game.sound.chord([660, 880, 1100], 160); } };

    return {
      onPointer(p) {
        if (r.over) { if (p.kind === 'up' && endT > 0.8) restart(); return; }
        if (r.choices) { if (p.kind === 'down') armed = true; if (p.kind === 'up' && armed) { const n = r.choices.length; for (let i = 0; i < n; i++) { const c = card(i); if (p.x > c.x && p.x < c.x + c.w && p.y > c.y && p.y < c.y + c.h) { pick(i); break; } } } return; }
        if (p.kind === 'down') { joy = { x: p.x, y: p.y, cx: p.x, cy: p.y }; if (!started) { started = true; game.sdk.gameStart(); } }
        else if ((p.kind === 'move' || p.kind === 'long') && joy) { joy.cx = p.x; joy.cy = p.y; }
        else if (p.kind === 'release' || p.kind === 'up') joy = null;
      },
      onKey(code) {
        if (r.over) { if ((code === 'Space' || code === 'Enter') && endT > 0.8) restart(); return; }
        if (r.choices) { const n = ['Digit1', 'Digit2', 'Digit3'].indexOf(code); if (n >= 0) pick(n); return; }
        keys.add(code); if (!started) { started = true; game.sdk.gameStart(); }
      },
      onKeyUp(code) { keys.delete(code); },
      update(dt) {
        const d = Math.min(dt, 0.05);
        let mx = 0, my = 0;
        if (keys.has('KeyA') || keys.has('ArrowLeft')) mx -= 1;
        if (keys.has('KeyD') || keys.has('ArrowRight')) mx += 1;
        if (keys.has('KeyW') || keys.has('ArrowUp')) my -= 1;
        if (keys.has('KeyS') || keys.has('ArrowDown')) my += 1;
        if (joy) { const dx = joy.cx - joy.x, dy = joy.cy - joy.y, l = Math.hypot(dx, dy); if (l > 6) { mx = dx / Math.max(l, 50); my = dy / Math.max(l, 50); } }
        if (started) { step(r, d / 2, mx, my); step(r, d / 2, mx, my); }
        let hits = 0;
        for (const e of r.events) {
          if (e === 'shoot') game.sound.tone(880, 40, 'triangle', 0.03, 1320);
          else if (e === 'hit') hits++;
          else if (e === 'kill') pops.push({ x: 0, y: 0, t: 0 });
          else if (e === 'gem') game.sound.tone(1200 + Math.random() * 300, 30, 'sine', 0.025);
          else if (e === 'level') { game.sound.chord([523, 784, 1047], 220); armed = false; joy = null; }
          else if (e === 'hurt') game.sound.tone(140, 90, 'sawtooth', 0.06);
          else if (e === 'nova') game.sound.tone(300, 200, 'sine', 0.05, 120);
          else if (e === 'elite') { banner = { s: t('elite'), t: 2.2 }; game.sound.tone(90, 600, 'sawtooth', 0.09, 60); }
          else if (e === 'over' || e === 'win') {
            isBest = game.recordScore(score(r)); game.sdk.gameOver(score(r));
            if (e === 'win') { banner = { s: t('dawn'), t: 3 }; game.sound.chord([523, 659, 784, 1047, 1319], 600); }
            else game.sound.tone(220, 600, 'sawtooth', 0.1, 70);
          }
        }
        if (hits) game.sound.tone(200, 25, 'square', 0.02);
        r.events = [];
        pops = pops.filter((p) => (p.t += dt) < 0.3);
        if (banner && (banner.t -= dt) <= 0) banner = null;
        if (r.over) endT += dt;
      },
      render(ctx) {
        const camX = r.x - W / 2, camY = r.y - H / 2;
        // Night ground with a scrolling grass pattern so movement reads clearly.
        const night = Math.min(1, r.t / DAWN);
        ctx.fillStyle = `rgb(${14 + night * 20},${22 + night * 14},${38 + night * 20})`; ctx.fillRect(0, 0, W, H);
        const tile = 80, ox = -((camX % tile) + tile) % tile, oy = -((camY % tile) + tile) % tile;
        for (let gx = ox; gx < W; gx += tile) for (let gy = oy; gy < H; gy += tile) {
          const wx = Math.round((gx + camX) / tile), wy = Math.round((gy + camY) / tile), h = ((wx * 73856093) ^ (wy * 19349663)) >>> 0;
          ctx.fillStyle = 'rgba(134,239,172,0.07)'; ctx.fillRect(gx + (h % 50), gy + ((h >> 8) % 50), 3, 8);
          if (h % 7 === 0) { ctx.fillStyle = 'rgba(253,230,138,0.12)'; ctx.beginPath(); ctx.arc(gx + ((h >> 4) % 60), gy + ((h >> 12) % 60), 2, 0, 7); ctx.fill(); }
        }
        ctx.save(); ctx.translate(-camX, -camY);
        // Sparks.
        for (const g of r.gems) { ctx.fillStyle = g.v >= 3 ? '#F472B6' : g.v >= 2 ? '#38BDF8' : '#A3E635'; ctx.save(); ctx.translate(g.x, g.y); ctx.rotate(Math.PI / 4); ctx.fillRect(-4, -4, 8, 8); ctx.restore(); }
        // Novas and thorns.
        for (const n of r.novas) { ctx.strokeStyle = `rgba(196,181,253,${n.t * 2.5})`; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(r.x, r.y, n.r, 0, 7); ctx.stroke(); }
        if (r.up.thorns) { ctx.strokeStyle = 'rgba(74,222,128,0.25)'; ctx.setLineDash([4, 8]); ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(r.x, r.y, 54 + r.up.thorns * 8, r.t, r.t + 7); ctx.stroke(); ctx.setLineDash([]); }
        // Creatures.
        for (const e of r.enemies) {
          const bob = Math.sin(r.t * 8 + e.id) * 2;
          ctx.fillStyle = e.hitT > 0 ? '#FFFFFF' : COL[e.kind];
          if (e.kind === 'bat') { ctx.beginPath(); ctx.moveTo(e.x - e.r * 1.6, e.y + bob); ctx.lineTo(e.x, e.y - 4); ctx.lineTo(e.x + e.r * 1.6, e.y + bob); ctx.lineTo(e.x, e.y + 6); ctx.fill(); }
          else if (e.kind === 'slime') { ctx.beginPath(); ctx.ellipse(e.x, e.y + 4, e.r, e.r * 0.75 + bob * 0.5, 0, Math.PI, 0); ctx.lineTo(e.x + e.r, e.y + 8); ctx.lineTo(e.x - e.r, e.y + 8); ctx.fill(); }
          else if (e.kind === 'golem' || e.kind === 'elite') { roundRect(ctx, e.x - e.r, e.y - e.r, e.r * 2, e.r * 2, e.r * 0.4); ctx.fill(); }
          else { ctx.globalAlpha = 0.85; ctx.beginPath(); ctx.arc(e.x, e.y + bob, e.r, 0, 7); ctx.fill(); ctx.globalAlpha = 1; }
          ctx.fillStyle = e.kind === 'elite' ? '#FDE047' : '#FEF2F2'; ctx.fillRect(e.x - 5, e.y - 3 + bob * 0.3, 3, 3); ctx.fillRect(e.x + 2, e.y - 3 + bob * 0.3, 3, 3);
          if (e.kind === 'elite' || (e.kind === 'golem' && e.hp < e.max)) { ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(e.x - e.r, e.y - e.r - 10, e.r * 2, 4); ctx.fillStyle = '#F43F5E'; ctx.fillRect(e.x - e.r, e.y - e.r - 10, (e.r * 2 * Math.max(0, e.hp)) / e.max, 4); }
        }
        // Bolts.
        for (const s of r.shots) { ctx.fillStyle = '#FDE047'; ctx.beginPath(); ctx.arc(s.x, s.y, 5, 0, 7); ctx.fill(); ctx.strokeStyle = 'rgba(253,224,71,0.4)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(s.x, s.y); ctx.lineTo(s.x - s.vx * 0.03, s.y - s.vy * 0.03); ctx.stroke(); }
        // Player: a little lantern-bearer in a cloak.
        const hurt = r.hurtT > 0.2;
        ctx.fillStyle = 'rgba(253,230,138,0.08)'; ctx.beginPath(); ctx.arc(r.x, r.y, magnetR(r), 0, 7); ctx.fill();
        ctx.fillStyle = hurt ? '#FCA5A5' : '#6366F1'; ctx.beginPath(); ctx.moveTo(r.x, r.y - 18); ctx.lineTo(r.x + 13, r.y + 14); ctx.lineTo(r.x - 13, r.y + 14); ctx.fill();
        ctx.fillStyle = '#FDE68A'; ctx.beginPath(); ctx.arc(r.x, r.y - 14, 7, 0, 7); ctx.fill();
        const lx = r.x + Math.cos(r.face) * 16, ly = r.y + Math.sin(r.face) * 10;
        ctx.fillStyle = '#FACC15'; ctx.shadowColor = '#FACC15'; ctx.shadowBlur = 14; ctx.beginPath(); ctx.arc(lx, ly, 4.5, 0, 7); ctx.fill(); ctx.shadowBlur = 0;
        // Orbs.
        const n = orbCount(r), OR = orbRadius(r), a0 = orbAngle(r);
        for (let i = 0; i < n; i++) { const a = a0 + (i / n) * Math.PI * 2; ctx.fillStyle = '#BFDBFE'; ctx.shadowColor = '#93C5FD'; ctx.shadowBlur = 12; ctx.beginPath(); ctx.arc(r.x + Math.cos(a) * OR, r.y + Math.sin(a) * OR, 10, 0, 7); ctx.fill(); ctx.shadowBlur = 0; }
        void novaRadius; void PLAYER_R;
        ctx.restore();
        // Vignette.
        const v = ctx.createRadialGradient(W / 2, H / 2, 200, W / 2, H / 2, 560); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.55)'); ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
        // HUD: xp bar, timer, health.
        ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fillRect(0, 0, W, 12); ctx.fillStyle = '#A3E635'; ctx.fillRect(0, 0, (W * Math.min(1, r.xp / xpNeed(r.level))), 12);
        const left = Math.max(0, DAWN - r.t), mm = Math.floor(left / 60), ss = String(Math.floor(left % 60)).padStart(2, '0');
        text(ctx, `${mm}:${ss}`, W / 2, 48, 30, '#F8FAFC', 'center', 900);
        text(ctx, t('lv', { n: r.level }), 20, 44, 18, '#D9F99D', 'left', 800);
        text(ctx, t('kills', { n: r.kills }), W - 20, 44, 15, '#E2E8F0', 'right', 700);
        ctx.fillStyle = 'rgba(0,0,0,0.5)'; roundRect(ctx, W / 2 - 40, H / 2 + 26, 80, 7, 3); ctx.fill();
        ctx.fillStyle = r.hp / maxHp(r) < 0.3 ? '#F43F5E' : '#22C55E'; roundRect(ctx, W / 2 - 40, H / 2 + 26, (80 * Math.max(0, r.hp)) / maxHp(r), 7, 3); ctx.fill();
        // Owned upgrades along the bottom.
        let ix = 20;
        for (const k of Object.keys(MAX_LV) as UpgradeId[]) if (r.up[k]) { ctx.fillStyle = ICON[k]; roundRect(ctx, ix, H - 44, 28, 28, 7); ctx.fill(); text(ctx, String(r.up[k]), ix + 14, H - 24, 14, '#0F172A', 'center', 900); ix += 34; }
        if (joy) { ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(joy.x, joy.y, 50, 0, 7); ctx.stroke(); const dx = joy.cx - joy.x, dy = joy.cy - joy.y, l = Math.min(50, Math.hypot(dx, dy)), a = Math.atan2(dy, dx); ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.beginPath(); ctx.arc(joy.x + Math.cos(a) * l, joy.y + Math.sin(a) * l, 20, 0, 7); ctx.fill(); }
        if (!started) { ctx.fillStyle = 'rgba(15,23,42,0.6)'; roundRect(ctx, 40, H - 200, W - 80, 70, 16); ctx.fill(); text(ctx, t('help'), W / 2, H - 158, 15, '#E0E7FF', 'center', 700); }
        if (banner) { ctx.globalAlpha = Math.min(1, banner.t); text(ctx, banner.s, W / 2, 150, 26, '#FDE68A', 'center', 900); ctx.globalAlpha = 1; }
        // Upgrade picker.
        if (r.choices) {
          ctx.fillStyle = 'rgba(2,6,23,0.78)'; ctx.fillRect(0, 0, W, H);
          text(ctx, t('pick', { n: r.level }), W / 2, 200, 26, '#FDE68A', 'center', 900);
          r.choices.forEach((k, i) => {
            const c = card(i);
            ctx.fillStyle = '#1E293B'; roundRect(ctx, c.x, c.y, c.w, c.h, 18); ctx.fill();
            ctx.strokeStyle = ICON[k]; ctx.lineWidth = 3; roundRect(ctx, c.x, c.y, c.w, c.h, 18); ctx.stroke();
            ctx.fillStyle = ICON[k]; roundRect(ctx, c.x + 18, c.y + 30, 70, 70, 14); ctx.fill();
            text(ctx, String(i + 1), c.x + 53, c.y + 76, 28, '#0F172A', 'center', 900);
            text(ctx, t(k), c.x + 106, c.y + 50, 22, '#F8FAFC', 'left', 800);
            text(ctx, r.up[k] ? `${t('lv', { n: r.up[k] + 1 })}/${MAX_LV[k]}` : t('newTag'), c.x + c.w - 18, c.y + 50, 15, ICON[k], 'right', 900);
            const desc = t(`${k}_d`);
            const words = desc.split(' '); let line = '', y = c.y + 82;
            for (const w of words) { if ((line + w).length > 34) { text(ctx, line.trim(), c.x + 106, y, 15, '#CBD5E1', 'left', 600); line = ''; y += 20; } line += w + ' '; }
            text(ctx, line.trim(), c.x + 106, y, 15, '#CBD5E1', 'left', 600);
          });
        }
        if (r.over && endT > 0.6) {
          const m = Math.floor(r.t / 60), s = String(Math.floor(r.t % 60)).padStart(2, '0');
          overlay(ctx, W, H, r.won ? t('dawn') : t('gameOver'), isBest ? t('newBest', { score: score(r) }) : t('scoreN', { score: score(r) }));
          text(ctx, `${t('survived', { m, s })} · ${t('kills', { n: r.kills })}`, W / 2, H / 2 + 56, 17, '#CBD5E1');
          text(ctx, t('again'), W / 2, H / 2 + 88, 15, '#94A3B8');
        }
      },
    };
  },
});
