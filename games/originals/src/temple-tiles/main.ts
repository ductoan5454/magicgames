import { Game, createI18n, drawButton, hit, palette, text, overlay, roundRect, type Button, type Scene } from '@magic-games/game-engine';
import { createTemple, freePairs, isFree, match, MAX_SHUFFLES, reshuffle, undo, type TempleState, type Tile } from './logic';

const W = 720, H = 660, U = 40, V = 50, DEPTH = 7, OX = 40, OY = 78;
const HUES = ['#F87171', '#60A5FA', '#34D399', '#FBBF24', '#C084FC', '#F472B6'];
const t = createI18n({
  en: { title: 'Temple Tiles', help: 'Match two free tiles with the same glyph. Free means nothing on top and the left or right side open.', left: '{n} left', shuffles: '{n} shuffles left' },
  vi: { title: 'Temple Tiles', help: 'Ghép hai ô rảnh cùng ký hiệu. Ô rảnh là ô không bị đè và hở cạnh trái hoặc phải.', left: 'Còn {n} ô', shuffles: 'Còn {n} lần xáo' },
});

/** 17 glyphs: each kind has its own shape (and a colour), so tiles can be told apart without colour. */
function glyph(ctx: CanvasRenderingContext2D, kind: number, cx: number, cy: number, r: number) {
  ctx.fillStyle = HUES[kind % HUES.length]!; ctx.strokeStyle = ctx.fillStyle as string; ctx.lineWidth = 4; ctx.lineCap = 'round';
  const P = (pts: Array<[number, number]>) => { ctx.beginPath(); pts.forEach(([x, y], i) => ctx[i ? 'lineTo' : 'moveTo'](cx + x * r, cy + y * r)); ctx.closePath(); ctx.fill(); };
  const star = (n: number, inner: number) => P([...Array(n * 2)].map((_, i) => { const a = -Math.PI / 2 + (i * Math.PI) / n, k = i % 2 ? inner : 1; return [Math.cos(a) * k, Math.sin(a) * k] as [number, number]; }));
  ctx.beginPath();
  switch (kind) {
    case 0: ctx.arc(cx, cy, r * 0.8, 0, Math.PI * 2); ctx.fill(); break;
    case 1: P([[0, -0.9], [0.85, 0.7], [-0.85, 0.7]]); break;
    case 2: P([[-0.7, -0.7], [0.7, -0.7], [0.7, 0.7], [-0.7, 0.7]]); break;
    case 3: P([[0, -0.95], [0.75, 0], [0, 0.95], [-0.75, 0]]); break;
    case 4: star(5, 0.45); break;
    case 5: star(6, 0.87); break;
    case 6: ctx.arc(cx, cy, r * 0.8, 0.6, Math.PI * 2 - 0.6); ctx.arc(cx + r * 0.45, cy, r * 0.6, Math.PI * 2 - 0.9, 0.9, true); ctx.fill(); break;
    case 7: ctx.arc(cx, cy, r * 0.45, 0, Math.PI * 2); ctx.fill(); for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4; ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * r * 0.6, cy + Math.sin(a) * r * 0.6); ctx.lineTo(cx + Math.cos(a) * r * 0.95, cy + Math.sin(a) * r * 0.95); ctx.stroke(); } break;
    case 8: for (let k = -1; k <= 1; k++) { ctx.beginPath(); for (let i = 0; i <= 12; i++) { const x = -0.85 + (i / 12) * 1.7; ctx[i ? 'lineTo' : 'moveTo'](cx + x * r, cy + (k * 0.5 + Math.sin(x * 4) * 0.15) * r); } ctx.stroke(); } break;
    case 9: ctx.ellipse(cx, cy, r * 0.45, r * 0.9, Math.PI / 4, 0, Math.PI * 2); ctx.fill(); break;
    case 10: P([[0, -0.95], [0.6, 0.15], [0.35, 0.8], [-0.35, 0.8], [-0.6, 0.15]]); break;
    case 11: ctx.ellipse(cx, cy, r * 0.9, r * 0.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#1E1B4B'; ctx.beginPath(); ctx.arc(cx, cy, r * 0.25, 0, Math.PI * 2); ctx.fill(); break;
    case 12: ctx.lineWidth = 7; ctx.moveTo(cx - r * 0.75, cy); ctx.lineTo(cx + r * 0.75, cy); ctx.moveTo(cx, cy - r * 0.75); ctx.lineTo(cx, cy + r * 0.75); ctx.stroke(); break;
    case 13: ctx.lineWidth = 5; for (let i = 0; i < 40; i++) { const a = i * 0.35, rr = (i / 40) * r * 0.9; ctx[i ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); } ctx.stroke(); break;
    case 14: ctx.arc(cx, cy + r * 0.25, r * 0.55, 0, Math.PI); ctx.lineTo(cx, cy - r * 0.95); ctx.closePath(); ctx.fill(); break;
    case 15: P([[0.2, -0.95], [-0.5, 0.1], [0, 0.1], [-0.2, 0.95], [0.5, -0.15], [0, -0.15]]); break;
    default: ctx.lineWidth = 5; ctx.arc(cx - r * 0.3, cy, r * 0.5, 0, Math.PI * 2); ctx.moveTo(cx + r * 0.8, cy); ctx.arc(cx + r * 0.3, cy, r * 0.5, 0, Math.PI * 2); ctx.stroke();
  }
}

