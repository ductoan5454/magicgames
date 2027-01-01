import { Game, createI18n, drawButton, hit, palette, roundRect, text, type Button, type Scene } from '@magic-games/game-engine';
import { clearSlot, createWord, pickTile, reveal, type WordState } from './logic';
import { EN, VI, type Puzzle } from './puzzles';

const W = 600, H = 800;
const t = createI18n({
  en: { puzzle: 'Puzzle {n}/{m}', help: 'What word do the pictures make? Tap the letters', wrong: 'Not quite, tap a letter to change it', right: 'Correct!', next: 'Next puzzle', words: 'Words: {l}', en: 'English', vi: 'Vietnamese', allDone: 'You solved every puzzle!', hintCost: 'Hint (−20)', skip: 'Skip' },
  vi: { puzzle: 'Câu {n}/{m}', help: 'Các hình ghép lại thành từ gì? Chạm vào các chữ cái', wrong: 'Chưa đúng, chạm vào ô chữ để đổi', right: 'Chính xác!', next: 'Câu tiếp', words: 'Đề: {l}', en: 'Tiếng Anh', vi: 'Tiếng Việt', allDone: 'Bạn đã giải hết các câu!', hintCost: 'Gợi ý (−20)', skip: 'Bỏ qua' },
});
type Lang = 'en' | 'vi';

