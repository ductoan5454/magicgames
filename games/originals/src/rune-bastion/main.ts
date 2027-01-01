import { Game, createI18n, drawButton, hit, roundRect, text, type Scene } from '@magic-games/game-engine';
import { CELL, COLS, GX, GY, KINDS, MAPS, ROWS, TOWERS, WAVES, build, canBuild, newGame, score, sell, sellValue, startWave, stats, step, towerAt, upgrade, upgradeCost, type State, type Tower, type TowerKind } from './logic';

const W = 600, H = 1000;
const t = createI18n({
  en: { gold: '{n}', lives: '{n}', wave: 'Wave {n}/{m}', start: 'Start wave', next: 'Next wave', running: 'Wave in progress', speed: 'Speed ×{n}', arrow: 'Archer', cannon: 'Cannon', frost: 'Frost', storm: 'Storm', upgrade: 'Upgrade {n}', maxed: 'Max level', sell: 'Sell +{n}', pickMap: 'Choose a map', meadow: 'Green Meadow', canyon: 'Red Canyon', ruins: 'Old Ruins', locked: 'Win the previous map to unlock', won: 'The bastion stands!', lost: 'The bastion fell', tapBuild: 'Tap an empty tile next to the road to build a tower', maps: 'Maps', boss: 'A giant is coming!', air: 'hits flyers', ground: 'ground only', lvl: 'Lv {n}' },
  vi: { gold: '{n}', lives: '{n}', wave: 'Đợt {n}/{m}', start: 'Bắt đầu đợt', next: 'Đợt tiếp theo', running: 'Đang giao chiến', speed: 'Tốc độ ×{n}', arrow: 'Cung thủ', cannon: 'Đại bác', frost: 'Băng giá', storm: 'Sấm sét', upgrade: 'Nâng cấp {n}', maxed: 'Cấp tối đa', sell: 'Bán +{n}', pickMap: 'Chọn bản đồ', meadow: 'Đồng cỏ xanh', canyon: 'Hẻm núi đỏ', ruins: 'Phế tích cổ', locked: 'Thắng bản đồ trước để mở khóa', won: 'Pháo đài trụ vững!', lost: 'Pháo đài thất thủ', tapBuild: 'Chạm vào ô trống cạnh đường để xây tháp', maps: 'Bản đồ', boss: 'Quái khổng lồ đang tới!', air: 'bắn cả quái bay', ground: 'chỉ bắn mặt đất', lvl: 'Cấp {n}' },
});

const TCOL: Record<TowerKind, string> = { arrow: '#22C55E', cannon: '#F97316', frost: '#38BDF8', storm: '#A855F7' };
const THEME = [
  { grass: '#3F7D3A', grass2: '#447F3E', road: '#C9A86A', edge: '#9C7C45' },
  { grass: '#8A4B2F', grass2: '#924F31', road: '#E3C08D', edge: '#B08654' },
  { grass: '#3D5A4F', grass2: '#41604F', road: '#A8A29E', edge: '#78716C' },
];

