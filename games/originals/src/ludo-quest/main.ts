import { Game, createI18n, drawButton, hit, overlay, roundRect, text, type Button, type Scene } from '@magic-games/game-engine';
import { HOME, aiChoose, createGame, current, isSafe, move, movable, roll, type State } from './logic';

const W = 600, H = 800, CS = 38, BX = (W - 15 * CS) / 2, BY = 96;
const t = createI18n({
  en: { you: 'Your turn: tap the dice', pick: 'Tap a token to move', cpu: '{c} is playing…', red: 'Red', green: 'Green', yellow: 'Yellow', blue: 'Blue', players: '{n} players', youWon: 'You won the race!', cpuWon: '{c} wins the race', captured: 'Captured!', six: 'Six! Roll again' },
  vi: { you: 'Lượt bạn: chạm xúc xắc', pick: 'Chạm quân để đi', cpu: '{c} đang đi…', red: 'Đỏ', green: 'Xanh lá', yellow: 'Vàng', blue: 'Xanh dương', players: '{n} người', youWon: 'Bạn về đích đầu tiên!', cpuWon: '{c} về đích đầu tiên', captured: 'Đá quân!', six: 'Được 6! Gieo tiếp' },
});
const COL = ['#EF4444', '#22C55E', '#FACC15', '#3B82F6'], LIGHT = ['#FECACA', '#BBF7D0', '#FEF08A', '#BFDBFE'], NAME = ['red', 'green', 'yellow', 'blue'];

// Track cells for colour 0 (clockwise from its start), then rotated for the other colours.
const PATH: Array<[number, number]> = [];
{
  const seg = (pts: Array<[number, number]>) => PATH.push(...pts);
  for (let x = 1; x <= 5; x++) seg([[x, 6]]); for (let y = 5; y >= 0; y--) seg([[6, y]]); seg([[7, 0], [8, 0]]);
  for (let y = 1; y <= 5; y++) seg([[8, y]]); for (let x = 9; x <= 14; x++) seg([[x, 6]]); seg([[14, 7], [14, 8]]);
  for (let x = 13; x >= 9; x--) seg([[x, 8]]); for (let y = 9; y <= 14; y++) seg([[8, y]]); seg([[7, 14], [6, 14]]);
  for (let y = 13; y >= 9; y--) seg([[6, y]]); for (let x = 5; x >= 0; x--) seg([[x, 8]]); seg([[0, 7], [0, 6]]);
}
const rot = ([x, y]: [number, number], k: number): [number, number] => { let p: [number, number] = [x, y]; for (let i = 0; i < k; i++) p = [14 - p[1], p[0]]; return p; };
function cellOf(colour: number, p: number, token: number): [number, number] {
  if (p < 0) { const b: [number, number] = [[1.5, 1.5], [3.5, 1.5], [1.5, 3.5], [3.5, 3.5]][token] as [number, number]; return rot([b[0] + 0.5 - 0.5, b[1]], colour); }
  if (p === HOME) return rot([6.2 + (token % 2) * 0.6, 6.7 + Math.floor(token / 2) * 0.6], colour);
  if (p > 50) return rot([p - 50, 7], colour);
  return PATH[(colour * 13 + p) % 52]!;
}
const px = ([x, y]: [number, number]) => ({ x: BX + x * CS + CS / 2, y: BY + y * CS + CS / 2 });

