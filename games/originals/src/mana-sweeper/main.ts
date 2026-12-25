import { Game, createI18n, palette, text, overlay, roundRect, drawButton, hit, type Scene, type Button } from '@magic-games/game-engine';
import { chord, createBoard, DIFFICULTIES, flagsLeft, reveal, toggleFlag, type SweeperState } from './logic';

/** In-game text: this game's own lines; Score, Best, Level and the like come from the engine in every portal language. */
const tr = createI18n({
  en: {"mines": "Mines {n}", "cleared": "Cleared in {n}s!", "tapAgain": "Tap to play again", "trap": "A mana trap!", "retry": "Tap to try again", "help": "Tap to reveal · long-press / right-click / F to flag", "flagMode": "Flag mode"},
  vi: {"mines": "Mìn {n}", "cleared": "Dọn sạch trong {n} giây!", "tapAgain": "Chạm để chơi lại", "trap": "Dính bẫy mana!", "retry": "Chạm để thử lại", "help": "Chạm để mở · nhấn giữ / chuột phải / F để cắm cờ", "flagMode": "Chế độ cờ"},
});


const W = 640, H = 720, TOP = 120, PAD = 16;
const NUM_COLORS = ['', '#38BDF8', '#4ADE80', '#F87171', '#A78BFA', '#FB923C', '#2DD4BF', '#F472B6', '#E2E8F0'];

new Game({
  id: 'mana-sweeper', title: 'Mana Sweeper', width: W, height: H,
  capabilities: { gamepad: false },
  longPress: true,
  createScene(game): Scene {
    let diff = game.getData<number>('difficulty') ?? 0;
    let s: SweeperState = createBoard(DIFFICULTIES[diff]!, Date.now() & 0xffffffff);
    let time = 0, started = false, flagMode = false, cursor = 0;
    const btns: Array<Button & { d: number }> = DIFFICULTIES.map((d, i) => ({ d: i, x: PAD + i * 160, y: 64, w: 150, h: 38, label: d.label }));
    const flagBtn: Button = { x: W - PAD - 130, y: 64, w: 130, h: 38, label: tr('flagMode') };
    const geom = () => { const cell = Math.min((W - PAD * 2) / s.cols, (H - TOP - PAD) / s.rows); return { cell, x0: (W - cell * s.cols) / 2, y0: TOP }; };
    const reset = (d: number) => { diff = d; game.setData('difficulty', d); s = createBoard(DIFFICULTIES[d]!, Date.now() & 0xffffffff); time = 0; started = false; cursor = 0; };
    const finish = () => {
      if (s.status === 'won') {
        const score = Math.max(1, Math.round((diff + 1) * 5000 / Math.max(5, time)));
        game.recordScore(score); game.sdk.gameOver(score); game.sound.chord([523, 659, 784, 1046]);
      } else if (s.status === 'lost') { game.sdk.gameOver(0); game.sound.tone(160, 500, 'sawtooth', 0.2, 50); }
    };
    const act = (i: number, flag: boolean) => {
      if (s.status !== 'playing') { reset(diff); return; }
      if (!started) { started = true; game.sdk.gameStart(); }
      if (flag) { if (toggleFlag(s, i)) game.sound.tone(700, 40, 'square', 0.08); return; }
      const t = s.tiles[i]!;
      const n = t.open ? chord(s, i) : reveal(s, i);
      if (n) game.sound.tone(380 + Math.min(n, 30) * 12, 50, 'triangle', 0.1);
      if (s.status !== 'playing') finish();
    };
    const tileAt = (x: number, y: number) => {
      const { cell, x0, y0 } = geom();
      const c = Math.floor((x - x0) / cell), r = Math.floor((y - y0) / cell);
      return c >= 0 && r >= 0 && c < s.cols && r < s.rows ? r * s.cols + c : -1;
    };
    return {
      onPointer(p) {
        if (p.kind === 'long') { const i = tileAt(p.x, p.y); if (i >= 0) act(i, true); return; }
        if (p.kind !== 'up') return;
        const b = btns.find((bb) => hit(bb, p.x, p.y));
        if (b) { reset(b.d); return; }
        if (hit(flagBtn, p.x, p.y)) { flagMode = !flagMode; return; }
        const i = tileAt(p.x, p.y);
        if (i >= 0) { cursor = i; act(i, p.button === 2 || flagMode); }
        else if (s.status !== 'playing') reset(diff);
      },
      onDirection(d) {
        const r = Math.floor(cursor / s.cols), c = cursor % s.cols;
        if (d === 'up' && r > 0) cursor -= s.cols;
        if (d === 'down' && r < s.rows - 1) cursor += s.cols;
        if (d === 'left' && c > 0) cursor -= 1;
        if (d === 'right' && c < s.cols - 1) cursor += 1;
      },
      onAction() { act(cursor, false); },
      onKey(code) { if (code === 'KeyF') act(cursor, true); },
      update(dt) { if (started && s.status === 'playing') time += dt; },
      render(ctx) {
        text(ctx, tr('mines', { n: flagsLeft(s) }), PAD, 30, 20, palette.text, 'left');
        text(ctx, tr('time', { t: `${Math.floor(time)}s` }), W - PAD, 30, 20, palette.muted, 'right');
        btns.forEach((b) => drawButton(ctx, b, b.d === diff ? palette.primary : palette.panel2));
        drawButton(ctx, flagBtn, flagMode ? palette.warn : palette.panel2);
        const { cell, x0, y0 } = geom();
        s.tiles.forEach((t, i) => {
          const x = x0 + (i % s.cols) * cell, y = y0 + Math.floor(i / s.cols) * cell;
          ctx.fillStyle = t.open ? (t.mine ? palette.danger : palette.panel) : '#312E81';
          roundRect(ctx, x + 1.5, y + 1.5, cell - 3, cell - 3, 5); ctx.fill();
          if (!t.open && !t.flag) { ctx.fillStyle = 'rgba(167,139,250,0.25)'; roundRect(ctx, x + 4, y + 4, cell - 8, (cell - 8) / 2, 4); ctx.fill(); }
          if (t.flag) {
            ctx.fillStyle = palette.secondary;
            ctx.beginPath(); ctx.moveTo(x + cell * 0.5, y + cell * 0.2); ctx.lineTo(x + cell * 0.78, y + cell * 0.5); ctx.lineTo(x + cell * 0.5, y + cell * 0.8); ctx.lineTo(x + cell * 0.22, y + cell * 0.5); ctx.fill();
          } else if (t.open && t.mine) {
            ctx.fillStyle = '#0B1020'; ctx.beginPath(); ctx.arc(x + cell / 2, y + cell / 2, cell * 0.22, 0, Math.PI * 2); ctx.fill();
          } else if (t.open && t.adj) text(ctx, String(t.adj), x + cell / 2, y + cell / 2 + 1, cell * 0.5, NUM_COLORS[t.adj], 'center', 800);
          if (i === cursor && s.status === 'playing') { ctx.strokeStyle = palette.warn; ctx.lineWidth = 2; roundRect(ctx, x + 1, y + 1, cell - 2, cell - 2, 5); ctx.stroke(); }
        });
        if (s.status === 'won') overlay(ctx, W, H, tr('cleared', { n: Math.floor(time) }), tr('tapAgain'));
        if (s.status === 'lost') overlay(ctx, W, H, tr('trap'), tr('retry'));
        if (!started) text(ctx, tr('help'), W / 2, H - 14, 14, palette.muted);
      },
    };
  },
});