new Game({
  id: 'rune-bastion', title: 'Rune Bastion', width: W, height: H,
  capabilities: { gamepad: false, keyboard: false },
  createScene(game): Scene {
    let unlocked = game.getData<number>('unlocked') ?? 0;
    let s: State = newGame(0);
    let menu = true, sel: { c: number; r: number } | null = null, speed = 1, acc = 0, started = false, banner: { s: string; t: number } | null = null, ended = false;
    const waveBtn = { x: 20, y: 920, w: 300, h: 62, label: '' };
    const speedBtn = { x: 336, y: 920, w: 130, h: 62, label: '' };
    const mapsBtn = { x: 480, y: 920, w: 100, h: 62, label: t('maps') };
    const mapBtns = MAPS.map((m, i) => ({ x: 110, y: 330 + i * 110, w: 380, h: 84, label: t(m.name) }));
    const cellOf = (x: number, y: number) => ({ c: Math.floor((x - GX) / CELL), r: Math.floor((y - GY) / CELL) });
    const ccx = (c: number) => GX + c * CELL + CELL / 2, ccy = (r: number) => GY + r * CELL + CELL / 2;

    /** Popup next to the selected cell: build options or upgrade/sell. */
    const popup = () => {
      if (!sel) return null;
      const tw = towerAt(s, sel.c, sel.r);
      const w = tw ? 220 : 280, h = tw ? 132 : 152;
      let x = ccx(sel.c) - w / 2, y = ccy(sel.r) + CELL / 2 + 6;
      if (y + h > GY + ROWS * CELL) y = ccy(sel.r) - CELL / 2 - 6 - h;
      x = Math.max(8, Math.min(W - w - 8, x));
      if (tw) return { x, y, w, h, tower: tw, items: [{ x: x + 10, y: y + 46, w: w - 20, h: 36, id: 'up' }, { x: x + 10, y: y + 88, w: w - 20, h: 36, id: 'sell' }] };
      return { x, y, w, h, tower: null, items: KINDS.map((k, i) => ({ x: x + 8 + (i % 2) * 134, y: y + 8 + Math.floor(i / 2) * 72, w: 130, h: 66, id: k })) };
    };

    const pickMap = (i: number) => { s = newGame(i); menu = false; sel = null; ended = false; speed = 1; banner = { s: t('tapBuild'), t: 4 }; };

    return {
      onPointer(p) {
        if (p.kind !== 'up') return;
        if (menu) { mapBtns.forEach((b, i) => { if (hit(b, p.x, p.y) && i <= unlocked) pickMap(i); }); return; }
        if (ended) { if (s.won && s.map + 1 < MAPS.length) pickMap(s.map + 1); else menu = true; return; }
        if (hit(mapsBtn, p.x, p.y)) { menu = true; return; }
        if (hit(speedBtn, p.x, p.y)) { speed = speed === 1 ? 2 : speed === 2 ? 3 : 1; return; }
        if (hit(waveBtn, p.x, p.y)) {
          if (!started) { started = true; game.sdk.gameStart(); }
          if (startWave(s)) { sel = null; if (s.wave % 5 === 0) banner = { s: t('boss'), t: 2.5 }; }
          return;
        }
        const pp = popup();
        if (pp) {
          for (const it of pp.items) if (hit(it, p.x, p.y)) {
            if (pp.tower) { if (it.id === 'up') upgrade(s, pp.tower); else { sell(s, pp.tower); sel = null; } }
            else if (build(s, sel!.c, sel!.r, it.id as TowerKind)) sel = null;
            return;
          }
          if (hit(pp, p.x, p.y)) return;
        }
        const { c, r } = cellOf(p.x, p.y);
        if (r >= 0 && r < ROWS && c >= 0 && c < COLS && (towerAt(s, c, r) || canBuild(s, c, r))) sel = sel && sel.c === c && sel.r === r ? null : { c, r };
        else sel = null;
      },
      update(dt) {
        if (menu) return;
        acc += Math.min(dt, 0.1) * speed;
        while (acc >= 1 / 60) { acc -= 1 / 60; step(s, 1 / 60); }
        for (const e of s.events) {
          if (e === 'kill') game.sound.tone(660, 30, 'square', 0.02);
          else if (e === 'bossDown') game.sound.chord([392, 523, 659], 200);
          else if (e === 'leak') game.sound.tone(140, 160, 'sawtooth', 0.06);
          else if (e === 'build' || e === 'upgrade') game.sound.tone(520, 80, 'triangle', 0.08, 780);
          else if (e === 'waveClear') game.sound.chord([523, 659], 140);
          else if (e === 'wave') game.sound.tone(330, 160, 'triangle', 0.07, 440);
        }
        if (!ended && s.over) {
          ended = true;
          const sc = score(s); game.recordScore(sc); game.sdk.gameOver(sc);
          if (s.won && s.map + 1 > unlocked && s.map + 1 < MAPS.length) { unlocked = s.map + 1; game.setData('unlocked', unlocked); }
          game.sound.chord(s.won ? [523, 659, 784, 1047] : [330, 262, 196], 300);
        }
        s.events = [];
        if (banner && (banner.t -= dt) <= 0) banner = null;
      },
      render(ctx) {
        const th = THEME[s.map]!;
        ctx.fillStyle = '#0F172A'; ctx.fillRect(0, 0, W, H);
        // Ground
        for (let c = 0; c < COLS; c++) for (let r = 0; r < ROWS; r++) { ctx.fillStyle = (c + r) % 2 ? th.grass : th.grass2; ctx.fillRect(GX + c * CELL, GY + r * CELL, CELL, CELL); }
        // Road
        ctx.lineJoin = 'round'; ctx.lineCap = 'square';
        for (const [wdt, col] of [[CELL - 2, th.edge], [CELL - 12, th.road]] as const) {
          ctx.strokeStyle = col; ctx.lineWidth = wdt; ctx.beginPath();
          s.pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y))); ctx.stroke();
        }
        // Bastion gate at the end of the road
        const end = s.pts[s.pts.length - 1]!, prev = s.pts[s.pts.length - 2]!;
        const gx = Math.max(GX + 30, Math.min(W - 30, end.x - Math.sign(end.x - prev.x) * 30)), gy = Math.max(GY + 30, Math.min(GY + ROWS * CELL - 30, end.y - Math.sign(end.y - prev.y) * 30));
        ctx.fillStyle = '#475569'; roundRect(ctx, gx - 26, gy - 26, 52, 52, 8); ctx.fill();
        ctx.fillStyle = '#FACC15'; ctx.beginPath(); ctx.moveTo(gx, gy - 14); ctx.lineTo(gx + 12, gy + 10); ctx.lineTo(gx - 12, gy + 10); ctx.closePath(); ctx.fill();
        // Selected cell + range
        if (sel) {
          const tw = towerAt(s, sel.c, sel.r);
          ctx.strokeStyle = '#FDE68A'; ctx.lineWidth = 3; ctx.strokeRect(GX + sel.c * CELL + 2, GY + sel.r * CELL + 2, CELL - 4, CELL - 4);
          if (tw) { ctx.fillStyle = 'rgba(253,230,138,0.12)'; ctx.beginPath(); ctx.arc(ccx(tw.c), ccy(tw.r), stats(tw).range, 0, 7); ctx.fill(); }
        }
        // Towers
        for (const tw of s.towers) drawTower(ctx, tw, ccx(tw.c), ccy(tw.r));
        // Enemies
        for (const e of s.enemies) drawEnemy(ctx, e.kind, e.x, e.y, e.slowT > 0, e.hp / e.max, performance.now() / 1000 + e.id);
        // Effects
        for (const f of s.fx) {
          const [x1, y1, x2, y2, rad] = f.pts as [number, number, number, number, number];
          if (f.kind === 'arrow') { ctx.strokeStyle = '#FEF3C7'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(x1 + (x2 - x1) * 0.55, y1 + (y2 - y1) * 0.55); ctx.lineTo(x2, y2); ctx.stroke(); }
          else if (f.kind === 'boom' || f.kind === 'frost') {
            const k = 1 - f.t / 0.25;
            ctx.fillStyle = f.kind === 'boom' ? `rgba(251,146,60,${0.55 * (1 - k)})` : `rgba(186,230,253,${0.55 * (1 - k)})`;
            ctx.beginPath(); ctx.arc(x2, y2, (rad ?? 20) * (0.5 + k * 0.5), 0, 7); ctx.fill();
          } else {
            ctx.strokeStyle = '#E9D5FF'; ctx.lineWidth = 3; ctx.beginPath();
            for (let i = 0; i + 1 < f.pts.length; i += 2) { const jx = i ? (Math.random() - 0.5) * 8 : 0; i ? ctx.lineTo(f.pts[i]! + jx, f.pts[i + 1]! + jx) : ctx.moveTo(f.pts[i]!, f.pts[i + 1]!); }
            ctx.stroke();
          }
        }
        // HUD
        ctx.fillStyle = '#0B1220'; ctx.fillRect(0, 0, W, GY);
        coin(ctx, 34, 40); text(ctx, String(s.gold), 56, 49, 26, '#FDE68A', 'left', 800);
        heart(ctx, 200, 40); text(ctx, String(s.lives), 220, 49, 26, '#FCA5A5', 'left', 800);
        text(ctx, t('wave', { n: s.wave, m: WAVES }), W - 20, 49, 24, '#E2E8F0', 'right', 800);
        text(ctx, t(MAPS[s.map]!.name) + (game.best ? `  ·  ${t('best')}: ${game.best}` : ''), 20, 92, 16, '#94A3B8', 'left', 600);
        if (banner) text(ctx, banner.s, W / 2, GY + 34, 18, '#FDE68A', 'center', 700);
        // Popup
        const pp = popup();
        if (pp) {
          ctx.fillStyle = 'rgba(15,23,42,0.94)'; roundRect(ctx, pp.x, pp.y, pp.w, pp.h, 14); ctx.fill();
          if (pp.tower) {
            const tw = pp.tower, cost = upgradeCost(tw);
            text(ctx, `${t(tw.kind)} · ${t('lvl', { n: tw.level + 1 })}`, pp.x + pp.w / 2, pp.y + 30, 18, '#F8FAFC', 'center', 700);
            const up = pp.items[0]!, sl = pp.items[1]!;
            ctx.fillStyle = cost !== null && s.gold >= cost ? '#16A34A' : '#334155'; roundRect(ctx, up.x, up.y, up.w, up.h, 10); ctx.fill();
            text(ctx, cost === null ? t('maxed') : t('upgrade', { n: cost }), up.x + up.w / 2, up.y + 24, 16, '#F8FAFC', 'center', 700);
            ctx.fillStyle = '#B91C1C'; roundRect(ctx, sl.x, sl.y, sl.w, sl.h, 10); ctx.fill();
            text(ctx, t('sell', { n: sellValue(tw) }), sl.x + sl.w / 2, sl.y + 24, 16, '#F8FAFC', 'center', 700);
          } else for (const it of pp.items) {
            const k = it.id as TowerKind, st = TOWERS[k][0]!, ok = s.gold >= st.cost;
            ctx.fillStyle = ok ? '#1E293B' : '#111827'; roundRect(ctx, it.x, it.y, it.w, it.h, 10); ctx.fill();
            ctx.globalAlpha = ok ? 1 : 0.45;
            drawTower(ctx, { c: 0, r: 0, kind: k, level: 0, cd: 0, spent: 0, aim: -Math.PI / 2 }, it.x + 28, it.y + 33, 0.7);
            text(ctx, t(k), it.x + 54, it.y + 28, 15, '#F8FAFC', 'left', 700);
            coin(ctx, it.x + 62, it.y + 47, 7); text(ctx, String(st.cost), it.x + 74, it.y + 53, 15, '#FDE68A', 'left', 700);
            ctx.globalAlpha = 1;
          }
        }
        // Bottom bar
        waveBtn.label = s.running ? t('running') : s.wave === 0 ? t('start') : t('next');
        drawButton(ctx, waveBtn, s.running ? '#334155' : '#DC2626');
        speedBtn.label = t('speed', { n: speed }); drawButton(ctx, speedBtn, '#1D4ED8');
        drawButton(ctx, mapsBtn, '#334155');
        if (ended) {
          ctx.fillStyle = 'rgba(2,6,23,0.75)'; ctx.fillRect(0, 0, W, H);
          text(ctx, s.won ? t('won') : t('lost'), W / 2, 420, 40, s.won ? '#FDE68A' : '#FCA5A5', 'center', 800);
          text(ctx, t('scoreN', { score: score(s) }), W / 2, 476, 24, '#E2E8F0', 'center', 700);
          text(ctx, t('again'), W / 2, 540, 18, '#CBD5E1', 'center', 600);
        }
        if (menu) {
          ctx.fillStyle = 'rgba(2,6,23,0.88)'; ctx.fillRect(0, 0, W, H);
          text(ctx, 'Rune Bastion', W / 2, 210, 50, '#F8FAFC', 'center', 800);
          text(ctx, t('pickMap'), W / 2, 270, 22, '#CBD5E1', 'center', 600);
          mapBtns.forEach((b, i) => {
            drawButton(ctx, b, i <= unlocked ? ['#16A34A', '#C2410C', '#475569'][i] : '#1E293B');
            if (i > unlocked) text(ctx, t('locked'), W / 2, b.y + b.h + 20, 14, '#64748B', 'center', 600);
          });
          KINDS.forEach((k, i) => drawTower(ctx, { c: 0, r: 0, kind: k, level: 2, cd: 0, spent: 0, aim: -Math.PI / 2 }, 165 + i * 90, 740));
        }
      },
    };
  },
});

