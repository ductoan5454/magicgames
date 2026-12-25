import { Game, createI18n, palette, text, overlay, roundRect, type Scene } from '@magic-games/game-engine';
import { adjacent, createBoard, findHint, levelGoal, swap, type MatchState, type Piece, type Step } from './logic';

/** In-game text: this game's own lines; Score, Best, Level and the like come from the engine in every portal language. */
const tr = createI18n({
  en: {"goal": "Goal {a} / {b}", "help": "Swap neighbouring potions to line up 3 or more", "lvDone": "Level {n} complete!", "next": "Tap for the next level", "outMoves": "Out of moves · {score} points", "tapAgain": "Tap to play again", "moveBonus": "+{n} move bonus"},
  vi: {"goal": "Mục tiêu {a} / {b}", "help": "Đổi chỗ hai lọ cạnh nhau để xếp 3 lọ trở lên", "lvDone": "Hoàn thành màn {n}!", "next": "Chạm để sang màn tiếp", "outMoves": "Hết lượt · {score} điểm", "tapAgain": "Chạm để chơi lại", "moveBonus": "+{n} thưởng lượt dư"},
});


const W = 640, H = 860, N = 8, PAD = 16, CELL = (W - PAD * 2) / N, X0 = PAD, Y0 = 170;
const COLORS = ['#EF4444', '#3B82F6', '#22C55E', '#F59E0B', '#A855F7', '#EC4899'];

/** Each colour also has its own shape so the game stays playable without relying on colour alone. */
function drawPiece(ctx: CanvasRenderingContext2D, p: Piece, cx: number, cy: number, size: number, t: number): void {
  const r = size * 0.36;
  ctx.save();
  ctx.translate(cx, cy);
  if (p.special === 'prism') {
    const g = ctx.createConicGradient(t * 2, 0, 0);
    COLORS.forEach((c, i) => g.addColorStop(i / COLORS.length, c));
    g.addColorStop(1, COLORS[0]!);
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r * 1.05, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#F8FAFC'; ctx.beginPath(); ctx.arc(0, 0, r * 0.35, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    return;
  }
  ctx.fillStyle = COLORS[p.color] ?? '#fff';
  ctx.beginPath();
  switch (p.color) {
    case 0: ctx.arc(0, 0, r, 0, Math.PI * 2); break; // round flask
    case 1: roundRect(ctx, -r * 0.9, -r * 0.9, r * 1.8, r * 1.8, r * 0.35); break; // square vial
    case 2: ctx.moveTo(0, -r * 1.05); ctx.lineTo(r, r * 0.8); ctx.lineTo(-r, r * 0.8); ctx.closePath(); break; // triangle
    case 3: ctx.moveTo(0, -r * 1.1); ctx.lineTo(r, 0); ctx.lineTo(0, r * 1.1); ctx.lineTo(-r, 0); ctx.closePath(); break; // diamond
    case 4: for (let k = 0; k < 6; k++) { const a = Math.PI / 6 + (k * Math.PI) / 3; ctx[k ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } ctx.closePath(); break; // hexagon
    default: for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + (k * Math.PI) / 5, rr = k % 2 ? r * 0.5 : r * 1.05; ctx[k ? 'lineTo' : 'moveTo'](Math.cos(a) * rr, Math.sin(a) * rr); } ctx.closePath(); // star
  }
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.beginPath(); ctx.ellipse(-r * 0.3, -r * 0.35, r * 0.28, r * 0.16, -0.6, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#F8FAFC'; ctx.lineWidth = 3;
  if (p.special === 'row') for (const y of [-r * 0.3, r * 0.3]) { ctx.beginPath(); ctx.moveTo(-r * 0.8, y); ctx.lineTo(r * 0.8, y); ctx.stroke(); }
  if (p.special === 'col') for (const x of [-r * 0.3, r * 0.3]) { ctx.beginPath(); ctx.moveTo(x, -r * 0.8); ctx.lineTo(x, r * 0.8); ctx.stroke(); }
  if (p.special === 'burst') { ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, r * (1.15 + Math.sin(t * 6) * 0.06), 0, Math.PI * 2); ctx.stroke(); }
  ctx.restore();
}

type Anim =
  | { kind: 'swap'; a: number; b: number; t: number; back: boolean }
  | { kind: 'clear'; step: Step; t: number }
  | { kind: 'fall'; drops: number[]; t: number };