new Game({
  id: 'ludo-quest', title: 'Ludo Quest', width: W, height: H,
  capabilities: { gamepad: false, keyboard: true },
  createScene(game): Scene {
    let players = game.getData<number>('players') ?? 4;
    let s: State = createGame(players), started = false, wait = 0, rolling = 0, face = 1, ended = false, isBest = false;
    let toast: { s: string; t: number } | null = null;
    const pBtns: Array<Button & { n: number }> = [2, 3, 4].map((n, i) => ({ n, x: 16 + i * 120, y: 24, w: 110, h: 44, label: t('players', { n }) }));
    const dice = { x: W / 2 - 50, y: BY + 15 * CS + 24, w: 100, h: 100 };
    const reset = () => { s = createGame(players); started = false; wait = 0; ended = false; isBest = false; toast = null; };
    const me = () => current(s) === 0;
    const doRoll = () => {
      if (!started) { started = true; game.sdk.gameStart(); }
      const before = s.turn; face = roll(s, Math.random); rolling = 0.35; game.sound.tone(500, 60, 'triangle', 0.06, 700);
      if (face === 6 && s.dice !== null) toast = { s: t('six'), t: 1 };
      if (s.turn !== before) wait = 0.8;
    };
    const doMove = (tok: number) => {
      const r = move(s, tok); if (!r) return;
      game.sound.tone(700, 50, 'sine', 0.05);
      if (r.captured.length) { toast = { s: t('captured'), t: 1.2 }; game.sound.chord([392, 523, 659], 200); }
      if (r.home) game.sound.chord([784, 988], 160);
      wait = 0.5;
      if (s.winner !== null && !ended) {
        ended = true;
        if (s.winner === 0) { const sc = 1000 + (players - 1) * 300 - s.pos.flat().filter((q) => q === HOME).length * 10; isBest = game.recordScore(sc); game.sdk.gameOver(sc); game.sound.chord([523, 659, 784, 1046], 500); }
        else { game.sdk.gameOver(0); game.sound.tone(200, 500, 'sawtooth', 0.1, 70); }
      }
    };
    return {
      onPointer(p) {
        if (p.kind !== 'up') return;
        if (ended) { reset(); return; }
        const pb = pBtns.find((b) => hit(b, p.x, p.y));
        if (pb) { players = pb.n; game.setData('players', players); reset(); return; }
        if (!me() || rolling > 0) return;
        if (s.dice === null) { if (hit(dice, p.x, p.y) || (p.y > BY && p.y < BY + 15 * CS)) doRoll(); return; }
        const ms = movable(s);
        let best = -1, bd = 30 * 30;
        for (const tok of ms) { const q = px(cellOf(0, s.pos[0]![tok]!, tok)), d = (q.x - p.x) ** 2 + (q.y - p.y) ** 2; if (d < bd) { bd = d; best = tok; } }
        if (best >= 0) doMove(best);
      },
      onAction() { if (ended) reset(); else if (me() && s.dice === null && rolling <= 0) doRoll(); },
      update(dt) {
        if (rolling > 0) { rolling -= dt; face = s.dice ?? face; }
        if (toast && (toast.t -= dt) <= 0) toast = null;
        if (ended || rolling > 0) return;
        if ((wait -= dt) > 0) return;
        if (me()) { const ms = movable(s); if (s.dice !== null && ms.length === 1) { wait = 0.25; doMove(ms[0]!); } return; }
        if (s.dice === null) { const before = s.turn; face = roll(s, Math.random); rolling = 0.35; game.sound.tone(500, 60, 'triangle', 0.05, 700); wait = s.turn !== before ? 0.8 : 0.5; return; }
        const tok = aiChoose(s); if (tok !== null) doMove(tok);
      },
      render(ctx) {
        ctx.fillStyle = '#0F172A'; ctx.fillRect(0, 0, W, H);
        pBtns.forEach((b) => drawButton(ctx, b, players === b.n ? '#7C3AED' : '#334155'));
        ctx.fillStyle = '#F8FAFC'; roundRect(ctx, BX - 6, BY - 6, 15 * CS + 12, 15 * CS + 12, 12); ctx.fill();
        // Bases.
        for (let c = 0; c < 4; c++) {
          const [bx, by] = rot([0, 0], c), [ex, ey] = rot([5, 5], c), x0 = Math.min(bx, ex), y0 = Math.min(by, ey);
          const active = s.colours.includes(c);
          ctx.fillStyle = active ? COL[c]! : '#CBD5E1'; ctx.fillRect(BX + x0 * CS, BY + y0 * CS, 6 * CS, 6 * CS);
          ctx.fillStyle = '#FFFFFF'; roundRect(ctx, BX + (x0 + 0.8) * CS, BY + (y0 + 0.8) * CS, 4.4 * CS, 4.4 * CS, 14); ctx.fill();
          if (active && current(s) === c && !ended) { ctx.strokeStyle = '#0F172A'; ctx.lineWidth = 4; ctx.strokeRect(BX + x0 * CS + 2, BY + y0 * CS + 2, 6 * CS - 4, 6 * CS - 4); }
        }
        // Track, home columns, safe stars.
        PATH.forEach(([x, y], i) => {
          const owner = [0, 13, 26, 39].indexOf(i);
          ctx.fillStyle = owner >= 0 ? LIGHT[owner]! : '#FFFFFF'; ctx.fillRect(BX + x * CS, BY + y * CS, CS, CS);
          ctx.strokeStyle = '#94A3B8'; ctx.lineWidth = 1; ctx.strokeRect(BX + x * CS, BY + y * CS, CS, CS);
          if (isSafe(i) && owner < 0) text(ctx, '★', BX + x * CS + CS / 2, BY + y * CS + CS / 2 + 7, 20, '#94A3B8', 'center', 900);
        });
        for (let c = 0; c < 4; c++) for (let k = 1; k <= 5; k++) { const [x, y] = rot([k, 7], c); ctx.fillStyle = LIGHT[c]!; ctx.fillRect(BX + x * CS, BY + y * CS, CS, CS); ctx.strokeStyle = '#94A3B8'; ctx.strokeRect(BX + x * CS, BY + y * CS, CS, CS); }
        // Centre triangles.
        const cx = BX + 7.5 * CS, cy = BY + 7.5 * CS;
        for (let c = 0; c < 4; c++) {
          const cr = ([x, y]: [number, number]) => { let q: [number, number] = [x, y]; for (let i = 0; i < c; i++) q = [15 - q[1], q[0]]; return q; };
          const corners = [cr([6, 6]), cr([6, 9])].map(([x, y]) => ({ x: BX + x * CS, y: BY + y * CS }));
          ctx.fillStyle = COL[c]!; ctx.beginPath(); ctx.moveTo(corners[0]!.x, corners[0]!.y); ctx.lineTo(corners[1]!.x, corners[1]!.y); ctx.lineTo(cx, cy); ctx.fill();
        }
        // Tokens (stacked ones are fanned out a little).
        const seen = new Map<string, number>(), ms = me() ? new Set(movable(s)) : new Set<number>();
        for (const c of s.colours) for (let tok = 0; tok < 4; tok++) {
          const cell = cellOf(c, s.pos[c]![tok]!, tok), key = cell.join(','), n = seen.get(key) ?? 0; seen.set(key, n + 1);
          const q = px(cell), x = q.x + n * 6, y = q.y - n * 6;
          if (c === 0 && ms.has(tok)) { ctx.strokeStyle = '#7C3AED'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(x, y, 17 + Math.sin(Date.now() / 120) * 2, 0, 7); ctx.stroke(); }
          ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.arc(x + 2, y + 3, 13, 0, 7); ctx.fill();
          ctx.fillStyle = COL[c]!; ctx.beginPath(); ctx.arc(x, y, 13, 0, 7); ctx.fill();
          ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 3; ctx.stroke();
          ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.beginPath(); ctx.arc(x - 4, y - 4, 4, 0, 7); ctx.fill();
        }
        // Dice.
        const dc = current(s);
        ctx.fillStyle = COL[dc]!; roundRect(ctx, dice.x - 6, dice.y - 6, dice.w + 12, dice.h + 12, 22); ctx.fill();
        ctx.fillStyle = '#FFFFFF'; ctx.save(); ctx.translate(dice.x + 50, dice.y + 50); if (rolling > 0) ctx.rotate(rolling * 12); roundRect(ctx, -50, -50, 100, 100, 18); ctx.fill();
        const f = rolling > 0 ? 1 + Math.floor(Math.random() * 6) : s.dice ?? face;
        const pips: Record<number, Array<[number, number]>> = { 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, -1], [-1, 1], [1, 1]], 5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], 6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]] };
        ctx.fillStyle = '#0F172A'; for (const [a, b] of pips[f]!) { ctx.beginPath(); ctx.arc(a * 26, b * 26, 9, 0, 7); ctx.fill(); }
        ctx.restore();
        const msg = ended ? '' : me() ? (s.dice === null ? t('you') : t('pick')) : t('cpu', { c: t(NAME[dc]!) });
        text(ctx, msg, W / 2, dice.y + dice.h + 40, 18, '#E2E8F0', 'center', 800);
        if (toast) { ctx.globalAlpha = Math.min(1, toast.t * 2); text(ctx, toast.s, W / 2, BY + 7.5 * CS - 40, 26, '#0F172A', 'center', 900); ctx.globalAlpha = 1; }
        if (ended) { overlay(ctx, W, H, s.winner === 0 ? t('youWon') : t('cpuWon', { c: t(NAME[s.winner!]!) }), isBest ? t('newBest', { score: game.best }) : undefined); text(ctx, t('again'), W / 2, H / 2 + 60, 15, '#CBD5E1'); }
      },
    };
  },
});
