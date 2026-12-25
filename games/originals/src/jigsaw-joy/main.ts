import { Game, createI18n, createRng, drawButton, hit, roundRect, text, type Scene } from '@magic-games/game-engine';
import { BOARD, SIZES, TRAY, done, drop, newPuzzle, outline, pick, placedCount, scatter, toTop, type Piece, type Puzzle } from './logic';

const W = 600, H = 1000;
const t = createI18n({
  en: { pieces: '{n} pieces', newPic: 'New picture', ghost: 'Guide', tidy: 'Tidy', done: 'Picture complete!', progress: '{a}/{b}', time: '{t}', lake: 'Sunset Lake', meadow: 'Windmill Meadow', city: 'City Lights', reef: 'Coral Reef', balloons: 'Balloon Festival', forest: 'Autumn Forest', help: 'Drag pieces onto the board. They click into place when close.' },
  vi: { pieces: '{n} mảnh', newPic: 'Tranh mới', ghost: 'Hình mờ', tidy: 'Xếp gọn', done: 'Hoàn thành bức tranh!', progress: '{a}/{b}', time: '{t}', lake: 'Hồ hoàng hôn', meadow: 'Đồng cỏ cối xay gió', city: 'Thành phố về đêm', reef: 'Rạn san hô', balloons: 'Lễ hội khinh khí cầu', forest: 'Rừng mùa thu', help: 'Kéo các mảnh lên bảng. Mảnh sẽ tự khớp khi đặt gần đúng chỗ.' },
});
const THEMES = ['lake', 'meadow', 'city', 'reef', 'balloons', 'forest'] as const;

