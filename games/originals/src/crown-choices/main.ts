import { Game, createI18n, drawButton, hit, overlay, palette, roundRect, text, type Button, type Scene } from '@magic-games/game-engine';
import { METERS } from './cards';
import { createReign, decide, type ReignState } from './logic';

const W = 600, H = 800, CX = W / 2, CY = 420;
const t = createI18n({
  en: { yes: 'Yes', no: 'No', day: 'Day {n}', help: 'Drag the card or tap Yes / No. Keep all four powers in balance', gold: 'Gold', people: 'People', army: 'Army', magic: 'Magic', days: 'You ruled for {n} days',
    end0l: 'The treasury is empty. The castle is sold to pay your debts.', end0h: 'Drowning in gold, you are robbed by your own treasurers.',
    end1l: 'The people rise up and storm the palace.', end1h: 'The people adore you so much they crown a festival in your place.',
    end2l: 'With no army left, a rival kingdom walks right in.', end2h: 'The generals grow too strong and take the throne.',
    end3l: 'All magic fades and the kingdom loses its luck.', end3h: 'Wild magic turns the court into frogs.' },
  vi: { yes: 'Đồng ý', no: 'Từ chối', day: 'Ngày {n}', help: 'Kéo lá bài hoặc chạm Đồng ý / Từ chối. Giữ cân bằng cả bốn sức mạnh', gold: 'Ngân khố', people: 'Dân chúng', army: 'Quân đội', magic: 'Phép thuật', days: 'Bạn đã trị vì {n} ngày',
    end0l: 'Ngân khố cạn sạch. Lâu đài bị bán để trả nợ.', end0h: 'Vàng chất như núi, quan giữ kho cuỗm hết rồi bỏ trốn.',
    end1l: 'Dân chúng nổi dậy và tràn vào cung điện.', end1h: 'Dân yêu bệ hạ đến mức tôn một lễ hội lên làm vua thay.',
    end2l: 'Không còn quân đội, nước láng giềng tiến thẳng vào thành.', end2h: 'Các tướng quân quá mạnh và cướp ngôi.',
    end3l: 'Phép thuật tan biến, vương quốc mất hết may mắn.', end3h: 'Phép thuật hỗn loạn biến cả triều đình thành ếch.' },
});
const NAMES = ['gold', 'people', 'army', 'magic'];

function wrap(ctx: CanvasRenderingContext2D, s: string, maxW: number, size: number): string[] {
  ctx.font = `600 ${size}px system-ui, sans-serif`;
  const words = s.split(' '), lines: string[] = [];
  let line = '';
  for (const w of words) { const test = line ? `${line} ${w}` : w; if (ctx.measureText(test).width > maxW && line) { lines.push(line); line = w; } else line = test; }
  if (line) lines.push(line);
  return lines;
}

