import { Game, createI18n, roundRect, text, type Direction, type Scene } from '@magic-games/game-engine';
import { fit, label, paragraph } from '../../lib/ui';
import { Sparks, Zones } from '../../lib/levels';
import { backdrop, drawTile, drawUnit, flame, heart, icon } from './art';
import { WORDS } from './words';
import {
  CELLS, ENERGY, N, NIGHTFALL, ROOMS, SKILLS, act, boons, canStep, clone, cost, dist, endTurn, foes, forecast, hearth, hero, isArmoured, isHeavy, nextRoom, power, startRun, step, take, targets, threat, unitAt, xOf, yOf,
  type Action, type Boon, type Ev, type Kind, type State, type Unit,
} from './logic';

const t = createI18n(WORDS);
type Ctx = CanvasRenderingContext2D;
const GOLD = '#FFC857', RED = '#FF5D6C', BLUE = '#5CC8FF', TRIALS = 5;
/** What is on screen for one unit; follows the events, not the state, so moves can be watched one by one. */
interface Doll { kind: Kind; x: number; y: number; hp: number; max: number; flash: number; face: number; fade: number; lift: number; ice: boolean }
interface Tween { len: number; at: number; run: (k: number) => void; end?: () => void }

new Game({
  id: 'beaconfall-tactics', title: 'Beaconfall Tactics', width: 560, height: 860, fluid: true,
  createScene(game): Scene {
    const zones = new Zones(), sparks = new Sparks(), snd = game.sound;
    let phase: 'menu' | 'play' | 'boon' | 'end' = 'menu', s: State = startRun(1), clock = 0, since = 0, sel = -1, hover = -1, note = '', noteT = 0, shake = 0, bg: HTMLCanvasElement | null = null, kit = game.getData<number>('kit') ?? 0, trial = 0, daily = false, offer: Boon[] = [], pickAt = -1, armed = false, fx: { what: string; x: number; y: number; x2: number; y2: number; t: number }[] = [];
    const past: State[] = [], dolls = new Map<number, Doll>(), queue: Tween[] = [];
    const openTrial = () => Math.min(TRIALS, game.getData<number>('trialOpen') ?? 0); trial = openTrial();
    const today = () => { const d = new Date(); return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(); };
    const learned = () => game.getData<boolean>('learned') ?? false;

    // ---- layout
    const box = () => { const w = game.width, h = game.height, top = 172, low = 214, z = Math.min((w - 24) / N, (h - top - low) / N, 92); return { z, x: (w - z * N) / 2, y: top + (h - top - low - z * N) / 2, low: h - low }; };
    const at = (p: number) => { const b = box(); return { x: b.x + (xOf(p) + 0.5) * b.z, y: b.y + (yOf(p) + 0.5) * b.z }; };
    const tileAt = (x: number, y: number) => { const b = box(), c = Math.floor((x - b.x) / b.z), r = Math.floor((y - b.y) / b.z); return c < 0 || r < 0 || c >= N || r >= N ? -1 : r * N + c; };

    // ---- flow
    const save = () => game.setData('run', phase === 'play' && !s.over ? { s, daily } : phase === 'boon' ? { s, daily, offer } : null);
    const say = (m: string, sec = 2.4) => { note = m; noteT = sec; };
    const sync = () => { dolls.clear(); for (const u of s.units) if (u.hp > 0) dolls.set(u.id, { kind: u.kind, x: xOf(u.at), y: yOf(u.at), hp: u.hp, max: u.max, flash: 0, face: xOf(u.at) > 3 ? -1 : 1, fade: 1, lift: 0, ice: u.frozen > 0 }); };
    const begin = (state: State, isDaily: boolean) => { s = state; daily = isDaily; phase = 'play'; since = 0; sel = -1; hover = -1; past.length = queue.length = 0; armed = false; sync(); say(t('roomN', { n: s.room }), 1.8); game.sdk.gameStart(); game.sdk.levelStart(s.room); snd.chord([196, 262, 330], 220); save(); };
    const newRun = (isDaily: boolean) => { game.setData('kit', kit); begin(startRun(isDaily ? today() : (Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0, isDaily ? 0 : trial, isDaily ? today() % 3 : kit), isDaily); };
    const finish = () => {
      phase = 'end'; since = 0; const score = s.score; game.recordScore(score); game.sdk.submitScore(score); game.setData('run', null); game.setData('deepest', Math.max(game.getData<number>('deepest') ?? 0, s.room));
      if (daily) game.setData('daily', { day: today(), score: Math.max(score, dailyBest()) });
      if (s.over === 'won') { if (!daily && s.trial === openTrial() && s.trial < TRIALS) game.setData('trialOpen', s.trial + 1); trial = openTrial(); game.sdk.levelComplete(ROOMS, score); snd.chord([392, 494, 587, 784, 988], 260); for (let i = 0; i < 10; i++) sparks.burst(game.width * Math.random(), game.height * 0.4 * Math.random() + 100, i % 2 ? GOLD : BLUE, 9, 260); } else { game.sdk.gameOver(score); snd.tone(220, 700, 'triangle', 0.16, 80); }
    };
    const dailyBest = () => { const d = game.getData<{ day: number; score: number }>('daily'); return d?.day === today() ? d.score : 0; };
    const settle = () => {
      if (queue.length || phase !== 'play') return;
      if (s.over === 'dead' || s.over === 'won') finish();
      else if (s.over === 'room') { game.setData('learned', true); game.sdk.levelComplete(s.room, s.score); offer = boons(s); pickAt = -1; phase = 'boon'; since = 0; snd.chord([523, 659, 784], 150); save(); }
    };

    // ---- animation of events
    const add = (len: number, run: (k: number) => void, end?: () => void) => queue.push({ len, at: 0, run, end });
    const play = (events: Ev[]) => {
      for (const e of events) {
        if (e.e === 'move') { const ax = xOf(e.from), ay = yOf(e.from), bx = xOf(e.to), by = yOf(e.to), len = e.how === 'walk' ? 0.13 : 0.17; add(len, (k) => { const d = dolls.get(e.id); if (!d) return; const q = e.how === 'walk' ? k : 1 - (1 - k) * (1 - k); d.x = ax + (bx - ax) * q; d.y = ay + (by - ay) * q; d.lift = Math.sin(k * Math.PI) * (e.how === 'leap' ? 34 : e.how === 'walk' ? 7 : 0); if (bx !== ax && e.how !== 'push') d.face = bx > ax ? 1 : -1; }, () => snd.tone(e.how === 'walk' ? 300 : 210, 45, 'triangle', 0.06)); }
        else if (e.e === 'hurt') add(0.16, (k) => { const d = dolls.get(e.id); if (d) d.flash = 1 - k; }, () => { const d = dolls.get(e.id), q = at(e.at); if (d) d.hp = e.left; const mine = e.id < 3; shake = Math.max(shake, mine ? 9 : 4); sparks.say(q.x, q.y - 30, `−${e.n}`, mine ? 34 : 27, mine ? RED : '#FFE9A8'); sparks.burst(q.x, q.y - 14, mine ? RED : GOLD, 6); snd.noise(120, 0.16, mine ? 420 : 900); snd.tone(mine ? 150 : 240, 90, 'square', 0.07, 80); });
        else if (e.e === 'block') add(0.12, () => undefined, () => { const q = at(e.at); sparks.say(q.x, q.y - 30, t('block'), 20, '#C6E6FF'); snd.tone(900, 70, 'square', 0.05); });
        else if (e.e === 'die') add(0.2, (k) => { const d = dolls.get(e.id); if (d) { d.fade = 1 - k; if (e.pit) d.lift = -k * 26; } }, () => { const q = at(e.at); dolls.delete(e.id); sparks.burst(q.x, q.y - 10, e.pit ? '#8E7BFF' : '#D9C2FF', 12, 210); if (e.pit) sparks.say(q.x, q.y - 34, t('fell'), 20, '#CFC3FF'); snd.tone(e.pit ? 420 : 330, 220, 'sawtooth', 0.08, 60); });
        else if (e.e === 'spawn') add(0.2, (k) => { let d = dolls.get(e.id); if (!d) { const u = s.units.find((v) => v.id === e.id)!; d = { kind: u.kind, x: xOf(e.at), y: yOf(e.at), hp: u.max, max: u.max, flash: 0, face: 1, fade: 0, lift: 0, ice: false }; dolls.set(e.id, d); } d.fade = k; }, () => { const q = at(e.at); sparks.burst(q.x, q.y, '#B48CFF', 10); snd.tone(180, 200, 'sine', 0.12, 420); });
        else if (e.e === 'bump') { let ox = 0, oy = 0; add(0.13, (k) => { const d = dolls.get(e.id); if (!d) return; if (k < 0.1) { ox = xOf(e.at); oy = yOf(e.at); } const q = Math.sin(k * Math.PI) * 0.22; d.x = ox + [0, 1, 0, -1][e.dir & 3]! * q; d.y = oy + [-1, 0, 1, 0][e.dir & 3]! * q; }, () => { const d = dolls.get(e.id); if (d) { d.x = xOf(e.at); d.y = yOf(e.at); } snd.noise(80, 0.12, 300); }); }
        else { const len = e.what === 'arrow' || e.what === 'bolt' || e.what === 'hook' ? 0.17 : e.what === 'boom' ? 0.36 : 0.2; add(len, (k) => { const a = at(e.from), b = at(e.to); fx = [{ what: e.what, x: a.x, y: a.y, x2: b.x, y2: b.y, t: k }]; }, () => { fx = []; if (e.what === 'boom') { shake = 7; const q = at(e.to); sparks.burst(q.x, q.y, '#FF9A3D', 14, 230); snd.noise(260, 0.2, 240); } if (e.what === 'heal') { const q = at(e.to), d = dolls.get(1); if (d) d.hp = hero(s).hp; sparks.say(q.x, q.y - 30, '+1', 28, '#8CF5B0'); } snd.tone({ slash: 520, arrow: 760, bolt: 980, ring: 160, frost: 1200, twist: 640, hook: 440, cross: 130, boom: 110, heal: 880 }[e.what], 90, e.what === 'cross' || e.what === 'ring' ? 'sawtooth' : 'triangle', 0.08); }); }
      }
    };
    const busy = () => queue.length > 0;
    const rush = () => { while (queue.length) { const q = queue.shift()!; q.run(1); q.end?.(); } fx = []; };
    /** Input never waits for the player's own animations; only the enemy turn is skipped first, so a double tap cannot end two turns. */
    let theirs = false; const ready = (): boolean => { if (busy()) { const wasTheirs = theirs; rush(); theirs = false; settle(); if (wasTheirs) return false; } return phase === 'play' && !s.over; };
    const perform = (a: Action): boolean => {
      const before = clone(s), ev = act(s, a); if (!ev) return false;
      past.push(before); sel = -1; armed = false; for (const d of dolls.entries()) { const u = s.units.find((v) => v.id === d[0]); if (u) d[1].ice = u.frozen > 0; } theirs = false; play(ev); return true;
    };
    /** Shortest safe walk to p within the energy left, for tap-to-walk. */
    const route = (p: number): number[] | null => {
      const start = hero(s).at, max = s.energy + (s.relics.includes('stride') && !s.strode ? 1 : 0), from = new Map<number, number>([[start, -1]]), q: [number, number][] = [[start, 0]];
      for (let i = 0; i < q.length; i++) { const [c, n] = q[i]!; if (c === p) { const out: number[] = []; for (let k = p; k !== start; k = from.get(k)!) out.unshift(k); return out; } if (n >= max || (s.tiles[c] === 3 && c !== start)) continue; for (let d = 0; d < 4; d++) { const r = step(c, d); if (r < 0 || from.has(r) || s.tiles[r] === 1 || s.tiles[r] === 2 || unitAt(s, r) || (s.tiles[r] === 3 && r !== p)) continue; from.set(r, c); q.push([r, n + 1]); } }
      return null;
    };
    const finishTurn = () => {
      if (!ready()) return;
      const f = forecast(s); if (f.dead && !armed) { armed = true; say(t('deadly'), 4); snd.tone(180, 200, 'square', 0.08); return; }
      sel = -1; armed = false; past.length = 0; play(endTurn(s)); theirs = true; for (const d of dolls.entries()) { const u = s.units.find((v) => v.id === d[0]); if (u) d[1].ice = u.frozen > 0; } save();
      if (s.turn === NIGHTFALL && !s.over) say(t('night'), 3.5);
    };
    const undo = () => { if (!ready()) return; const b = past.pop(); if (!b || s.over) { if (b) past.push(b); return; } s = b; sel = -1; armed = false; sync(); snd.tone(360, 60, 'triangle', 0.08, 260); };
    const choose = (i: number) => {
      if (!ready() || !s.skills[i]) return; if (sel === i) { sel = -1; return; }
      const list = targets(s, i), k = s.skills[i]!;
      if (k.wait > 0) { say(t('cooling', { n: k.wait })); snd.tone(170, 80, 'square', 0.05); return; } if (s.energy < cost(s, i)) { say(t('tired')); snd.tone(170, 80, 'square', 0.05); return; }
      if (!list.length) { say(t('noTarget')); snd.tone(170, 80, 'square', 0.05); return; }
      if (SKILLS[k.id].range === 0) { perform({ k: 'skill', i, to: hero(s).at }); return; }
      sel = i; snd.tone(620, 45, 'sine', 0.08); say(t(`d_${k.id}`), 6);
    };
    const tapTile = (p: number) => {
      if (!ready()) return;
      if (sel >= 0) { if (!perform({ k: 'skill', i: sel, to: p })) { sel = -1; } return; }
      const u = unitAt(s, p); if (u && u.id > 2) { const i = s.skills.findIndex((k) => k.id === 'strike'); if (dist(p, hero(s).at) === 1 && hover === p && targets(s, i).includes(p)) { perform({ k: 'skill', i, to: p }); return; } hover = p; return; }
      hover = -1; const r = route(p); if (r?.length) { const before = clone(s); for (const q of r) if (!perform({ k: 'step', to: q })) break; past.length -= r.length - 1; past[past.length - 1] = before; } else if (p !== hero(s).at && !u) { say(t(s.energy ? 'far' : 'tired')); }
    };
    const pick = (i: number) => { const b = offer[i]; if (!b || phase !== 'boon' || since < 0.35) return; take(s, b); nextRoom(s); begin(s, daily); };

    // ---- drawing
    const enemyLine = (u: Unit) => { const w = u.intent ? t(`i_${u.intent.t}`, { n: power(u.intent) }) : t('i_none'); return `${w}${isArmoured(u) ? ` · ${t('armour')}` : ''}${isHeavy(u) && u.id > 2 ? ` · ${t('heavy')}` : ''}`; };
    const board = (ctx: Ctx) => {
      const b = box(), z = b.z, order = foes(s), look = hover >= 0 ? unitAt(s, hover) : undefined, calm = !busy();
      ctx.fillStyle = 'rgba(12,10,34,0.72)'; roundRect(ctx, b.x - 9, b.y - 9, z * N + 18, z * N + 22, 18); ctx.fill();
      for (let p = 0; p < CELLS; p++) { const q = at(p); drawTile(ctx, s.tiles[p] === 1 ? 0 : s.tiles[p]!, q.x, q.y, z, (p * 7 + s.room * 3 + yOf(p)) % 60); }
      if (calm && !s.over) {
        const danger = new Map<number, number>(); for (const u of order) for (const p of threat(s, u)) if (u.intent && s.tiles[p] !== 1) danger.set(p, (danger.get(p) ?? 0) + power(u.intent));
        for (const [p, n] of danger) { const q = at(p), r = z / 2 - 3; ctx.save(); roundRect(ctx, q.x - r, q.y - r, r * 2, r * 2, 8); ctx.fillStyle = `rgba(255,70,90,${0.3 + Math.sin(clock * 4) * 0.05})`; ctx.fill(); ctx.clip(); ctx.strokeStyle = 'rgba(255,130,130,0.35)'; ctx.lineWidth = 4; for (let k = -2; k < 5; k++) { ctx.beginPath(); ctx.moveTo(q.x - r + k * 16, q.y + r); ctx.lineTo(q.x - r + k * 16 + r * 2, q.y - r); ctx.stroke(); } ctx.restore(); label(ctx, String(n), q.x + r - 11, q.y + r - 12, 17, '#FFD6D6', 'center', '#7A1230'); }
        if (look && look.id > 2) for (const p of threat(s, look)) { const q = at(p), r = z / 2 - 4; ctx.strokeStyle = '#FFF0C2'; ctx.lineWidth = 4; roundRect(ctx, q.x - r, q.y - r, r * 2, r * 2, 8); ctx.stroke(); }
        const mark = (p: number, color: string, big = false) => { const q = at(p), r = z / 2 - 4; ctx.strokeStyle = color; ctx.lineWidth = big ? 5 : 3; roundRect(ctx, q.x - r, q.y - r, r * 2, r * 2, 9); ctx.stroke(); if (!big && !unitAt(s, p)) { ctx.fillStyle = color; ctx.beginPath(); ctx.arc(q.x, q.y, 5, 0, 7); ctx.fill(); } };
        if (sel >= 0) for (const p of targets(s, sel)) mark(p, GOLD, true); else for (let p = 0; p < CELLS; p++) if (dist(p, hero(s).at) <= 4 && p !== hero(s).at && route(p)) mark(p, 'rgba(120,215,255,0.75)');
      }
      // Rows from back to front so tall figures overlap correctly.
      const things: { y: number; draw: () => void }[] = [];
      s.tiles.forEach((k, p) => { if (k === 1) things.push({ y: yOf(p), draw: () => { const q = at(p); ctx.save(); ctx.beginPath(); ctx.rect(q.x - z / 2, q.y - z, z, z * 1.5); ctx.clip(); drawTile(ctx, 1, q.x, q.y, z, p % 60); ctx.restore(); } }); });
      const guess = calm && !s.over ? forecast(s) : null;
      for (const [id, d] of dolls) things.push({ y: d.y + 0.01, draw: () => {
        const x = b.x + (d.x + 0.5) * z, y = b.y + (d.y + 0.5) * z; if (id === 1 && s.ward > 0) { ctx.strokeStyle = 'rgba(140,220,255,0.85)'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(x, y - 6, z * 0.46, 0, 7); ctx.stroke(); }
        drawUnit(ctx, d.kind, x, y - d.lift, z * 1.12, clock + id, { face: d.face, white: d.flash, ice: d.ice, alpha: d.fade });
        if (d.fade < 1) return; const lose = id === 1 ? guess?.hero ?? 0 : id === 2 ? guess?.hearth ?? 0 : guess?.foes.get(id) ?? 0;
        if (id > 2 || lose) { const w = Math.min(9, (z - 14) / d.max), x0 = x - (w * d.max) / 2; ctx.fillStyle = 'rgba(10,8,28,0.85)'; roundRect(ctx, x0 - 3, y + z * 0.32 - 2, w * d.max + 5, 11, 4); ctx.fill(); for (let k = 0; k < d.max; k++) { ctx.fillStyle = k >= d.hp ? '#454266' : k >= d.hp - lose ? (Math.sin(clock * 9) > 0 ? '#fff' : RED) : id > 2 ? '#FF8A6B' : '#7BE495'; roundRect(ctx, x0 + k * w, y + z * 0.32, w - 1.6, 7, 2); ctx.fill(); } }
        if (id > 2 && calm) { const u = s.units.find((v) => v.id === id), n = order.findIndex((v) => v.id === id) + 1; if (u && !u.intent) text(ctx, 'z', x + z * 0.32, y - z * 0.36, 18, '#CFE9FF', 'center', 900); if (n) { ctx.fillStyle = '#1B1838'; ctx.beginPath(); ctx.arc(x - z * 0.34, y - z * 0.34, 9.5, 0, 7); ctx.fill(); text(ctx, String(n), x - z * 0.34, y - z * 0.34 + 1, 13, '#D9D4F5', 'center', 900); } }
      } });
      things.sort((a, c) => a.y - c.y).forEach((o) => o.draw());
      if (calm && !s.over) for (const u of order) arrow(ctx, u, z);
      for (const f of fx) effect(ctx, f, z);
    };
    /** Small red sign on the edge of the attacker that shows where its blow goes. */
    const arrow = (ctx: Ctx, u: Unit, z: number) => {
      const i = u.intent; if (!i) return; const q = at(u.at), draw = (a: number, r: number) => { ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(a); ctx.fillStyle = '#FF4F63'; ctx.strokeStyle = '#3A0A1C'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(r + 13, 0); ctx.lineTo(r, -10); ctx.lineTo(r, 10); ctx.closePath(); ctx.stroke(); ctx.fill(); ctx.restore(); };
      if ('dir' in i) draw(i.dir * Math.PI / 2 - Math.PI / 2, z * 0.4); else if (i.t === 'cross') for (let d = 0; d < 4; d++) draw(d * Math.PI / 2, z * 0.42);
      else if (i.t === 'slam') { ctx.strokeStyle = '#FF4F63'; ctx.lineWidth = 3; ctx.setLineDash([8, 6]); ctx.beginPath(); ctx.arc(q.x, q.y, z * 0.47, clock, clock + 6.28); ctx.stroke(); ctx.setLineDash([]); }
      else if (i.t === 'lob') { const c = { x: q.x + i.dx * z, y: q.y + i.dy * z }; ctx.strokeStyle = 'rgba(255,150,90,0.9)'; ctx.lineWidth = 3; ctx.setLineDash([7, 7]); ctx.lineDashOffset = -clock * 30; ctx.beginPath(); ctx.moveTo(q.x, q.y - 22); ctx.quadraticCurveTo((q.x + c.x) / 2, Math.min(q.y, c.y) - 70, c.x, c.y); ctx.stroke(); ctx.setLineDash([]); ctx.beginPath(); ctx.arc(c.x, c.y, 9, 0, 7); ctx.stroke(); }
      else if (i.t === 'call') { label(ctx, '+1', q.x + z * 0.32, q.y - z * 0.36, 19, '#E2B6FF', 'center', '#3A1466'); }
    };
    const effect = (ctx: Ctx, f: (typeof fx)[number], z: number) => {
      const x = f.x + (f.x2 - f.x) * f.t, y = f.y + (f.y2 - f.y) * f.t, a = Math.atan2(f.y2 - f.y, f.x2 - f.x); ctx.save(); ctx.lineCap = 'round';
      if (f.what === 'slash') { ctx.translate(f.x2, f.y2); ctx.rotate(a); ctx.strokeStyle = `rgba(255,255,255,${1 - f.t * 0.7})`; ctx.lineWidth = 8 * (1 - f.t) + 2; ctx.beginPath(); ctx.arc(-z * 0.45, 0, z * 0.55, -1 + f.t * 0.6, -0.4 + f.t * 1.4); ctx.stroke(); }
      else if (f.what === 'arrow') { ctx.strokeStyle = '#FFE9C2'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(x - Math.cos(a) * 22, y - 14 - Math.sin(a) * 22); ctx.lineTo(x, y - 14); ctx.stroke(); }
      else if (f.what === 'bolt') { for (const [w, c] of [[12, 'rgba(100,215,255,0.5)'], [4, '#fff']] as const) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(f.x, f.y - 14); for (let k = 1; k < 6; k++) ctx.lineTo(f.x + (f.x2 - f.x) * k / 6 + Math.sin(k * 7 + clock * 60) * 9, f.y - 14 + (f.y2 - f.y) * k / 6 + Math.cos(k * 5 + clock * 50) * 9); ctx.lineTo(f.x2, f.y2 - 14); ctx.stroke(); } }
      else if (f.what === 'hook') { ctx.strokeStyle = '#E8C98A'; ctx.lineWidth = 4; ctx.setLineDash([7, 5]); ctx.beginPath(); ctx.moveTo(f.x, f.y - 14); ctx.lineTo(x, y - 14); ctx.stroke(); }
      else if (f.what === 'boom') { const h = Math.sin(f.t * Math.PI) * 80; ctx.fillStyle = '#23263B'; ctx.beginPath(); ctx.arc(x, y - 20 * (1 - f.t) - h, 12, 0, 7); ctx.fill(); ctx.fillStyle = '#FFD35A'; ctx.beginPath(); ctx.arc(x + 9, y - 20 * (1 - f.t) - h - 11, 4, 0, 7); ctx.fill(); }
      else if (f.what === 'cross') { ctx.fillStyle = `rgba(255,120,160,${0.8 - f.t * 0.7})`; const r = z * N * f.t; ctx.fillRect(f.x - r, f.y - 8, r * 2, 16); ctx.fillRect(f.x - 8, f.y - r, 16, r * 2); }
      else { ctx.strokeStyle = f.what === 'frost' ? '#BFF3FF' : f.what === 'twist' ? '#FFD98A' : f.what === 'heal' ? '#8CF5B0' : '#fff'; ctx.globalAlpha = 1 - f.t; ctx.lineWidth = 6; ctx.beginPath(); if (f.what === 'twist') ctx.arc(f.x2, f.y2, z * 0.5, f.t * 5, f.t * 5 + 4); else ctx.arc(f.x2, f.y2, z * (0.2 + f.t * 1.2), 0, 7); ctx.stroke(); }
      ctx.restore();
    };
    const bars = (ctx: Ctx, w: number) => {
      const cx = w / 2, half = Math.min(270, w / 2 - 10), f = busy() || s.over ? null : forecast(s);
      zones.button(ctx, { x: cx - half, y: 14, w: 50, h: 44, label: '☰' }, '#6D5BD0', '#3F338A', () => { save(); phase = 'menu'; since = 0; });
      label(ctx, t('room', { n: s.room, max: ROOMS }), cx, 26, 21, '#fff'); for (let i = 1; i <= ROOMS; i++) { ctx.fillStyle = i < s.room ? GOLD : i === s.room ? '#fff' : 'rgba(255,255,255,0.22)'; ctx.beginPath(); ctx.arc(cx + (i - 6.5) * 15, 49, i % 6 === 0 ? 6 : 4, 0, 7); ctx.fill(); }
      text(ctx, String(s.score), cx + half, 26, 21, GOLD, 'right', 900); const moon = NIGHTFALL + 1 - s.turn; text(ctx, moon > 0 ? t('nightIn', { n: moon }) : t('nightNow'), cx + half, 49, 13, moon > 2 ? '#B9B4DC' : RED, 'right', 700);
      const row = (x: number, mine: boolean) => { const u = mine ? hero(s) : hearth(s), d = dolls.get(mine ? 1 : 2), hp = d?.hp ?? 0, lose = f ? (mine ? f.hero : f.hearth) : 0, gap = Math.min(24, (half - 26) / u.max); ctx.fillStyle = 'rgba(12,10,34,0.62)'; roundRect(ctx, x, 70, half - 6, 34, 17); ctx.fill(); for (let k = 0; k < u.max; k++) { const col = k >= hp ? '#3D3A60' : k >= hp - lose ? (Math.sin(clock * 9) > 0 ? '#fff' : RED) : mine ? '#FF6B81' : '#FFA23A'; (mine ? heart : flame)(ctx, x + 19 + k * gap, 87, Math.min(10, gap * 0.42), col); } };
      row(cx - half, true); row(cx + 6, false);
      // One strip for tips, the inspected enemy and messages.
      const u = hover >= 0 ? unitAt(s, hover) : undefined, tip = noteT > 0 ? note : u && u.id > 2 ? '' : !learned() && !s.over ? t(s.turn > 1 ? 'tip4' : past.length === 0 ? 'tip1' : s.energy === ENERGY - 1 ? 'tip2' : 'tip3') : f && f.hero + f.hearth > 0 ? t('willLose', { h: f.hero, f: f.hearth }) : f ? t('safe') : '';
      ctx.fillStyle = 'rgba(12,10,34,0.62)'; roundRect(ctx, cx - half, 110, half * 2, 46, 14); ctx.fill();
      if (!tip && u) { drawUnit(ctx, u.kind, cx - half + 28, 134, 40, clock); text(ctx, `${t(`k_${u.kind}`)}  ${u.hp}/${u.max}`, cx - half + 56, 123, 16, GOLD, 'left', 900); const l = enemyLine(u); text(ctx, l, cx - half + 56, 143, fit(ctx, l, half * 2 - 70, 14), '#E4E0FA', 'left', 700); }
      else if (tip) { ctx.font = '700 16px system-ui'; const long = ctx.measureText(tip).width > half * 2 - 24, color = noteT > 0 || !f || f.hero + f.hearth === 0 ? '#EDEAFF' : '#FFB3B3'; if (long) paragraph(ctx, tip, cx, 124, half * 2 - 20, Math.min(14.5, fit(ctx, tip, (half * 2 - 30) * 1.85, 14.5)), color, 700); else text(ctx, tip, cx, 134, 16, color, 'center', 700); }
    };
    const panel = (ctx: Ctx, w: number, h: number) => {
      const cx = w / 2, half = Math.min(270, w / 2 - 10), y = h - 196, n = Math.max(3, s.skills.length), bw = Math.min(96, (half * 2 - (n - 1) * 8) / n), x0 = cx - (bw * n + 8 * (n - 1)) / 2;
      for (let i = 0; i < ENERGY + (s.energy > ENERGY ? 1 : 0); i++) { const x = cx - 40 + i * 40, on = i < s.energy; ctx.fillStyle = on ? '#4FD1FF' : '#34315A'; ctx.strokeStyle = on ? '#D3F5FF' : '#575384'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, y - 11); ctx.lineTo(x + 11, y); ctx.lineTo(x, y + 11); ctx.lineTo(x - 11, y); ctx.closePath(); ctx.fill(); ctx.stroke(); }
      s.skills.forEach((k, i) => {
        const x = x0 + i * (bw + 8), ok = k.wait === 0 && s.energy >= cost(s, i) && !s.over, on = sel === i, yy = y + 20 - (on ? 5 : 0); ctx.save(); if (!ok) ctx.globalAlpha = 0.5;
        ctx.fillStyle = on ? '#8A5A12' : '#262250'; roundRect(ctx, x, yy + 4, bw, 84, 14); ctx.fill(); ctx.fillStyle = on ? GOLD : '#4A4390'; roundRect(ctx, x, yy, bw, 84, 14); ctx.fill(); ctx.strokeStyle = on ? '#FFF1C9' : 'rgba(255,255,255,0.22)'; ctx.lineWidth = 2; ctx.stroke();
        icon(ctx, k.id, x + bw / 2, yy + 31, 19, on ? '#3A2508' : '#F3F0FF'); const nm = t(`s_${k.id}`) + (k.plus ? '+' : ''); text(ctx, nm, x + bw / 2, yy + 67, fit(ctx, nm, bw - 10, 15), on ? '#3A2508' : '#fff', 'center', 800); ctx.restore();
        for (let e = 0; e < cost(s, i); e++) { ctx.fillStyle = '#4FD1FF'; ctx.beginPath(); ctx.arc(x + 11 + e * 11, yy + 12, 4, 0, 7); ctx.fill(); }
        if (k.wait > 0) label(ctx, String(k.wait), x + bw / 2, yy + 33, 34, '#fff'); if (bw > 60) text(ctx, String(i + 1), x + bw - 10, yy + 12, 11, 'rgba(255,255,255,0.55)', 'center', 700);
        zones.add({ x, y: yy, w: bw, h: 90 }, () => choose(i));
      });
      zones.button(ctx, { x: cx - half, y: h - 78, w: half * 0.62, h: 56, label: `↶ ${t('undo')}` }, '#6D5BD0', '#3F338A', undo, past.length > 0 && !s.over); const f = busy() || s.over ? null : forecast(s), risky = f && (f.dead || armed);
      zones.button(ctx, { x: cx - half + half * 0.62 + 10, y: h - 78, w: half * 1.38 - 10, h: 56, label: t('end') }, risky ? '#E2475B' : '#22B573', risky ? '#8E1F33' : '#12784A', finishTurn, !s.over);
    };
    const menu = (ctx: Ctx, w: number, h: number) => {
      const cx = w / 2, half = Math.min(250, w / 2 - 20), top = Math.max(0, (h - 860) * 0.35); label(ctx, t('title'), cx, top + 70, fit(ctx, t('title'), half * 2, 52), '#fff', 'center', '#5A2A55'); text(ctx, t('sub'), cx, top + 112, fit(ctx, t('sub'), half * 2, 18), '#D9D2FF', 'center', 700);
      const g = ctx.createRadialGradient(cx, top + 235, 10, cx, top + 235, 180); g.addColorStop(0, 'rgba(255,170,80,0.35)'); g.addColorStop(1, 'rgba(255,170,80,0)'); ctx.fillStyle = g; ctx.fillRect(cx - 200, top + 55, 400, 360);
      drawUnit(ctx, 'raider', cx - 178, top + 268, 80, clock); drawUnit(ctx, 'archer', cx - 112, top + 240, 72, clock + 1); drawUnit(ctx, 'guard', cx + 176, top + 268, 84, clock + 2, { face: -1 }); drawUnit(ctx, 'caller', cx + 110, top + 240, 76, clock + 3, { face: -1 }); drawUnit(ctx, 'hearth', cx + 4, top + 246, 120, clock); drawUnit(ctx, 'hero', cx - 42, top + 290, 106, clock);
      text(ctx, t('kit'), cx, top + 346, 16, '#CFC8F5', 'center', 800); const kw = (half * 2 - 20) / 3;
      (['hook', 'twist', 'dash'] as const).forEach((id, i) => { const x = cx - half + i * (kw + 10), on = kit === i; ctx.fillStyle = on ? GOLD : '#37317A'; roundRect(ctx, x, top + 362, kw, 92, 16); ctx.fill(); ctx.strokeStyle = on ? '#fff' : 'rgba(255,255,255,0.25)'; ctx.lineWidth = on ? 3 : 1.5; ctx.stroke(); icon(ctx, id, x + kw / 2, top + 396, 20, on ? '#3A2508' : '#fff'); text(ctx, t(`s_${id}`), x + kw / 2, top + 436, fit(ctx, t(`s_${id}`), kw - 14, 17), on ? '#3A2508' : '#fff', 'center', 800); zones.add({ x, y: top + 362, w: kw, h: 92 }, () => { kit = i; snd.tone(560, 50, 'sine', 0.08); }); });
      const d = t(`d_${(['hook', 'twist', 'dash'] as const)[kit]!}`); paragraph(ctx, d, cx, top + 474, half * 2, 15, '#EDEAFF', 600);
      const open = openTrial(); if (open > 0) { zones.button(ctx, { x: cx - half, y: top + 510, w: 52, h: 42, label: '‹' }, '#6D5BD0', '#3F338A', () => { trial--; }, trial > 0); zones.button(ctx, { x: cx + half - 52, y: top + 510, w: 52, h: 42, label: '›' }, '#6D5BD0', '#3F338A', () => { trial++; }, trial < open); text(ctx, t('trial', { n: trial }), cx, top + 522, 18, GOLD, 'center', 900); const td = t(`t_${trial}`); text(ctx, td, cx, top + 544, fit(ctx, td, half * 2 - 120, 14), '#D9D2FF', 'center', 600); }
      const run = game.getData<{ s: State; daily: boolean; offer?: Boon[] } | null>('run'); let y = top + 570;
      if (run?.s) { zones.button(ctx, { x: cx - half, y, w: half * 2, h: 60, label: t('resumeRun', { n: run.s.room }) }, '#22B573', '#12784A', () => { if (run.offer) { s = run.s; daily = run.daily; offer = run.offer; sync(); phase = 'boon'; since = 0; } else begin(run.s, run.daily); }); y += 74; }
      zones.button(ctx, { x: cx - half, y, w: half * 2, h: 60, label: t('play') }, run?.s ? '#6D5BD0' : '#22B573', run?.s ? '#3F338A' : '#12784A', () => newRun(false)); y += 74;
      zones.button(ctx, { x: cx - half, y, w: half * 2, h: 52, label: dailyBest() ? t('dailyB', { n: dailyBest() }) : t('daily') }, '#E0852E', '#8C4712', () => newRun(true)); y += 74;
      text(ctx, `${t('best')} ${game.best}   ·   ${t('deep', { n: game.getData<number>('deepest') ?? 0, max: ROOMS })}`, cx, y + 2, 16, '#CFC8F5', 'center', 700);
    };
    const boonCard = (ctx: Ctx, w: number, h: number) => {
      const cx = w / 2, half = Math.min(250, w / 2 - 18), y0 = h / 2 - 260; ctx.fillStyle = 'rgba(8,6,26,0.72)'; ctx.fillRect(0, 0, w, h); label(ctx, t('cleared'), cx, y0, 40, GOLD); text(ctx, t('pick'), cx, y0 + 42, 18, '#E4E0FA', 'center', 700);
      offer.forEach((b, i) => {
        const e = 1 - Math.pow(1 - Math.min(1, Math.max(0, since * 3 - i * 0.35)), 3), y = y0 + 78 + i * 138, x = cx - half + (1 - e) * 60, on = pickAt === i; ctx.save(); ctx.globalAlpha = e; ctx.fillStyle = '#1B1740'; roundRect(ctx, x, y + 5, half * 2, 122, 20); ctx.fill(); ctx.fillStyle = on ? '#5A51AE' : '#3C3580'; roundRect(ctx, x, y, half * 2, 122, 20); ctx.fill(); ctx.strokeStyle = on ? GOLD : 'rgba(255,255,255,0.25)'; ctx.lineWidth = 2.5; ctx.stroke();
        const col = b.b === 'skill' ? '#4FD1FF' : b.b === 'plus' ? GOLD : b.b === 'relic' ? '#D59BFF' : b.b === 'fuel' ? '#FFA23A' : '#7BE495', id = b.b === 'plus' ? s.skills[b.i]!.id : b.b === 'heal' || b.b === 'fuel' ? b.b : b.id; ctx.fillStyle = 'rgba(10,8,30,0.55)'; ctx.beginPath(); ctx.arc(x + 58, y + 61, 38, 0, 7); ctx.fill(); icon(ctx, id, x + 58, y + 61, 25, col);
        const head = b.b === 'plus' ? `${t(`s_${id}`)}+` : b.b === 'relic' ? t(`r_${id}`) : b.b === 'skill' ? t(`s_${id}`) : t(id), body = b.b === 'plus' ? t(`p_${id}`) : b.b === 'relic' ? t(`rd_${id}`) : b.b === 'skill' ? t(`d_${id}`) : t(`${id}D`); text(ctx, t(`b_${b.b}`), x + 112, y + 22, 13, col, 'left', 800); text(ctx, head, x + 112, y + 44, 21, '#fff', 'left', 900);
        ctx.save(); const tw = half * 2 - 128; ctx.font = '600 15px system-ui, sans-serif'; const words = body.split(' '); let ln = '', yy = y + 69; for (const q of words) { const nx = ln ? `${ln} ${q}` : q; if (ctx.measureText(nx).width > tw) { text(ctx, ln, x + 112, yy, 15, '#DCD7FA', 'left', 600); ln = q; yy += 19; } else ln = nx; } text(ctx, ln, x + 112, yy, 15, '#DCD7FA', 'left', 600); ctx.restore(); ctx.restore();
        zones.add({ x: cx - half, y, w: half * 2, h: 126 }, () => pick(i));
      });
      text(ctx, `${t('hero')} ${hero(s).hp}/${hero(s).max}   ·   ${t('beacon')} ${hearth(s).hp}/${hearth(s).max}`, cx, y0 + 514, 17, '#CFC8F5', 'center', 700);
    };
    const ending = (ctx: Ctx, w: number, h: number) => {
      const cx = w / 2, cw = Math.min(440, w - 36), ch = 372, e = 1 - Math.pow(1 - Math.min(1, since * 2.5), 3), y = (h - ch) / 2 + (1 - e) * 60, x = cx - cw / 2, win = s.over === 'won'; ctx.save(); ctx.globalAlpha = e; ctx.fillStyle = 'rgba(8,6,26,0.7)'; ctx.fillRect(0, 0, w, h); ctx.fillStyle = '#FBF7FF'; roundRect(ctx, x, y, cw, ch, 28); ctx.fill();
      drawUnit(ctx, win ? 'hearth' : foes(s)[0]?.kind ?? 'raider', cx, y + 62, 88, clock); const h1 = t(win ? 'won' : hearth(s).hp <= 0 ? 'lostFire' : 'lostHero'); text(ctx, h1, cx, y + 128, fit(ctx, h1, cw - 36, 30), '#241B4A', 'center', 900);
      const st: [string, string][] = [[t('score'), String(s.score)], [t('roomW'), `${s.room}/${ROOMS}`], [t('foesW'), String(s.kills)]]; st.forEach(([k, v], i) => { const sw = (cw - 60) / 3, sx = x + 20 + i * (sw + 10); ctx.fillStyle = '#EBE5F8'; roundRect(ctx, sx, y + 152, sw, 66, 14); ctx.fill(); text(ctx, k, sx + sw / 2, y + 170, fit(ctx, k, sw - 10, 14), '#6B6190', 'center', 700); text(ctx, v, sx + sw / 2, y + 197, fit(ctx, v, sw - 12, 25), '#241B4A', 'center', 900); });
      const l = win ? (s.trial < TRIALS && !daily ? t('opened', { n: s.trial + 1 }) : t('perfect')) : s.score >= game.best && s.score > 0 ? t('newBest', { score: s.score }) : t(`tipE${s.score % 4}`); text(ctx, l, cx, y + 238, fit(ctx, l, cw - 36, 15), '#6B6190', 'center', 700);
      if (since > 0.4) { zones.button(ctx, { x: x + 28, y: y + 258, w: cw - 56, h: 50, label: t('again2') }, '#22B573', '#12784A', () => newRun(daily)); zones.button(ctx, { x: x + 28, y: y + 318, w: cw - 56, h: 40, label: t('menu') }, '#6D5BD0', '#3F338A', () => { phase = 'menu'; since = 0; }); } ctx.restore();
    };
    // Hooks for the automated play test; not used by the game itself.
    if (new URLSearchParams(location.search).has('probe')) (window as unknown as { __probe: unknown }).__probe = { state: () => s, phase: () => phase, busy, tile: (p: number) => at(p), do: perform, end: finishTurn, pick, start: (seed: number, tr = 0, k = 0) => begin(startRun(seed, tr, k), false), jump: (room: number) => { while (s.room < room) { for (const b of boons(s).slice(0, 1)) take(s, b); nextRoom(s); } begin(s, false); } };

    return {
      onPointer(p) {
        if (p.kind === 'move') { if (phase === 'play' && p.pointerType === 'mouse') { const q = tileAt(p.x, p.y), u = unitAt(s, q); hover = u && u.id > 2 ? q : -1; } if (phase === 'boon') { pickAt = Math.floor((p.y - (game.height / 2 - 182)) / 138); } return; }
        if (p.kind === 'down' && p.button === 2) { sel = -1; return; }
        if (p.kind !== 'down' || zones.press(p.x, p.y)) return;
        if (phase === 'play') { const q = tileAt(p.x, p.y); if (q >= 0) tapTile(q); else sel = -1; }
      },
      onDirection(d: Direction) {
        const k = { up: 0, right: 1, down: 2, left: 3 }[d];
        if (phase === 'boon') { pickAt = (Math.max(pickAt, d === 'down' ? -1 : 1) + (d === 'down' || d === 'right' ? 1 : 2)) % 3; return; }
        if (!ready()) return;
        const h = hero(s).at;
        if (sel >= 0) { const l = targets(s, sel).filter((q) => (k === 0 ? yOf(q) < yOf(h) : k === 2 ? yOf(q) > yOf(h) : k === 1 ? xOf(q) > xOf(h) : xOf(q) < xOf(h))).sort((a, b) => dist(a, h) - dist(b, h)); if (l[0] !== undefined) perform({ k: 'skill', i: sel, to: l[0] }); return; }
        const to = step(h, k), u = unitAt(s, to); if (u && u.id > 2) { perform({ k: 'skill', i: s.skills.findIndex((q) => q.id === 'strike'), to }); return; } if (canStep(s, to)) perform({ k: 'step', to }); else if (!s.energy) say(t('tired'));
      },
      onAction() { if (phase === 'menu') { const run = game.getData<{ s: State; daily: boolean; offer?: Boon[] } | null>('run'); if (run?.s && !run.offer) begin(run.s, run.daily); else newRun(false); } else if (phase === 'boon') pick(Math.max(0, pickAt)); else if (phase === 'end') { if (since > 0.6) newRun(daily); } else finishTurn(); },
      onKey(c) { if (phase === 'boon' && /^Digit[123]$/.test(c)) pick(+c[5]! - 1); if (phase !== 'play') return; if (/^Digit[1-5]$/.test(c)) choose(+c[5]! - 1); if (c === 'KeyZ' || c === 'Backspace') undo(); },
      update(dt) {
        clock += dt; since += dt; noteT -= dt; shake = Math.max(0, shake - dt * 30); sparks.update(dt); let left = dt * (queue.length > 14 ? 1.6 : 1);
        while (queue.length && left > 0) { const q = queue[0]!, use = Math.min(left, q.len - q.at); q.at += use; left -= use; q.run(Math.min(1, q.at / q.len)); if (q.at >= q.len - 1e-6) { queue.shift(); q.end?.(); } }
        settle();
      },
      render(ctx) {
        const w = game.width, h = game.height; zones.clear(); if (!bg || bg.width !== Math.ceil(w) || bg.height !== Math.ceil(h)) { bg = document.createElement('canvas'); bg.width = Math.ceil(w); bg.height = Math.ceil(h); backdrop(bg.getContext('2d')!, w, h); } ctx.drawImage(bg, 0, 0, w, h);
        if (phase === 'menu') { menu(ctx, w, h); return; }
        ctx.save(); if (shake) ctx.translate(Math.sin(clock * 90) * shake * 0.5, Math.cos(clock * 77) * shake * 0.4); board(ctx); ctx.restore(); bars(ctx, w); panel(ctx, w, h); sparks.draw(ctx);
        if (phase === 'boon') { zones.clear(); boonCard(ctx, w, h); } if (phase === 'end') { zones.clear(); ending(ctx, w, h); }
      },
    };
  },
});
