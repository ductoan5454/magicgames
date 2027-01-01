import { Game, createI18n, roundRect, text, type Scene } from '@magic-games/game-engine';
import { fit, label } from '../../lib/ui';
import { Sparks, Zones } from '../../lib/levels';
import { ROUTE, bank, boat, dock, gift, mark, river } from './art';
import { H, MAPS, PATIENCE, W, WEEK, addBoat, addRoute, build, choose, dockOf, dropRoute, freeColor, newGame, room, seats, setStops, takeBoat, tide, update, type Dock, type Gift, type Route, type State } from './logic';
import { WORDS } from './words';

const t = createI18n(WORDS), INK = '#17394A', ACCENT = '#E8743B', SHADE = '#9C3F16';
type Ctx = CanvasRenderingContext2D;
/** A route being drawn. For 'grow' the moving end is always the last stop. */
interface Draft { how: 'new' | 'grow' | 'bend'; route: Route | null; stops: number[]; flip: boolean; loop: boolean; at: number; x: number; y: number }

new Game({
  id: 'delta-lines', title: 'Delta Lines', width: 560, height: 860, fluid: true,
  singleTouch: true,
  createScene(game): Scene {
    const zones = new Zones(), sparks = new Sparks(), snd = game.sound;
    let phase: 'menu' | 'play' | 'end' = 'menu', map = 0, s: State = newGame(0, 7), daily = false, clock = 0, since = 0, pace = 1, still = false, draft: Draft | null = null, picked: Route | null = null, note = '', noteT = 0, warned = 0, bg: HTMLCanvasElement | null = null, bgKey = '', opened = false, acc = 0;
    const bests = () => game.getData<number[]>('bests') ?? []; const isOpen = (m: number) => m === 0 || (bests()[m - 1] ?? 0) >= MAPS[m - 1]!.goal; map = isOpen(2) ? 2 : isOpen(1) ? 1 : 0;
    const today = () => { const d = new Date(); return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(); }, dayBest = () => { const d = game.getData<{ day: number; score: number }>('daily'); return d?.day === today() ? d.score : 0; };
    const say = (m: string, sec = 3) => { note = m; noteT = sec; };
    const begin = (m: number, isDaily = false, seed?: number) => { map = m; daily = isDaily; s = newGame(m, seed ?? (isDaily ? today() * 7 : (Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0)); phase = 'play'; since = 0; still = false; pace = 1; draft = null; picked = null; noteT = 0; warned = 0; opened = false; game.sdk.gameStart(); snd.chord([392, 494, 587], 130); };
    const finish = () => { phase = 'end'; since = 0; draft = null; picked = null; const b = bests(), was = isOpen(map + 1); if (daily) game.setData('daily', { day: today(), score: Math.max(dayBest(), s.score) }); else { b[map] = Math.max(b[map] ?? 0, s.score); for (let i = 0; i < 3; i++) b[i] ??= 0; game.setData('bests', b); } opened = map < 2 && !was && isOpen(map + 1); game.recordScore(s.score); game.sdk.submitScore(s.score); game.sdk.gameOver(s.score); snd.tone(300, 600, 'triangle', 0.15, 110); };

    // ---- map to screen: turned by a quarter on wide windows
    const view = () => { const w = game.width, h = game.height, top = 66, low = 96, aw = w - 12, ah = h - top - low, wide = aw / ah > 1.05, k = wide ? Math.min(aw / H, ah / W) : Math.min(aw / W, ah / H); return { wide, k, cx: w / 2, cy: top + ah / 2 }; };
    let v = view(); const P = (x: number, y: number) => (v.wide ? { x: v.cx + (y - H / 2) * v.k, y: v.cy - (x - W / 2) * v.k } : { x: v.cx + (x - W / 2) * v.k, y: v.cy + (y - H / 2) * v.k });
    const turn = (a: number) => (v.wide ? a - Math.PI / 2 : a), at = (d: Dock) => P(d.x, d.y);
    const dockAt = (x: number, y: number, r = 34) => { let best: Dock | null = null, m = r * v.k; for (const d of s.docks) { const p = at(d), q = Math.hypot(p.x - x, p.y - y); if (q < m) { m = q; best = d; } } return best; };
    /** Routes that share a stretch of water run side by side. */
    const segs = () => {
      const shared = new Map<string, number>(), used = new Map<string, number>(), list: { r: Route; i: number; a: { x: number; y: number }; b: { x: number; y: number } }[] = [], key = (a: number, b: number) => (a < b ? `${a}-${b}` : `${b}-${a}`), each = (f: (r: Route, i: number, a: number, b: number) => void) => { for (const r of s.routes) { const n = r.stops.length; for (let i = 0; i < (r.loop ? n : n - 1); i++) f(r, i, r.stops[i]!, r.stops[(i + 1) % n]!); } };
      each((_, __, a, b) => shared.set(key(a, b), (shared.get(key(a, b)) ?? 0) + 1));
      each((r, i, a, b) => { const c = key(a, b), n = shared.get(c)!, u = used.get(c) ?? 0; used.set(c, u + 1); const p = at(dockOf(s, a)), q = at(dockOf(s, b)), lo = a < b ? p : q, hi = a < b ? q : p, l = Math.hypot(hi.x - lo.x, hi.y - lo.y) || 1, o = (u - (n - 1) / 2) * 9 * v.k, ox = (-(hi.y - lo.y) / l) * o, oy = ((hi.x - lo.x) / l) * o; list.push({ r, i, a: { x: p.x + ox, y: p.y + oy }, b: { x: q.x + ox, y: q.y + oy } }); });
      return list;
    };
    /** The knob at each open end, a little beyond the last village. */
    const knobs = (r: Route) => { if (r.loop) return []; const n = r.stops.length, one = (e: number, p: number, first: boolean) => { const a = at(dockOf(s, e)), b = at(dockOf(s, p)), l = Math.hypot(a.x - b.x, a.y - b.y) || 1, others = s.routes.filter((q) => q !== r && s.routes.indexOf(q) < s.routes.indexOf(r) && !q.loop && (q.stops[0] === e || q.stops[q.stops.length - 1] === e)).length, turnBy = others * 0.75, ca = Math.cos(turnBy), sa = Math.sin(turnBy), ux = (a.x - b.x) / l, uy = (a.y - b.y) / l, q = 43 * v.k; return { r, first, ax: a.x, ay: a.y, x: a.x + (ux * ca - uy * sa) * q, y: a.y + (ux * sa + uy * ca) * q }; }; return [one(r.stops[0]!, r.stops[1]!, true), one(r.stops[n - 1]!, r.stops[n - 2]!, false)]; };

    // ---- drawing routes with the pointer
    const press = (x: number, y: number) => {
      if (phase !== 'play' || s.gifts) return; const d = dockAt(x, y, 30);
      if (s.piers && d && !d.big) { build(s, d); const p = at(d); sparks.burst(p.x, p.y, '#FFD34D', 12); snd.chord([523, 659, 880], 110); return; }
      let knob: ReturnType<typeof knobs>[number] | null = null, m = 21 * v.k; for (const r of s.routes) for (const q of knobs(r)) { const l = Math.hypot(q.x - x, q.y - y); if (l < m) { m = l; knob = q; } }
      if (knob) { draft = { how: 'grow', route: knob.r, stops: knob.first ? knob.r.stops.slice().reverse() : knob.r.stops.slice(), flip: knob.first, loop: false, at: 0, x, y }; picked = null; return; }
      if (d) { if (freeColor(s) !== undefined) { draft = { how: 'new', route: null, stops: [d.id], flip: false, loop: false, at: 0, x, y }; picked = null; snd.tone(520, 50, 'sine', 0.08); return; } const r = s.routes.find((q) => !q.loop && (q.stops[0] === d.id || q.stops[q.stops.length - 1] === d.id)); if (r) { const f = r.stops[0] === d.id; draft = { how: 'grow', route: r, stops: f ? r.stops.slice().reverse() : r.stops.slice(), flip: f, loop: false, at: 0, x, y }; } else { say(t('none')); snd.tone(170, 80, 'square', 0.05); } return; }
      let near: ReturnType<typeof segs>[number] | null = null; m = 17 * v.k; for (const g of segs()) { const lx = g.b.x - g.a.x, ly = g.b.y - g.a.y, f = Math.max(0, Math.min(1, ((x - g.a.x) * lx + (y - g.a.y) * ly) / (lx * lx + ly * ly || 1))), l = Math.hypot(g.a.x + lx * f - x, g.a.y + ly * f - y); if (l < m) { m = l; near = g; } }
      if (near) draft = { how: 'bend', route: near.r, stops: near.r.stops.slice(), flip: false, loop: near.r.loop, at: near.i, x, y }; picked = null;
    };
    const drag = (x: number, y: number) => {
      if (!draft) return; draft.x = x; draft.y = y; const d = dockAt(x, y, 27); if (!d) return; const l = draft.stops, last = l[l.length - 1]!;
      if (draft.how === 'bend') { const own = draft.route!.stops; if (!own.includes(d.id)) { const n = own.slice(); n.splice(draft.at + 1, 0, d.id); if (n.join() !== l.join()) snd.tone(700, 45, 'sine', 0.08); draft.stops = n; } return; }
      if (draft.loop) { if (d.id === l[l.length - 1]) return; if (d.id !== l[0]) draft.loop = false; else return; }
      if (d.id === last) return; if (d.id === l[l.length - 2]) { l.pop(); snd.tone(380, 45, 'sine', 0.07); return; } if (d.id === l[0] && l.length > 2) { draft.loop = true; snd.chord([660, 880], 70); return; } if (!l.includes(d.id)) { l.push(d.id); snd.tone(480 + l.length * 50, 50, 'sine', 0.09); }
    };
    const drop = () => {
      const d = draft; draft = null; if (!d) return;
      if (d.how === 'new') { if (d.stops.length < 2) return; const r = addRoute(s, d.stops[0]!, d.stops[1]!); if (!r) return; setStops(s, r, d.stops, d.loop); if (!r.boats.length) { const rich = s.routes.filter((q) => q.boats.length > 1).sort((a, b) => b.boats.length - a.boats.length)[0]; if (rich) { takeBoat(s, rich); addBoat(s, r); } else say(t('noBoat')); } snd.chord([523, 659, 784], 90); return; }
      const r = d.route!; if (!s.routes.includes(r)) return; if (d.how === 'grow' && d.stops.length < 2) { dropRoute(s, r); return; } setStops(s, r, d.flip ? d.stops.slice().reverse() : d.stops, d.loop);
    };

    // ---- drawing
    const path = (ctx: Ctx, pts: { x: number; y: number }[], color: string, w: number) => { ctx.lineCap = ctx.lineJoin = 'round'; for (const [c, q] of [['rgba(255,255,255,0.75)', w + 4], [color, w]] as const) { ctx.strokeStyle = c; ctx.lineWidth = q * v.k; ctx.beginPath(); for (const p of pts) ctx.lineTo(p.x, p.y); ctx.stroke(); } };
    const world = (ctx: Ctx) => {
      const w = game.width, h = game.height, key = `${Math.ceil(w)}x${Math.ceil(h)}x${s.map}`; if (!bg || bgKey !== key) { bgKey = key; bg = document.createElement('canvas'); bg.width = Math.ceil(w); bg.height = Math.ceil(h); river(bg.getContext('2d')!, w, h, P, v.k, s.map, W, H); } ctx.drawImage(bg, 0, 0, w, h);
      const dry = 1 - tide(s.t); MAPS[s.map]!.banks.forEach((b, i) => { const p = P(b.x, b.y); bank(ctx, p.x, p.y, b.r * v.k, dry, i * 1.7 + s.map); });
      // The current: short strokes drifting downstream.
      const [fx, fy] = MAPS[s.map]!.flow; ctx.lineCap = 'round'; ctx.lineWidth = 2.4 * v.k; for (let i = 0; i < 64; i++) { const span = H + 80, q = ((i * 131 + clock * 34) % span) - 40, side = ((i * 83.7) % (W - 40)) + 20, x = ((((side + (fx / fy) * (q - H / 2)) % (W - 30)) + (W - 30)) % (W - 30)) + 15, a = P(x, q), b = P(x + fx * 19, q + fy * 19), f = Math.sin(((q + 40) / span) * Math.PI); ctx.strokeStyle = `rgba(255,255,255,${0.42 * f})`; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
      const hidden = draft?.route ?? null; for (const g of segs()) if (g.r !== hidden) path(ctx, [g.a, g.b], ROUTE[g.r.color]!, picked === g.r ? 9.5 : 6.5);
      for (const r of s.routes) if (r !== hidden) for (const q of knobs(r)) { path(ctx, [{ x: q.ax, y: q.ay }, q], ROUTE[r.color]!, 6.5); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(q.x, q.y, 9.5 * v.k, 0, 7); ctx.fill(); ctx.fillStyle = ROUTE[r.color]!; ctx.beginPath(); ctx.arc(q.x, q.y, 7 * v.k, 0, 7); ctx.fill(); }
      if (draft) { const c = ROUTE[draft.route?.color ?? freeColor(s) ?? 0]!, pts = draft.stops.map((i) => at(dockOf(s, i))); if (draft.how === 'bend') { if (draft.stops.length === draft.route!.stops.length) pts.splice(draft.at + 1, 0, { x: draft.x, y: draft.y }); if (draft.loop) pts.push(pts[0]!); } else if (draft.loop) pts.push(pts[0]!); path(ctx, pts, c, 7.5); if (draft.how !== 'bend' && !draft.loop) { ctx.globalAlpha = 0.6; path(ctx, [pts[pts.length - 1]!, { x: draft.x, y: draft.y }], c, 6); ctx.globalAlpha = 1; } }
      for (const d of s.docks) {
        const p = at(d), age = Math.min(1, (s.t - d.born) * 2.4 + (d.born === 0 ? 1 : 0)), g = age < 1 ? 1 + Math.sin(age * 3.14) * 0.3 - (1 - age) * 0.7 : 1;
        if (age < 1 || (s.t - d.born < 5 && d.born > 0)) { const q = ((s.t - d.born) * 0.8) % 1; ctx.strokeStyle = `rgba(255,255,255,${1 - q})`; ctx.lineWidth = 4 * v.k; ctx.beginPath(); ctx.arc(p.x, p.y, (24 + q * 34) * v.k, 0, 7); ctx.stroke(); }
        if (d.rage > 0) { const f = d.rage / PATIENCE, r = (d.big ? 38 : 32) * v.k, pulse = 1 + Math.sin(clock * (5 + f * 9)) * 0.05 * (1 + f); ctx.fillStyle = `rgba(226,50,60,${0.12 + f * 0.25})`; ctx.beginPath(); ctx.arc(p.x, p.y, r * pulse, 0, 7); ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 7 * v.k; ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 7); ctx.stroke(); ctx.strokeStyle = '#E2323C'; ctx.lineWidth = 6 * v.k; ctx.beginPath(); ctx.arc(p.x, p.y, r, -1.571, -1.571 + f * 6.283); ctx.stroke(); }
        if (s.piers && !d.big && phase === 'play') { ctx.strokeStyle = `rgba(255,211,77,${0.6 + Math.sin(clock * 7) * 0.4})`; ctx.lineWidth = 5 * v.k; ctx.beginPath(); ctx.arc(p.x, p.y, 28 * v.k, 0, 7); ctx.stroke(); } dock(ctx, d.kind, p.x, p.y, v.k, d.big, g, clock);
      }
      for (const r of s.routes) for (const b of r.boats) { const p = P(b.x, b.y); boat(ctx, p.x, p.y, v.k, turn(b.ang), ROUTE[r.color]!, b.load, seats(s)); }
      // Waiting travellers stand next to their pier, on the side with more room.
      for (const d of s.docks) { if (!d.line.length) continue; const p = at(d), per = 5, z = 13.5 * v.k, right = p.x < v.cx + (v.wide ? H : W) * v.k * 0.3, n = Math.min(d.line.length, 20), off = (d.big ? 34 : 28) * v.k, rows = Math.ceil(n / per), wide = Math.min(n, per) * z + 7 * v.k, x0 = right ? p.x + off - 5 * v.k : p.x - off + 5 * v.k - wide, y0 = p.y - (d.big ? 20 : 16) * v.k - (rows - 1) * z * 0.4; ctx.fillStyle = d.line.length > room(d) ? 'rgba(255,232,232,0.94)' : 'rgba(255,255,255,0.82)'; roundRect(ctx, x0, y0 - z * 0.62, wide, rows * z + 3 * v.k, 7 * v.k); ctx.fill(); for (let i = 0; i < n; i++) mark(ctx, d.line[i]!, x0 + (i % per + 0.5) * z + 3.5 * v.k, y0 + Math.floor(i / per) * z + 1.5 * v.k, 5 * v.k, INK); }
    };
    const top = (ctx: Ctx, w: number) => {
      const cx = w / 2, half = Math.min(v.wide ? 440 : 270, w / 2 - 10); ctx.fillStyle = 'rgba(255,255,255,0.86)'; roundRect(ctx, cx - half, 8, half * 2, 52, 18); ctx.fill();
      zones.button(ctx, { x: cx - half + 6, y: 13, w: 44, h: 38, label: '☰' }, ACCENT, SHADE, () => { phase = 'menu'; since = 0; });
      text(ctx, String(s.score), cx - half + 64, 35, 30, INK, 'left', 900); text(ctx, t('week', { n: s.week }), cx + 8, 24, 17, INK, 'center', 900); const f = (s.t % WEEK) / WEEK; ctx.fillStyle = '#CFE3E6'; roundRect(ctx, cx - 40, 37, 96, 9, 4.5); ctx.fill(); ctx.fillStyle = ACCENT; roundRect(ctx, cx - 40, 37, Math.max(9, 96 * f), 9, 4.5); ctx.fill();
      const q = tide(s.t), lx = cx + half - 176, dry = q < 0.35; ctx.save(); roundRect(ctx, lx, 16, 26, 36, 7); ctx.fillStyle = '#F3E2AE'; ctx.fill(); ctx.clip(); ctx.fillStyle = dry ? '#E0A33C' : '#2F9FC9'; ctx.fillRect(lx, 52 - 34 * (0.12 + q * 0.85), 26, 40); ctx.restore(); ctx.strokeStyle = INK; ctx.lineWidth = 2; roundRect(ctx, lx, 16, 26, 36, 7); ctx.stroke(); if (v.wide) text(ctx, t(dry ? 'lowW' : 'high'), lx - 8, 35, 15, dry ? '#B26A08' : '#2B7F9E', 'right', 800);
      zones.button(ctx, { x: cx + half - 138, y: 13, w: 62, h: 38, label: still ? '▶' : 'II' }, still ? '#22B573' : '#4B8CA3', still ? '#12784A' : '#265667', () => { still = !still; if (still) say(t('still')); }); zones.button(ctx, { x: cx + half - 70, y: 13, w: 64, h: 38, label: `${pace}×` }, pace > 1 ? ACCENT : '#4B8CA3', pace > 1 ? SHADE : '#265667', () => { pace = pace === 1 ? 2 : pace === 2 ? 3 : 1; });
      const lesson = game.getData<boolean>('taught') ? '' : s.t < 40 && !s.routes.length ? t('tip1') : s.t < 26 ? t('tip2') : s.t < 46 ? t('tip3') : s.t < 75 ? t('tip4') : '', m = s.piers ? t('pierHint') : noteT > 0 ? note : lesson; if (s.t >= 75 && !game.getData<boolean>('taught')) game.setData('taught', true);
      if (m) { const mw = Math.min(half * 2, 540), z = fit(ctx, m, mw - 28, 17); ctx.fillStyle = 'rgba(23,57,74,0.88)'; roundRect(ctx, cx - mw / 2, 68, mw, 36, 13); ctx.fill(); text(ctx, m, cx, 87, z, '#fff', 'center', 800); }
    };
    const badges = (ctx: Ctx, w: number, h: number) => {
      const cx = w / 2, n = s.colors, half = Math.min(270, w / 2 - 10), z = Math.min(56, (half * 2 - 90) / n), y = h - 48; ctx.fillStyle = 'rgba(255,255,255,0.86)'; roundRect(ctx, cx - half, h - 86, half * 2, 76, 22); ctx.fill();
      boat(ctx, cx + half - 42, y - 9, 0.95, -0.35, '#90A4AE', [], 6); text(ctx, `×${s.spare}`, cx + half - 42, y + 20, 17, INK, 'center', 900);
      const x0 = cx - half + 12 + z / 2; for (let c = 0; c < n; c++) { const r = s.routes.find((q) => q.color === c), x = x0 + c * z, on = picked && picked === r; ctx.globalAlpha = r ? 1 : 0.4; ctx.fillStyle = on ? INK : '#fff'; ctx.beginPath(); ctx.arc(x, y, z * 0.42, 0, 7); ctx.fill(); ctx.fillStyle = ROUTE[c]!; ctx.beginPath(); ctx.arc(x, y, z * 0.36, 0, 7); ctx.fill(); if (r) text(ctx, String(r.boats.length), x, y + 1, z * 0.4, '#fff', 'center', 900); else text(ctx, '+', x, y, z * 0.44, '#fff', 'center', 900); ctx.globalAlpha = 1; if (r) zones.add({ x: x - z / 2, y: h - 86, w: z, h: 76 }, () => { picked = picked === r ? null : r; snd.tone(540, 40, 'sine', 0.07); }); }
      if (picked && s.routes.includes(picked)) { const r = picked, pw = 300, py = h - 152; ctx.fillStyle = 'rgba(23,57,74,0.93)'; roundRect(ctx, cx - pw / 2, py, pw, 58, 18); ctx.fill(); zones.add({ x: cx - pw / 2, y: py, w: pw, h: 58 }, () => undefined); zones.button(ctx, { x: cx - pw / 2 + 8, y: py + 8, w: 44, h: 38, label: '−' }, '#4B8CA3', '#265667', () => { takeBoat(s, r); }, r.boats.length > 0); text(ctx, t('boatsN', { n: r.boats.length }), cx - pw / 2 + 98, py + 29, fit(ctx, t('boatsN', { n: r.boats.length }), 84, 18), '#fff', 'center', 900); zones.button(ctx, { x: cx - pw / 2 + 144, y: py + 8, w: 44, h: 38, label: '+' }, '#22B573', '#12784A', () => { addBoat(s, r); snd.tone(620, 60, 'sine', 0.08); }, s.spare > 0); zones.button(ctx, { x: cx + pw / 2 - 104, y: py + 8, w: 96, h: 38, label: t('remove') }, '#D9434E', '#8E1F2A', () => { dropRoute(s, r); picked = null; snd.tone(260, 120, 'triangle', 0.1, 140); }); }
    };
    const gifts = (ctx: Ctx, w: number, h: number) => {
      const l = s.gifts!, cx = w / 2, cw = Math.min(480, w - 28), ch = 128 + l.length * 96, y = (h - ch) / 2; ctx.fillStyle = 'rgba(12,45,60,0.55)'; ctx.fillRect(0, 0, w, h); ctx.fillStyle = '#FFFBF0'; roundRect(ctx, cx - cw / 2, y, cw, ch, 26); ctx.fill(); text(ctx, t('market', { n: s.week }), cx, y + 40, fit(ctx, t('market', { n: s.week }), cw - 40, 30), INK, 'center', 900); text(ctx, t('pick'), cx, y + 76, fit(ctx, t('pick'), cw - 40, 17), '#557686', 'center', 700);
      l.forEach((g, i) => { const yy = y + 100 + i * 96, x = cx - cw / 2 + 18; ctx.fillStyle = '#D8C9A0'; roundRect(ctx, x, yy + 4, cw - 36, 84, 18); ctx.fill(); ctx.fillStyle = '#FFF1CC'; roundRect(ctx, x, yy, cw - 36, 84, 18); ctx.fill(); gift(ctx, g, x + 48, yy + 42, 28); text(ctx, t(`g_${g}`), x + 96, yy + 30, 21, INK, 'left', 900); const d = t(`d_${g}`); text(ctx, d, x + 96, yy + 57, fit(ctx, d, cw - 150, 16), '#557686', 'left', 700); zones.add({ x, y: yy, w: cw - 36, h: 88 }, () => take(g)); });
    };
    const take = (g: Gift) => { if (since < 0.4) return; choose(s, g); snd.chord([523, 659, 784, 1047], 100); const r = s.routes.slice().sort((a, b) => b.stops.length / (b.boats.length || 0.5) - a.stops.length / (a.boats.length || 0.5))[0]; if (r) { picked = r; say(t('spare', { n: s.spare }), 2.5); } };
    const menu = (ctx: Ctx, w: number, h: number) => {
      const cx = w / 2, half = Math.min(255, w / 2 - 16), y0 = Math.max(0, (h - 860) * 0.4); ctx.fillStyle = 'rgba(12,60,80,0.28)'; ctx.fillRect(0, 0, w, h); label(ctx, t('title'), cx, y0 + 74, fit(ctx, t('title'), half * 2, 56), '#fff', 'center', '#14566B'); label(ctx, t('sub'), cx, y0 + 120, fit(ctx, t('sub'), half * 2, 19), '#FFF6DC', 'center', '#14566B');
      const b = bests(); MAPS.forEach((m, i) => { const y = y0 + 158 + i * 158, on = map === i, ok = isOpen(i); ctx.save(); ctx.fillStyle = on ? '#14566B' : 'rgba(20,86,107,0.35)'; roundRect(ctx, cx - half - 4, y - 4, half * 2 + 8, 146, 26); ctx.fill(); roundRect(ctx, cx - half, y, half * 2, 138, 22); ctx.clip(); ctx.fillStyle = ok ? '#FFFBF0' : '#D5E0E0'; ctx.fillRect(cx - half, y, half * 2, 138); ctx.save(); ctx.beginPath(); ctx.rect(cx - half, y, 150, 138); ctx.clip(); ctx.fillStyle = ['#7FD0D0', '#8CCDE2', '#7DD0BC'][i]!; ctx.fillRect(cx - half, y, 150, 138); const k = 0.2, mx = (x: number) => cx - half + 75 + (x - W / 2) * k, my = (yy: number) => y + 69 + (yy - H / 2) * k; m.banks.forEach((q, j) => bank(ctx, mx(q.x), my(q.y), q.r * k * 1.15, 0.9, j)); ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 2; for (let j = 0; j < 9; j++) { const a = cx - half + 12 + ((j * 47) % 128), c = y + 8 + (((j * 31 + clock * 10) % 124)); ctx.beginPath(); ctx.moveTo(a, c); ctx.lineTo(a + m.flow[0] * 11, c + m.flow[1] * 11); ctx.stroke(); } ctx.restore();
        const nm = t(m.name); text(ctx, nm, cx - half + 168, y + 36, fit(ctx, nm, half * 2 - 184, 23), ok ? INK : '#7F979C', 'left', 900); if (ok) { text(ctx, t('rec', { n: b[i] ?? 0 }), cx - half + 168, y + 70, 18, '#557686', 'left', 800); const won = (b[i] ?? 0) >= m.goal; text(ctx, `${won ? '★' : '☆'} ${t('goal', { n: m.goal })}`, cx - half + 168, y + 100, 18, won ? '#D98A0B' : '#8AA3AC', 'left', 800); zones.add({ x: cx - half, y, w: half * 2, h: 138 }, () => { if (map === i) begin(i); else { map = i; snd.tone(520, 50, 'sine', 0.08); } }); } else { const l = t('lock', { n: MAPS[i - 1]!.goal }); text(ctx, l, cx - half + 168, y + 76, fit(ctx, l, half * 2 - 184, 16), '#7F979C', 'left', 700); } ctx.restore(); });
      zones.button(ctx, { x: cx - half, y: y0 + 646, w: half * 2, h: 64, label: t('play') }, '#22B573', '#12784A', () => begin(map)); zones.button(ctx, { x: cx - half, y: y0 + 726, w: half * 2, h: 54, label: dayBest() ? t('dailyB', { n: dayBest() }) : t('daily') }, ACCENT, SHADE, () => begin(today() % 3, true));
    };
    const ending = (ctx: Ctx, w: number, h: number) => {
      const e = 1 - Math.pow(1 - Math.min(1, (since - 1.1) * 2.5), 3), cx = w / 2, cw = Math.min(440, w - 32), ch = 356, y = (h - ch) / 2 + (1 - e) * 60; ctx.save(); ctx.globalAlpha = e; ctx.fillStyle = 'rgba(12,45,60,0.5)'; ctx.fillRect(0, 0, w, h); ctx.fillStyle = '#FFFBF0'; roundRect(ctx, cx - cw / 2, y, cw, ch, 28); ctx.fill(); text(ctx, t('end'), cx, y + 46, fit(ctx, t('end'), cw - 40, 32), INK, 'center', 900);
      const st: [string, number][] = [[t('trips'), s.score], [t('weeks'), s.week], [t('villages'), s.docks.length]]; st.forEach(([k, q], i) => { const sw = (cw - 60) / 3, x = cx - cw / 2 + 20 + i * (sw + 10); ctx.fillStyle = '#E4F1F2'; roundRect(ctx, x, y + 78, sw, 78, 16); ctx.fill(); text(ctx, k, x + sw / 2, y + 98, 15, '#557686', 'center', 700); text(ctx, String(q), x + sw / 2, y + 130, 30, INK, 'center', 900); });
      const goal = MAPS[map]!.goal, l = opened ? t('open') : !daily && map < 2 && !isOpen(map + 1) ? t('need', { n: goal - (bests()[map] ?? 0) }) : s.score >= game.best ? t('newBest', { score: s.score }) : t('fine'); text(ctx, l, cx, y + 182, fit(ctx, l, cw - 40, 18), opened ? '#1C9A5B' : '#557686', 'center', 800); zones.button(ctx, { x: cx - cw / 2 + 26, y: y + 208, w: cw - 52, h: 58, label: t('again2') }, '#22B573', '#12784A', () => begin(map, daily)); zones.button(ctx, { x: cx - cw / 2 + 26, y: y + 282, w: cw - 52, h: 46, label: t('menu') }, '#4B8CA3', '#265667', () => { if (opened) map++; phase = 'menu'; since = 0; }); ctx.restore();
    };
    if (new URLSearchParams(location.search).has('probe')) (window as unknown as { __probe: unknown }).__probe = { state: () => s, phase: () => phase, start: (m: number, seed: number) => begin(m, false, seed), dock: (id: number) => { v = view(); return at(dockOf(s, id)); }, knobs: () => s.routes.flatMap(knobs).map((k) => ({ x: k.x, y: k.y })), scale: () => ({ w: game.width, h: game.height }), run: (sec: number, each: () => void) => { for (let i = 0; i < sec * 20 && !s.over; i++) { if (i % 40 === 0 || s.gifts) each(); update(s, 0.05); } s.news = []; } };

    return {
      onPointer(p) { v = view(); if (p.kind === 'down') { if (!zones.press(p.x, p.y)) press(p.x, p.y); } else if (p.kind === 'move') drag(p.x, p.y); else if (p.kind === 'release') drop(); },
      onAction() { if (phase === 'menu') begin(map); else if (phase === 'end') { if (since > 1.6) begin(map, daily); } else still = !still; },
      onKey(c) { if (phase !== 'play') return; if (s.gifts && /^Digit[123]$/.test(c)) { const g = s.gifts[+c[5]! - 1]; if (g) take(g); } else if (c === 'Digit1') pace = 1; else if (c === 'Digit2') pace = 2; else if (c === 'Digit3') pace = 3; },
      update(dt) {
        clock += dt; since += dt; noteT -= dt; sparks.update(dt); if (phase !== 'play' || still || s.gifts) return; acc = Math.min(0.2, acc + dt * pace); while (acc >= 1 / 60) { acc -= 1 / 60; update(s, 1 / 60); }
        for (const n of s.news) { if (n.what === 'home') { const d = dockOf(s, n.at), p = at(d); sparks.say(p.x + (Math.random() - 0.5) * 20, p.y - 24 * v.k, '+1', 19 * v.k, '#FFF3B8'); snd.tone([523, 587, 659, 784, 880, 988, 1047][d.kind]!, 70, 'sine', 0.05); } else if (n.what === 'dock') snd.chord([660, 880], 80); else { draft = null; since = 0; snd.chord([392, 523, 659, 784], 140); } } s.news = [];
        const mad = s.docks.filter((d) => d.rage > 1).length; if (mad > warned) { say(t('crowd')); snd.chord([440, 370], 130); } warned = mad; const worst = Math.max(0, ...s.docks.map((d) => d.rage)); if (worst > PATIENCE * 0.6 && Math.floor(clock * 2) !== Math.floor((clock - dt) * 2)) snd.tone(330, 60, 'square', 0.04); if (s.over) finish();
      },
      render(ctx) {
        v = view(); const w = game.width, h = game.height; zones.clear(); if (phase === 'menu') { if (s.map !== map) s = newGame(map, 7); world(ctx); menu(ctx, w, h); return; }
        ctx.save(); if (phase === 'end') { const d = dockOf(s, s.lost), p = at(d), z = 1 + 0.5 * Math.min(1, since * 1.4); const f = Math.min(1, since * 1.4), keep = (q: number, size: number) => Math.max(size / 2 / z, Math.min(size - size / 2 / z, size / 2 + (q - size / 2) * f)); ctx.translate(w / 2, h / 2); ctx.scale(z, z); ctx.translate(-keep(p.x, w), -keep(p.y, h)); } world(ctx); ctx.restore(); if (phase === 'end') { if (since > 1.1) ending(ctx, w, h); return; }
        top(ctx, w); badges(ctx, w, h); sparks.draw(ctx); if (s.gifts) { zones.clear(); gifts(ctx, w, h); }
      },
    };
  },
});
