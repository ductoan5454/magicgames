import { Game, createI18n, overlay, roundRect, text, type Scene } from '@magic-games/game-engine';
import { COLS, PH, PW, ROWS, T, finalScore, loadRoom, step, type Room } from './logic';
import { LEVELS } from './levels';

const W = 800, H = 560, OY = 16;
const t = createI18n({
  en: { room: 'Room {n}/{max}', deaths: 'Deaths {n}', cont: 'Continue from room {n}', fresh: 'Press N for a fresh climb', climbed: 'You conquered the Trickster Tower!', stats: '{d} deaths in {s}s', crushed: 'Squashed!', icicle: 'Bonk!', spike: 'Ouch!', fall: 'Whoops!', mimic: 'That door bites!', help: 'Arrows / A D to move, Space / Up to jump' },
  vi: { room: 'Phòng {n}/{max}', deaths: 'Ngã {n} lần', cont: 'Chơi tiếp từ phòng {n}', fresh: 'Nhấn N để leo lại từ đầu', climbed: 'Bạn đã chinh phục Tháp Lừa!', stats: '{d} lần ngã trong {s} giây', crushed: 'Bẹp dí!', icicle: 'Cốp!', spike: 'Á đau!', fall: 'Ối rơi rồi!', mimic: 'Cửa này biết cắn!', help: 'Phím mũi tên / A D để đi, Space / Lên để nhảy' },
});
const lang = t('room', { n: 1, max: 1 }).startsWith('Phòng') ? 'vi' : 'en';

interface Btn { id: 'left' | 'right' | 'jump'; x: number; y: number; r: number }
const BTNS: Btn[] = [{ id: 'left', x: 70, y: 480, r: 46 }, { id: 'right', x: 180, y: 480, r: 46 }, { id: 'jump', x: 720, y: 480, r: 52 }];