new Game({
  id: 'crown-choices', title: 'Crown of Choices', width: W, height: H,
  capabilities: { gamepad: false },
  singleTouch: true,
  createScene(game): Scene {
    const lang = t('yes') === 'Đồng ý' ? 'vi' : 'en';
    let s: ReignState = createReign((Date.now() & 0xffffffff) >>> 0);
    let dragX = 0, dragging = false, startX = 0, fly = 0, flyDir = 0, started = false, ended = false, isBest = false;
    const noBtn: Button = { x: 40, y: H - 96, w: 230, h: 60, label: t('no') };
    const yesBtn: Button = { x: W - 270, y: H - 96, w: 230, h: 60, label: t('yes') };
    const choose = (yes: boolean) => {
      if (fly || ended) return;
      if (!started) { started = true; game.sdk.gameStart(); }
      flyDir = yes ? 1 : -1; fly = 0.001;
      game.sound.tone(yes ? 620 : 360, 70, 'triangle', 0.08);
    };
    const restart = () => { s = createReign((Date.now() & 0xffffffff) >>> 0); ended = false; isBest = false; dragX = 0; fly = 0; };
    return {
      onPointer(p) {
        if (ended) { if (p.kind === 'up') restart(); return; }
        if (p.kind === 'down') {
          if (hit(noBtn, p.x, p.y)) { choose(false); return; }
          if (hit(yesBtn, p.x, p.y)) { choose(true); return; }
          if (Math.abs(p.y - CY) < 220) { dragging = true; startX = p.x; }
        }
        if (p.kind === 'move' && dragging) dragX = p.x - startX;
        if (p.kind === 'release' && dragging) {
          dragging = false;
          if (p.lost) dragX = 0; else if (dragX > 110) choose(true); else if (dragX < -110) choose(false); else dragX = 0;
        }
      },
      onDirection(d) { if (d === 'left') choose(false); if (d === 'right') choose(true); },
      onAction() { if (ended) restart(); },
      update(dt) {
        if (!fly) { if (!dragging) dragX *= Math.pow(0.001, dt); return; }
        fly += dt * 3.2; dragX = flyDir * (140 + fly * 700);
        if (fly >= 1) {
          decide(s, flyDir > 0); fly = 0; dragX = 0;
          if (s.over !== null) {
            ended = true; isBest = game.recordScore(s.day); game.sdk.gameOver(s.day);
            game.sound.tone(180, 600, 'sawtooth', 0.12, 60);
          } else if (s.day % 10 === 0) game.sound.chord([523, 659, 784]);
        }
      },
      render(ctx) {
        // meters
        const preview = Math.abs(dragX) > 30 && !fly ? (dragX > 0 ? s.card.yes : s.card.no) : null;
        METERS.forEach((icon, k) => {
          const x = 75 + k * 150, v = s.meters[k]!;
          ctx.fillStyle = palette.panel; roundRect(ctx, x - 50, 20, 100, 100, 18); ctx.fill();
          ctx.save(); roundRect(ctx, x - 50, 20, 100, 100, 18); ctx.clip();
          ctx.fillStyle = v < 20 || v > 80 ? 'rgba(239,68,68,0.55)' : 'rgba(124,58,237,0.55)'; ctx.fillRect(x - 50, 120 - v, 100, v);
          ctx.restore();
          ctx.font = '40px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(icon, x, 62);
          text(ctx, t(NAMES[k]!), x, 102, 13, palette.text, 'center', 700);
          if (preview && preview[k]) { const r = 4 + Math.min(10, Math.abs(preview[k]!) / 2); ctx.fillStyle = palette.warn; ctx.beginPath(); ctx.arc(x, 136, r, 0, Math.PI * 2); ctx.fill(); }
        });
        text(ctx, t('day', { n: s.day }), CX, 168, 20, palette.warn, 'center', 800);
        // card
        ctx.save();
        ctx.translate(CX + dragX, CY); ctx.rotate(dragX / 1400);
        ctx.fillStyle = '#F8EBD0'; roundRect(ctx, -200, -210, 400, 420, 26); ctx.fill();
        ctx.strokeStyle = '#B45309'; ctx.lineWidth = 6; roundRect(ctx, -200, -210, 400, 420, 26); ctx.stroke();
        ctx.font = '110px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(s.card.who, 0, -100);
        const lines = wrap(ctx, lang === 'vi' ? s.card.vi : s.card.en, 340, 24);
        lines.forEach((l, i) => text(ctx, l, 0, 10 + i * 34 - (lines.length - 1) * 4, 24, '#3F2A14', 'center', 600));
        if (Math.abs(dragX) > 30) {
          const yes = dragX > 0;
          ctx.globalAlpha = Math.min(1, Math.abs(dragX) / 120);
          ctx.fillStyle = yes ? '#16A34A' : '#DC2626'; roundRect(ctx, yes ? -180 : 20, -195, 160, 50, 12); ctx.fill();
          text(ctx, yes ? t('yes') : t('no'), yes ? -100 : 100, -170, 22, '#fff', 'center', 900);
          ctx.globalAlpha = 1;
        }
        ctx.restore();
        drawButton(ctx, noBtn, '#991B1B'); drawButton(ctx, yesBtn, '#15803D');
        if (!started) text(ctx, t('help'), CX, H - 120, 14, palette.muted);
        if (ended && s.over !== null) {
          overlay(ctx, W, H, t('days', { n: s.day }), isBest ? t('newBest', { score: s.day }) : t('again'));
          const msg = t(`end${s.over}${s.overHigh ? 'h' : 'l'}`);
          wrap(ctx, msg, 460, 18).forEach((l, i) => text(ctx, l, CX, H / 2 + 80 + i * 26, 18, palette.warn, 'center', 700));
        }
      },
    };
  },
});