new Game({
  id: 'temple-tiles', title: 'Temple Tiles', width: W, height: H,
  createScene(game): Scene {
    let s: TempleState = createTemple(Date.now() & 0xffffffff);
    let sel: number | null = null, hint: [number, number] | null = null, hintT = 0, started = false, isBest = false, clock = 0, startAt = 0, endTime = 0;
    let fx: Array<{ x: number; y: number; t: number }> = [];
    const btns: Record<'hint' | 'undo' | 'shuffle', Button> = {
      hint: { x: 20, y: H - 54, w: 140, h: 40, label: t('hint') },
      undo: { x: 176, y: H - 54, w: 140, h: 40, label: t('undo') },
      shuffle: { x: 332, y: H - 54, w: 160, h: 40, label: t('shuffle') },
    };
    const pos = (tl: Tile) => ({ x: OX + tl.x * U - tl.z * DEPTH, y: OY + tl.y * V - tl.z * DEPTH, w: U * 2 - 4, h: V * 2 - 4 });
    const order = () => [...s.tiles].filter((x) => !x.gone).sort((a, b) => a.z - b.z || a.y - b.y || b.x - a.x);
    const reset = () => { s = createTemple(Date.now() & 0xffffffff); sel = null; hint = null; started = false; isBest = false; };
    const finish = () => {
      endTime = clock - startAt;
      const bonus = s.won ? Math.max(0, 600 - Math.floor(endTime)) * 2 : 0;
      s.score += bonus;
      isBest = game.recordScore(s.score); game.sdk.gameOver(s.score);
      if (s.won) game.sound.chord([392, 523, 659, 784, 1046]); else game.sound.tone(120, 400, 'sawtooth', 0.12, 50);
    };
    const pick = (id: number) => {
      const tile = s.tiles[id]!;
      if (!isFree(s.tiles, tile)) { game.sound.tone(150, 60, 'square', 0.05); return; }
      if (!started) { started = true; startAt = clock; game.sdk.gameStart(); }
      if (sel === null || sel === id) { sel = sel === id ? null : id; game.sound.tone(600, 40, 'triangle', 0.08); return; }
      const a = sel;
      if (match(s, a, id)) {
        for (const i of [a, id]) { const p = pos(s.tiles[i]!); fx.push({ x: p.x + p.w / 2, y: p.y + p.h / 2, t: 0.4 }); }
        sel = null; hint = null;
        game.sound.chord([660, 880]);
        if (s.won || s.over) finish();
        else if (freePairs(s).length === 0 && s.shuffles < MAX_SHUFFLES) { reshuffle(s); game.sound.tone(300, 200, 'sine', 0.1); }
      } else { sel = id; game.sound.tone(220, 60, 'sine', 0.06); }
    };
    const press = (which: keyof typeof btns) => {
      if (which === 'hint') { const p = freePairs(s)[0]; if (p) { hint = [p[0].id, p[1].id]; hintT = 2; s.score = Math.max(0, s.score - 5); } }
      if (which === 'undo' && undo(s)) { sel = null; game.sound.tone(400, 50, 'sine', 0.06); }
      if (which === 'shuffle' && reshuffle(s)) { sel = null; hint = null; game.sound.tone(300, 200, 'sine', 0.1); }
    };
    return {
      onPointer(p) {
        if (p.kind !== 'up') return;
        if (s.won || s.over) { reset(); return; }
        for (const k of Object.keys(btns) as Array<keyof typeof btns>) if (hit(btns[k], p.x, p.y)) { press(k); return; }
        const top = order().reverse().find((tl) => hit(pos(tl), p.x, p.y));
        if (top) pick(top.id);
      },
      onKey(code) {
        if ((s.won || s.over) && (code === 'Space' || code === 'Enter')) { reset(); return; }
        if (code === 'KeyH') press('hint');
        if (code === 'KeyZ' || code === 'Backspace') press('undo');
        if (code === 'KeyR') press('shuffle');
      },
      update(dt) { clock += dt; hintT = Math.max(0, hintT - dt); if (!hintT) hint = null; fx = fx.filter((f) => (f.t -= dt) > 0); },
      render(ctx) {
        const g = ctx.createRadialGradient(W / 2, H / 2, 60, W / 2, H / 2, W * 0.75);
        g.addColorStop(0, '#2A1B4D'); g.addColorStop(1, '#0A0716');
        ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
        text(ctx, t('title'), 20, 30, 24, palette.text, 'left', 800);
        text(ctx, t('scoreN', { score: s.score }), W - 20, 24, 18, palette.text, 'right', 700);
        text(ctx, `${t('best')} ${Math.max(game.best, s.score)}`, W - 20, 48, 14, palette.muted, 'right');
        const left = s.tiles.filter((x) => !x.gone).length;
        const secs = Math.floor(started ? (s.won || s.over ? endTime : clock - startAt) : 0);
        text(ctx, `${t('left', { n: left })} · ${t('time', { t: `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}` })}`, 20, 56, 14, palette.muted, 'left');
        const free = new Set(s.tiles.filter((x) => isFree(s.tiles, x)).map((x) => x.id));
        for (const tl of order()) {
          const p = pos(tl), on = free.has(tl.id), picked = sel === tl.id, hinted = hint?.includes(tl.id);
          ctx.fillStyle = '#3B2F1E'; roundRect(ctx, p.x + DEPTH, p.y + DEPTH, p.w, p.h, 10); ctx.fill();
          const face = ctx.createLinearGradient(p.x, p.y, p.x, p.y + p.h);
          face.addColorStop(0, picked ? '#FFF7D6' : '#F5EBD3'); face.addColorStop(1, picked ? '#FDE68A' : '#D9C9A3');
          ctx.fillStyle = face; roundRect(ctx, p.x, p.y, p.w, p.h, 10); ctx.fill();
          ctx.strokeStyle = picked ? '#F59E0B' : hinted ? '#22D3EE' : 'rgba(60,40,20,0.35)'; ctx.lineWidth = picked || hinted ? 4 : 1.5; ctx.stroke();
          ctx.fillStyle = '#2B2140'; roundRect(ctx, p.x + 8, p.y + 10, p.w - 16, p.h - 20, 8); ctx.fill();
          glyph(ctx, tl.kind, p.x + p.w / 2, p.y + p.h / 2, U * 0.52);
          if (!on) { ctx.fillStyle = 'rgba(10,7,22,0.42)'; roundRect(ctx, p.x, p.y, p.w, p.h, 10); ctx.fill(); }
        }
        for (const f of fx) { ctx.strokeStyle = `rgba(253,230,138,${f.t * 2.5})`; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(f.x, f.y, 20 + (0.4 - f.t) * 120, 0, Math.PI * 2); ctx.stroke(); }
        drawButton(ctx, btns.hint, '#0E7490');
        drawButton(ctx, btns.undo, '#4C1D95');
        drawButton(ctx, { ...btns.shuffle, label: `${t('shuffle')} (${MAX_SHUFFLES - s.shuffles})` }, s.shuffles < MAX_SHUFFLES ? '#9D174D' : '#374151');
        if (!started) text(ctx, t('help'), W / 2, H - 68, 13, '#E9D5FF', 'center', 500);
        if (s.won) overlay(ctx, W, H, isBest ? t('newBest', { score: s.score }) : t('youWin'), t('again'));
        else if (s.over) overlay(ctx, W, H, t('noMoves'), t('again'));
      },
    };
  },
});