new Game({
  id: 'trickster-tower', title: 'Trickster Tower', width: W, height: H,
  capabilities: { gamepad: true },
  createScene(game): Scene {
    let mode: 'title' | 'play' | 'dead' | 'clear' | 'done' = 'title';
    let level = Math.min(LEVELS.length - 1, game.getData<number>('room') ?? 0);
    let deaths = game.getData<number>('deaths') ?? 0;
    let seconds = game.getData<number>('seconds') ?? 0;
    let room: Room = loadRoom(LEVELS, level);
    let timer = 0, acc = 0, face = 1, touchUi = false, shake = 0, finalPts = 0, isBest = false;
    const keys = new Set<string>();
    // Which button each finger is on; null once it has slid off.
    const fingers = new Map<number, Btn['id'] | null>(), on = (id: Btn['id']) => [...fingers.values()].includes(id);
    let parts: Array<{ x: number; y: number; vx: number; vy: number; life: number; c: string }> = [];

    const save = () => { game.setData('room', level); game.setData('deaths', deaths); game.setData('seconds', Math.floor(seconds)); };
    const begin = (fresh: boolean) => {
      if (fresh) { level = 0; deaths = 0; seconds = 0; save(); }
      room = loadRoom(LEVELS, level); mode = 'play';
      game.sdk.gameStart();
    };
    const input = () => ({
      left: on('left') || keys.has('ArrowLeft') || keys.has('KeyA'),
      right: on('right') || keys.has('ArrowRight') || keys.has('KeyD'),
      jump: on('jump') || keys.has('Space') || keys.has('ArrowUp') || keys.has('KeyW') || keys.has('KeyZ'),
    });
    const burst = (x: number, y: number, c: string, n = 18) => { for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, v = 80 + Math.random() * 220; parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 120, life: 0.7, c }); } };
    const advanceMenu = () => {
      if (mode === 'title') begin(false);
      else if (mode === 'done') { mode = 'title'; level = 0; deaths = 0; seconds = 0; save(); room = loadRoom(LEVELS, 0); }
    };
    const btnAt = (x: number, y: number) => BTNS.find((b) => Math.hypot(x - b.x, y - b.y) < b.r + 18);

    return {
      onKey(code) {
        keys.add(code);
        if (code === 'KeyN' && (mode === 'title' || mode === 'done')) { begin(true); return; }
        if (code === 'KeyR' && mode === 'play') { room.dead = true; room.cause = 'fall'; }
        if (code === 'Space' || code === 'Enter' || code === 'ArrowUp') advanceMenu();
      },
      onKeyUp(code) { keys.delete(code); },
      onPointer(p) {
        const id = p.pointerId ?? 0;
        if (p.kind === 'release') { fingers.delete(id); return; }
        if (p.pointerType !== 'mouse') touchUi = true;
        if (p.kind === 'down') {
          if (mode === 'title' || mode === 'done') { advanceMenu(); return; }
          if (touchUi) fingers.set(id, btnAt(p.x, p.y)?.id ?? null); else fingers.set(id, 'jump'); // mouse: click to jump
        } else if (p.kind === 'move' && touchUi && fingers.has(id) && fingers.get(id) !== 'jump') {
          // The steering thumb may slide between the two arrows.
          const b = btnAt(p.x, p.y)?.id; fingers.set(id, b === 'left' || b === 'right' ? b : null);
        }
      },
      update(dt) {
        for (const q of parts) { q.vy += 900 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.life -= dt; }
        parts = parts.filter((q) => q.life > 0);
        shake = Math.max(0, shake - dt);
        if (mode === 'title' || mode === 'done') return;
        if (mode === 'play') seconds += dt;
        if (mode === 'dead' || mode === 'clear') {
          timer -= dt;
          if (timer <= 0) {
            if (mode === 'clear') {
              level++;
              if (level >= LEVELS.length) {
                mode = 'done'; finalPts = finalScore(LEVELS.length, deaths, seconds); isBest = game.recordScore(finalPts);
                game.sdk.gameOver(finalPts); level = 0; save(); level = LEVELS.length - 1; return;
              }
              save();
            }
            room = loadRoom(LEVELS, level); mode = 'play';
          }
          return;
        }
        acc += dt;
        const inp = input();
        if (inp.left !== inp.right) face = (inp.right ? 1 : -1) * (room.reverse ? -1 : 1);
        while (acc >= 1 / 120) {
          acc -= 1 / 120;
          step(room, inp, 1 / 120);
          for (const e of room.events) {
            if (e === 'jump') game.sound.tone(520, 60, 'square', 0.05, 780);
            else if (e === 'boing') game.sound.tone(300, 160, 'triangle', 0.08, 900);
            else if (e === 'crack') game.sound.tone(180, 80, 'sawtooth', 0.05);
            else if (e === 'rumble') { game.sound.tone(90, 160, 'sawtooth', 0.07); shake = 0.15; }
            else if (e === 'thud') { game.sound.tone(70, 120, 'square', 0.1); shake = 0.2; }
            else if (e === 'pop') game.sound.tone(900, 40, 'square', 0.06);
            else if (e === 'reveal') game.sound.tone(660, 50, 'sine', 0.05);
            else if (e === 'whoosh') game.sound.tone(900, 220, 'sine', 0.07, 200);
            else if (e === 'win') game.sound.chord([523, 659, 784], 160);
          }
          room.events = [];
          if (room.dead || room.won) break;
        }
        if (room.dead) {
          deaths++; save(); mode = 'dead'; timer = 0.9; shake = 0.25;
          burst(room.px + PW / 2, OY + room.py + PH / 2, '#22D3EE', 24);
          game.sound.tone(220, 260, 'sawtooth', 0.1, 80);
        } else if (room.won) { mode = 'clear'; timer = 0.8; burst(room.door.x + T / 2, OY + room.door.y, '#FDE047', 26); }
      },
      render(ctx) {
        const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#1E1B3A'); g.addColorStop(1, '#0F172A'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
        ctx.save();
        if (shake > 0) ctx.translate((Math.random() - 0.5) * 8, (Math.random() - 0.5) * 8);
        drawRoom(ctx, room, mode === 'dead');
        if (mode !== 'dead' && mode !== 'title' && mode !== 'done') drawHero(ctx, room, face, mode === 'clear');
        for (const q of parts) { ctx.globalAlpha = Math.max(0, q.life / 0.7); ctx.fillStyle = q.c; ctx.fillRect(q.x - 3, q.y - 3, 6, 6); }
        ctx.globalAlpha = 1;
        ctx.restore();
        // HUD + sign
        ctx.fillStyle = 'rgba(15,23,42,0.75)'; ctx.fillRect(0, 0, W, 34);
        text(ctx, t('room', { n: level + 1, max: LEVELS.length }), 14, 18, 16, '#FDE047', 'left', 800);
        text(ctx, t('deaths', { n: deaths }), W - 14, 18, 16, '#FCA5A5', 'right', 700);
        const sign = LEVELS[level]!.sign[lang];
        text(ctx, sign, W / 2, 18, 15, '#E2E8F0', 'center', 600);
        if (mode === 'dead') text(ctx, t(room.cause || 'fall'), W / 2, 240, 40, '#FCA5A5', 'center', 900);
        if (mode === 'clear') text(ctx, t('levelClear'), W / 2, 240, 40, '#FDE047', 'center', 900);
        if (touchUi && mode === 'play') {
          for (const b of BTNS) {
            ctx.globalAlpha = on(b.id) ? 0.55 : 0.28; ctx.fillStyle = '#E2E8F0'; ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.fill();
            ctx.globalAlpha = 0.9; text(ctx, b.id === 'left' ? '◀' : b.id === 'right' ? '▶' : '▲', b.x, b.y + 2, 30, '#0F172A', 'center', 900);
          }
          ctx.globalAlpha = 1;
        }
        if (mode === 'title') {
          overlay(ctx, W, H, 'Trickster Tower', level > 0 ? t('cont', { n: level + 1 }) : t('start'));
          text(ctx, t('help'), W / 2, H / 2 + 70, 16, '#CBD5E1');
          if (level > 0) text(ctx, t('fresh'), W / 2, H / 2 + 100, 15, '#94A3B8');
          text(ctx, t('best') + ': ' + game.best, W / 2, H / 2 + 130, 15, '#94A3B8');
        }
        if (mode === 'done') {
          overlay(ctx, W, H, t('climbed'), isBest ? t('newBest', { score: finalPts }) : t('scoreN', { score: finalPts }));
          text(ctx, t('stats', { d: deaths, s: Math.floor(seconds) }), W / 2, H / 2 + 70, 18, '#CBD5E1');
          text(ctx, t('again'), W / 2, H / 2 + 104, 15, '#94A3B8');
        }
      },
    };
  },
});

