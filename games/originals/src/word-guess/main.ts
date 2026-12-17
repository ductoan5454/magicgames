import { Game, createI18n, hit, palette, roundRect, text, type Button, type Scene } from '@magic-games/game-engine';
import { ROWS, backspace, createGame, dailyAnswer, dayNumber, letterMarks, points, submit, typeLetter, wordList, type GuessState, type Lang, type Mark } from './logic';
import { LENGTH } from './words';

const W = 600, H = 800;
const t = createI18n({
  en: { daily: 'Daily', practice: 'Practice', words: 'Words: {l}', en: 'English', vi: 'Vietnamese', short: 'Type five letters', help: 'Guess the five-letter word in six tries', helpVi: 'Vietnamese word without tone marks, e.g. nguoi = người', answer: 'The word was {w}', solved: 'Solved in {n}!', nextWord: 'Tap for a new word', doneToday: 'Come back tomorrow for a new daily word', streak: 'Streak {n}' },
  vi: { daily: 'Hôm nay', practice: 'Luyện tập', words: 'Từ: {l}', en: 'Tiếng Anh', vi: 'Tiếng Việt', short: 'Gõ đủ 5 chữ cái', help: 'Đoán từ 5 chữ cái trong 6 lượt', helpVi: 'Từ tiếng Việt viết không dấu, ví dụ: nguoi = người', answer: 'Đáp án: {w}', solved: 'Đoán đúng sau {n} lượt!', nextWord: 'Chạm để chơi từ mới', doneToday: 'Mai quay lại để đoán từ mới nhé', streak: 'Chuỗi thắng {n}' },
});
const COLORS: Record<Mark, string> = { hit: '#0891B2', near: '#D97706', miss: '#1F2937' };
const ROWS_KB = ['qwertyuiop', 'asdfghjkl', '>zxcvbnm<'];