function coin(ctx: CanvasRenderingContext2D, x: number, y: number, r = 12) {
  ctx.fillStyle = '#F59E0B'; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
  ctx.fillStyle = '#FDE68A'; ctx.beginPath(); ctx.arc(x, y, r * 0.6, 0, 7); ctx.fill();
}
function heart(ctx: CanvasRenderingContext2D, x: number, y: number) {
  ctx.fillStyle = '#EF4444'; ctx.beginPath(); ctx.moveTo(x, y + 10);
  ctx.bezierCurveTo(x - 16, y - 2, x - 8, y - 14, x, y - 5); ctx.bezierCurveTo(x + 8, y - 14, x + 16, y - 2, x, y + 10); ctx.fill();
}

function drawTower(ctx: CanvasRenderingContext2D, tw: Tower, x: number, y: number, k = 1) {
  ctx.save(); ctx.translate(x, y); ctx.scale(k, k);
  ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.ellipse(2, 18, 22, 8, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#64748B'; roundRect(ctx, -22, -6, 44, 26, 6); ctx.fill();
  ctx.fillStyle = '#94A3B8'; for (let i = 0; i < 3; i++) ctx.fillRect(-20 + i * 15, -12, 10, 8);
  const col = TCOL[tw.kind];
  ctx.fillStyle = col; ctx.beginPath(); ctx.arc(0, -4, 14, 0, 7); ctx.fill();
  ctx.save(); ctx.rotate(tw.aim + Math.PI / 2);
  ctx.fillStyle = '#0F172A';
  if (tw.kind === 'arrow') { ctx.fillRect(-2, -22, 4, 16); ctx.beginPath(); ctx.moveTo(0, -26); ctx.lineTo(-5, -18); ctx.lineTo(5, -18); ctx.fill(); }
  else if (tw.kind === 'cannon') { roundRect(ctx, -6, -24, 12, 20, 3); ctx.fill(); }
  else if (tw.kind === 'frost') { ctx.fillStyle = '#E0F2FE'; ctx.beginPath(); ctx.moveTo(0, -22); ctx.lineTo(7, -6); ctx.lineTo(0, 2); ctx.lineTo(-7, -6); ctx.fill(); }
  else { ctx.fillStyle = '#FDE68A'; ctx.beginPath(); ctx.moveTo(3, -24); ctx.lineTo(-6, -8); ctx.lineTo(1, -8); ctx.lineTo(-3, 4); ctx.lineTo(7, -12); ctx.lineTo(0, -12); ctx.fill(); }
  ctx.restore();
  for (let i = 0; i <= tw.level; i++) { ctx.fillStyle = '#FACC15'; ctx.beginPath(); ctx.arc(-10 + i * 10, 14, 3.5, 0, 7); ctx.fill(); }
  ctx.restore();
}

function drawEnemy(ctx: CanvasRenderingContext2D, kind: string, x: number, y: number, slowed: boolean, hpK: number, tm: number) {
  const size = kind === 'boss' ? 26 : kind === 'golem' ? 18 : 13;
  const bob = Math.sin(tm * 8) * 2;
  ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.ellipse(x, y + size * 0.8, size * 0.9, size * 0.35, 0, 0, 7); ctx.fill();
  const yy = y + (kind === 'bat' ? -14 + bob : bob * 0.5);
  if (kind === 'slime') { ctx.fillStyle = '#84CC16'; ctx.beginPath(); ctx.ellipse(x, yy + 3, size, size * 0.8, 0, 0, 7); ctx.fill(); }
  else if (kind === 'wolf') { ctx.fillStyle = '#9CA3AF'; ctx.beginPath(); ctx.ellipse(x, yy, size * 1.1, size * 0.7, 0, 0, 7); ctx.fill(); ctx.beginPath(); ctx.moveTo(x - 6, yy - 8); ctx.lineTo(x - 2, yy - 16); ctx.lineTo(x + 1, yy - 8); ctx.moveTo(x + 2, yy - 8); ctx.lineTo(x + 6, yy - 16); ctx.lineTo(x + 9, yy - 8); ctx.fill(); }
  else if (kind === 'golem') { ctx.fillStyle = '#78716C'; roundRect(ctx, x - size, yy - size, size * 2, size * 2, 6); ctx.fill(); ctx.fillStyle = '#F97316'; ctx.fillRect(x - 8, yy - 6, 5, 4); ctx.fillRect(x + 3, yy - 6, 5, 4); }
  else if (kind === 'bat') { ctx.fillStyle = '#6D28D9'; ctx.beginPath(); ctx.arc(x, yy, size * 0.7, 0, 7); ctx.fill(); const f = Math.sin(tm * 18) * 6; ctx.beginPath(); ctx.moveTo(x - 6, yy); ctx.lineTo(x - 24, yy - 8 + f); ctx.lineTo(x - 14, yy + 6); ctx.moveTo(x + 6, yy); ctx.lineTo(x + 24, yy - 8 + f); ctx.lineTo(x + 14, yy + 6); ctx.fill(); }
  else { ctx.fillStyle = '#B91C1C'; ctx.beginPath(); ctx.arc(x, yy, size, 0, 7); ctx.fill(); ctx.fillStyle = '#FDE68A'; ctx.beginPath(); ctx.moveTo(x - 14, yy - 20); ctx.lineTo(x - 8, yy - 34); ctx.lineTo(x - 2, yy - 22); ctx.lineTo(x + 4, yy - 34); ctx.lineTo(x + 10, yy - 22); ctx.lineTo(x + 16, yy - 34); ctx.lineTo(x + 16, yy - 20); ctx.fill(); }
  if (kind !== 'bat' && kind !== 'golem') { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x - 4, yy - 2, 3, 0, 7); ctx.arc(x + 4, yy - 2, 3, 0, 7); ctx.fill(); ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(x - 4, yy - 2, 1.5, 0, 7); ctx.arc(x + 4, yy - 2, 1.5, 0, 7); ctx.fill(); }
  if (slowed) { ctx.strokeStyle = '#BAE6FD'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, yy, size + 3, 0, 7); ctx.stroke(); }
  if (hpK < 1) { ctx.fillStyle = '#1F2937'; ctx.fillRect(x - 16, yy - size - 12, 32, 5); ctx.fillStyle = hpK > 0.5 ? '#22C55E' : hpK > 0.25 ? '#FACC15' : '#EF4444'; ctx.fillRect(x - 16, yy - size - 12, 32 * Math.max(0, hpK), 5); }
}
