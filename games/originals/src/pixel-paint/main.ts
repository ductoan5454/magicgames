import { Game, createI18n, drawButton, hit, roundRect, text, type Scene } from '@magic-games/game-engine';
import { PICS } from './art';
import { colorsUsed, newPaint, paint, progress, remaining, type State } from './logic';

const W = 600, H = 1000, CS = 34, GX = (W - CS * 16) / 2, GY = 150;
const t = createI18n({
  en: { title: 'Pixel Paint', sub: 'Colour by number: pick a picture', back: '◀ Pictures', done: 'Picture complete!', tip: 'Pick a colour, then tap or drag over its numbers' },
  vi: { title: 'Pixel Paint', sub: 'Tô màu theo số: chọn một bức tranh', back: '◀ Tranh', done: 'Hoàn thành bức tranh!', tip: 'Chọn màu, rồi chạm hoặc kéo qua các ô có số đó' },
});

new Game({
  id: 'pixel-paint', title: 'Pixel Paint', width: W, height: H,
  capabilities: { gamepad: false, keyboard: false },
  singleTouch: true,
  createScene(game): Scene {
    let s: State | null = null, down = false, flash = new Map<number, number>(), doneT = 0, reported = false;
    const doneList = () => game.getData<number[]>('done') ?? [];
    const cards = PICS.map((_, i) => ({ x: 40 + (i % 2) * 270, y: 170 + Math.floor(i / 2) * 270, w: 250, h: 250 }));
    const backBtn = { x: 20, y: 20, w: 150, h: 54, label: t('back') };
    const pal = () => (s ? colorsUsed(s).map((c, k, arr) => { const n = arr.length, w = Math.min(80, (W - 40) / n); return { c, x: W / 2 - (n * w) / 2 + k * w, y: 735, w: w - 8, h: 90 }; }) : []);
    const paintAt = (x: number, y: number) => {
      if (!s) return;
      const c = Math.floor((x - GX) / CS), r = Math.floor((y - GY) / CS);
      if (c < 0 || r < 0 || c >= 16 || r >= 16) return;
      const i = r * 16 + c, res = paint(s, i);
      if (res === 'ok') { game.sound.tone(500 + (s.color * 60), 25, 'triangle', 0.03); if (s.done) { game.sound.chord([523, 659, 784, 1047], 500); const d = doneList(); if (!d.includes(s.pic)) { d.push(s.pic); game.setData('done', d); } } }
      else if (res === 'wrong') { flash.set(i, 0.4); game.sound.tone(160, 50, 'square', 0.03); }
    };
    return {
      onPointer(p) {
        if (p.kind === 'release') { down = false; return; }
        if (!s) { if (p.kind === 'down') cards.forEach((b, i) => { if (hit(b, p.x, p.y)) { s = newPaint(i); doneT = 0; reported = false; game.sdk.gameStart(); } }); return; }
        if (p.kind === 'down' && hit(backBtn, p.x, p.y)) { s = null; return; }
        if (p.kind === 'down') {
          for (const b of pal()) if (hit(b, p.x, p.y)) { s.color = b.c; game.sound.tone(700, 30, 'sine', 0.03); return; }
          down = true; paintAt(p.x, p.y);
        } else if (p.kind === 'move' && down) paintAt(p.x, p.y);
      },
      update(dt) {
        for (const [k, v] of flash) { if (v - dt <= 0) flash.delete(k); else flash.set(k, v - dt); }
        if (s?.done) { doneT += dt; if (!reported) { reported = true; const pts = Math.max(10, 200 - s.mistakes * 5); game.recordScore(pts); game.sdk.gameOver(pts); } }
      },
      render(ctx) {
        ctx.fillStyle = '#F8FAFC'; ctx.fillRect(0, 0, W, H);
        if (!s) {
          text(ctx, t('title'), W / 2, 80, 52, '#7C3AED', 'center', 800);
          text(ctx, t('sub'), W / 2, 130, 20, '#475569', 'center', 600);
          const done = doneList();
          PICS.forEach((p, i) => {
            const b = cards[i]!; roundRect(ctx, b.x, b.y, b.w, b.h, 18); ctx.fillStyle = '#FFFFFF'; ctx.fill(); ctx.strokeStyle = '#E2E8F0'; ctx.lineWidth = 2; ctx.stroke();
            const cs = 12, ox = b.x + (b.w - cs * 16) / 2, oy = b.y + 14;
            p.rows.forEach((row, r) => [...row].forEach((ch, c) => {
              const v = ch === '.' ? 0 : Number(ch);
              ctx.fillStyle = done.includes(i) || v === 0 ? p.palette[v]! : '#CBD5E1';
              if (!done.includes(i) && v !== 0) ctx.globalAlpha = 0.5 + (v % 3) * 0.2;
              ctx.fillRect(ox + c * cs, oy + r * cs, cs, cs); ctx.globalAlpha = 1;
            }));
            text(ctx, (done.includes(i) ? '✓ ' : '') + p.name[t.lang === 'vi' ? 'vi' : 'en'], b.x + b.w / 2, b.y + b.h - 16, 18, '#1E293B', 'center', 700);
          });
          return;
        }
        const p = PICS[s.pic]!;
        drawButton(ctx, backBtn, '#64748B');
        text(ctx, p.name[t.lang === 'vi' ? 'vi' : 'en'], W - 24, 56, 24, '#1E293B', 'right', 800);
        roundRect(ctx, 100, 100, 400, 14, 7); ctx.fillStyle = '#E2E8F0'; ctx.fill();
        roundRect(ctx, 100, 100, Math.max(14, 400 * progress(s)), 14, 7); ctx.fillStyle = '#7C3AED'; ctx.fill();
        for (let i = 0; i < 256; i++) {
          const c = i % 16, r = Math.floor(i / 16), x = GX + c * CS, y = GY + r * CS, v = s.target[i]!, pv = s.painted[i]!;
          if (v === 0 || pv === v) { ctx.fillStyle = p.palette[v]!; ctx.fillRect(x, y, CS, CS); continue; }
          ctx.fillStyle = v === s.color ? '#DDD6FE' : (c + r) % 2 ? '#F1F5F9' : '#E2E8F0'; ctx.fillRect(x, y, CS, CS);
          if (flash.has(i)) { ctx.fillStyle = `rgba(239,68,68,${flash.get(i)! * 2})`; ctx.fillRect(x, y, CS, CS); }
          text(ctx, String(v), x + CS / 2, y + CS / 2 + 5, 14, v === s.color ? '#5B21B6' : '#94A3B8', 'center', 700);
        }
        ctx.strokeStyle = '#CBD5E1'; ctx.lineWidth = 2; ctx.strokeRect(GX, GY, CS * 16, CS * 16);
        if (!s.done) {
          for (const b of pal()) {
            const left = remaining(s, b.c), sel = b.c === s.color;
            roundRect(ctx, b.x, b.y, b.w, b.h, 14); ctx.fillStyle = p.palette[b.c]!; ctx.fill();
            ctx.strokeStyle = sel ? '#7C3AED' : '#CBD5E1'; ctx.lineWidth = sel ? 5 : 2; ctx.stroke();
            const dark = ['#0F172A', '#14532D', '#7C2D12', '#78350F', '#BE123C', '#92400E', '#EA580C', '#15803D', '#16A34A', '#DC2626', '#0284C7', '#CA8A04'].includes(p.palette[b.c]!);
            text(ctx, left ? String(b.c) : '✓', b.x + b.w / 2, b.y + 44, 26, dark ? '#FFFFFF' : '#1E293B', 'center', 800);
            if (left) text(ctx, String(left), b.x + b.w / 2, b.y + 74, 14, dark ? '#E2E8F0' : '#475569', 'center', 600);
          }
          text(ctx, t('tip'), W / 2, 870, 16, '#64748B', 'center', 600);
        } else if (doneT > 0.2) {
          text(ctx, t('done'), W / 2, 790, 34, '#7C3AED', 'center', 800);
        }
      },
    };
  },
});