new Game({
  id: 'jigsaw-joy', title: 'Jigsaw Joy', width: W, height: H,
  capabilities: { gamepad: false, keyboard: false },
  singleTouch: true,
  createScene(game): Scene {
    let size = game.getData<number>('size') ?? 0, picNo = game.getData<number>('pic') ?? 0;
    let rng = createRng((Date.now() >>> 0) ^ picNo);
    let pz: Puzzle = newPuzzle(size, rng), img = paint(picNo), ghost = true, time = 0, started = false, finished = false, celebrate = 0;
    let drag: { id: number; ox: number; oy: number } | null = null;
    const sizeBtns = SIZES.map((s, i) => ({ x: 12 + i * 112, y: 14, w: 104, h: 44, label: t('pieces', { n: s.cols * s.rows }) }));
    const newBtn = { x: 350, y: 14, w: 120, h: 44, label: t('newPic') };
    const ghostBtn = { x: 478, y: 14, w: 110, h: 44, label: t('ghost') };
    const tidyBtn = { x: 478, y: 66, w: 110, h: 40, label: t('tidy') };
    const restart = () => { rng = createRng((Date.now() >>> 0) ^ (picNo * 7919)); pz = newPuzzle(size, rng); img = paint(picNo); time = 0; started = false; finished = false; drag = null; };

    return {
      onPointer(p) {
        if (p.kind === 'up') {
          for (let i = 0; i < sizeBtns.length; i++) if (hit(sizeBtns[i]!, p.x, p.y)) { size = i; game.setData('size', size); restart(); return; }
          if (hit(newBtn, p.x, p.y)) { picNo++; game.setData('pic', picNo); restart(); return; }
          if (hit(ghostBtn, p.x, p.y)) { ghost = !ghost; return; }
          if (hit(tidyBtn, p.x, p.y)) { scatter(pz, rng); return; }
          if (finished && p.y > 560) { picNo++; game.setData('pic', picNo); restart(); return; }
        }
        if (finished) return;
        if (p.kind === 'down') { const id = pick(pz, p.x, p.y); if (id !== null) { const pc = pz.pieces[id]!; drag = { id, ox: p.x - pc.x, oy: p.y - pc.y }; toTop(pz, id); if (!started) { started = true; game.sdk.gameStart(); } } }
        if (p.kind === 'move' && drag) { const pc = pz.pieces[drag.id]!; pc.x = p.x - drag.ox; pc.y = p.y - drag.oy; }
        if (p.kind === 'release' && drag) {
          const pc = pz.pieces[drag.id]!; drag = null;
          if (drop(pz, pc.id, pc.x, pc.y)) {
            game.sound.tone(660 + placedCount(pz) * 6, 60, 'triangle', 0.07);
            if (done(pz)) {
              finished = true; celebrate = 0;
              const n = pz.pieces.length, sc = Math.max(n * 20, Math.round(n * 120 - time * 2));
              game.recordScore(sc); game.sdk.gameOver(sc); game.sound.chord([523, 659, 784, 1047], 360);
            }
          } else game.sound.tone(300, 30, 'sine', 0.03);
        }
      },
      update(dt) { if (started && !finished) time += dt; if (finished) celebrate += dt; },
      render(ctx) {
        ctx.fillStyle = '#1E1B2E'; ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#2A2540'; roundRect(ctx, TRAY.x, TRAY.y - 10, TRAY.w, TRAY.h + 14, 18); ctx.fill();
        sizeBtns.forEach((b, i) => drawButton(ctx, b, i === size ? '#7C3AED' : '#3B3355'));
        drawButton(ctx, newBtn, '#DB2777'); drawButton(ctx, ghostBtn, ghost ? '#0EA5E9' : '#3B3355'); drawButton(ctx, tidyBtn, '#3B3355');
        text(ctx, `${t(THEMES[picNo % THEMES.length]!)} · ${t('progress', { a: placedCount(pz), b: pz.pieces.length })} · ${Math.floor(time / 60)}:${String(Math.floor(time % 60)).padStart(2, '0')}`, 16, 94, 17, '#E9D5FF', 'left', 700);
        // Board
        ctx.fillStyle = '#0F0D1A'; ctx.fillRect(BOARD.x - 6, BOARD.y - 6, BOARD.w + 12, BOARD.h + 12);
        if (ghost && !finished) { ctx.globalAlpha = 0.22; ctx.drawImage(img, BOARD.x, BOARD.y); ctx.globalAlpha = 1; }
        ctx.strokeStyle = 'rgba(233,213,255,0.08)'; ctx.lineWidth = 1;
        for (let c = 1; c < pz.cols; c++) { ctx.beginPath(); ctx.moveTo(BOARD.x + c * pz.pw, BOARD.y); ctx.lineTo(BOARD.x + c * pz.pw, BOARD.y + BOARD.h); ctx.stroke(); }
        for (let r = 1; r < pz.rows; r++) { ctx.beginPath(); ctx.moveTo(BOARD.x, BOARD.y + r * pz.ph); ctx.lineTo(BOARD.x + BOARD.w, BOARD.y + r * pz.ph); ctx.stroke(); }
        if (finished) ctx.drawImage(img, BOARD.x, BOARD.y);
        else for (const id of pz.order) drawPiece(ctx, pz, pz.pieces[id]!, img, drag?.id === id);
        if (!started) text(ctx, t('help'), W / 2, BOARD.y + BOARD.h + 30, 15, '#C4B5FD', 'center', 600);
        if (finished) {
          for (let i = 0; i < 40; i++) { const a = i * 2.4 + celebrate, r = 60 + ((celebrate * 220 + i * 37) % 420); ctx.fillStyle = `hsl(${i * 37 % 360},90%,65%)`; ctx.fillRect(W / 2 + Math.cos(a) * r, 330 + Math.sin(a) * r * 0.7, 8, 8); }
          ctx.fillStyle = 'rgba(15,13,26,0.85)'; roundRect(ctx, 60, 600, 480, 220, 20); ctx.fill();
          text(ctx, t('done'), W / 2, 670, 36, '#FDE68A', 'center', 800);
          text(ctx, `${t('best')}: ${game.best}`, W / 2, 720, 20, '#E9D5FF', 'center', 600);
          text(ctx, t('again'), W / 2, 780, 17, '#C4B5FD', 'center', 600);
        }
      },
    };
  },
});

