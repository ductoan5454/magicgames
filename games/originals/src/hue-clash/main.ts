import { Game, createI18n, createRng, hit, roundRect, text, type Button, type Scene } from '@magic-games/game-engine';
import { card as menuCard, chunky, fit, label } from '../../lib/ui';
import { bestColor, canPlay, choose, deal, draw, pass, play, points, top, type Card, type State } from './logic';

const t = createI18n({
  en: { title: 'Hue Clash', how: 'Match the colour, number or symbol', how2: 'Be the first to play all your cards', play: 'Deal', you: 'You', pick: 'Pick a colour', draw: 'Draw', pass: 'Pass', last: 'Last card!', win: 'You win the round!', lose: '{p} wins the round', next: 'Next round', match: 'You won the match!', matchL: '{p} won the match', again: 'New match', your: 'Your turn', to: 'First to {n} points', skip: 'Skipped!', p1: 'Mochi', p2: 'Rex', p3: 'Luna' },
  vi: { title: 'Bài Đổi Màu', how: 'Đánh lá cùng màu, cùng số hoặc cùng ký hiệu', how2: 'Ai hết bài trước là thắng', play: 'Chia bài', you: 'Bạn', pick: 'Chọn màu', draw: 'Rút bài', pass: 'Bỏ lượt', last: 'Còn 1 lá!', win: 'Bạn thắng ván này!', lose: '{p} thắng ván này', next: 'Ván tiếp', match: 'Bạn thắng cả trận!', matchL: '{p} thắng cả trận', again: 'Trận mới', your: 'Lượt của bạn', to: 'Đủ {n} điểm là thắng trận', skip: 'Mất lượt!', p1: 'Mochi', p2: 'Rex', p3: 'Luna' },
});
const COL = ['#EC4899', '#F97316', '#0D9488', '#7C3AED', '#334155'], DARK = ['#9D174D', '#9A3412', '#134E4A', '#4C1D95', '#0F172A'], CW = 92, CH = 136, GOAL = 300;
type Ctx = CanvasRenderingContext2D;
function symbol(ctx: Ctx, c: Card, x: number, y: number, s: number, color: string): void {
  if (typeof c.k === 'number') { text(ctx, String(c.k), x, y + s * 0.04, s, color, 'center', 900); return; }
  if (c.k === 'plus2' || c.k === 'wild3') { text(ctx, c.k === 'plus2' ? '+2' : '+3', x, y + s * 0.04, s * 0.78, color, 'center', 900); return; }
  ctx.save(); ctx.translate(x, y); ctx.strokeStyle = ctx.fillStyle = color; ctx.lineWidth = s * 0.12; ctx.lineCap = 'round';
  if (c.k === 'skip') { ctx.beginPath(); ctx.arc(0, 0, s * 0.34, 0, 7); ctx.moveTo(-s * 0.22, s * 0.22); ctx.lineTo(s * 0.22, -s * 0.22); ctx.stroke(); } else if (c.k === 'turn') for (const r of [0, Math.PI]) { ctx.save(); ctx.rotate(r); ctx.beginPath(); ctx.arc(0, 0, s * 0.3, -2.7, -0.5); ctx.stroke(); ctx.beginPath(); ctx.moveTo(s * 0.42, -s * 0.24); ctx.lineTo(s * 0.12, -s * 0.12); ctx.lineTo(s * 0.36, s * 0.08); ctx.fill(); ctx.restore(); } else COL.slice(0, 4).forEach((q, i) => { ctx.fillStyle = q; ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, s * 0.42, i * Math.PI / 2, (i + 1) * Math.PI / 2); ctx.fill(); });
  ctx.restore();
}
function face(ctx: Ctx, c: Card, dim = false): void {
  ctx.fillStyle = 'rgba(0,0,0,0.28)'; roundRect(ctx, -CW / 2 + 2, -CH / 2 + 5, CW, CH, 14); ctx.fill();
  ctx.fillStyle = '#0F172A'; roundRect(ctx, -CW / 2, -CH / 2, CW, CH, 14); ctx.fill();
  const g = ctx.createLinearGradient(0, -CH / 2, 0, CH / 2); g.addColorStop(0, COL[c.c]!); g.addColorStop(1, DARK[c.c]!); ctx.fillStyle = g; roundRect(ctx, -CW / 2 + 3, -CH / 2 + 3, CW - 6, CH - 6, 12); ctx.fill();
  // Our own card face: a soft hexagon badge with a dotted trail behind it.
  ctx.fillStyle = 'rgba(255,255,255,0.22)'; for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.arc(CW / 2 - 16, -CH / 2 + 20 + i * 24, 3.5, 0, 7); ctx.arc(-CW / 2 + 16, CH / 2 - 20 - i * 24, 3.5, 0, 7); ctx.fill(); }
  ctx.fillStyle = ctx.strokeStyle = 'rgba(255,255,255,0.95)'; ctx.lineJoin = 'round'; ctx.lineWidth = 12; ctx.beginPath(); for (let i = 0; i < 6; i++) ctx.lineTo(Math.cos(i * Math.PI / 3 + Math.PI / 6) * 31, Math.sin(i * Math.PI / 3 + Math.PI / 6) * 36); ctx.closePath(); ctx.stroke(); ctx.fill();
  if (c.k === 'wild3') { symbol(ctx, { ...c, k: 'wild' }, 0, 0, 74, '#fff'); label(ctx, '+3', 0, 2, 34); } else symbol(ctx, c, 0, 0, c.k === 'wild' ? 74 : 54, c.c === 4 ? '#1E293B' : COL[c.c]!);
  symbol(ctx, c, -CW / 2 + 19, -CH / 2 + 22, c.k === 'wild' ? 20 : 22, '#fff'); ctx.save(); ctx.rotate(Math.PI); symbol(ctx, c, -CW / 2 + 19, -CH / 2 + 22, c.k === 'wild' ? 20 : 22, '#fff'); ctx.restore();
  if (dim) { ctx.fillStyle = 'rgba(15,23,42,0.45)'; roundRect(ctx, -CW / 2, -CH / 2, CW, CH, 14); ctx.fill(); }
}
function back(ctx: Ctx): void {
  ctx.fillStyle = '#fff'; roundRect(ctx, -CW / 2, -CH / 2, CW, CH, 14); ctx.fill(); ctx.fillStyle = '#312E81'; roundRect(ctx, -CW / 2 + 6, -CH / 2 + 6, CW - 12, CH - 12, 10); ctx.fill();
  COL.slice(0, 4).forEach((c, i) => { ctx.save(); ctx.rotate(i * Math.PI / 2 + Math.PI / 4); ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(0, -17, 10, 17, 0, 0, 7); ctx.fill(); ctx.restore(); }); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(0, 0, 7, 0, 7); ctx.fill();
}
/** Friendly animal rivals: cat, dinosaur, owl. */
function avatar(ctx: Ctx, who: number, x: number, y: number, r: number, on: boolean, clock: number): void {
  ctx.save(); ctx.translate(x, y); if (on) { ctx.strokeStyle = '#FDE047'; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(0, 0, r + 6 + Math.sin(clock * 6) * 1.5, 0, 7); ctx.stroke(); }
  ctx.fillStyle = ['', '#F9A8D4', '#86EFAC', '#C4B5FD'][who]!; ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fill(); ctx.scale(r / 40, r / 40);
  const skin = ['', '#FFF7ED', '#22A34A', '#7C3AED'][who]!; ctx.fillStyle = skin;
  if (who === 1) for (const k of [-1, 1]) { ctx.beginPath(); ctx.moveTo(k * 24, -26); ctx.lineTo(k * 26, -2); ctx.lineTo(k * 6, -16); ctx.fill(); } if (who === 2) for (const k of [-1, 0, 1]) { ctx.fillStyle = '#FACC15'; ctx.beginPath(); ctx.moveTo(k * 13 - 7, -17); ctx.lineTo(k * 13, -32); ctx.lineTo(k * 13 + 7, -17); ctx.fill(); } if (who === 3) for (const k of [-1, 1]) { ctx.beginPath(); ctx.moveTo(k * 26, -28); ctx.lineTo(k * 24, 0); ctx.lineTo(k * 4, -18); ctx.fill(); }
  ctx.fillStyle = skin; ctx.beginPath(); ctx.ellipse(0, 4, 26, 23, 0, 0, 7); ctx.fill(); const blink = Math.sin(clock * 1.3 + who * 2) > 0.985 ? 0.15 : 1;
  for (const k of [-1, 1]) { if (who === 3) { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(k * 10, 0, 10, 0, 7); ctx.fill(); } ctx.fillStyle = '#0F172A'; ctx.beginPath(); ctx.ellipse(k * 10, 0, 4, 5 * blink, 0, 0, 7); ctx.fill(); }
  ctx.fillStyle = who === 1 ? '#FB7185' : who === 2 ? '#14532D' : '#FBBF24'; ctx.beginPath(); if (who === 3) { ctx.moveTo(-5, 8); ctx.lineTo(5, 8); ctx.lineTo(0, 17); } else ctx.ellipse(0, 9, 4, 3, 0, 0, 7); ctx.fill(); if (who !== 3) { ctx.strokeStyle = '#0F172A'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(-4, 12, 4, 0.2, 2.8); ctx.arc(4, 12, 4, 0.2, 2.8); ctx.stroke(); }
  ctx.restore();
}
new Game({
  id: 'hue-clash', title: 'Hue Clash', width: 600, height: 760, fluid: true, capabilities: { gamepad: false },
  createScene(game): Scene {
    const rng = createRng(Date.now() >>> 0); let s: State = deal(rng), phase: 'menu' | 'play' | 'end' = 'menu', clock = 0, since = 0, wait = 1, ask: Card | null = null, sel = 0, keysOn = false; const totals = [0, 0, 0, 0]; let gained = 0, matchOver = false, started = false;
    interface Fly { card: Card; up: boolean; x0: number; y0: number; r0: number; x1: number; y1: number; r1: number; t: number; to: 'pile' | number }
    const flies: Fly[] = [], notes: { x: number; y: number; s: string; t: number; c: string }[] = [], shown = new Map<number, { x: number; y: number }>(); let zones: { b: { x: number; y: number; w: number; h: number }; f: () => void }[] = [];
    let settled = top(s), pulse = 0;
    const seat = (who: number) => { const w = game.width, h = game.height; return who === 0 ? { x: w / 2, y: h - 90 } : who === 2 ? { x: w / 2, y: 64 } : { x: who === 1 ? 62 : w - 62, y: h * 0.4 }; };
    const deckAt = () => ({ x: game.width / 2 - 72, y: game.height * 0.43 }), pileAt = () => ({ x: game.width / 2 + 60, y: game.height * 0.43 });
    const begin = () => { s = deal(rng); settled = top(s); phase = 'play'; since = 0; wait = 1; ask = null; flies.length = 0; shown.clear(); sel = 0; if (matchOver) totals.fill(0); matchOver = false; if (!started) { started = true; game.sdk.gameStart(); } game.sound.chord([392, 494, 587], 100); };
    const drain = () => {
      for (const e of s.events) {
        const p = seat(e.who);
        if (e.e === 'play') { const at = e.who === 0 ? shown.get(e.card!.id) ?? p : p, q = pileAt(); flies.push({ card: e.card!, up: true, x0: at.x, y0: at.y, r0: 0, x1: q.x, y1: q.y, r1: ((e.card!.id * 37) % 40 - 20) / 90, t: 0, to: 'pile' }); game.sound.tone(520 + rng() * 80, 70, 'triangle', 0.14); } else if (e.e === 'draw') { const d = deckAt(); for (let i = 0; i < (e.n ?? 1); i++) flies.push({ card: settled, up: false, x0: d.x, y0: d.y, r0: 0, x1: p.x, y1: p.y, r1: 0.4, t: -i * 0.09, to: e.who }); game.sound.tone(330, 60, 'sine', 0.12); if ((e.n ?? 1) > 1) notes.push({ ...p, s: `+${e.n}`, t: 0, c: '#FCA5A5' }); } else if (e.e === 'skip') notes.push({ ...p, s: t('skip'), t: 0, c: '#FCA5A5' });
        else if (e.e === 'last') { notes.push({ x: p.x, y: p.y, s: t('last'), t: 0, c: '#FDE047' }); game.sound.chord([784, 988], 120); } else if (e.e === 'wild' || e.e === 'turn') pulse = 1;
        else if (e.e === 'win') { gained = s.hands.flat().reduce((a, c) => a + points(c), 0); totals[e.who]! += gained; matchOver = totals[e.who]! >= GOAL; phase = 'end'; since = 0; if (e.who === 0) { game.sound.chord([523, 659, 784, 1047], 200); const sum = (game.getData<number>('sum') ?? 0) + gained; game.setData('sum', sum); game.recordScore(sum); } else game.sound.tone(300, 380, 'sine', 0.14, 140); game.sdk.gameOver(game.getData<number>('sum') ?? 0); }
      }
      s.events = []; wait = 0.95;
    };
    const mine = () => phase === 'play' && s.turn === 0 && !ask && flies.every((f) => f.to !== 'pile');
    const usePick = (c: Card) => { if (!mine() || !canPlay(s, c) || (s.drew && c !== s.drew)) { game.sound.tone(150, 80, 'square', 0.04); return; } if (c.c === 4 && s.hands[0]!.length > 1) { ask = c; return; } play(s, c, bestColor(s.hands[0]!), rng); drain(); };
    const take = () => { if (!mine()) return; if (s.drew) pass(s); else draw(s, rng); drain(); };
    const order = () => s.hands[0]!.slice().sort((a, b) => a.c - b.c || String(a.k).localeCompare(String(b.k)));
    const name = (i: number) => i === 0 ? t('you') : t(`p${i}`);
    return {
      onPointer(p) { if (p.kind === 'down') { keysOn = false; for (let i = zones.length - 1; i >= 0; i--) if (hit(zones[i]!.b, p.x, p.y)) { zones[i]!.f(); return; } } },
      onDirection(d) { keysOn = true; const n = order().length; if (d === 'left') sel = (sel + n - 1) % n; if (d === 'right') sel = (sel + 1) % n; if (d === 'up' || d === 'down') take(); },
      onAction() { if (phase === 'menu' || (phase === 'end' && since > 1)) { begin(); return; } if (ask) { play(s, ask, bestColor(s.hands[0]!), rng); ask = null; drain(); return; } keysOn = true; const c = order()[sel]; if (c) usePick(c); },
      update(dt) {
        clock += dt; since += dt; pulse = Math.max(0, pulse - dt * 1.5);
        for (let i = flies.length - 1; i >= 0; i--) { const f = flies[i]!; f.t += dt * 3.2; if (f.t >= 1) { if (f.to === 'pile') settled = f.card; flies.splice(i, 1); } }
        for (let i = notes.length - 1; i >= 0; i--) if ((notes[i]!.t += dt) > 1.4) notes.splice(i, 1);
        if (phase === 'play' && s.turn !== 0 && !flies.length && (wait -= dt) <= 0) { const c = choose(s); if (c) play(s, c, bestColor(s.hands[s.turn]!), rng); else if (s.drew) pass(s); else draw(s, rng); drain(); }
      },
      render(ctx) {
        const { width: w, height: h } = game; zones = [];
        const g = ctx.createRadialGradient(w / 2, h * 0.43, 30, w / 2, h * 0.43, Math.max(w, h) * 0.72); g.addColorStop(0, '#0E9F8E'); g.addColorStop(0.6, '#0B6B70'); g.addColorStop(1, '#073B4C'); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = 'rgba(255,255,255,0.09)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(w / 2, h * 0.43, Math.min(w * 0.36, 330), Math.min(h * 0.26, 210), 0, 0, 7); ctx.stroke();
        const d = deckAt(), p = pileAt();
        if (phase !== 'menu') {
          const col = settled.c < 4 && settled === top(s) ? COL[settled.c]! : COL[s.color]!; ctx.save(); ctx.translate(p.x, p.y); ctx.strokeStyle = col; ctx.lineWidth = 9 + pulse * 10; ctx.shadowColor = col; ctx.shadowBlur = 22; ctx.beginPath(); ctx.arc(0, 0, 96 + pulse * 14, 0, 7); ctx.stroke(); ctx.shadowBlur = 0;
          ctx.fillStyle = col; for (const k of [0, Math.PI]) { ctx.save(); ctx.rotate(clock * 0.9 * s.dir + k); ctx.beginPath(); ctx.moveTo(96, s.dir * 20); ctx.lineTo(82, -s.dir * 4); ctx.lineTo(110, -s.dir * 4); ctx.fill(); ctx.restore(); }
          s.pile.slice(-4, -1).filter((c) => c !== settled).forEach((c) => { ctx.save(); ctx.rotate(((c.id * 37) % 40 - 20) / 60); face(ctx, c); ctx.restore(); }); ctx.save(); ctx.rotate(((settled.id * 37) % 40 - 20) / 90); face(ctx, settled); ctx.restore(); ctx.restore();
          for (let i = 3; i >= 0; i--) { ctx.save(); ctx.translate(d.x - i * 2.5, d.y - i * 2.5 + 4); back(ctx); ctx.restore(); }
          const must = mine() && !s.drew && !s.hands[0]!.some((c) => canPlay(s, c)); if (must) { ctx.strokeStyle = '#FDE047'; ctx.lineWidth = 5 + Math.sin(clock * 7) * 2; roundRect(ctx, d.x - CW / 2 - 12, d.y - CH / 2 - 8, CW + 18, CH + 18, 18); ctx.stroke(); }
          zones.push({ b: { x: d.x - CW / 2 - 10, y: d.y - CH / 2 - 10, w: CW + 14, h: CH + 14 }, f: take });
          for (const i of [1, 2, 3]) {
            const q = seat(i), n = s.hands[i]!.length, side = i === 2; ctx.save(); ctx.translate(side ? q.x + 62 : q.x, side ? q.y + 4 : q.y + 92); ctx.scale(0.34, 0.34); const m = Math.min(n, 9); for (let k = 0; k < m; k++) { ctx.save(); if (side) ctx.translate(k * 34, 0); else ctx.translate((k - (m - 1) / 2) * 24, 0); ctx.rotate((k - (m - 1) / 2) * 0.05); back(ctx); ctx.restore(); } ctx.restore();
            avatar(ctx, i, q.x, q.y, 36, s.turn === i && phase === 'play', clock); ctx.fillStyle = n === 1 ? '#F43F5E' : '#0F172A'; ctx.beginPath(); ctx.arc(q.x + 28, q.y - 26, 15, 0, 7); ctx.fill(); text(ctx, String(n), q.x + 28, q.y - 25, 16, '#fff', 'center', 900); text(ctx, `${name(i)} · ${totals[i]}`, q.x, q.y + 53, 15, '#E0F2FE', 'center', 800);
          }
          const hand = order(), n = hand.length, span = Math.min(w - CW - 24, (n - 1) * 70), rows = n > 14 ? 2 : 1, per = Math.ceil(n / rows), can = mine();
          hand.forEach((c, i) => {
            const row = Math.floor(i / per), inRow = row === rows - 1 ? n - per * row : per, k = i - per * row, sp = rows === 1 ? span : Math.min(w - CW - 24, (inRow - 1) * 60), f = inRow > 1 ? k / (inRow - 1) - 0.5 : 0, ok = can && canPlay(s, c) && (!s.drew || c === s.drew), tx = w / 2 + f * sp, ty = h - 86 - (rows - 1 - row) * 62 + f * f * 34 - (ok ? 24 : 0) - (keysOn && sel === i ? 14 : 0);
            const o = shown.get(c.id) ?? { x: w / 2 - 72, y: h * 0.43 }; o.x += (tx - o.x) * 0.22; o.y += (ty - o.y) * 0.22; shown.set(c.id, o); ctx.save(); ctx.translate(o.x, o.y); ctx.rotate(f * 0.22); face(ctx, c, !ok && s.turn === 0 && phase === 'play'); if (keysOn && sel === i) { ctx.strokeStyle = '#FDE047'; ctx.lineWidth = 5; roundRect(ctx, -CW / 2, -CH / 2, CW, CH, 14); ctx.stroke(); } ctx.restore();
            zones.push({ b: { x: o.x - CW / 2, y: o.y - CH / 2, w: CW, h: CH + 40 }, f: () => usePick(c) });
          });
          const y = h - 86 - CH / 2 - (rows - 1) * 62 - 58; text(ctx, `${name(0)} · ${totals[0]}`, 20, y, 17, '#E0F2FE', 'left', 800); if (can) label(ctx, t('your'), w / 2, y, 24, '#FDE047');
          if (can) { const b = { x: w - 148, y: y - 24, w: 132, h: 46, label: t(s.drew ? 'pass' : 'draw') }; chunky(ctx, b, '#F97316', '#9A3412'); zones.push({ b, f: take }); }
          for (const f of flies) { if (f.t < 0) continue; const e = 1 - Math.pow(1 - f.t, 3); ctx.save(); ctx.translate(f.x0 + (f.x1 - f.x0) * e, f.y0 + (f.y1 - f.y0) * e - Math.sin(e * Math.PI) * 40); ctx.rotate(f.r0 + (f.r1 - f.r0) * e); const k = f.to === 'pile' || f.to === 0 ? 1 : 1 - e * 0.6; ctx.scale(k, k); if (f.up) face(ctx, f.card); else back(ctx); ctx.restore(); }
          for (const q of notes) { ctx.globalAlpha = Math.min(1, (1.4 - q.t) * 2); label(ctx, q.s, Math.max(70, Math.min(w - 70, q.x)), Math.max(40, q.y - 30 - q.t * 26), 26, q.c); } ctx.globalAlpha = 1;
        }
        if (ask) { ctx.fillStyle = 'rgba(2,6,23,0.6)'; ctx.fillRect(0, 0, w, h); label(ctx, t('pick'), w / 2, h / 2 - 150, 34); const c = ask; zones = [{ b: { x: 0, y: 0, w, h }, f: () => { ask = null; } }]; COL.slice(0, 4).forEach((q, i) => { const b = { x: w / 2 - 108 + (i % 2) * 112, y: h / 2 - 108 + Math.floor(i / 2) * 112, w: 104, h: 104 }; ctx.fillStyle = q; roundRect(ctx, b.x, b.y, 104, 104, 24); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,0.25)'; roundRect(ctx, b.x + 8, b.y + 7, 88, 34, 16); ctx.fill(); zones.push({ b, f: () => { ask = null; play(s, c, i, rng); drain(); } }); }); }
        if (phase === 'menu') {
          const y = h / 2 - 250; label(ctx, t('title'), w / 2, y + 40, Math.min(80, w * 0.13), '#fff', 'center', '#0F172A');
          ([{ id: 1, c: 0, k: 7 }, { id: 2, c: 1, k: 'turn' }, { id: 5, c: 4, k: 'wild' }, { id: 3, c: 2, k: 'plus2' }, { id: 4, c: 3, k: 'skip' }] as Card[]).forEach((c, i) => { ctx.save(); ctx.translate(w / 2 + (i - 2) * 76, y + 190 + Math.abs(i - 2) * 14 + Math.sin(clock * 2 + i) * 5); ctx.rotate((i - 2) * 0.13); ctx.scale(1.1, 1.1); face(ctx, c); ctx.restore(); });
          [t('how'), t('how2'), t('to', { n: GOAL })].forEach((l, i) => text(ctx, l, w / 2, y + 316 + i * 32, fit(ctx, l, w - 40, 20), '#E0F2FE', 'center', 700)); const b: Button = { x: w / 2 - 140, y: y + 424, w: 280, h: 72, label: t('play') }; chunky(ctx, b, '#F43F5E', '#9F1239'); zones.push({ b, f: begin });
        } else if (phase === 'end' && since > 1) { const me = s.winner === 0, b = menuCard(ctx, w, h, { title: me ? t(matchOver ? 'match' : 'win') : t(matchOver ? 'matchL' : 'lose', { p: name(s.winner) }), accent: '#F43F5E', shade: '#9F1239', badge: `+${gained}`, stats: totals.map((v, i): [string, string] => [name(i), String(v)]), button: t(matchOver ? 'again' : 'next') }, (since - 1) * 3); zones = [{ b, f: begin }]; }
      },
    };
  },
});
