import { Game, createI18n, roundRect, text, type Direction, type Scene } from '@magic-games/game-engine';
import { fit, label, paragraph } from '../../lib/ui';
import { Progress, Sparks, Zones, endCard, levelMap } from '../../lib/levels';
import { TINT, arrowTile, backdrop, crystal, door, figure, floor, gate, lever, plate, wall } from './art';
import { LEVELS } from './rooms';
import { DX, DY, MOVES, fresh, open, parse, tick, won, type Maze, type Move, type World } from './logic';
import { WORDS } from './words';

const t = createI18n(WORDS), ACCENT = '#E08A2E', SHADE = '#8A4A12', STEP = 0.14;
type Ctx = CanvasRenderingContext2D;

new Game({
  id: 'clockwork-echoes', title: 'Clockwork Echoes', width: 560, height: 860, fluid: true,
  createScene(game): Scene {
    const prog = new Progress(game, LEVELS.length), zones = new Zones(), sparks = new Sparks(), snd = game.sound;
    let phase: 'map' | 'play' | 'end' = 'map', page = Math.floor((prog.open - 1) / 20), level = 1, maze: Maze = parse(LEVELS[0]!.rows), runs: Move[][] = [], cur: Move[] = [], world: World = fresh(maze, 1), hist: World[] = [], clock = 0, since = 0, anim = 1, back = 0, backFrom = 0, note = '', noteT = 0, stars = 0, hint = false, hinted = false, buffer: Move | null = null, down: { x: number; y: number } | null = null, slipped = false;
    let face: number[] = [2], bumped: boolean[] = []; const lift = new Map<number, number>();
    const data = () => LEVELS[level - 1]!, max = () => data().echoes + 1;
    const say = (m: string, sec = 2.6) => { note = m; noteT = sec; };
    const copy = (w: World): World => ({ ...w, at: w.at.slice() });
    /** The world is always the replay of all records, so undo can never drift from the rules. */
    const replay = () => { world = fresh(maze, runs.length + 1); hist = [copy(world)]; slipped = false; face = world.at.map(() => 2); for (let k = 0; k < cur.length; k++) advance(k); anim = 1; };
    const advance = (k: number) => { const moves = [...runs.map((r) => r[k] ?? 'W'), cur[k]!] as Move[], b = tick(maze, world, moves); bumped = b; moves.forEach((m, i) => { const d = MOVES.indexOf(m); if (d < 4) face[i] = d; }); if (b.slice(0, -1).some(Boolean)) { if (!slipped) say(t('outOfStep'), 3.5); slipped = true; } hist.push(copy(world)); };
    const start = (n: number) => { level = n; maze = parse(data().rows); phase = 'play'; since = 0; hint = hinted = false; noteT = 0; lift.clear(); reset(); game.sdk.gameStart(); game.sdk.levelStart(n); snd.chord([392, 523, 659], 90); };
    const reset = () => { runs = []; cur = []; back = 0; buffer = null; replay(); };
    const finish = () => {
      const steps = cur.length, par = data().par; stars = steps <= par ? 3 : steps <= Math.ceil(par * 1.35) + 1 ? 2 : 1; if (hinted) stars = Math.min(2, stars); phase = 'end'; since = 0;
      const score = stars * 100 + Math.max(0, 100 - (steps - par) * 5); prog.finish(level, stars, score); game.sdk.levelComplete(level, score); game.sdk.submitScore(prog.total); snd.chord([523, 659, 784, 1047, 1319], 190); const q = at(maze.exit); for (let i = 0; i < 5; i++) sparks.burst(q.x, q.y, ['#5EEBBE', '#FFD98A', '#FF8DB4'][i % 3]!, 8, 260);
    };
    const move = (m: Move) => {
      if (phase !== 'play' || back > 0) return; if (anim < 0.75) { buffer = m; return; } const d = MOVES.indexOf(m), me = world.at[world.at.length - 1]!, q = maze.next[me * 5 + d]!;
      if (d < 4 && (q < 0 || !open(maze, world, q))) { face[face.length - 1] = d; if (q >= 0) say(t('shut')); snd.tone(150, 70, 'square', 0.06); bumped = world.at.map((_, i) => i === world.at.length - 1); anim = 0.76; return; }
      cur.push(m); const before = world, was = before.got, wasLever = before.lever, held = plates(); advance(cur.length - 1); anim = 0; snd.tone(m === 'W' ? 420 : 330 + (cur.length % 2) * 40, 40, 'triangle', 0.07);
      if (world.got !== was) { snd.chord([880, 1175], 90); maze.crystals.forEach((p, i) => { if ((world.got >> i) & 1 && !((was >> i) & 1)) { const c = at(p); sparks.burst(c.x, c.y, '#FF8DB4', 9); } }); } if (world.lever !== wasLever) snd.tone(200, 160, 'square', 0.07, 420); const now = plates(); if (now !== held) snd.tone(now > held ? 260 : 210, 110, 'sine', 0.12, now > held ? 390 : 150);
      if (hint && !onPlan()) hint = false;
      if (won(maze, world)) { finish(); return; } if (world.at[world.at.length - 1] === maze.exit) say(t('needGem'));
    };
    const plates = () => [0, 1, 2].filter((k) => world.at.some((p) => maze.cell[p] === 'abc'[k])).length;
    const onPlan = () => { const pl = data().plan; return runs.every((r, i) => r.join('') === pl[i]) && (pl[runs.length] ?? '').startsWith(cur.join('')); };
    const rewind = () => {
      if (phase !== 'play' || back > 0) return; if (!cur.length) { say(t('needMove')); return; } if (runs.length >= data().echoes) { say(t('noEcho')); snd.tone(150, 90, 'square', 0.06); return; }
      backFrom = hist.length - 1; back = 1; anim = 1; snd.tone(900, 420, 'sawtooth', 0.06, 160);
    };
    const settle = () => { runs.push(cur); cur = []; replay(); snd.chord([523, 784], 80); };
    const undo = () => { if (phase !== 'play' || back > 0) return; if (cur.length) cur.pop(); else if (runs.length) cur = runs.pop()!; else return; buffer = null; replay(); noteT = 0; snd.tone(300, 50, 'triangle', 0.07, 240); };
    const askHint = () => { if (back > 0) return; if (hint) { hint = false; say(t('hintOff')); return; } if (!onPlan()) { reset(); say(t('hintBroken'), 3); } else say(hinted ? t('hintOn') : t('hintCap'), 3); hint = hinted = true; };

    const box = () => { const w = game.width, h = game.height, top = 160, low = 226, z = Math.min((w - 16) / maze.w, (h - top - low) / maze.h, 92); return { z, x: (w - z * maze.w) / 2, y: top + (h - top - low - z * maze.h) / 2 + z * 0.1 }; };
    const at = (p: number) => { const b = box(); return { x: b.x + ((p % maze.w) + 0.5) * b.z, y: b.y + (Math.floor(p / maze.w) + 0.5) * b.z }; };
    const board = (ctx: Ctx, w: World, w0: World, k: number) => {
      const b = box(), z = b.z, { cell } = maze, ready = w.got === (1 << maze.crystals.length) - 1;
      ctx.fillStyle = 'rgba(0,0,0,0.28)'; roundRect(ctx, b.x - 8, b.y - z * 0.2 - 8, z * maze.w + 16, z * maze.h + z * 0.2 + 18, 14); ctx.fill();
      cell.forEach((c, p) => { if (c === '#') return; const q = at(p); floor(ctx, q.x, q.y, z, ((p % maze.w) + Math.floor(p / maze.w)) % 2 > 0); const a = 'abc'.indexOf(c), dir = '^>v<'.indexOf(c); if (a >= 0) plate(ctx, a, q.x, q.y, z, w.at.includes(p)); if (dir >= 0) arrowTile(ctx, dir, q.x, q.y, z, clock); if (c === 'l') lever(ctx, q.x, q.y, z, w.lever); if (c === 'E') gate(ctx, q.x, q.y, z, clock, ready); if (c === 'S') { ctx.strokeStyle = 'rgba(140,90,40,0.5)'; ctx.lineWidth = 3; ctx.setLineDash([5, 5]); ctx.beginPath(); ctx.arc(q.x, q.y, z * 0.33, 0, 7); ctx.stroke(); ctx.setLineDash([]); } });
      if (hint && phase === 'play' && back === 0) footprints(ctx, z);
      const things: { y: number; f: () => void }[] = [];
      cell.forEach((c, p) => {
        const q = at(p), row = Math.floor(p / maze.w); if (c === '#') { const under = cell[p + maze.w]; things.push({ y: row, f: () => wall(ctx, q.x, q.y, z, under !== undefined && under !== '#') }); return; }
        const n = 'ABC'.indexOf(c), i = 'xyz'.indexOf(c); if (n >= 0 || i >= 0 || c === 'L') { const want = open(maze, w, p) ? 0 : 1, v = lift.get(p) ?? want; things.push({ y: row - 0.1, f: () => door(ctx, c === 'L' ? -1 : n >= 0 ? n : i, q.x, q.y, z, v, i >= 0) }); }
        const g = maze.crystals.indexOf(p); if (g >= 0 && !((w.got >> g) & 1)) things.push({ y: row, f: () => crystal(ctx, q.x, q.y, z, clock) });
      });
      const same = new Map<number, number>();
      w.at.forEach((p, i) => { const live = i === w.at.length - 1, a = at(w0.at[i] ?? p), c = at(p), e = k * k * (3 - 2 * k), n = same.get(p) ?? 0; same.set(p, n + 1); const off = live ? 0 : (n + 1) * 5 * (i % 2 ? -1 : 1); let x = a.x + (c.x - a.x) * e + off, y = a.y + (c.y - a.y) * e; if (bumped[i] && k < 1 && back === 0) { const d = face[i]!, s = Math.sin(Math.min(1, k) * Math.PI) * z * 0.12; x += DX[d]! * s; y += DY[d]! * s; } things.push({ y: (y - b.y) / z - 0.5 + (live ? 0.06 : 0.04 + i * 0.001), f: () => { figure(ctx, x, y, z, clock + i, face[i] ?? 2, live ? null : TINT[i]!, p !== w0.at[i] ? Math.sin(k * Math.PI) * z * 0.1 : 0); if (!live) label(ctx, String(i + 1), x + z * 0.27, y - z * 0.55, 15, TINT[i]!, 'center', '#12323D'); } }); });
      things.sort((a, c) => a.y - c.y).forEach((o) => o.f());
    };
    const footprints = (ctx: Ctx, z: number) => { const plan = (data().plan[runs.length] ?? '').slice(cur.length); let p = world.at[world.at.length - 1]!; for (let i = 0; i < Math.min(8, plan.length); i++) { const d = MOVES.indexOf(plan[i] as Move), q = maze.next[p * 5 + d]!, a = at(p), b = at(q); ctx.globalAlpha = 1 - i * 0.11; if (d === 4) { if (i === 0) label(ctx, '…', a.x, a.y - z * 0.95, 26, '#fff', 'center', '#12323D'); } else { ctx.save(); ctx.translate((a.x + b.x) / 2, (a.y + b.y) / 2); ctx.rotate((d * Math.PI) / 2); ctx.fillStyle = i === 0 ? '#E2477E' : '#2B9C8A'; ctx.beginPath(); ctx.moveTo(0, -11); ctx.lineTo(10, 7); ctx.lineTo(-10, 7); ctx.fill(); ctx.restore(); } p = q; } ctx.globalAlpha = 1; };
    /** One strip per run; shows what every echo is about to do and lets the player see the timing. */
    const timeline = (ctx: Ctx, cx: number, half: number, y: number) => {
      const rows = max(), h = 17, n = Math.max(24, ...runs.map((r) => r.length), cur.length + 6), cw = (half * 2 - 46) / n, now = back > 0 ? Math.round(backFrom * back) : cur.length; ctx.fillStyle = 'rgba(0,0,0,0.26)'; roundRect(ctx, cx - half, y - 6, half * 2, rows * (h + 3) + 9, 12); ctx.fill();
      for (let r = 0; r < rows; r++) { const yy = y + r * (h + 3), rec = r < runs.length ? runs[r]! : r === runs.length ? cur : [], live = r === runs.length, col = live ? '#FF7B6B' : TINT[r]!; ctx.globalAlpha = r > runs.length ? 0.35 : 1; ctx.fillStyle = r <= runs.length ? col : '#6C8B92'; ctx.beginPath(); ctx.arc(cx - half + 18, yy + h / 2, 7, 0, 7); ctx.fill(); text(ctx, String(r + 1), cx - half + 18, yy + h / 2 + 1, 10, '#12323D', 'center', 900); ctx.globalAlpha = 1;
        for (let i = 0; i < n; i++) { const x = cx - half + 36 + i * cw, mv = rec[i]; ctx.fillStyle = mv === undefined ? 'rgba(255,255,255,0.07)' : i < now ? 'rgba(255,255,255,0.25)' : col; ctx.fillRect(x, yy + 1, cw - 1.4, h - 2); if (mv && mv !== 'W') { const d = MOVES.indexOf(mv), a = Math.min(cw * 0.32, 4.4); ctx.save(); ctx.translate(x + cw / 2 - 0.7, yy + h / 2); ctx.rotate((d * Math.PI) / 2); ctx.fillStyle = i < now ? 'rgba(255,255,255,0.8)' : '#12323D'; ctx.beginPath(); ctx.moveTo(0, -a); ctx.lineTo(a, a * 0.8); ctx.lineTo(-a, a * 0.8); ctx.fill(); ctx.restore(); } } }
      const px = cx - half + 36 + now * cw - 0.7; ctx.fillStyle = '#FFE9B0'; ctx.fillRect(px - 1.2, y - 4, 2.6, rows * (h + 3) + 4);
    };
    const lesson = () => { const c = maze.cell; return level === 1 ? 'h1' : level === 2 ? 'h2' : level === 3 ? 'h3' : level === 4 ? 'h4' : firstWith((x) => /[xyz]/.test(x)) === level ? 'hx' : firstWith((x) => x.includes('l')) === level ? 'hl' : firstWith((x) => x.includes('*')) === level ? 'hgem' : firstWith((x) => /[\^>v<]/.test(x)) === level ? 'harrow' : max() === 3 && level === LEVELS.findIndex((l, i) => i > 3 && l.echoes === 2) + 1 ? 'h3f' : c.length ? '' : ''; };
    const firstWith = (f: (rows: string) => boolean) => LEVELS.findIndex((l) => f(l.rows.join(''))) + 1;
    if (new URLSearchParams(location.search).has('probe')) (window as unknown as { __probe: unknown }).__probe = { go: start, move, rewind, phase: () => phase, idle: () => anim >= 1 && back === 0, plan: () => data().plan, stars: () => stars, at, cell: () => maze.cell, me: () => world.at[world.at.length - 1], levels: LEVELS.length };

    return {
      onPointer(p) {
        if (p.kind === 'down') { down = null; if (p.button === 0 && !zones.press(p.x, p.y)) down = { x: p.x, y: p.y }; return; }
        if (p.kind === 'up' && down && phase === 'play') { if (Math.hypot(p.x - down.x, p.y - down.y) < 20) { const b = box(), c = Math.floor((p.x - b.x) / b.z), r = Math.floor((p.y - b.y) / b.z), me = world.at[world.at.length - 1]!, dx = c - (me % maze.w), dy = r - Math.floor(me / maze.w); if (!dx && !dy) move('W'); else if (c >= 0 && r >= 0 && c < maze.w && r < maze.h && (!dx || !dy)) move(MOVES[dx > 0 ? 1 : dx < 0 ? 3 : dy > 0 ? 2 : 0]!); } down = null; }
      },
      onDirection(d: Direction) { if (phase === 'play') move(({ up: 'U', right: 'R', down: 'D', left: 'L' } as const)[d]); },
      onAction() { if (phase === 'map') start(prog.open); else if (phase === 'end') { if (since > 0.7) start(stars && level < LEVELS.length ? level + 1 : level); } else move('W'); },
      onKey(c) { if (c === 'KeyR') rewind(); if (c === 'KeyZ' || c === 'Backspace') undo(); if (c === 'KeyX' && phase === 'play') { reset(); noteT = 0; } if (c === 'KeyH' && phase === 'play') askHint(); },
      update(dt) {
        clock += dt; since += dt; noteT -= dt; sparks.update(dt); anim = Math.min(1, anim + dt / STEP); if (back > 0) { back = Math.max(0, back - dt / Math.min(0.9, 0.3 + backFrom * 0.03)); if (back === 0) settle(); }
        if (buffer && anim >= 0.75 && phase === 'play') { const m = buffer; buffer = null; move(m); }
        maze.cell.forEach((c, p) => { if (/[ABCxyzL]/.test(c)) { const want = open(maze, back > 0 ? hist[Math.round(backFrom * back)]! : world, p) ? 0 : 1, v = lift.get(p) ?? want; lift.set(p, v + (want - v) * Math.min(1, dt * 14)); } });
      },
      render(ctx) {
        const w = game.width, h = game.height, cx = w / 2, half = Math.min(270, w / 2 - 10); zones.clear(); backdrop(ctx, w, h, clock);
        if (phase === 'map') { levelMap(ctx, w, h, zones, prog, page, clock, { title: t('title'), accent: ACCENT, shade: SHADE, path: '#C9A46A', play: t('play') }, start, (p) => { page = p; }); return; }
        if (back > 0) { const f = backFrom * back, i = Math.floor(f); board(ctx, hist[Math.min(hist.length - 1, i + 1)]!, hist[i]!, f - i); ctx.fillStyle = `rgba(90,220,235,${0.16 * Math.sin(back * Math.PI)})`; ctx.fillRect(0, 0, w, h); label(ctx, '◀◀', cx, h * 0.42, 60, 'rgba(255,255,255,0.85)'); } else board(ctx, world, anim < 1 && hist.length > 1 && !bumpOnly() ? hist[hist.length - 2]! : world, anim);
        zones.button(ctx, { x: cx - half, y: 14, w: 52, h: 46, label: '☰' }, ACCENT, SHADE, () => { phase = 'map'; page = Math.floor((level - 1) / 20); });
        label(ctx, t('level', { n: level }), cx, 28, 24, '#FFF3D6'); text(ctx, t('run', { n: runs.length + 1, max: max() }), cx, 54, 16, '#9ED9DE', 'center', 800); text(ctx, t('steps', { n: cur.length }), cx + half, 27, 18, cur.length > data().par ? '#FFB199' : '#FFE9B0', 'right', 900); text(ctx, t('par', { n: data().par }), cx + half, 51, 13, '#9ED9DE', 'right', 700);
        const tip = noteT > 0 ? note : lesson() ? t(lesson()) : ''; if (tip) { ctx.fillStyle = 'rgba(8,24,30,0.6)'; roundRect(ctx, cx - half, 72, half * 2, 52, 14); ctx.fill(); ctx.font = '700 15.5px system-ui'; if (ctx.measureText(tip).width > half * 2 - 24) paragraph(ctx, tip, cx, 88, half * 2 - 20, fit(ctx, tip, (half * 2 - 30) * 1.85, 15.5), '#FFF3D6', 700); else text(ctx, tip, cx, 98, 15.5, '#FFF3D6', 'center', 700); }
        timeline(ctx, cx, half, h - 200); const by = h - 124, bw = (half * 2 - 24) / 4;
        zones.button(ctx, { x: cx - half, y: by, w: bw, h: 44, label: `↶` }, '#4E7F8A', '#264B55', undo, cur.length + runs.length > 0); zones.button(ctx, { x: cx - half + bw + 8, y: by, w: bw, h: 44, label: t('wait') }, '#4E7F8A', '#264B55', () => move('W')); zones.button(ctx, { x: cx - half + (bw + 8) * 2, y: by, w: bw, h: 44, label: t('reset') }, '#4E7F8A', '#264B55', () => { reset(); noteT = 0; }); zones.button(ctx, { x: cx - half + (bw + 8) * 3, y: by, w: bw, h: 44, label: t('hint') }, hint ? '#E2477E' : '#4E7F8A', hint ? '#8E1F4A' : '#264B55', askHint);
        const left = data().echoes - runs.length, nudge = hint && runs.length < data().plan.length - 1 && cur.join('') === data().plan[runs.length]; if (nudge) { ctx.strokeStyle = `rgba(255,240,190,${0.6 + Math.sin(clock * 8) * 0.4})`; ctx.lineWidth = 6; roundRect(ctx, cx - half - 3, h - 71, half * 2 + 6, 64, 20); ctx.stroke(); }
        zones.button(ctx, { x: cx - half, y: h - 68, w: half * 2, h: 52, label: data().echoes ? `◀◀ ${t('rewind')}  ×${left}` : `◀◀ ${t('rewind')}` }, '#1E9FB0', '#0E5C68', rewind, left > 0 && cur.length > 0);
        sparks.draw(ctx);
        if (phase === 'end' && since > 0.5) { zones.clear(); const par = data().par; endCard(ctx, w, h, zones, { title: t(stars === 3 ? 'perfect' : 'win'), stars, lines: [t('took', { n: cur.length, par }), ...(stars < 3 ? [t(hinted ? 'hintCap' : 'beat', { par })] : [])], since: since - 0.5, main: t(level < LEVELS.length ? 'next' : 'retry'), other: stars < 3 ? t('retry') : t('map'), accent: ACCENT, shade: SHADE, go: () => start(level < LEVELS.length ? level + 1 : level), back: () => { if (stars < 3) start(level); else { phase = 'map'; page = Math.floor((level - 1) / 20); } } }); }
      },
    };
    function bumpOnly(): boolean { return bumped[bumped.length - 1] === true && anim < 1; }
  },
});