function tracePiece(ctx: CanvasRenderingContext2D, pz: Puzzle, pc: Piece, x: number, y: number) {
  ctx.beginPath();
  for (const cmd of outline(pz, pc)) {
    if (cmd[0] === 'M') ctx.moveTo(x + cmd[1], y + cmd[2]);
    else if (cmd[0] === 'L') ctx.lineTo(x + cmd[1], y + cmd[2]);
    else { const q = cmd as ['C', number, number, number, number, number, number]; ctx.bezierCurveTo(x + q[1], y + q[2], x + q[3], y + q[4], x + q[5], y + q[6]); }
  }
  ctx.closePath();
}
function drawPiece(ctx: CanvasRenderingContext2D, pz: Puzzle, pc: Piece, img: HTMLCanvasElement, lifted: boolean) {
  const homeX = BOARD.x + pc.c * pz.pw, homeY = BOARD.y + pc.r * pz.ph;
  ctx.save();
  if (!pc.placed) { ctx.shadowColor = 'rgba(0,0,0,0.5)'; ctx.shadowBlur = lifted ? 16 : 6; ctx.shadowOffsetY = lifted ? 8 : 3; }
  tracePiece(ctx, pz, pc, pc.x, pc.y);
  ctx.fillStyle = '#000'; ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.clip();
  ctx.drawImage(img, pc.x - (homeX - BOARD.x), pc.y - (homeY - BOARD.y));
  ctx.restore();
  tracePiece(ctx, pz, pc, pc.x, pc.y);
  ctx.strokeStyle = pc.placed ? 'rgba(0,0,0,0.12)' : 'rgba(255,255,255,0.55)'; ctx.lineWidth = pc.placed ? 1 : 1.5; ctx.stroke();
}