function brick(ctx: CanvasRenderingContext2D, x: number, y: number, tint = '#475569') {
  ctx.fillStyle = tint; ctx.fillRect(x, y, T, T);
  ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(x, y + 15, T, 2); ctx.fillRect(x + 15, y, 2, 15); ctx.fillRect(x + 7, y + 17, 2, 15); ctx.fillRect(x + 24, y + 17, 2, 15);
  ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fillRect(x, y, T, 2);
}

function spikes(ctx: CanvasRenderingContext2D, x: number, y: number, up: boolean) {
  ctx.fillStyle = '#E2E8F0';
  ctx.beginPath();
  for (let i = 0; i < 3; i++) {
    const bx = x + 2 + i * 10;
    if (up) { ctx.moveTo(bx, y + T); ctx.lineTo(bx + 5, y + 12); ctx.lineTo(bx + 10, y + T); }
    else { ctx.moveTo(bx, y); ctx.lineTo(bx + 5, y + 20); ctx.lineTo(bx + 10, y); }
  }
  ctx.fill();
}

function door(ctx: CanvasRenderingContext2D, x: number, y: number, bite: boolean) {
  ctx.fillStyle = '#92400E'; roundRect(ctx, x + 4, y - 14, T - 8, T + 14, 12); ctx.fill();
  ctx.fillStyle = '#FBBF24'; roundRect(ctx, x + 8, y - 10, T - 16, T + 10, 9); ctx.fill();
  ctx.fillStyle = '#78350F'; ctx.beginPath(); ctx.arc(x + T - 13, y + 10, 2.5, 0, Math.PI * 2); ctx.fill();
  if (bite) {
    ctx.fillStyle = '#7F1D1D'; ctx.fillRect(x + 8, y - 2, T - 16, 14);
    ctx.fillStyle = '#F8FAFC'; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(x + 9 + i * 5, y - 2); ctx.lineTo(x + 11.5 + i * 5, y + 5); ctx.lineTo(x + 14 + i * 5, y - 2); ctx.fill(); }
  }
}