new Game({
  id: 'word-guess', title: 'Word Guess', width: W, height: H,
  capabilities: { gamepad: false },
  createScene(game): Scene {
    const uiVi = t('daily') === 'Hôm nay';
    let lang: Lang = game.getData<Lang>('lang') ?? (uiVi ? 'vi' : 'en');
    let mode: 'daily' | 'practice' = 'daily';
    let s: GuessState, bannerT = 0, msg = '', msgT = 0, shake = 0, started = false, done = false, isBest = false, gained = 0;
    const day = dayNumber();
    const dailyKey = () => `daily-${lang}-${day}`;
    const load = () => {
      done = false; gained = 0; isBest = false; bannerT = 0;
      if (mode === 'daily') {
        s = createGame(lang, dailyAnswer(lang, day));
        for (const g of game.getData<string[]>(dailyKey()) ?? []) { s.current = g; submit(s); }
        done = s.won || s.lost;
      } else {
        const list = wordList(lang);
        s = createGame(lang, list[Math.floor(Math.random() * list.length)]!);
      }
    };
    load();
    const dailyBtn: Button = { x: 24, y: 64, w: 130, h: 40, label: t('daily') };
    const pracBtn: Button = { x: 160, y: 64, w: 130, h: 40, label: t('practice') };
    const langBtn: Button = { x: W - 214, y: 64, w: 190, h: 40, label: '' };
    const TS = 64, GAP = 8, GX = (W - (LENGTH * TS + (LENGTH - 1) * GAP)) / 2, GY = 132;
    const KW = 51, KH = 58, KG = 6;
    const keys: Array<Button & { ch: string }> = [];
    ROWS_KB.forEach((row, r) => {
      const widths = [...row].map((c) => (c === '>' || c === '<' ? KW * 1.5 + KG / 2 : KW));
      const total = widths.reduce((a, b) => a + b, 0) + KG * (row.length - 1);
      let x = (W - total) / 2;
      [...row].forEach((c, i) => { keys.push({ ch: c, x, y: 590 + r * (KH + 9), w: widths[i]!, h: KH, label: c === '>' ? '⏎' : c === '<' ? '⌫' : c.toUpperCase() }); x += widths[i]! + KG; });
    });
    const finish = () => {
      if (!(s.won || s.lost) || done) return;
      done = true; bannerT = 3;
      if (mode === 'daily') {
        const streak = s.won ? (game.getData<number>('streak') ?? 0) + 1 : 0;
        game.setData('streak', streak);
      }
      gained = points(s);
      const total = (game.getData<number>('total') ?? 0) + gained;
      game.setData('total', total);
      isBest = game.recordScore(total);
      game.sdk.gameOver(total);
      if (s.won) game.sound.chord([523, 659, 784, 1046]); else game.sound.tone(200, 400, 'sawtooth', 0.1, 90);
    };
    const press = (ch: string) => {
      if (done) { if (mode === 'practice') load(); return; }
      if (!started) { started = true; game.sdk.gameStart(); }
      if (ch === '<') { backspace(s); return; }
      if (ch === '>') {
        if (s.current.length < LENGTH) { msg = t('short'); msgT = 1.4; shake = 0.3; game.sound.tone(160, 70, 'square', 0.05); return; }
        submit(s);
        if (mode === 'daily') game.setData(dailyKey(), s.guesses);
        game.sound.tone(440, 60, 'triangle', 0.07);
        finish();
        return;
      }
      typeLetter(s, ch); game.sound.tone(620, 18, 'sine', 0.03);
    };
    return {
      onPointer(p) {
        if (p.kind !== 'up') return;
        if (hit(dailyBtn, p.x, p.y)) { mode = 'daily'; load(); return; }
        if (hit(pracBtn, p.x, p.y)) { mode = 'practice'; load(); return; }
        if (hit(langBtn, p.x, p.y)) { lang = lang === 'en' ? 'vi' : 'en'; game.setData('lang', lang); load(); return; }
        const k = keys.find((k) => hit(k, p.x, p.y));
        if (k) { press(k.ch); return; }
        if (done && mode === 'practice') load();
      },
      onAction() { press('>'); },
      onKey(code) {
        if (/^Key[A-Z]$/.test(code)) press(code.slice(3).toLowerCase());
        if (code === 'Backspace') press('<');
      },
      update(dt) { if (bannerT > 0) bannerT -= dt; if (msgT > 0) msgT -= dt; if (shake > 0) shake -= dt; },
      render(ctx) {
        text(ctx, t('scoreN', { score: game.getData<number>('total') ?? 0 }), 24, 32, 22, palette.text, 'left', 800);
        text(ctx, t('streak', { n: game.getData<number>('streak') ?? 0 }), W - 24, 32, 16, palette.warn, 'right', 700);
        ctx.fillStyle = mode === 'daily' ? palette.primary : palette.panel2; roundRect(ctx, dailyBtn.x, dailyBtn.y, dailyBtn.w, dailyBtn.h, 10); ctx.fill();
        text(ctx, dailyBtn.label, dailyBtn.x + dailyBtn.w / 2, dailyBtn.y + 21, 16, palette.text, 'center', 700);
        ctx.fillStyle = mode === 'practice' ? palette.primary : palette.panel2; roundRect(ctx, pracBtn.x, pracBtn.y, pracBtn.w, pracBtn.h, 10); ctx.fill();
        text(ctx, pracBtn.label, pracBtn.x + pracBtn.w / 2, pracBtn.y + 21, 16, palette.text, 'center', 700);
        ctx.fillStyle = palette.panel2; roundRect(ctx, langBtn.x, langBtn.y, langBtn.w, langBtn.h, 10); ctx.fill();
        text(ctx, t('words', { l: t(lang) }) + ' ⇄', langBtn.x + langBtn.w / 2, langBtn.y + 21, 15, palette.text, 'center', 700);
        for (let r = 0; r < ROWS; r++) {
          const word = r < s.guesses.length ? s.guesses[r]! : r === s.guesses.length ? s.current : '';
          const dx = r === s.guesses.length && shake > 0 ? Math.sin(shake * 60) * 6 : 0;
          for (let c = 0; c < LENGTH; c++) {
            const x = GX + c * (TS + GAP) + dx, y = GY + r * (TS + GAP), m = s.marks[r]?.[c];
            ctx.fillStyle = m ? COLORS[m] : '#151B33'; roundRect(ctx, x, y, TS, TS, 10); ctx.fill();
            if (!m) { ctx.strokeStyle = word[c] ? '#64748B' : '#2A3366'; ctx.lineWidth = 2; roundRect(ctx, x, y, TS, TS, 10); ctx.stroke(); }
            if (word[c]) text(ctx, word[c]!.toUpperCase(), x + TS / 2, y + TS / 2 + 2, 32, palette.text, 'center', 800);
          }
        }
        const lm = letterMarks(s);
        keys.forEach((k) => {
          const m = lm[k.ch];
          ctx.fillStyle = m ? COLORS[m] : '#3B4470'; roundRect(ctx, k.x, k.y, k.w, k.h, 8); ctx.fill();
          text(ctx, k.label, k.x + k.w / 2, k.y + k.h / 2 + 1, k.label.length > 1 ? 15 : 22, palette.text, 'center', 700);
        });
        const infoY = 568;
        if (msgT > 0) text(ctx, msg, W / 2, infoY, 15, palette.warn, 'center', 700);
        else if (done) text(ctx, s.won ? t('solved', { n: s.guesses.length }) : t('answer', { w: s.answer.toUpperCase() }), W / 2, infoY, 16, s.won ? palette.success : palette.warn, 'center', 800);
        else if (!s.guesses.length) text(ctx, lang === 'vi' ? t('helpVi') : t('help'), W / 2, infoY, 14, palette.muted);
        if (bannerT > 0) {
          const sub = mode === 'daily' ? t('doneToday') : t('nextWord');
          ctx.globalAlpha = Math.min(1, bannerT * 2);
          ctx.fillStyle = 'rgba(11,16,32,0.9)'; roundRect(ctx, 60, GY + 150, W - 120, 120, 16); ctx.fill();
          text(ctx, s.won ? t('youWin') : t('gameOver'), W / 2, GY + 190, 26, s.won ? palette.success : palette.warn, 'center', 900);
          text(ctx, isBest ? t('newBest', { score: game.getData<number>('total') ?? 0 }) : sub, W / 2, GY + 232, 15, palette.text);
          ctx.globalAlpha = 1;
        }
      },
    };
  },
});