/** Paint one of six generated scenes into an offscreen canvas the size of the board. */
function paint(n: number): HTMLCanvasElement {
  const cv = document.createElement('canvas'); cv.width = BOARD.w; cv.height = BOARD.h;
  const c = cv.getContext('2d')!, w = BOARD.w, h = BOARD.h, rng = createRng(n * 1013 + 7);
  const theme = THEMES[n % THEMES.length]!;
  const grad = (y0: number, y1: number, stops: string[]) => { const g = c.createLinearGradient(0, y0, 0, y1); stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s)); return g; };
  const hills = (base: number, amp: number, col: string, seed: number) => { c.fillStyle = col; c.beginPath(); c.moveTo(0, h); for (let x = 0; x <= w; x += 10) c.lineTo(x, base - Math.sin(x / 90 + seed) * amp - Math.sin(x / 37 + seed * 2) * amp * 0.3); c.lineTo(w, h); c.closePath(); c.fill(); };
  const tree = (x: number, y: number, s: number, col: string) => { c.fillStyle = '#3F2A1D'; c.fillRect(x - s * 0.08, y - s * 0.3, s * 0.16, s * 0.3); c.fillStyle = col; for (let k = 0; k < 3; k++) { c.beginPath(); c.moveTo(x, y - s * (1.1 - k * 0.22)); c.lineTo(x - s * (0.3 + k * 0.08), y - s * (0.45 - k * 0.12) - s * 0.1); c.lineTo(x + s * (0.3 + k * 0.08), y - s * (0.45 - k * 0.12) - s * 0.1); c.fill(); } };
  const cloud = (x: number, y: number, s: number, col = 'rgba(255,255,255,0.9)') => { c.fillStyle = col; for (const [dx, dy, r] of [[0, 0, 1], [0.8, -0.3, 0.8], [1.6, 0, 0.9], [0.8, 0.2, 0.9]]) { c.beginPath(); c.arc(x + dx! * s, y + dy! * s, r! * s, 0, 7); c.fill(); } };
  if (theme === 'lake') {
    c.fillStyle = grad(0, h * 0.6, ['#1E1B4B', '#7C3AED', '#F97316', '#FDE68A']); c.fillRect(0, 0, w, h);
    c.fillStyle = '#FEF3C7'; c.beginPath(); c.arc(w * 0.62, h * 0.5, 46, 0, 7); c.fill();
    hills(h * 0.52, 40, '#4C1D95', 1); hills(h * 0.58, 26, '#312E81', 3);
    c.fillStyle = grad(h * 0.6, h, ['#F59E0B', '#7C2D12', '#1E1B4B']); c.fillRect(0, h * 0.6, w, h * 0.4);
    c.fillStyle = 'rgba(254,243,199,0.6)'; for (let i = 0; i < 9; i++) c.fillRect(w * 0.62 - 50 + rng() * 40, h * 0.63 + i * 14, 60 - i * 4 + rng() * 20, 3);
    for (let i = 0; i < 9; i++) tree(20 + i * 22 + rng() * 10, h * 0.62, 70 + rng() * 40, '#0F172A');
    for (let i = 0; i < 6; i++) tree(w - 20 - i * 26, h * 0.62, 60 + rng() * 50, '#111827');
  } else if (theme === 'meadow') {
    c.fillStyle = grad(0, h * 0.6, ['#38BDF8', '#BAE6FD']); c.fillRect(0, 0, w, h);
    for (let i = 0; i < 4; i++) cloud(40 + rng() * (w - 120), 30 + rng() * 90, 18 + rng() * 14);
    hills(h * 0.55, 30, '#86EFAC', 0); hills(h * 0.68, 24, '#4ADE80', 2); hills(h * 0.82, 18, '#22C55E', 4);
    const mx = w * 0.7, my = h * 0.5;
    c.fillStyle = '#F5F5F4'; c.beginPath(); c.moveTo(mx - 22, my + 70); c.lineTo(mx - 14, my); c.lineTo(mx + 14, my); c.lineTo(mx + 22, my + 70); c.fill();
    c.fillStyle = '#B91C1C'; c.beginPath(); c.moveTo(mx - 18, my); c.lineTo(mx, my - 22); c.lineTo(mx + 18, my); c.fill();
    c.strokeStyle = '#78350F'; c.lineWidth = 6; for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + 0.4; c.beginPath(); c.moveTo(mx, my - 6); c.lineTo(mx + Math.cos(a) * 60, my - 6 + Math.sin(a) * 60); c.stroke(); }
    for (let i = 0; i < 260; i++) { const x = rng() * w, y = h * 0.62 + rng() * h * 0.38; c.fillStyle = ['#F472B6', '#FACC15', '#FFFFFF', '#A78BFA', '#FB923C'][i % 5]!; c.beginPath(); c.arc(x, y, 2 + rng() * 3, 0, 7); c.fill(); }
  } else if (theme === 'city') {
    c.fillStyle = grad(0, h, ['#020617', '#1E1B4B', '#4C1D95']); c.fillRect(0, 0, w, h);
    for (let i = 0; i < 120; i++) { c.fillStyle = `rgba(255,255,255,${0.3 + rng() * 0.7})`; c.fillRect(rng() * w, rng() * h * 0.5, 1.5, 1.5); }
    c.fillStyle = '#FEF9C3'; c.beginPath(); c.arc(w * 0.18, h * 0.2, 30, 0, 7); c.fill(); c.fillStyle = '#1E1B4B'; c.beginPath(); c.arc(w * 0.18 + 12, h * 0.2 - 6, 26, 0, 7); c.fill();
    for (const layer of [0, 1]) { let x = 0; while (x < w) { const bw = 30 + rng() * 50, bh = (layer ? 120 : 180) + rng() * (layer ? 120 : 140); const y = h - bh; c.fillStyle = layer ? '#0F172A' : '#1E293B'; c.fillRect(x, y, bw, bh); for (let wy = y + 8; wy < h - 10; wy += 14) for (let wx = x + 5; wx < x + bw - 6; wx += 10) if (rng() < 0.45) { c.fillStyle = ['#FDE68A', '#FCA5A5', '#A5F3FC'][Math.floor(rng() * 3)]!; c.fillRect(wx, wy, 5, 7); } x += bw + (layer ? 4 : 10); } }
  } else if (theme === 'reef') {
    c.fillStyle = grad(0, h, ['#22D3EE', '#0369A1', '#082F49']); c.fillRect(0, 0, w, h);
    c.fillStyle = 'rgba(255,255,255,0.08)'; for (let i = 0; i < 6; i++) { c.beginPath(); c.moveTo(60 + i * 90, 0); c.lineTo(20 + i * 90, h); c.lineTo(60 + i * 90 + 30, h); c.fill(); }
    c.fillStyle = '#FDE68A'; c.beginPath(); c.ellipse(w / 2, h + 40, w * 0.7, 110, 0, 0, 7); c.fill();
    for (let i = 0; i < 9; i++) { const x = 20 + i * 60 + rng() * 20; c.strokeStyle = '#16A34A'; c.lineWidth = 5; c.beginPath(); c.moveTo(x, h); for (let y = h; y > h - 120 - rng() * 60; y -= 10) c.lineTo(x + Math.sin(y / 14 + i) * 8, y); c.stroke(); }
    for (let i = 0; i < 7; i++) { const x = rng() * w, y = h - 30 - rng() * 30; c.fillStyle = ['#F472B6', '#FB923C', '#F43F5E', '#A78BFA'][i % 4]!; for (let k = 0; k < 5; k++) { c.beginPath(); c.arc(x + (k - 2) * 9, y - Math.abs(k - 2) * -6 - 20, 10, 0, 7); c.fill(); } }
    for (let i = 0; i < 12; i++) { const x = rng() * w, y = 40 + rng() * h * 0.6, s = 10 + rng() * 14, col = ['#FACC15', '#F97316', '#F8FAFC', '#38BDF8', '#F472B6'][i % 5]!; c.fillStyle = col; c.beginPath(); c.ellipse(x, y, s, s * 0.55, 0, 0, 7); c.fill(); c.beginPath(); c.moveTo(x - s * 0.8, y); c.lineTo(x - s * 1.5, y - s * 0.5); c.lineTo(x - s * 1.5, y + s * 0.5); c.fill(); c.fillStyle = '#0F172A'; c.beginPath(); c.arc(x + s * 0.5, y - s * 0.1, 2, 0, 7); c.fill(); }
    c.strokeStyle = 'rgba(255,255,255,0.5)'; c.lineWidth = 1.5; for (let i = 0; i < 25; i++) { c.beginPath(); c.arc(rng() * w, rng() * h, 2 + rng() * 5, 0, 7); c.stroke(); }
  } else if (theme === 'balloons') {
    c.fillStyle = grad(0, h, ['#0EA5E9', '#7DD3FC', '#FEF3C7']); c.fillRect(0, 0, w, h);
    for (let i = 0; i < 5; i++) cloud(rng() * w, 40 + rng() * h * 0.5, 14 + rng() * 16);
    hills(h * 0.85, 18, '#65A30D', 1); hills(h * 0.92, 12, '#4D7C0F', 2);
    for (let i = 0; i < 8; i++) {
      const x = 40 + rng() * (w - 80), y = 50 + rng() * h * 0.55, s = 22 + rng() * 26;
      const cols = [['#EF4444', '#FACC15'], ['#3B82F6', '#F8FAFC'], ['#A855F7', '#F472B6'], ['#22C55E', '#FDE68A'], ['#F97316', '#7C3AED']][i % 5]!;
      c.save(); c.beginPath(); c.ellipse(x, y, s, s * 1.15, 0, 0, 7); c.clip();
      for (let k = -3; k <= 3; k++) { c.fillStyle = cols[(k + 3) % 2]!; c.fillRect(x + k * s / 3.5 - s / 7, y - s * 1.2, s / 3.5, s * 2.4); }
      c.restore();
      c.strokeStyle = '#78350F'; c.lineWidth = 1; c.beginPath(); c.moveTo(x - s * 0.5, y + s); c.lineTo(x - s * 0.25, y + s * 1.6); c.moveTo(x + s * 0.5, y + s); c.lineTo(x + s * 0.25, y + s * 1.6); c.stroke();
      c.fillStyle = '#92400E'; c.fillRect(x - s * 0.28, y + s * 1.6, s * 0.56, s * 0.35);
    }
  } else {
    c.fillStyle = grad(0, h, ['#FDBA74', '#FEF3C7']); c.fillRect(0, 0, w, h);
    hills(h * 0.6, 30, '#C2410C', 1); hills(h * 0.75, 20, '#9A3412', 3);
    c.fillStyle = '#78350F'; c.fillRect(0, h * 0.88, w, h * 0.12);
    for (let i = 0; i < 14; i++) {
      const x = rng() * w, y = h * 0.62 + rng() * h * 0.3, s = 40 + rng() * 50;
      c.fillStyle = '#44291A'; c.fillRect(x - 4, y - s * 0.4, 8, s * 0.6);
      for (let k = 0; k < 6; k++) { c.fillStyle = ['#EA580C', '#F59E0B', '#DC2626', '#FACC15'][Math.floor(rng() * 4)]!; c.beginPath(); c.arc(x + (rng() - 0.5) * s * 0.7, y - s * 0.5 + (rng() - 0.5) * s * 0.5, s * 0.28, 0, 7); c.fill(); }
    }
    for (let i = 0; i < 60; i++) { c.fillStyle = ['#EA580C', '#F59E0B', '#DC2626'][i % 3]!; c.beginPath(); c.ellipse(rng() * w, rng() * h, 4, 2, rng() * 3, 0, 7); c.fill(); }
  }
  return cv;
}
