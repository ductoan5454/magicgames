import { Game, createI18n, drawButton, hit, overlay, palette, roundRect, text, type Button, type Scene } from '@magic-games/game-engine';
import { COLS, ROWS, createLevel, findPair, isCleared, removePair, shuffle, type LinkState } from './logic';

const W = 600, H = 800, CW = 68, CH = 58, BX = (W - COLS * CW) / 2, BY = 112;
const t = createI18n({
  en: { help: 'Tap two matching animals linked by a path with at most two turns', timeUp: 'Time is up', shuffleN: 'Shuffle ({n})', shuffled: 'No moves left: tiles shuffled', gDown: 'Tiles fall down', gLeft: 'Tiles slide left', gUp: 'Tiles rise up', gRight: 'Tiles slide right', next: 'Tap for the next level' },
  vi: { help: 'Chạm hai con thú giống nhau nối được bằng đường gấp khúc tối đa 2 lần', timeUp: 'Hết giờ', shuffleN: 'Đổi chỗ ({n})', shuffled: 'Hết nước đi: đã tự đổi chỗ', gDown: 'Thú rơi xuống dưới', gLeft: 'Thú dồn sang trái', gUp: 'Thú dồn lên trên', gRight: 'Thú dồn sang phải', next: 'Chạm để sang màn tiếp theo' },
});
const ANIMALS = ['', '🐶', '🐱', '🐭', '🐹', '🐰', '🦊', '🐻', '🐼', '🐨', '🐯', '🦁', '🐮', '🐷', '🐸', '🐵', '🐔', '🐧', '🦉', '🦄', '🐙'];
const TINT = ['', '#FDE68A', '#FBCFE8', '#E5E7EB', '#FED7AA', '#FCE7F3', '#FDBA74', '#D6B48C', '#F3F4F6', '#CBD5E1', '#FCD34D', '#FDE047', '#E7E5E4', '#F9A8D4', '#BBF7D0', '#D9A066', '#FECACA', '#BAE6FD', '#DDD6FE', '#F5D0FE', '#C4B5FD'];
const timeFor = (level: number) => Math.max(150, 330 - level * 15);