new Game({
  id: 'potion-match', title: 'Potion Match', width: W, height: H,
  capabilities: { gamepad: false },
  singleTouch: true,
  createScene(game): Scene {
    let s: MatchState = createBoard(Date.now() & 0xffffffff);
    let level = 1, goal = levelGoal(1), movesLeft = goal.moves, levelScore = 0, total = 0;
    let state: 'play' | 'levelup' | 'over' = 'play';
    let started = false, clock = 0, idle = 0, combo = 0;
    let display: Array<Piece | null> = s.grid.slice();
    let anims: Anim[] = [];
    let pending: Step[] = [];
    let sel = -1, cursor = 27;
    let press: { i: number; x: number; y: number; used: boolean } | null = null;
    let popups: Array<{ x: number; y: number; text: string; t: number }> = [];

    const busy = () => anims.length > 0;
    const cellAt = (x: number, y: number) => {
      const c = Math.floor((x - X0) / CELL), r = Math.floor((y - Y0) / CELL);
      return c >= 0 && r >= 0 && c < N && r < N ? r * N + c : -1;
    };
    const center = (i: number) => ({ x: X0 + (i % N) * CELL + CELL / 2, y: Y0 + Math.floor(i / N) * CELL + CELL / 2 });

    const startLevel = (next: number) => {
      level = next; goal = levelGoal(level); movesLeft = goal.moves; levelScore = 0; state = 'play';
      s = createBoard(Date.now() & 0xffffffff); display = s.grid.slice(); sel = -1; anims = []; pending = [];
    };
    const restart = () => { total = 0; started = false; startLevel(1); };

    const queueSteps = () => {
      const step = pending.shift();
      if (!step) { checkEnd(); return; }
      anims.push({ kind: 'clear', step, t: 0 });
    };
    const checkEnd = () => {
      combo = 0;
      if (levelScore >= goal.target) {
        // Unused moves become bonus points, then the next level starts.
        const bonus = movesLeft * 100;
        levelScore += bonus; total += bonus;
        if (bonus) popups.push({ x: W / 2, y: Y0 - 30, text: tr('moveBonus', { n: bonus }), t: 0 });
        state = 'levelup'; game.recordScore(total); game.sound.chord([523, 659, 784]);
      } else if (movesLeft <= 0) {
        state = 'over'; game.recordScore(total); game.sdk.gameOver(total); game.sound.tone(180, 450, 'sawtooth', 0.15, 60);
      }
    };

    const trySwap = (a: number, b: number) => {
      if (busy() || state !== 'play' || !adjacent(N, a, b)) return;
      sel = -1; idle = 0;
      const steps = swap(s, a, b);
      if (!steps) { anims.push({ kind: 'swap', a, b, t: 0, back: true }); game.sound.tone(200, 70, 'triangle', 0.08); return; }
      if (!started) { started = true; game.sdk.gameStart(); }
      movesLeft--;
      pending = steps;
      anims.push({ kind: 'swap', a, b, t: 0, back: false });
    };

    const select = (i: number) => {
      if (i < 0 || busy() || state !== 'play') return;
      if (sel >= 0 && adjacent(N, sel, i)) { trySwap(sel, i); return; }
      sel = sel === i ? -1 : i;
    };

    return {
      onPointer(p) {
        if (p.kind === 'release') { press = null; return; }
        if (p.kind === 'down') {
          if (state !== 'play') return;
          const i = cellAt(p.x, p.y);
          press = i >= 0 ? { i, x: p.x, y: p.y, used: false } : null;
          return;
        }
        if (p.kind === 'move' && press && !press.used) {
          const dx = p.x - press.x, dy = p.y - press.y;
          if (Math.hypot(dx, dy) < CELL * 0.35) return;
          press.used = true;
          const c = press.i % N, r = Math.floor(press.i / N);
          const target = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? (c < N - 1 ? press.i + 1 : -1) : (c > 0 ? press.i - 1 : -1)) : (dy > 0 ? (r < N - 1 ? press.i + N : -1) : (r > 0 ? press.i - N : -1));
          if (target >= 0) trySwap(press.i, target);
          return;
        }
        if (p.kind !== 'up') return;
        const pr = press; press = null;
        if (state === 'levelup') { startLevel(level + 1); return; }
        if (state === 'over') { restart(); return; }
        if (pr && !pr.used) { cursor = pr.i; select(pr.i); }
      },
      onDirection(d) {
        if (press) return; // swipes are handled in onPointer
        const c = cursor % N, r = Math.floor(cursor / N);
        const next = d === 'left' ? (c > 0 ? cursor - 1 : -1) : d === 'right' ? (c < N - 1 ? cursor + 1 : -1) : d === 'up' ? (r > 0 ? cursor - N : -1) : (r < N - 1 ? cursor + N : -1);
        if (next < 0) return;
        if (sel === cursor) trySwap(cursor, next);
        cursor = next;
      },
      onAction() {
        if (state === 'levelup') { startLevel(level + 1); return; }
        if (state === 'over') { restart(); return; }
        select(cursor);
      },
      onKey(code) { if (code === 'Escape') sel = -1; if (code === 'KeyH') idle = 99; },
      update(dt) {
        clock += dt;
        if (!busy() && state === 'play') idle += dt;
        popups = popups.filter((q) => (q.t += dt) < 1);
        const a = anims[0];
        if (!a) return;
        a.t += dt;
        if (a.kind === 'swap' && a.t >= (a.back ? 0.3 : 0.15)) {
          anims.shift();
          if (!a.back) { const tmp = display[a.a]!; display[a.a] = display[a.b]!; display[a.b] = tmp; queueSteps(); }
        } else if (a.kind === 'clear' && a.t >= 0.2) {
          anims.shift();
          const st = a.step;
          combo++;
          levelScore += st.gained; total += st.gained;
          if (st.gained) {
            const at = center(st.cleared[0] ?? 0);
            popups.push({ x: at.x, y: at.y, text: combo > 1 ? `+${st.gained} ×${combo}` : `+${st.gained}`, t: 0 });
            game.sound.tone(420 + combo * 90, 80, 'triangle', 0.12);
          }
          // Each surviving piece falls by the number of cleared cells beneath it in its column.
          const drops = new Array(N * N).fill(0);
          for (let c = 0; c < N; c++) {
            const clearedRows = st.cleared.filter((i) => i % N === c).map((i) => Math.floor(i / N)).sort((x, y) => x - y);
            const k = clearedRows.length;
            if (!k) continue;
            const lowest = clearedRows[k - 1]!;
            for (let r = 0; r <= lowest; r++) drops[r * N + c] = k;
          }
          display = st.grid.slice();
          anims.unshift({ kind: 'fall', drops, t: 0 });
        } else if (a.kind === 'fall' && a.t >= 0.2) {
          anims.shift();
          queueSteps();
        }
      },
      render(ctx) {
        text(ctx, tr('level', { n: level }), PAD, 30, 22, palette.text, 'left', 800);
        text(ctx, tr('scoreN', { score: total }), W - PAD, 30, 22, palette.text, 'right', 800);
        text(ctx, tr('moves', { n: movesLeft }), PAD, 66, 18, movesLeft <= 3 ? palette.warn : palette.muted, 'left');
        text(ctx, tr('goal', { a: Math.min(levelScore, goal.target), b: goal.target }), W - PAD, 66, 18, palette.muted, 'right');
        ctx.fillStyle = palette.panel2; roundRect(ctx, PAD, 92, W - PAD * 2, 16, 8); ctx.fill();
        ctx.fillStyle = palette.success; roundRect(ctx, PAD, 92, Math.max(16, (W - PAD * 2) * Math.min(1, levelScore / goal.target)), 16, 8); ctx.fill();
        text(ctx, tr('help'), W / 2, 140, 15, palette.muted);

        ctx.fillStyle = palette.panel; roundRect(ctx, X0 - 6, Y0 - 6, CELL * N + 12, CELL * N + 12, 14); ctx.fill();
        for (let i = 0; i < N * N; i++) {
          const x = X0 + (i % N) * CELL, y = Y0 + Math.floor(i / N) * CELL;
          ctx.fillStyle = (Math.floor(i / N) + i) % 2 ? '#1A2142' : '#161C38';
          roundRect(ctx, x + 2, y + 2, CELL - 4, CELL - 4, 8); ctx.fill();
        }
        const hint = !busy() && state === 'play' && idle > 7 ? findHint(s) : null;
        const a = anims[0];
        ctx.save();
        ctx.beginPath(); ctx.rect(X0 - 6, Y0 - 6, CELL * N + 12, CELL * N + 12); ctx.clip();
        display.forEach((p, i) => {
          if (!p) return;
          let { x, y } = center(i);
          let scale = 1;
          if (a?.kind === 'swap' && (i === a.a || i === a.b)) {
            const other = center(i === a.a ? a.b : a.a);
            const k = a.back ? Math.sin(Math.min(1, a.t / 0.3) * Math.PI) * 0.5 : Math.min(1, a.t / 0.15);
            x += (other.x - x) * k; y += (other.y - y) * k;
          }
          if (a?.kind === 'clear' && a.step.cleared.includes(i)) scale = Math.max(0, 1 - a.t / 0.2);
          if (a?.kind === 'fall' && a.drops[i]) y -= a.drops[i]! * CELL * (1 - Math.min(1, a.t / 0.2));
          if (hint && (i === hint[0] || i === hint[1])) scale = 1 + Math.sin(clock * 8) * 0.08;
          drawPiece(ctx, p, x, y, CELL * scale, clock);
        });
        ctx.restore();
        if (sel >= 0) { const x = X0 + (sel % N) * CELL, y = Y0 + Math.floor(sel / N) * CELL; ctx.strokeStyle = palette.warn; ctx.lineWidth = 3; roundRect(ctx, x + 2, y + 2, CELL - 4, CELL - 4, 8); ctx.stroke(); }
        { const x = X0 + (cursor % N) * CELL, y = Y0 + Math.floor(cursor / N) * CELL; ctx.strokeStyle = 'rgba(6,182,212,0.7)'; ctx.lineWidth = 2; roundRect(ctx, x + 4, y + 4, CELL - 8, CELL - 8, 8); ctx.stroke(); }
        popups.forEach((q) => text(ctx, q.text, q.x, q.y - q.t * 40, 22, `rgba(254,243,199,${1 - q.t})`, 'center', 800));
        text(ctx, '4 in a line: Streak · L or T: Burst · 5 in a line: Prism', W / 2, H - 22, 14, palette.muted);
        if (state === 'levelup') overlay(ctx, W, H, tr('lvDone', { n: level }), tr('next'));
        if (state === 'over') overlay(ctx, W, H, tr('outMoves', { score: total }), tr('tapAgain'));
      },
    };
  },
});