new Game({
  id: 'picture-words', title: 'Picture Words', width: W, height: H,
  capabilities: { gamepad: false },
  createScene(game): Scene {
    const uiVi = t('next') === 'Câu tiếp';
    let lang: Lang = game.getData<Lang>('lang') ?? (uiVi ? 'vi' : 'en');
    const list = () => (lang === 'vi' ? VI : EN);
    let idx = game.getData<number>(`idx-${lang}`) ?? 0;
    let total = game.getData<number>('total') ?? 0, hints = 0, started = false, celebrate = 0, isBest = false;
    let s: WordState = createWord(list()[idx % list().length]!, idx * 977 + 13);
    const load = () => { idx = game.getData<number>(`idx-${lang}`) ?? 0; hints = 0; celebrate = 0; s = createWord(list()[idx % list().length]!, idx * 977 + 13 + (lang === 'vi' ? 5 : 0)); };
    const langBtn: Button = { x: W - 214, y: 20, w: 194, h: 40, label: '' };
    const hintBtn: Button = { x: 30, y: H - 80, w: 250, h: 54, label: t('hintCost') };
    const skipBtn: Button = { x: W - 280, y: H - 80, w: 250, h: 54, label: t('skip') };
    const nextBtn: Button = { x: W / 2 - 130, y: H - 80, w: 260, h: 54, label: t('next') };
    const words = () => s.puzzle.answer.split(' ');
    const slotRects = () => {
      const ws = words(), n = ws.join('').length, gaps = ws.length - 1;
      const size = Math.min(52, (W - 40 - gaps * 18) / n), out: Array<{ x: number; y: number; w: number; h: number }> = [];
      // wrap to two lines if needed
      let x = (W - (n * size + gaps * 18)) / 2, y = 400;
      ws.forEach((w, wi) => { for (let k = 0; k < w.length; k++) { out.push({ x, y, w: size - 6, h: size + 6 }); x += size; } if (wi < ws.length - 1) x += 18; });
      return out;
    };
    const tileRects = () => s.letters.map((_, i) => ({ x: 40 + (i % 7) * 76, y: 494 + Math.floor(i / 7) * 72, w: 68, h: 62 }));
    const advance = () => { idx++; game.setData(`idx-${lang}`, idx); load(); };
    const onSolved = () => {
      const gain = Math.max(20, 100 - hints * 20);
      total += gain; game.setData('total', total);
      isBest = game.recordScore(total); game.sdk.submitScore(total);
      celebrate = 1; game.sound.chord([523, 659, 784, 1046]);
    };
    return {
      onPointer(p) {
        if (p.kind !== 'up') return;
        if (!started) { started = true; game.sdk.gameStart(); }
        if (hit(langBtn, p.x, p.y)) { lang = lang === 'en' ? 'vi' : 'en'; game.setData('lang', lang); load(); return; }
        if (s.solved) { if (hit(nextBtn, p.x, p.y) || p.y > 380) advance(); return; }
        if (hit(hintBtn, p.x, p.y)) { if (reveal(s)) { hints++; total = Math.max(0, total - 20); game.setData('total', total); game.sound.tone(500, 80, 'triangle', 0.07); if (s.solved) onSolved(); } return; }
        if (hit(skipBtn, p.x, p.y)) { advance(); return; }
        const sr = slotRects().findIndex((r) => hit(r, p.x, p.y));
        if (sr >= 0) { clearSlot(s, sr); game.sound.tone(300, 30, 'sine', 0.05); return; }
        const tr = tileRects().findIndex((r) => hit(r, p.x, p.y));
        if (tr >= 0 && pickTile(s, tr)) {
          game.sound.tone(640, 25, 'sine', 0.05);
          if (s.solved) onSolved(); else if (s.wrong) game.sound.tone(160, 120, 'square', 0.05);
        }
      },
      onKey(code) {
        if (s.solved && (code === 'Enter' || code === 'Space')) { advance(); return; }
        if (/^Key[A-Z]$/.test(code)) {
          const ch = code.slice(3).toLowerCase(), usedSet = new Set(s.slots.filter((x) => x !== null));
          const i = s.letters.findIndex((l, k) => l === ch && !usedSet.has(k));
          if (i >= 0 && pickTile(s, i) && s.solved) onSolved();
        }
        if (code === 'Backspace') { for (let k = s.slots.length - 1; k >= 0; k--) if (s.slots[k] !== null && !s.revealed.has(k)) { clearSlot(s, k); break; } }
      },
      update(dt) { if (celebrate > 0) celebrate = Math.max(0, celebrate - dt * 0.5); },
      render(ctx) {
        const m = list().length;
        text(ctx, t('puzzle', { n: (idx % m) + 1, m }), 24, 40, 22, palette.text, 'left', 800);
        text(ctx, t('scoreN', { score: total }), 24, 72, 16, palette.warn, 'left', 700);
        ctx.fillStyle = palette.panel2; roundRect(ctx, langBtn.x, langBtn.y, langBtn.w, langBtn.h, 10); ctx.fill();
        text(ctx, t('words', { l: t(lang) }) + ' ⇄', langBtn.x + langBtn.w / 2, langBtn.y + 21, 15, palette.text, 'center', 700);
        // picture card
        ctx.fillStyle = '#FFF8E7'; roundRect(ctx, 40, 100, W - 80, 250, 22); ctx.fill();
        ctx.strokeStyle = '#F59E0B'; ctx.lineWidth = 4; roundRect(ctx, 40, 100, W - 80, 250, 22); ctx.stroke();
        const clue = s.puzzle.clue, n = clue.length, gap = (W - 80) / n;
        clue.forEach((e, i) => {
          const cx = 40 + gap * (i + 0.5);
          ctx.font = `${n > 2 ? 100 : 120}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText(e, cx, 225);
          if (i < n - 1) text(ctx, '+', 40 + gap * (i + 1), 225, 40, '#B45309', 'center', 900);
        });
        // slots
        const SR = slotRects();
        SR.forEach((r, k) => {
          const tile = s.slots[k];
          ctx.fillStyle = s.solved ? palette.success : s.wrong ? '#7F1D1D' : s.revealed.has(k) ? '#1E3A8A' : palette.panel2; roundRect(ctx, r.x, r.y, r.w, r.h, 8); ctx.fill();
          if (tile !== null && tile !== undefined) text(ctx, s.letters[tile]!.toUpperCase(), r.x + r.w / 2, r.y + r.h / 2 + 1, r.w * 0.6, palette.text, 'center', 800);
        });
        if (s.solved) {
          text(ctx, s.puzzle.shown, W / 2, 492, 28, palette.success, 'center', 900);
          text(ctx, isBest ? t('newBest', { score: total }) : t('right'), W / 2, 380, 18, palette.warn, 'center', 800);
          drawButton(ctx, nextBtn, palette.primary);
        } else {
          text(ctx, s.wrong ? t('wrong') : t('help'), W / 2, 372, 15, s.wrong ? palette.danger : palette.muted);
          const usedSet = new Set(s.slots.filter((x) => x !== null));
          tileRects().forEach((r, i) => {
            if (usedSet.has(i)) { ctx.fillStyle = 'rgba(30,37,71,0.4)'; roundRect(ctx, r.x, r.y, r.w, r.h, 12); ctx.fill(); return; }
            ctx.fillStyle = '#F59E0B'; roundRect(ctx, r.x, r.y + 4, r.w, r.h, 12); ctx.fill();
            ctx.fillStyle = '#FDE68A'; roundRect(ctx, r.x, r.y, r.w, r.h, 12); ctx.fill();
            text(ctx, s.letters[i]!.toUpperCase(), r.x + r.w / 2, r.y + r.h / 2 + 2, 32, '#7C2D12', 'center', 900);
          });
          drawButton(ctx, hintBtn, palette.panel2); drawButton(ctx, skipBtn, palette.panel2);
        }
        if (celebrate > 0) {
          for (let k = 0; k < 24; k++) { const a = k * 0.7 + (1 - celebrate) * 4, r = (1 - celebrate) * 260; ctx.fillStyle = ['#F59E0B', '#22C55E', '#06B6D4', '#EC4899'][k % 4]!; ctx.globalAlpha = celebrate; ctx.fillRect(W / 2 + Math.cos(a) * r, 225 + Math.sin(a) * r * 0.6, 8, 8); }
          ctx.globalAlpha = 1;
        }
      },
    };
  },
});
