import { Game, createI18n, roundRect, text, type Scene } from '@magic-games/game-engine';
import { fit, label } from '../../lib/ui';
import { Progress, Sparks, Zones, endCard, levelMap, star } from '../../lib/levels';
import { COLORS, LOOKS, backdrop, beam, car, joint, land, lane, strain, toolIcon, type View } from './art';
import { LOW, ROAD, ROPE, TOP, WATER, anchorsOf, canStand, cost, isAnchor, length, mirror, price, refuse, same, starsFor, start, step, type Beam, type Mat, type Sim } from './logic';
import { LEVELS } from './levels';
import { WORDS } from './words';

const t = createI18n(WORDS), INK = '#2B2233', ACCENT = '#E8743B', SHADE = '#9C3F16', NAMES = ['road', 'wood', 'rope', 'steel'] as const;
type Ctx = CanvasRenderingContext2D;
type Tool = Mat | 'erase' | 'move';
interface Pt { x: number; y: number }
interface Draft { from: Pt; to: Pt; ok: string; px: number; py: number; moved: boolean; touch: boolean }
const keyOf = (b: Beam) => (b[0] < b[2] || (b[0] === b[2] && b[1] <= b[3]) ? `${b[0]},${b[1]},${b[2]},${b[3]},${b[4]}` : `${b[2]},${b[3]},${b[0]},${b[1]},${b[4]}`);