function drawRoom(ctx: CanvasRenderingContext2D, s: Room, dead: boolean) {
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    const ch = s.grid[r]![c]!, x = c * T, y = OY + r * T;
    if (ch === '#') brick(ctx, x, y);
    else if (ch === '^') spikes(ctx, x, y, true);
    else if (ch === 'M') spikes(ctx, x, y, false);
  }
  for (const sp of s.springs) {
    const x = sp.x, y = OY + sp.y, k = sp.t > 0 ? 6 : 0;
    ctx.strokeStyle = '#94A3B8'; ctx.lineWidth = 3; ctx.beginPath();
    for (let i = 0; i < 4; i++) { ctx.moveTo(x + 8, y + 30 - i * (4 + k / 2)); ctx.lineTo(x + 24, y + 28 - i * (4 + k / 2)); }
    ctx.stroke(); ctx.fillStyle = '#F43F5E'; ctx.fillRect(x + 4, y + 14 - k, T - 8, 6);
  }
  for (const th of s.things) {
    const x = th.x, y = OY + th.y;
    if (th.kind === 'fake' && th.state !== 'done') { brick(ctx, x, y); if (th.state !== 'idle') { ctx.strokeStyle = '#0F172A'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x + 6, y); ctx.lineTo(x + 14, y + 14); ctx.lineTo(x + 10, y + 32); ctx.stroke(); } }
    if (th.kind === 'secret' && th.state === 'done') brick(ctx, x, y, '#6D28D9');
    if (th.kind === 'hidden' && th.state === 'done') spikes(ctx, x, y, true);
    if (th.kind === 'crusher') {
      const jx = th.state === 'armed' ? (Math.random() - 0.5) * 4 : 0;
      ctx.fillStyle = '#334155'; roundRect(ctx, x + jx, y, T, T, 4); ctx.fill();
      ctx.fillStyle = '#F8FAFC'; ctx.fillRect(x + jx + 7, y + 10, 6, 6); ctx.fillRect(x + jx + 19, y + 10, 6, 6);
      ctx.fillStyle = '#0F172A'; ctx.fillRect(x + jx + 9, y + 12, 3, 3); ctx.fillRect(x + jx + 21, y + 12, 3, 3); ctx.fillRect(x + jx + 8, y + 22, 16, 3);
    }
    if (th.kind === 'icicle' && th.state !== 'done') { ctx.fillStyle = '#A5F3FC'; ctx.beginPath(); ctx.moveTo(x + 8, y); ctx.lineTo(x + 24, y); ctx.lineTo(x + 16, y + 24); ctx.closePath(); ctx.fill(); }
  }
  door(ctx, s.door.x, OY + s.door.y, false);
  for (const m of s.mimics) door(ctx, m.x, OY + m.y, dead && s.cause === 'mimic');
}

function drawHero(ctx: CanvasRenderingContext2D, s: Room, face: number, happy: boolean) {
  const x = s.px, y = OY + s.py;
  ctx.fillStyle = '#22D3EE'; roundRect(ctx, x, y + 4, PW, PH - 4, 7); ctx.fill();
  ctx.fillStyle = '#0E7490'; ctx.beginPath(); ctx.moveTo(x - 1, y + 10); ctx.lineTo(x + PW / 2, y - 4); ctx.lineTo(x + PW + 1, y + 10); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#0F172A';
  const ex = x + PW / 2 + face * 3;
  if (happy) { ctx.fillRect(ex - 6, y + 13, 4, 2); ctx.fillRect(ex + 2, y + 13, 4, 2); }
  else { ctx.fillRect(ex - 5, y + 11, 3, 5); ctx.fillRect(ex + 2, y + 11, 3, 5); }
}