new Game({
  id: 'pair-link', title: 'Pair Link', width: W, height: H,
  capabilities: { gamepad: false },
  createScene(game): Scene {
    let level = 1;
    let s: LinkState = createLevel(level, (Date.now() & 0xffffffff) >>> 0);
    let total = 0, timeLeft = timeFor(level), shuffles = 3, sel = -1, started = false, won = false, ended = false, isBest = false;
    let line: { pts: Array<[number, number]>; t: number } | null = null, hint: [number, number] | null = null, note = '', noteT = 0;
    const hintBtn: Button = { x: 24, y: H - 70, w: 170, h: 52, label: t('hint') };
    const shufBtn: Button = { x: W / 2 - 85, y: H - 70, w: 170, h: 52, label: '' };
    const newBtn: Button = { x: W - 194, y: H - 70, w: 170, h: 52, label: t('newGame') };
    const gNote = () => ({ none: '', down: t('gDown'), left: t('gLeft'), up: t('gUp'), right: t('gRight') })[s.gravity];
    const startLevel = (lv: number) => {
      level = lv; s = createLevel(level, (Date.now() & 0xffffffff) >>> 0); timeLeft = timeFor(level); shuffles = 3; sel = -1; won = false; hint = null; line = null;
      note = gNote(); noteT = note ? 3 : 0;
      game.sdk.levelStart(level);
    };
    const restartAll = () => { total = 0; ended = false; isBest = false; started = false; startLevel(1); };
    const tap = (i: number) => {
      if (!started) { started = true; game.sdk.gameStart(); game.sdk.levelStart(level); }
      if (!s.tiles[i]) return;
      if (sel < 0 || sel === i) { sel = sel === i ? -1 : i; game.sound.tone(560, 30, 'sine', 0.05); return; }
      if (s.tiles[sel] !== s.tiles[i]) { sel = i; game.sound.tone(560, 30, 'sine', 0.05); return; }
      const r = removePair(s, sel, i);
      if (!r) { game.sound.tone(160, 80, 'square', 0.05); sel = i; return; }
      line = { pts: r.path, t: 0.35 }; sel = -1; hint = null; total += 10;
      game.sound.tone(700, 60, 'triangle', 0.08);
      if (r.shuffled) { note = t('shuffled'); noteT = 2; }
      if (isCleared(s)) {
        won = true; total += Math.floor(timeLeft) * 2 + level * 50;
        isBest = game.recordScore(total);
        game.sdk.levelComplete(level, total); game.sdk.submitScore(total);
        game.sound.chord([523, 659, 784, 1046]);
      }
    };
    const cellAt = (x: number, y: number) => {
      const cx = Math.floor((x - BX) / CW), cy = Math.floor((y - BY) / CH);
      return cx >= 0 && cy >= 0 && cx < COLS && cy < ROWS ? cy * COLS + cx : -1;
    };
    return {
      onPointer(p) {
        if (p.kind !== 'up') return;
        if (ended) { restartAll(); return; }
        if (won) { startLevel(level + 1); return; }
        if (hit(hintBtn, p.x, p.y)) { hint = findPair(s.tiles); total = Math.max(0, total - 20); return; }
        if (hit(shufBtn, p.x, p.y)) { if (shuffles > 0) { shuffles--; shuffle(s); sel = -1; hint = null; game.sound.tone(400, 120, 'triangle', 0.07, 700); } return; }
        if (hit(newBtn, p.x, p.y)) { restartAll(); return; }
        const i = cellAt(p.x, p.y);
        if (i >= 0) tap(i);
      },
      onAction() { if (ended) restartAll(); else if (won) startLevel(level + 1); },
      onKey(code) { if (code === 'KeyH') hint = findPair(s.tiles); if (code === 'KeyS' && shuffles > 0) { shuffles--; shuffle(s); sel = -1; } },
      update(dt) {
        if (line) { line.t -= dt; if (line.t <= 0) line = null; }
        if (noteT > 0) noteT -= dt;
        if (!started || won || ended) return;
        timeLeft -= dt;
        if (timeLeft <= 0) { timeLeft = 0; ended = true; isBest = game.recordScore(total); game.sdk.gameOver(total); game.sound.tone(200, 500, 'sawtooth', 0.12, 80); }
      },
      render(ctx) {
        text(ctx, t('level', { n: level }), 24, 34, 24, palette.text, 'left', 800);
        text(ctx, t('scoreN', { score: total }), W - 24, 34, 20, palette.warn, 'right', 700);
        text(ctx, `${t('best')}: ${game.best}`, W - 24, 62, 14, palette.muted, 'right');
        // time bar
        const frac = timeLeft / timeFor(level);
        ctx.fillStyle = palette.panel; roundRect(ctx, 24, 76, W - 48, 16, 8); ctx.fill();
        ctx.fillStyle = frac > 0.3 ? palette.success : frac > 0.12 ? palette.warn : palette.danger; roundRect(ctx, 24, 76, Math.max(8, (W - 48) * frac), 16, 8); ctx.fill();
        text(ctx, `${Math.ceil(timeLeft)}s`, W / 2, 85, 12, '#0B1020', 'center', 800);
        for (let i = 0; i < COLS * ROWS; i++) {
          const v = s.tiles[i]; if (!v) continue;
          const x = BX + (i % COLS) * CW, y = BY + Math.floor(i / COLS) * CH;
          const isSel = i === sel, isHint = hint && (hint[0] === i || hint[1] === i);
          ctx.fillStyle = 'rgba(0,0,0,0.35)'; roundRect(ctx, x + 3, y + 5, CW - 4, CH - 4, 10); ctx.fill();
          ctx.fillStyle = isSel ? '#FFFFFF' : TINT[v]!; roundRect(ctx, x + 2, y + 2, CW - 4, CH - 6, 10); ctx.fill();
          if (isSel || isHint) { ctx.strokeStyle = isSel ? palette.primary : palette.warn; ctx.lineWidth = 4; roundRect(ctx, x + 2, y + 2, CW - 4, CH - 6, 10); ctx.stroke(); }
          text(ctx, ANIMALS[v]!, x + CW / 2, y + CH / 2, 33, '#000', 'center', 400);
        }
        if (line) {
          ctx.globalAlpha = Math.min(1, line.t * 4); ctx.strokeStyle = palette.warn; ctx.lineWidth = 5; ctx.lineJoin = 'round';
          ctx.beginPath();
          line.pts.forEach(([px, py], k) => { const x = BX + (px - 1) * CW + CW / 2, y = BY + (py - 1) * CH + CH / 2; if (k) ctx.lineTo(x, y); else ctx.moveTo(x, y); });
          ctx.stroke(); ctx.globalAlpha = 1;
        }
        shufBtn.label = t('shuffleN', { n: shuffles });
        drawButton(ctx, hintBtn, palette.panel2); drawButton(ctx, shufBtn, shuffles ? palette.panel2 : palette.panel); drawButton(ctx, newBtn, palette.primary);
        if (noteT > 0 && note) text(ctx, note, W / 2, H - 92, 16, palette.warn, 'center', 700);
        else if (!started) text(ctx, t('help'), W / 2, H - 92, 14, palette.muted);
        if (won) overlay(ctx, W, H, t('levelClear'), isBest ? t('newBest', { score: total }) : t('next'));
        if (ended) overlay(ctx, W, H, t('timeUp'), `${t('scoreN', { score: total })} · ${t('again')}`);
      },
    };
  },
});