new Game({
  id: 'creekspan', title: 'Creekspan', width: 560, height: 860, fluid: true,
  createScene(game): Scene {
    const zones = new Zones(), sparks = new Sparks(), snd = game.sound, progress = new Progress(game, LEVELS.length), saved = game.getData<Record<string, Beam[]>>('bridges') ?? {};
    let phase: 'map' | 'build' | 'test' = 'map', level = 1, lv = LEVELS[0]!, page = Math.min(1, Math.floor((progress.open - 1) / 20)), beams: Beam[] = [], past: Beam[][] = [], future: Beam[][] = [], tool: Tool = ROAD, twin = false, draft: Draft | null = null, wiping = false, ghost = false, clock = 0, since = 0, note = '', noteT = 0, sim: Sim | null = null, pace = 1, acc = 0, over = 0, stars = 0, peaks = new Map<string, number>(), first = '', creak = 0, hover: Pt | null = null, tested = false;
    let cam = { z: 1, x: 0, y: 0 }; const fingers = new Map<number, Pt>(); let pinch: { d: number; cx: number; cy: number; z: number; x: number; y: number } | null = null, pinched = false;
    let debris: { x: number; y: number; a: number; n: number; vx: number; vy: number; w: number; m: Mat; t: number }[] = [];
    const say = (m: string, sec = 2.6) => { note = m; noteT = sec; }, look = () => LOOKS[Math.floor((level - 1) / 10)]!;
    const open = (n: number) => { level = n; lv = LEVELS[n - 1]!; beams = (saved[n] ?? []).slice(); past = []; future = []; peaks = new Map(); first = ''; phase = 'build'; since = 0; tool = ROAD; twin = false; draft = null; ghost = false; sim = null; tested = false; cam = { z: 1, x: 0, y: 0 }; noteT = 0; debris = []; game.sdk.gameStart(); snd.chord([392, 494, 587], 110); };
    const keep = () => { saved[level] = beams; game.setData('bridges', saved); };
    const edit = (n: Beam[]) => { past.push(beams); if (past.length > 200) past.shift(); future = []; beams = n; keep(); };
    const undo = () => { const p = past.pop(); if (p) { future.push(beams); beams = p; keep(); snd.tone(330, 50, 'sine', 0.08); } }, redo = () => { const p = future.pop(); if (p) { past.push(beams); beams = p; keep(); snd.tone(440, 50, 'sine', 0.08); } };
    const canTwin = () => lv.rise === 0;

    // ---- where things are on the screen
    const top = 74, low = 172, view = (): View => { const w = game.width, h = game.height, x0 = -1.5, x1 = lv.span + 1.5, ys = [0, -lv.rise, ...lv.anchors.map((a) => a[1])], y0 = Math.min(-3.6, Math.min(...ys) - 0.9), y1 = WATER + 0.9, k = Math.min(w / (x1 - x0), (h - top - low) / (y1 - y0), 84), z = phase === 'test' ? 1 : cam.z; return { k: k * z, ox: w / 2 + (phase === 'test' ? 0 : cam.x) - ((x0 + x1) / 2) * k * z, oy: top + (h - top - low) / 2 + (phase === 'test' ? 0 : cam.y) - ((y0 + y1) / 2) * k * z }; };
    let v = view(); const wx = (x: number) => (x - v.ox) / v.k, wy = (y: number) => (y - v.oy) / v.k, X = (x: number) => v.ox + x * v.k, Y = (y: number) => v.oy + y * v.k;
    const joints = (): Pt[] => { const m = new Map<string, Pt>(); for (const a of anchorsOf(lv)) m.set(`${a[0]},${a[1]}`, { x: a[0], y: a[1] }); for (const b of beams) { m.set(`${b[0]},${b[1]}`, { x: b[0], y: b[1] }); m.set(`${b[2]},${b[3]}`, { x: b[2], y: b[3] }); } return [...m.values()]; };
    const jointAt = (x: number, y: number): Pt | null => { let best: Pt | null = null, m = Math.max(0.55, 26 / v.k); for (const j of joints()) { const d = Math.hypot(j.x - wx(x), j.y - wy(y)); if (d < m) { m = d; best = j; } } return best; };
    const beamAt = (x: number, y: number): number => { let best = -1, m = Math.max(0.22, 15 / v.k); beams.forEach((b, i) => { const dx = b[2] - b[0], dy = b[3] - b[1], f = Math.max(0.08, Math.min(0.92, ((wx(x) - b[0]) * dx + (wy(y) - b[1]) * dy) / (dx * dx + dy * dy))), d = Math.hypot(b[0] + dx * f - wx(x), b[1] + dy * f - wy(y)); if (d < m) { m = d; best = i; } }); return best; };

    // ---- building
    /** The free spot closest to the pointer that a beam from here can really reach. */
    const aim = (d: Draft) => {
      const x = wx(d.px), y = wy(d.py); let best: Pt | null = null, m = 1e9; const near: Pt = { x: Math.round(x), y: Math.round(y) };
      if (tool === 'move') { const n = shift(d.from, near); d.to = near; d.ok = n ? '' : 'bank'; return; }
      const spots: Pt[] = []; for (let i = 0; i <= lv.span; i++) for (let j = Math.min(TOP, TOP - lv.rise); j <= LOW; j++) spots.push({ x: i, y: j }); for (const a of lv.anchors) spots.push({ x: a[0], y: a[1] });
      for (const s of spots) { const q = Math.hypot(s.x - x, s.y - y); if (q < m && !refuse(lv, [d.from.x, d.from.y, s.x, s.y, tool as Mat])) { m = q; best = s; } }
      const back = Math.hypot(d.from.x - x, d.from.y - y); if (!best || back < 0.45) { d.to = d.from; d.ok = 'none'; return; }
      d.to = best; d.ok = m < 1.3 ? '' : refuse(lv, [d.from.x, d.from.y, near.x, near.y, tool as Mat]) || 'bank'; if (m >= 1.3 && d.ok === 'long') d.ok = '';
    };
    const put = (list: Beam[], b: Beam): Beam[] => (refuse(lv, b) ? list : [...list.filter((q) => !same(q, b)), b]);
    const add = (a: Pt, c: Pt) => { const b: Beam = [a.x, a.y, c.x, c.y, tool as Mat]; let n = put(beams, b); if (twin && canTwin()) n = put(n, mirror(lv, b)); if (beams.some((q) => same(q, b) && q[4] === b[4]) && n.length === beams.length) return; edit(n); snd.tone([260, 330, 520, 200][b[4]]!, 70, b[4] === 3 ? 'square' : 'triangle', b[4] === 3 ? 0.06 : 0.16, [180, 240, 700, 160][b[4]]); };
    const wipe = (i: number) => { const b = beams[i]!; let n = beams.filter((_, j) => j !== i); if (twin && canTwin()) n = n.filter((q) => !same(q, mirror(lv, b))); edit(n); sparks.burst(X((b[0] + b[2]) / 2), Y((b[1] + b[3]) / 2), COLORS[b[4]], 5, 110); snd.tone(240, 60, 'triangle', 0.12, 130); };
    /** All beams of a joint follow it to its new place, or null when one of them cannot. */
    const shift = (a: Pt, c: Pt): Beam[] | null => { if ((a.x === c.x && a.y === c.y) || !canStand(lv, c.x, c.y)) return null; const go = (list: Beam[], p: Pt, q: Pt): Beam[] | null => { const n = list.map((b) => [b[0] === p.x && b[1] === p.y ? q.x : b[0], b[0] === p.x && b[1] === p.y ? q.y : b[1], b[2] === p.x && b[3] === p.y ? q.x : b[2], b[2] === p.x && b[3] === p.y ? q.y : b[3], b[4]] as Beam); return n.some((b, i) => (b[0] === b[2] && b[1] === b[3]) || refuse(lv, b) || n.some((o, j) => j < i && same(o, b))) ? null : n; }; let n = go(beams, a, c); if (n && twin && canTwin()) { const p = { x: lv.span - a.x, y: a.y }, q = { x: lv.span - c.x, y: c.y }; if (p.x !== a.x && !isAnchor(lv, p.x, p.y)) n = go(n, p, q); } return n; };
    const press = (x: number, y: number, touch: boolean) => {
      if (tool === 'erase') { wiping = true; const i = beamAt(x, y); if (i >= 0) wipe(i); return; } const j = jointAt(x, y); if (!j) { if (tool !== 'move' && beamAt(x, y) < 0) say(t('noJoint')); return; } if (tool === 'move' && isAnchor(lv, j.x, j.y)) return; draft = { from: j, to: j, ok: 'none', px: x, py: y, moved: false, touch }; snd.tone(600, 30, 'sine', 0.05);
    };
    const drag = (x: number, y: number) => {
      if (tool === 'erase') { if (wiping) { const i = beamAt(x, y); if (i >= 0) wipe(i); } return; } if (!draft) return; draft.px = x; draft.py = y; const was = `${draft.to.x},${draft.to.y}`; aim(draft); if (`${draft.to.x},${draft.to.y}` !== was) { draft.moved = true; snd.tone(780, 22, 'sine', 0.04); }
      // One long stroke lays several stretches of road.
      if (tool === ROAD && draft.ok === '') { const d = Math.hypot(wx(x) - draft.from.x, wy(y) - draft.from.y), q = Math.hypot(draft.to.x - draft.from.x, draft.to.y - draft.from.y); if (d > q + 0.75 && q >= 1) { add(draft.from, draft.to); draft.from = draft.to; aim(draft); } }
    };
    const drop = () => { wiping = false; const d = draft; draft = null; if (!d) return; if (tool === 'move') { const n = d.ok === '' ? shift(d.from, d.to) : null; if (n) { edit(n); snd.tone(420, 70, 'triangle', 0.14, 300); } return; } if (d.ok === '' && (d.to.x !== d.from.x || d.to.y !== d.from.y)) add(d.from, d.to); else if (d.ok !== 'none') { say(t(d.ok)); snd.tone(170, 90, 'square', 0.05); } };

    // ---- testing
    const run = () => { if (phase !== 'build') return; if (!beams.some((b) => b[4] === ROAD)) { say(t('empty')); return; } draft = null; ghost = false; sim = start(lv, beams); phase = 'test'; since = 0; over = 0; acc = 0; debris = []; first = ''; stars = 0; tested = true; snd.chord([330, 440], 90); };
    const back = () => { phase = 'build'; sim = null; since = 0; debris = []; };
    const learn = () => { if (!sim) return; peaks = new Map(); beams.forEach((b, i) => peaks.set(keyOf(b), Math.min(1, sim!.links[i]!.peak))); };
    const settle = () => {
      if (!sim) return; learn(); over = 0.001; const c = cost(beams); if (sim.state === 'lost') { snd.tone(220, 600, 'sawtooth', 0.09, 70); return; } stars = starsFor(lv, c); if (!stars) { snd.chord([392, 370], 160); return; }
      progress.finish(level, stars, Math.max(100, Math.round((1000 * lv.gold) / c))); game.sdk.submitScore(progress.total); if (level === LEVELS.length) game.sdk.gameOver(progress.total); snd.chord([523, 659, 784, 1047], 150); for (let i = 0; i < 5; i++) sparks.burst(game.width * (0.2 + i * 0.15), game.height * 0.3, ['#FF5D4E', '#FFC83D', '#4FC3F7', '#7BD66F'][i % 4]!, 12, 260);
    };

    // ---- drawing
    const bridge = (ctx: Ctx) => {
      for (const b of beams) { const p = peaks.get(keyOf(b)); beam(ctx, b[4], X(b[0]), Y(b[1]), X(b[2]), Y(b[3]), v.k, p === undefined ? {} : { tint: strain(p) }); }
      if (first) { const b = beams.find((q) => keyOf(q) === first); if (b) { const x = X((b[0] + b[2]) / 2), y = Y((b[1] + b[3]) / 2), r = v.k * (0.42 + Math.sin(clock * 5) * 0.06); ctx.strokeStyle = '#FF2F3F'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.stroke(); label(ctx, t('broke'), x, y - r - 13, 15, '#FFD9D9'); } }
      if (ghost) for (const b of lv.sample) beam(ctx, b[4], X(b[0]), Y(b[1]), X(b[2]), Y(b[3]), v.k, { alpha: 0.4 + Math.sin(clock * 4) * 0.12 });
    };
    const scene = (ctx: Ctx, w: number, h: number) => {
      backdrop(ctx, w, h, look(), clock); land(ctx, w, h, v, lv, look(), clock); for (const z of lv.zones) lane(ctx, v, z, clock, !!draft && draft.ok === 'lane');
      if (phase === 'build') {
        const a = draft ? 0.6 : 0.3; ctx.fillStyle = look().night ? '#fff' : '#2B2233'; ctx.globalAlpha = a; for (let i = 0; i <= lv.span; i++) for (let j = Math.min(TOP, TOP - lv.rise); j <= LOW; j++) if (canStand(lv, i, j)) { ctx.beginPath(); ctx.arc(X(i), Y(j), Math.max(1.5, v.k * 0.045), 0, 7); ctx.fill(); } ctx.globalAlpha = 1;
        if (draft && tool !== 'move' && tool !== 'erase') { ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 2; ctx.setLineDash([6, 7]); ctx.beginPath(); ctx.arc(X(draft.from.x), Y(draft.from.y), [2.3, 2.9, 8.1, 4.3][tool]! * v.k, 0, 7); ctx.stroke(); ctx.setLineDash([]); }
        bridge(ctx);
        if (draft && (draft.to.x !== draft.from.x || draft.to.y !== draft.from.y)) { if (tool === 'move') { const n = draft.ok === '' ? shift(draft.from, draft.to) : null; if (n) for (const b of n) if ((b[0] === draft.to.x && b[1] === draft.to.y) || (b[2] === draft.to.x && b[3] === draft.to.y)) beam(ctx, b[4], X(b[0]), Y(b[1]), X(b[2]), Y(b[3]), v.k, { alpha: 0.65 }); joint(ctx, X(draft.to.x), Y(draft.to.y), v.k, false, !!n); } else { const m = tool as Mat, b: Beam = [draft.from.x, draft.from.y, draft.to.x, draft.to.y, m]; if (draft.ok === '') { beam(ctx, m, X(b[0]), Y(b[1]), X(b[2]), Y(b[3]), v.k, { alpha: 0.85 }); if (twin && canTwin()) { const q = mirror(lv, b); beam(ctx, m, X(q[0]), Y(q[1]), X(q[2]), Y(q[3]), v.k, { alpha: 0.5 }); } joint(ctx, X(b[2]), Y(b[3]), v.k, isAnchor(lv, b[2], b[3]), true); label(ctx, `+${price(b)}`, X((b[0] + b[2]) / 2), Y((b[1] + b[3]) / 2) - 22, 17, '#FFF3B8'); } } }
        for (const j of joints()) joint(ctx, X(j.x), Y(j.y), v.k, isAnchor(lv, j.x, j.y), (!!hover && hover.x === j.x && hover.y === j.y) || (!!draft && draft.from.x === j.x && draft.from.y === j.y)); return;
      }
      const s = sim!; for (const q of s.links) if (!q.broken) { const a = s.nodes[q.a]!, b = s.nodes[q.b]!, n = Math.hypot(a.x - b.x, a.y - b.y); beam(ctx, q.mat, X(a.x), Y(a.y), X(b.x), Y(b.y), v.k, { tint: strain(Math.abs(q.load) / q.strong), slack: q.mat === ROPE && n < q.rest ? Math.sqrt(q.rest * (q.rest - n)) * 0.9 : 0 }); }
      for (const d of debris) { const c = Math.cos(d.a) * d.n / 2, e = Math.sin(d.a) * d.n / 2; beam(ctx, d.m, X(d.x - c), Y(d.y - e), X(d.x + c), Y(d.y + e), v.k, { alpha: Math.max(0, 1 - d.t / 2.2) }); }
      const held = new Set<number>(); for (const q of s.links) if (!q.broken) { held.add(q.a); held.add(q.b); } s.nodes.forEach((p, i) => { if (held.has(i) || p.fixed) joint(ctx, X(p.x), Y(p.y), v.k, p.fixed); }); s.cars.forEach((c) => car(ctx, c.kind, c.wheels.map((i) => { const q = s.wheels[i]!; return { x: X(q.x), y: Y(q.y), turn: q.turn }; }), v.k, clock, c.home));
      // Water closes over whatever fell in.
      ctx.fillStyle = look().water; ctx.globalAlpha = 0.6; ctx.fillRect(X(0.25), Y(WATER) + 3, X(lv.span - 0.25) - X(0.25), h); ctx.globalAlpha = 1;
    };
    /** A magnifying glass above the finger. */
    const lens = (ctx: Ctx, w: number, h: number) => { if (!draft?.touch || !draft.moved || v.k > 46) return; const r = 74, cx = Math.max(r + 8, Math.min(w - r - 8, draft.px)), cy = draft.py > top + 210 ? draft.py - 130 : draft.py + 140, z = 1.9; ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.clip(); ctx.translate(cx, cy); ctx.scale(z, z); ctx.translate(-draft.px, -draft.py); scene(ctx, w, h); ctx.restore(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.stroke(); };
    const bar = (ctx: Ctx, w: number) => {
      const half = Math.min(272, w / 2 - 8), cx = w / 2, c = cost(beams); ctx.fillStyle = 'rgba(255,251,240,0.92)'; roundRect(ctx, cx - half, 8, half * 2, 60, 18); ctx.fill(); zones.button(ctx, { x: cx - half + 7, y: 14, w: 46, h: 42, label: '☰' }, ACCENT, SHADE, () => { phase = 'map'; page = Math.floor((level - 1) / 20); sim = null; });
      text(ctx, t('level', { n: level }), cx - half + 64, 28, 17, INK, 'left', 900); const over2 = c > lv.budget, s = over2 ? t('over', { n: c - lv.budget }) : t('left', { n: lv.budget }); text(ctx, s, cx + half - 14, 28, fit(ctx, s, 190, 15), over2 ? '#D3323C' : '#7B6A72', 'right', 800); text(ctx, `${c}`, cx - half + 152, 28, 20, over2 ? '#D3323C' : INK, 'left', 900);
      const x0 = cx - half + 64, bw = half * 2 - 80, max = lv.budget * 1.12, at = (n: number) => x0 + bw * Math.min(1, n / max); ctx.fillStyle = '#E4D9CC'; roundRect(ctx, x0, 46, bw, 10, 5); ctx.fill(); ctx.fillStyle = c <= lv.gold ? '#22B573' : c <= lv.silver ? '#8CC63F' : over2 ? '#E2323C' : '#F2A02E'; roundRect(ctx, x0, 46, Math.max(10, at(c) - x0), 10, 5); ctx.fill(); [lv.gold, lv.silver, lv.budget].forEach((n, i) => star(ctx, at(n), 51, 8.5, c <= n || i === 3));
    };
    const tools = (ctx: Ctx, w: number, h: number) => {
      const half = Math.min(272, w / 2 - 8), cx = w / 2, y = h - 164; ctx.fillStyle = 'rgba(255,251,240,0.93)'; roundRect(ctx, cx - half, y, half * 2, 156, 22); ctx.fill(); zones.add({ x: cx - half, y, w: half * 2, h: 156 }, () => undefined);
      const list: Tool[] = [...([0, 1, 2, 3].slice(0, lv.mats) as Mat[]), 'move', 'erase'], z = (half * 2 - 12) / list.length;
      list.forEach((q, i) => { const x = cx - half + 6 + i * z, on = tool === q, b = { x: x + 3, y: y + 8, w: z - 6, h: 62 }; ctx.fillStyle = on ? '#FFD774' : '#EFE5D6'; roundRect(ctx, b.x, b.y, b.w, b.h, 14); ctx.fill(); if (on) { ctx.strokeStyle = '#D98A0B'; ctx.lineWidth = 3; ctx.stroke(); } const mx = b.x + b.w / 2; if (typeof q === 'number') beam(ctx, q, mx - 17, y + 34, mx + 17, y + 20, 44); else toolIcon(ctx, q, mx, y + 27, 13, q === 'erase' ? '#D3323C' : INK); const nm = t(typeof q === 'number' ? NAMES[q]! : q); text(ctx, nm, mx, y + 57, fit(ctx, nm, b.w - 8, 14), INK, 'center', 800); zones.add(b, () => { tool = q; draft = null; snd.tone(520, 40, 'sine', 0.07); }); });
      const small: ['undo' | 'redo' | 'mirror' | 'sample', () => void, boolean][] = [['undo', undo, past.length > 0], ['redo', redo, future.length > 0], ['mirror', () => { if (canTwin()) twin = !twin; else say(t('noMirror')); }, canTwin()], ['sample', () => { ghost = !ghost; }, true]];
      small.forEach(([q, f, ok], i) => { const x = cx - half + 9 + i * 69, on = (q === 'mirror' && twin) || (q === 'sample' && ghost); ctx.globalAlpha = ok ? 1 : 0.35; ctx.fillStyle = on ? '#FFD774' : '#EFE5D6'; roundRect(ctx, x, y + 80, 64, 66, 14); ctx.fill(); toolIcon(ctx, q, x + 32, y + 101, 13, INK); text(ctx, t(q), x + 32, y + 132, fit(ctx, t(q), 60, 15), INK, 'center', 800); ctx.globalAlpha = 1; zones.add({ x, y: y + 80, w: 64, h: 66 }, f); });
      zones.button(ctx, { x: cx - half + 290, y: y + 82, w: half * 2 - 300, h: 58, label: t('go') }, '#22B573', '#12784A', run, beams.length > 0);
    };
    const lesson = () => { if (level === 1) return tested ? '' : beams.length && cost(beams) >= 90 ? t('l1b') : t('l1'); if (level === 3) return tested ? '' : t('l3'); return (progress.stars[level - 1] ?? 0) > 0 ? '' : level === 2 ? t('l2') : level === 6 ? t('l6') : level === 8 ? t('l8') : level === 11 ? t('l11') : level === 21 ? t('l21') : ''; };
    const strip = (ctx: Ctx, m: string, y: number, w: number) => { const mw = Math.min(544, w - 16), words = fit(ctx, m, mw - 28, 17); if (words < 14) { const parts = m.split(' '), n = Math.ceil(parts.length / 2), a = parts.slice(0, n).join(' '), b = parts.slice(n).join(' '), z = Math.min(fit(ctx, a, mw - 28, 17), fit(ctx, b, mw - 28, 17)); ctx.fillStyle = 'rgba(43,34,51,0.88)'; roundRect(ctx, w / 2 - mw / 2, y, mw, 56, 14); ctx.fill(); text(ctx, a, w / 2, y + 18, z, '#fff', 'center', 800); text(ctx, b, w / 2, y + 39, z, '#fff', 'center', 800); } else { ctx.fillStyle = 'rgba(43,34,51,0.88)'; roundRect(ctx, w / 2 - mw / 2, y, mw, 38, 14); ctx.fill(); text(ctx, m, w / 2, y + 20, words, '#fff', 'center', 800); } };
    if (new URLSearchParams(location.search).has('probe')) (window as unknown as { __probe: unknown }).__probe = { open, levels: LEVELS, beams: () => beams, set: (l: Beam[]) => edit(l), run, back, phase: () => phase, sim: () => sim, over: () => over, stars: () => stars, at: (x: number, y: number) => { v = view(); return { x: X(x), y: Y(y) }; }, size: () => ({ w: game.width, h: game.height }), cost: () => cost(beams), pace: (n: number) => { pace = n; } };

    return {
      onPointer(p) {
        v = view(); const id = p.pointerId ?? 0; if (p.kind === 'down') { fingers.set(id, { x: p.x, y: p.y }); if (fingers.size === 2 && phase === 'build') { const [a, b] = [...fingers.values()] as [Pt, Pt]; draft = null; wiping = false; pinched = true; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2, ...cam }; return; } pinched = false; if (zones.press(p.x, p.y)) return; if (phase === 'build') press(p.x, p.y, p.pointerType === 'touch'); return; }
        if (p.kind === 'move') { if (fingers.has(id)) fingers.set(id, { x: p.x, y: p.y }); if (phase !== 'build') return; if (pinch && fingers.size === 2) { const [a, b] = [...fingers.values()] as [Pt, Pt], z = Math.max(1, Math.min(3, (pinch.z * Math.hypot(a.x - b.x, a.y - b.y)) / pinch.d)), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, ax = game.width / 2, ay = top + (game.height - top - low) / 2, f = z / pinch.z, room = (z - 1) * game.width * 0.5, tall = (z - 1) * game.height * 0.4 + 1; cam = { z, x: Math.max(-room, Math.min(room, mx - ax - (pinch.cx - ax - pinch.x) * f)), y: Math.max(-tall, Math.min(tall, my - ay - (pinch.cy - ay - pinch.y) * f)) }; return; } if (pinched) return; drag(p.x, p.y); hover = draft || p.pointerType === 'touch' ? null : jointAt(p.x, p.y); return; }
        if (p.kind === 'release') { fingers.delete(id); if (fingers.size < 2) pinch = null; if (phase === 'build' && !pinched) drop(); if (!fingers.size) pinched = false; }
      },
      onAction() { if (phase === 'map') open(progress.open); else if (phase === 'build') run(); else if (over > 0.8 && stars && level < LEVELS.length) open(level + 1); else back(); },
      onKey(c) { if (phase !== 'build') return; const n = '1234'.indexOf(c.slice(5)); if (c.startsWith('Digit') && n >= 0 && n < lv.mats) tool = n as Mat; else if (c === 'KeyE' || c === 'Delete') tool = 'erase'; else if (c === 'KeyV') tool = 'move'; else if (c === 'KeyZ') undo(); else if (c === 'KeyY') redo(); else if (c === 'KeyM') { if (canTwin()) twin = !twin; else say(t('noMirror')); } },
      update(dt) {
        clock += dt; since += dt; noteT -= dt; sparks.update(dt); for (const d of debris) { d.t += dt * pace; d.vy += 10 * dt * pace; d.x += d.vx * dt * pace; d.y += d.vy * dt * pace; d.a += d.w * dt * pace; } debris = debris.filter((d) => d.t < 2.2); if (phase !== 'test' || !sim) return; v = view(); if (over) over += dt;
        acc = Math.min(0.12 * pace, acc + dt * pace); while (acc >= 1 / 60) { acc -= 1 / 60; if (sim.state === 'won') { acc = 0; break; } step(sim);
          for (const n of sim.news) { if (n.what === 'snap') { const q = sim.links[n.at]!, a = sim.nodes[q.a]!, b = sim.nodes[q.b]!, ang = Math.atan2(b.y - a.y, b.x - a.x), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2; if (!first && !over) first = keyOf(beams[n.at]!); for (const s of [-1, 1]) debris.push({ x: mx + (Math.cos(ang) * q.rest * s) / 4, y: my + (Math.sin(ang) * q.rest * s) / 4, a: ang, n: q.rest / 2 - 0.1, vx: s * 0.6, vy: -1, w: s * 2.4, m: q.mat, t: 0 }); if (debris.length > 60) debris.splice(0, 10); sparks.burst(X(mx), Y(my), '#FFE2A8', 7, 160); snd.noise(130, 0.22, q.mat === 3 ? 2400 : 900); snd.tone(q.mat === ROPE ? 520 : 170, 90, 'square', 0.07, 80); } else if (n.what === 'splash') { const w = sim.wheels[sim.cars[n.at]!.wheels[0]!]!; sparks.burst(X(w.x), Y(WATER), '#E8F8FF', 20, 260); snd.noise(420, 0.2, 500); } else { snd.chord([660, 880], 90); const w = sim.wheels[sim.cars[n.at]!.wheels[0]!]!; sparks.burst(X(w.x), Y(w.y - 1), '#FFD34D', 8, 140); } } sim.news = []; if (sim.state !== 'run' && !over) settle(); }
        creak -= dt; if (creak < 0 && !over) { const m = Math.max(0, ...sim.links.map((q) => (q.broken ? 0 : Math.abs(q.load) / q.strong))); if (m > 0.8) { snd.tone(90 + Math.random() * 40, 130, 'sawtooth', 0.035, 70); creak = 0.35; } }
      },
      render(ctx) {
        const w = game.width, h = game.height; zones.clear(); if (phase === 'map') { const l = LOOKS[page]!; backdrop(ctx, w, h, l, clock); ctx.fillStyle = 'rgba(20,16,50,0.18)'; ctx.fillRect(0, 0, w, h); levelMap(ctx, w, h, zones, progress, page, clock, { title: t('title'), accent: ACCENT, shade: '#5A2A14', path: '#F3E2BE', play: t('play') }, open, (n) => { page = n; }); return; }
        v = view(); scene(ctx, w, h); if (phase === 'build') lens(ctx, w, h); sparks.draw(ctx); bar(ctx, w);
        if (phase === 'build') { tools(ctx, w, h); const m = noteT > 0 ? note : ghost ? '' : lesson(); if (m) strip(ctx, m, 76, w); if (ghost) { strip(ctx, t('sampleB'), 76, w); zones.button(ctx, { x: w / 2 - 154, y: 142, w: 148, h: 42, label: t('use') }, '#22B573', '#12784A', () => { edit(lv.sample.slice()); peaks = new Map(); first = ''; ghost = false; }); zones.button(ctx, { x: w / 2 + 6, y: 142, w: 148, h: 42, label: t('close') }, '#7C8BA8', '#53607C', () => { ghost = false; }); } return; }
        const s = sim!, failed = s.state === 'lost', half = Math.min(272, w / 2 - 8); if (over > 0.7 && !failed && stars) { const c = cost(beams), l = stars === 3 ? t('gold') : t('nextStar', { n: stars === 2 ? lv.gold : lv.silver }), last = level === LEVELS.length; zones.clear(); endCard(ctx, w, h, zones, { title: last ? t('last') : t('won'), stars, lines: [t('saved', { n: c }), l, t('strongest', { n: Math.round(Math.max(...s.links.map((q) => q.peak)) * 100) })], since: over - 0.7, main: last ? t('map') : t('next'), other: t('again'), accent: '#22B573', shade: '#12784A', go: () => { if (last) { phase = 'map'; sim = null; } else open(level + 1); }, back }); return; }
        if (over && (failed || !stars)) { const title = failed ? t(first ? 'lost' : 'stuck') : t('wonOver'), sub = failed ? (first ? t('lostB') : '') : t('wonOverB', { n: cost(beams) - lv.budget }), y = 84; ctx.fillStyle = 'rgba(43,34,51,0.9)'; roundRect(ctx, w / 2 - half, y, half * 2, 74, 18); ctx.fill(); text(ctx, title, w / 2, y + 26, fit(ctx, title, half * 2 - 30, 24), failed ? '#FFB4A8' : '#FFE08A', 'center', 900); text(ctx, sub, w / 2, y + 54, fit(ctx, sub, half * 2 - 30, 16), '#fff', 'center', 700); }
        ctx.fillStyle = 'rgba(255,251,240,0.93)'; roundRect(ctx, w / 2 - half, h - 92, half * 2, 84, 22); ctx.fill(); zones.button(ctx, { x: w / 2 - half + 12, y: h - 80, w: half * 2 - 118, h: 54, label: t('stop') }, over ? '#22B573' : ACCENT, over ? '#12784A' : SHADE, back); zones.button(ctx, { x: w / 2 + half - 94, y: h - 80, w: 82, h: 54, label: `${pace}×` }, '#4B8CA3', '#265667', () => { pace = pace === 1 ? 2 : pace === 2 ? 4 : 1; });
      },
    };
  },
});
