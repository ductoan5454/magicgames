import { Game, createI18n, drawButton, hit, text, type Scene } from '@magic-games/game-engine';
import { generate, line, select, solved, type Hunt } from './logic';

const W = 600, H = 800, GX = 60, GY = 130, GS = 480;
const HUES = [0, 30, 50, 140, 180, 210, 260, 300, 330, 90, 160, 20];
const t = createI18n({
  en: { theme: 'Theme: {name}', found: '{n}/{m} found', help: 'Drag across letters to circle a word', next: 'Next puzzle', done: 'All words found!', time: 'Time {t}' },
  vi: { theme: 'Chủ đề: {name}', found: 'Đã tìm {n}/{m}', help: 'Kéo qua các chữ cái để khoanh một từ (viết không dấu)', next: 'Câu tiếp theo', done: 'Đã tìm hết từ!', time: 'Thời gian {t}' },
});
const lang: 'en' | 'vi' = t('next') === 'Câu tiếp theo' ? 'vi' : 'en';

new Game({
  id: 'word-hunt', title: 'Word Hunt', width: W, height: H,
  capabilities: { gamepad: false, keyboard: false },
  singleTouch: true,
  createScene(game): Scene {
    let level = Math.max(1, game.getData<number>(`level-${lang}`) ?? 1);
    let h: Hunt = generate(level, lang);
    let drag: { ax: number; ay: number; bx: number; by: number } | null = null;
    let flash: { ok: boolean; t: number } | null = null;
    let elapsed = 0, started = false, done = false, total = game.getData<number>('words') ?? 0;
    const nextBtn = { x: 175, y: 470, w: 250, h: 60, label: t('next') };
    const cs = () => GS / h.size;
    const cellAt = (x: number, y: number) => {
      const c = cs(), gx = Math.floor((x - GX) / c), gy = Math.floor((y - GY) / c);
      return gx >= 0 && gy >= 0 && gx < h.size && gy < h.size ? [gx, gy] as const : null;
    };
    const load = (n: number) => { level = n; h = generate(level, lang); elapsed = 0; done = false; drag = null; game.setData(`level-${lang}`, level); };

    return {
      onPointer(p) {
        if (done) { if (p.kind === 'up' && hit(nextBtn, p.x, p.y)) load(level + 1); return; }
        const c = cellAt(p.x, p.y);
        if (p.kind === 'down' && c) { drag = { ax: c[0], ay: c[1], bx: c[0], by: c[1] }; if (!started) { started = true; game.sdk.gameStart(); } }
        if (p.kind === 'move' && drag && c) {
          // Snap to the nearest straight line so slightly wobbly drags still work.
          const dx = c[0] - drag.ax, dy = c[1] - drag.ay;
          if (Math.abs(dx) > 2 * Math.abs(dy)) { drag.bx = c[0]; drag.by = drag.ay; }
          else if (Math.abs(dy) > 2 * Math.abs(dx)) { drag.bx = drag.ax; drag.by = c[1]; }
          else { const n = Math.min(Math.abs(dx), Math.abs(dy)); drag.bx = drag.ax + Math.sign(dx) * n; drag.by = drag.ay + Math.sign(dy) * n; }
        }
        if (p.kind === 'release' && drag) {
          const w = select(h, drag.ax, drag.ay, drag.bx, drag.by);
          if (w) { total++; game.setData('words', total); flash = { ok: true, t: 0.4 }; game.sound.chord([660, 880], 120); }
          else if (drag.ax !== drag.bx || drag.ay !== drag.by) { flash = { ok: false, t: 0.3 }; game.sound.tone(200, 80, 'square', 0.05); }
          drag = null;
          if (solved(h)) {
            done = true; game.sound.chord([523, 659, 784, 1047], 220);
            const score = level * 100 + Math.max(0, 300 - Math.floor(elapsed));
            game.recordScore(score); game.sdk.gameOver(score);
          }
        }
      },
      update(dt) { if (started && !done) elapsed += dt; if (flash && (flash.t -= dt) <= 0) flash = null; },
      render(ctx) {
        ctx.fillStyle = '#FFF7ED'; ctx.fillRect(0, 0, W, H);
        text(ctx, t('level', { n: level }), 30, 40, 28, '#7C2D12', 'left', 900);
        const mm = Math.floor(elapsed / 60), ss = Math.floor(elapsed % 60);
        text(ctx, t('time', { t: `${mm}:${String(ss).padStart(2, '0')}` }), W - 30, 40, 18, '#9A3412', 'right', 700);
        text(ctx, t('theme', { name: h.theme }), 30, 78, 18, '#C2410C', 'left', 800);
        text(ctx, t('found', { n: h.words.filter((w) => w.found).length, m: h.words.length }), W - 30, 78, 16, '#9A3412', 'right', 700);
        text(ctx, t('help'), W / 2, 110, 14, '#A8A29E', 'center', 600);
        ctx.fillStyle = '#FFFFFF'; ctx.strokeStyle = '#FED7AA'; ctx.lineWidth = 3; ctx.beginPath(); ctx.roundRect(GX - 10, GY - 10, GS + 20, GS + 20, 16); ctx.fill(); ctx.stroke();
        const c = cs();
        const capsule = (ax: number, ay: number, bx: number, by: number, color: string) => {
          ctx.strokeStyle = color; ctx.lineCap = 'round'; ctx.lineWidth = c * 0.78; ctx.beginPath();
          ctx.moveTo(GX + (ax + 0.5) * c, GY + (ay + 0.5) * c); ctx.lineTo(GX + (bx + 0.5) * c, GY + (by + 0.5) * c); ctx.stroke();
        };
        h.words.forEach((w, i) => { if (w.found) capsule(w.x, w.y, w.x + w.dx * (w.word.length - 1), w.y + w.dy * (w.word.length - 1), `hsla(${HUES[i % HUES.length]},85%,60%,0.45)`); });
        if (drag) capsule(drag.ax, drag.ay, drag.bx, drag.by, flash && !flash.ok ? 'rgba(239,68,68,0.4)' : 'rgba(59,130,246,0.4)');
        const sel = drag ? line(drag.ax, drag.ay, drag.bx, drag.by) ?? [] : [];
        for (let y = 0; y < h.size; y++) for (let x = 0; x < h.size; x++) {
          const on = sel.some(([sx, sy]) => sx === x && sy === y);
          text(ctx, h.grid[y]![x]!, GX + (x + 0.5) * c, GY + (y + 0.5) * c + 1, Math.floor(c * 0.5), on ? '#1D4ED8' : '#431407', 'center', 800);
        }
        // Word list.
        const cols = 3, rowH = 30, top = 650;
        h.words.forEach((w, i) => {
          const x = 30 + (i % cols) * ((W - 60) / cols) + (W - 60) / cols / 2, y = top + Math.floor(i / cols) * rowH;
          text(ctx, w.word, x, y, 17, w.found ? '#A8A29E' : '#7C2D12', 'center', 800);
          if (w.found) { const tw = ctx.measureText(w.word).width; ctx.strokeStyle = '#A8A29E'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x - tw / 2, y); ctx.lineTo(x + tw / 2, y); ctx.stroke(); }
        });
        if (done) {
          ctx.fillStyle = 'rgba(255,247,237,0.88)'; ctx.fillRect(0, 0, W, H);
          text(ctx, t('done'), W / 2, 360, 38, '#7C2D12', 'center', 900);
          text(ctx, t('time', { t: `${mm}:${String(ss).padStart(2, '0')}` }), W / 2, 412, 20, '#9A3412', 'center', 700);
          drawButton(ctx, nextBtn, '#EA580C');
        }
      },
    };
  },
});
