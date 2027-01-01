import { Game, createI18n, drawButton, hit, overlay, roundRect, text, type Scene } from '@magic-games/game-engine';
import { TH, TRAY, TW, generate, hint, isFree, onBoard, pick, undo, type Level, type Tile } from './logic';

const W = 600, H = 800, OX = 90, OY = 110, TRAY_Y = 628;
const FACES = ['🍎', '🍋', '🍇', '🍓', '🥝', '🍒', '🌽', '🥕', '🍄', '🌸', '🐟', '🐢', '🦋', '🌙'];
const TINTS = ['#FEE2E2', '#FEF9C3', '#EDE9FE', '#FFE4E6', '#DCFCE7', '#FCE7F3', '#FEF3C7', '#FFEDD5', '#F5F5F4', '#FDF2F8', '#E0F2FE', '#D1FAE5', '#E0E7FF', '#F1F5F9'];
const t = createI18n({
  en: { help: 'Tap uncovered tiles. Three alike in the tray vanish.', left: '{n} tiles left', retry: 'Try again', next: 'Next level', full: 'The tray is full!' },
  vi: { help: 'Chạm vào ô không bị che. Ba ô giống nhau trong khay sẽ biến mất.', left: 'Còn {n} ô', retry: 'Chơi lại', next: 'Màn tiếp', full: 'Khay đã đầy!' },
});

new Game({
  id: 'tile-trio', title: 'Tile Trio', width: W, height: H,
  capabilities: { gamepad: false, keyboard: false },
  createScene(game): Scene {
    let level = Math.max(1, game.getData<number>('level') ?? 1);
    let l: Level = generate(level);
    let hintTile: Tile | null = null, hintT = 0, started = false, pop = 0;
    const undoBtn = { x: 40, y: 724, w: 160, h: 52, label: '' }, hintBtn = { x: 220, y: 724, w: 160, h: 52, label: t('hint') }, restartBtn = { x: 400, y: 724, w: 160, h: 52, label: t('retry') };
    const endBtn = { x: 175, y: 470, w: 250, h: 60, label: '' };
    const load = (n: number) => { level = n; l = generate(level); hintTile = null; game.setData('level', level); };
    const tileAt = (x: number, y: number) => {
      const cands = onBoard(l).filter((tl) => x >= OX + tl.x && x < OX + tl.x + TW && y >= OY + tl.y && y < OY + tl.y + TH);
      return cands.sort((a, b) => b.z - a.z)[0];
    };
    return {
      onPointer(p) {
        if (p.kind !== 'up') return;
        if (l.over) { if (hit(endBtn, p.x, p.y)) load(l.won ? level + 1 : level); return; }
        if (hit(undoBtn, p.x, p.y)) { if (undo(l)) game.sound.tone(400, 60, 'sine', 0.05, 260); return; }
        if (hit(hintBtn, p.x, p.y)) { hintTile = hint(l); hintT = 1.8; return; }
        if (hit(restartBtn, p.x, p.y)) { load(level); return; }
        const tl = tileAt(p.x, p.y);
        if (!tl) return;
        if (!isFree(l, tl)) { game.sound.tone(150, 50, 'square', 0.04); return; }
        if (!started) { started = true; game.sdk.gameStart(); }
        const r = pick(l, tl.id);
        hintTile = null;
        if (r === 'tray') game.sound.tone(560, 40, 'triangle', 0.06);
        if (r === 'match') { pop = 0.3; game.sound.chord([659, 880, 1047], 140); }
        if (r === 'win') { game.sound.chord([523, 659, 784, 1047], 260); game.recordScore(level * 100); game.sdk.gameOver(level * 100); }
        if (r === 'lose') { game.sound.tone(220, 500, 'sawtooth', 0.1, 90); game.sdk.gameOver(Math.max(0, (level - 1) * 100)); }
      },
      update(dt) { hintT = Math.max(0, hintT - dt); pop = Math.max(0, pop - dt); },
      render(ctx) {
        const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#065F46'); g.addColorStop(1, '#064E3B'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
        text(ctx, t('level', { n: level }), 24, 40, 28, '#ECFDF5', 'left', 900);
        text(ctx, t('left', { n: onBoard(l).length + l.tray.length }), W - 24, 40, 16, '#A7F3D0', 'right', 700);
        if (!started) text(ctx, t('help'), W / 2, 80, 14, '#D1FAE5', 'center', 600);
        const tiles = [...onBoard(l)].sort((a, b) => a.z - b.z || a.y - b.y);
        for (const tl of tiles) drawTile(ctx, OX + tl.x, OY + tl.y, tl.face, !isFree(l, tl), hintT > 0 && tl === hintTile ? hintT : 0, tl.z);
        // Tray.
        ctx.fillStyle = 'rgba(0,0,0,0.3)'; roundRect(ctx, 34, TRAY_Y - 10, W - 68, TH + 20, 16); ctx.fill();
        ctx.strokeStyle = l.tray.length >= TRAY - 1 ? '#F87171' : 'rgba(255,255,255,0.15)'; ctx.lineWidth = 3; ctx.stroke();
        for (let i = 0; i < TRAY; i++) { ctx.fillStyle = 'rgba(255,255,255,0.06)'; roundRect(ctx, 44 + i * 75, TRAY_Y, 66, TH, 10); ctx.fill(); }
        l.tray.forEach((tl, i) => drawTile(ctx, 47 + i * 75, TRAY_Y, tl.face, false, 0, 0));
        if (pop > 0) text(ctx, '✨', W / 2, TRAY_Y - 26, 34 * (1 + pop), '#fff');
        undoBtn.label = `↶ ${l.undo}`;
        drawButton(ctx, undoBtn, l.undo ? '#0D9488' : '#334155');
        drawButton(ctx, hintBtn, '#0EA5E9');
        drawButton(ctx, restartBtn, '#475569');
        if (l.over) {
          overlay(ctx, W, H, l.won ? t('levelClear') : t('full'));
          endBtn.label = l.won ? t('next') : t('retry');
          drawButton(ctx, endBtn, l.won ? '#16A34A' : '#F97316');
        }
      },
    };
  },
});

function drawTile(ctx: CanvasRenderingContext2D, x: number, y: number, face: number, covered: boolean, glow: number, z: number) {
  ctx.fillStyle = 'rgba(0,0,0,0.35)'; roundRect(ctx, x + 3, y + 6, TW - 2, TH - 2, 10); ctx.fill();
  ctx.fillStyle = '#E7E5E4'; roundRect(ctx, x, y + 4, TW - 2, TH - 2, 10); ctx.fill();
  ctx.fillStyle = TINTS[face]!; roundRect(ctx, x, y, TW - 2, TH - 4, 10); ctx.fill();
  text(ctx, FACES[face]!, x + TW / 2 - 1, y + TH / 2 - 1, 32, '#000', 'center', 400);
  if (covered) { ctx.fillStyle = `rgba(6,78,59,${0.55 - Math.min(0.2, z * 0.04)})`; roundRect(ctx, x, y, TW - 2, TH - 2, 10); ctx.fill(); }
  if (glow > 0) { ctx.strokeStyle = `rgba(250,204,21,${0.5 + 0.5 * Math.sin(glow * 12)})`; ctx.lineWidth = 4; roundRect(ctx, x - 2, y - 2, TW + 2, TH + 2, 12); ctx.stroke(); }
}
