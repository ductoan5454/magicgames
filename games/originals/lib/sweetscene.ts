import { Game, createI18n, roundRect, text, type Scene } from '@magic-games/game-engine';
import { fit, label } from './ui';
import { Progress, Sparks, Zones, endCard, levelMap } from './levels';
import type { Tile } from './sweetgrid';

type Ctx = CanvasRenderingContext2D;
export interface Beam { i: number; k: string; to?: number }
export interface Happening { gone: { i: number; c: number; sp: string }[]; hits: number[]; made: number[]; beams: Beam[]; gained: number; cheer?: number }
export interface Board<P extends Tile> { level: number; grid: (P | null)[]; hole: boolean[]; goals: { k: string; n: number }[]; moves: number; score: number }
/** What a sweets puzzle has to provide; the scene handles the map, animation, boosters, hints and results. */
export interface SweetGame<P extends Tile, S extends Board<P>> {
  id: string; title: string; name: { en: string; vi: string }; cols: number; rows: number; levels: number; input: 'swap' | 'tap'; tips: { en: string[]; vi: string[] };
  accent: string; shade: string; path: string; colors: string[]; tray: string; trayAlt: string;
  newLevel(level: number, seed: number): S;
  /** Player move. b is only used by swap games. */
  act(s: S, a: number, b: number): boolean;
  near(a: number, b: number): boolean;
  step(s: S): Happening | null; fall(s: S): { id: number; i: number; drop: number; born: boolean }[];
  won(s: S): boolean; stars(s: S): number; hint(s: S): number[] | null; reshuffle(s: S): void; pick(s: S, i: number): boolean; movable(s: S, i: number): boolean;
  backdrop(ctx: Ctx, w: number, h: number): void; under?(ctx: Ctx, s: S, i: number, x: number, y: number, z: number, clock: number): void;
  piece(ctx: Ctx, p: P, z: number, clock: number): void; over?(ctx: Ctx, s: S, i: number, x: number, y: number, z: number, clock: number): void; goal(ctx: Ctx, g: S['goals'][number], z: number): void;
}
const WORDS = {
  en: { play: 'Level', moves: 'Moves', win: 'Level complete!', lose: 'Out of moves', next: 'Next level', retry: 'Try again', map: 'Level map', left: 'Goal not reached yet', pts: '{n} points', bonus: '+{n} for spare moves', mixed: 'No moves: mixing!', w1: 'Sweet!', w2: 'Delicious!', w3: 'Marvellous!', spoon: 'Spoon', mix: 'Mix', tapOne: 'Tap one piece to scoop it up' },
  vi: { play: 'Màn', moves: 'Lượt', win: 'Qua màn!', lose: 'Hết lượt rồi', next: 'Màn tiếp theo', retry: 'Chơi lại', map: 'Bản đồ màn', left: 'Chưa đủ mục tiêu', pts: '{n} điểm', bonus: '+{n} thưởng lượt dư', mixed: 'Hết nước đi: trộn lại!', w1: 'Ngọt quá!', w2: 'Ngon tuyệt!', w3: 'Đỉnh của chóp!', spoon: 'Muỗng', mix: 'Trộn', tapOne: 'Chạm một viên để múc đi' },
};
export function runSweets<P extends Tile, S extends Board<P>>(g: SweetGame<P, S>): void {
  const t = createI18n(WORDS), vi = t.lang === 'vi', title = vi ? g.name.vi : g.name.en, tips = vi ? g.tips.vi : g.tips.en, N = g.cols * g.rows;
  new Game({
    id: g.id, title: g.title, width: 560, height: 800, fluid: true, capabilities: { gamepad: false, keyboard: false },
    singleTouch: true,
    createScene(game): Scene {
      const prog = new Progress(game, g.levels), zones = new Zones(), sparks = new Sparks();
      let phase: 'map' | 'play' | 'end' = 'map', page = Math.floor((prog.open - 1) / 20), clock = 0, since = 0, s: S = g.newLevel(prog.open, Date.now() >>> 0);
      let stage: 'idle' | 'swap' | 'boom' | 'fall' = 'idle', wait = 0, chain = 0, idle = 0, sel = -1, down = -1, spoon = false, result = { won: false, stars: 0, bonus: 0 }, shake = 0;
      let kit = game.getData<{ spoon: number; mix: number }>('kit') ?? { spoon: 3, mix: 3 };
      interface Spr { x: number; y: number; vy: number; pop: number; wob: number } const spr = new Map<number, Spr>(), dying: { p: P; x: number; y: number; t: number }[] = [], beams: (Beam & { t: number })[] = [], hits: { i: number; t: number }[] = []; let nudge: { a: number; b: number; t: number } | null = null, bg: HTMLCanvasElement | null = null;
      const box = () => { const w = game.width, h = game.height, z = Math.min((w - 20) / g.cols, (h - 222) / g.rows); return { z, x: (w - z * g.cols) / 2, y: 128 + (h - 222 - z * g.rows) / 2 }; };
      const at = (i: number) => { const b = box(); return { x: b.x + (i % g.cols + 0.5) * b.z, y: b.y + (Math.floor(i / g.cols) + 0.5) * b.z }; };
      const cell = (x: number, y: number) => { const b = box(), c = Math.floor((x - b.x) / b.z), r = Math.floor((y - b.y) / b.z); return c >= 0 && r >= 0 && c < g.cols && r < g.rows ? r * g.cols + c : -1; };
      const go = (level: number) => {
        s = g.newLevel(level, (Date.now() ^ (level * 99991)) >>> 0); phase = 'play'; stage = 'idle'; since = idle = 0; sel = down = -1; spoon = false; spr.clear(); dying.length = beams.length = hits.length = 0;
        s.grid.forEach((p, i) => { if (p) { const q = at(i); spr.set(p.id, { x: q.x, y: q.y - 260 - Math.random() * 90, vy: 0, pop: 1, wob: 0 }); } }); game.sdk.gameStart(); game.sdk.levelStart(level); game.sound.chord([392, 523, 659], 90);
      };
      const finish = (won: boolean) => {
        phase = 'end'; since = 0; const bonus = won ? s.moves * 60 : 0, stars = won ? g.stars(s) : 0; s.score += bonus; result = { won, stars, bonus };
        if (won) { if (prog.finish(s.level, stars, s.score) && s.level % 3 === 0) { kit = { spoon: kit.spoon + 1, mix: kit.mix + 1 }; game.setData('kit', kit); } game.sdk.levelComplete(s.level, s.score); game.sdk.submitScore(prog.total); game.sound.chord([523, 659, 784, 1047, 1319], 200); for (let i = 0; i < 10; i++) sparks.burst(game.width * Math.random(), game.height * (0.2 + Math.random() * 0.4), g.colors[i % g.colors.length]!, 8, 260); } else { game.sdk.gameOver(prog.total); game.sound.tone(330, 420, 'triangle', 0.14, 160); }
      };
      const begin = () => { chain = 0; stage = 'swap'; wait = g.input === 'swap' ? 0.17 : 0.02; idle = 0; sel = -1; };
      const settle = () => {
        const moved = g.fall(s); for (const m of moved) { const q = at(m.i), k = spr.get(m.id); if (!k) spr.set(m.id, { x: q.x, y: q.y - m.drop * box().z, vy: 0, pop: m.drop ? 1 : 0, wob: 0 }); } stage = 'fall'; wait = 0.12;
      };
      const next = () => {
        const e = g.step(s);
        if (!e) {
          stage = 'idle'; if (g.won(s)) { finish(true); return; } if (s.moves <= 0) { finish(false); return; }
          if (!g.hint(s)) { g.reshuffle(s); const q = box(); sparks.say(game.width / 2, q.y + q.z * 4, t('mixed'), 30, '#FFF3B0'); game.sound.chord([330, 392, 330], 80); } return;
        }
        chain++; for (const k of e.gone) { const q = at(k.i); sparks.burst(q.x, q.y, g.colors[k.c % g.colors.length] ?? '#fff', e.gone.length > 24 ? 3 : 5); }
        // Pieces that just left the board shrink away; ones created by the match pop in.
        const alive = new Set(s.grid.map((p) => p?.id)); for (const [id, k] of spr) if (!alive.has(id)) { const o = last.get(id); if (o) dying.push({ p: o, x: k.x, y: k.y, t: 0 }); spr.delete(id); }
        for (const i of e.made) { const p = s.grid[i], q = at(i); if (p) spr.set(p.id, { x: q.x, y: q.y, vy: 0, pop: 0, wob: 0 }); }
        for (const b of e.beams) beams.push({ ...b, t: 0 }); for (const i of e.hits) hits.push({ i, t: 0 }); if (e.beams.length) shake = Math.min(1, 0.35 + e.beams.length * 0.12);
        if (e.gained && e.gone[0]) { const m = e.gone[e.gone.length >> 1]!, q = at(m.i); sparks.say(q.x, q.y, `+${e.gained}`, Math.min(40, 20 + e.gone.length)); } const big = e.cheer ?? chain; if (big >= 3) sparks.say(game.width / 2, box().y + box().z * 3, t(big >= 5 ? 'w3' : big === 4 ? 'w2' : 'w1'), 44, '#FFE066');
        const f = 392 * Math.pow(1.122, Math.min(9, chain * 2)); game.sound.chord([f, f * 1.26], 90); if (e.beams.length) game.sound.noise(260, 0.12, 700); if (e.hits.length) game.sound.tone(240, 70, 'square', 0.05);
        stage = 'boom'; wait = e.beams.length ? 0.3 : 0.2;
      };
      let last = new Map<number, P>();
      const press = (i: number) => {
        if (i < 0 || stage !== 'idle') return;
        if (spoon) { if (g.pick(s, i)) { spoon = false; kit.spoon--; game.setData('kit', kit); const q = at(i); sparks.burst(q.x, q.y, '#fff', 12); for (const id of [...spr.keys()]) if (!s.grid.some((p) => p?.id === id)) spr.delete(id); game.sound.tone(700, 120, 'triangle', 0.12, 300); settle(); chain = 0; } return; }
        if (!g.movable(s, i)) return;
        if (g.input === 'tap') { if (g.act(s, i, i)) begin(); else { nudge = { a: i, b: i, t: 0 }; game.sound.tone(180, 70, 'triangle', 0.08); } return; }
        if (sel >= 0 && sel !== i && g.near(sel, i)) { trySwap(sel, i); return; } sel = sel === i ? -1 : i; down = i; game.sound.tone(560, 30, 'sine', 0.06);
      };
      const trySwap = (a: number, b: number) => { down = sel = -1; if (!s.grid[a] || !s.grid[b]) return; if (g.act(s, a, b)) { game.sound.tone(480, 60, 'triangle', 0.08, 620); begin(); } else { nudge = { a, b, t: 0 }; game.sound.tone(190, 90, 'triangle', 0.09); } };
      return {
        onPointer(p) {
          if (p.kind === 'down') { if (zones.press(p.x, p.y)) { down = -1; return; } if (phase === 'play') press(cell(p.x, p.y)); }
          if (p.kind === 'move' && down >= 0 && stage === 'idle' && phase === 'play') { const q = at(down), dx = p.x - q.x, dy = p.y - q.y, z = box().z; if (Math.max(Math.abs(dx), Math.abs(dy)) > z * 0.55) { const c = down % g.cols, to = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? (c < g.cols - 1 ? down + 1 : -1) : c ? down - 1 : -1) : dy > 0 ? down + g.cols : down - g.cols; if (to >= 0 && to < N) trySwap(down, to); else down = -1; } }
          if (p.kind === 'release') down = -1;
        },
        update(dt) {
          clock += dt; since += dt; sparks.update(dt); shake = Math.max(0, shake - dt * 3); if (nudge && (nudge.t += dt * 4) > 1) nudge = null;
          for (const l of [dying, beams, hits] as { t: number }[][]) { for (const x of l) x.t += dt * (l === dying ? 6 : 3.2); for (let i = l.length - 1; i >= 0; i--) if (l[i]!.t >= 1) l.splice(i, 1); }
          let busy = false; const z = box().z;
          s.grid.forEach((p, i) => { if (!p) return; const q = at(i); let k = spr.get(p.id); if (!k) { k = { x: q.x, y: q.y, vy: 0, pop: 0, wob: 0 }; spr.set(p.id, k); } k.pop = Math.min(1, k.pop + dt * 6); k.wob = Math.max(0, k.wob - dt * 4); k.x += (q.x - k.x) * Math.min(1, dt * 20); if (k.y < q.y - 1) { k.vy += z * 46 * dt; k.y += k.vy * dt; if (k.y >= q.y) { if (k.vy > z * 5) k.wob = 1; k.y = q.y; k.vy = 0; } else if (q.y - k.y > 3) busy = true; } else { k.y += (q.y - k.y) * Math.min(1, dt * 20); k.vy = 0; } });
          if (phase !== 'play') return; if (stage === 'idle') { idle += dt; return; } wait -= dt; if (wait > 0) return;
          if (stage === 'swap') next(); else if (stage === 'boom') settle(); else if (!busy) next();
        },
        render(ctx) {
          const w = game.width, h = game.height; zones.clear();
          if (!bg || bg.width !== Math.ceil(w) || bg.height !== Math.ceil(h)) { bg = document.createElement('canvas'); bg.width = Math.ceil(w); bg.height = Math.ceil(h); g.backdrop(bg.getContext('2d')!, w, h); }
          ctx.drawImage(bg, 0, 0, w, h);
          if (phase === 'map') { levelMap(ctx, w, h, zones, prog, page, clock, { title, accent: g.accent, shade: g.shade, path: g.path, play: t('play') }, go, (p) => { page = p; }); return; }
          const b = box(), jx = shake ? Math.sin(clock * 70) * shake * 5 : 0;
          // HUD
          zones.button(ctx, { x: 12, y: 14, w: 56, h: 50, label: '☰' }, g.accent, g.shade, () => { phase = 'map'; page = Math.floor((prog.open - 1) / 20); });
          label(ctx, t('level', { n: s.level }), 44, 84, 18, '#fff', 'center', g.shade);
          ctx.fillStyle = 'rgba(255,255,255,0.93)'; const gw = Math.min(w - 170, 330); roundRect(ctx, w / 2 - gw / 2, 12, gw, 84, 22); ctx.fill();
          s.goals.forEach((q, i) => { const x = w / 2 + (i - (s.goals.length - 1) / 2) * (gw / Math.max(3, s.goals.length)); ctx.save(); ctx.translate(x, 40); g.goal(ctx, q, 46); ctx.restore(); if (q.n > 0) text(ctx, String(q.n), x, 79, 21, '#1E2544', 'center', 900); else { ctx.strokeStyle = '#16A34A'; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x - 9, 79); ctx.lineTo(x - 2, 86); ctx.lineTo(x + 10, 72); ctx.stroke(); } });
          ctx.fillStyle = g.shade; ctx.beginPath(); ctx.arc(w - 44, 50, 36, 0, 7); ctx.fill(); ctx.fillStyle = s.moves <= 5 ? '#FFE3E3' : '#fff'; ctx.beginPath(); ctx.arc(w - 44, 46, 34, 0, 7); ctx.fill(); text(ctx, String(s.moves), w - 44, 40, 30, s.moves <= 5 ? '#DC2626' : '#1E2544', 'center', 900); text(ctx, t('moves'), w - 44, 62, 12, '#5B6785', 'center', 800);
          label(ctx, String(s.score), w / 2, 109, 20, '#fff', 'center', g.shade);
          // Tray
          ctx.save(); ctx.translate(jx, 0); for (let i = 0; i < N; i++) if (!s.hole[i]) { const x = b.x + (i % g.cols) * b.z, y = b.y + Math.floor(i / g.cols) * b.z; ctx.fillStyle = g.tray; roundRect(ctx, x - 4, y - 4, b.z + 8, b.z + 8, 14); ctx.fill(); }
          for (let i = 0; i < N; i++) if (!s.hole[i]) { const q = at(i); ctx.fillStyle = (i % g.cols + Math.floor(i / g.cols)) % 2 ? g.tray : g.trayAlt; ctx.fillRect(q.x - b.z / 2, q.y - b.z / 2, b.z, b.z); g.under?.(ctx, s, i, q.x, q.y, b.z, clock); }
          const glow = stage === 'idle' && phase === 'play' ? (idle > 6 ? g.hint(s) ?? [] : []) : [], show = new Set(glow);
          if (sel >= 0) { const q = at(sel); ctx.strokeStyle = '#fff'; ctx.lineWidth = 4; roundRect(ctx, q.x - b.z / 2 + 3, q.y - b.z / 2 + 3, b.z - 6, b.z - 6, 12); ctx.stroke(); }
          last = new Map(); ctx.save(); ctx.beginPath(); ctx.rect(b.x - 6, b.y - 6, b.z * g.cols + 12, b.z * g.rows + 12); ctx.clip();
          s.grid.forEach((p, i) => {
            if (!p) return; last.set(p.id, { ...p }); const k = spr.get(p.id); if (!k) return; let x = k.x, y = k.y; if (nudge && (nudge.a === i || nudge.b === i)) { const o = at(nudge.a === i ? nudge.b : nudge.a), q = at(i), f = Math.sin(nudge.t * Math.PI) * 0.35; if (nudge.a === nudge.b) x += Math.sin(nudge.t * 18) * 4; else { x += (o.x - q.x) * f; y += (o.y - q.y) * f; } }
            const pulse = show.has(i) ? 1 + Math.sin(clock * 9) * 0.07 : i === sel ? 1.08 : 1, sq = Math.sin(k.wob * Math.PI) * 0.12; ctx.save(); ctx.translate(x, y + sq * b.z * 0.4); ctx.scale(k.pop * pulse * (1 + sq), k.pop * pulse * (1 - sq)); g.piece(ctx, p, b.z, clock); ctx.restore();
          });
          for (const d of dying) { ctx.save(); ctx.translate(d.x, d.y); ctx.globalAlpha = 1 - d.t; ctx.scale(1 + d.t * 0.35, 1 + d.t * 0.35); g.piece(ctx, d.p, b.z, clock); ctx.restore(); } ctx.restore();
          for (let i = 0; i < N; i++) if (g.over) { const q = at(i); g.over(ctx, s, i, q.x, q.y, b.z, clock); }
          for (const k of hits) { const q = at(k.i); ctx.globalAlpha = 1 - k.t; ctx.strokeStyle = '#fff'; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(q.x, q.y, b.z * (0.3 + k.t * 0.4), 0, 7); ctx.stroke(); }
          for (const k of beams) {
            const q = at(k.i), a = 1 - k.t; ctx.globalAlpha = a; ctx.fillStyle = '#fff'; ctx.strokeStyle = '#FFF6C9'; const th = b.z * 0.42 * a;
            if (k.k === 'h') { roundRect(ctx, b.x, q.y - th / 2, b.z * g.cols, th, th / 2); ctx.fill(); } else if (k.k === 'v') { roundRect(ctx, q.x - th / 2, b.y, th, b.z * g.rows, th / 2); ctx.fill(); } else if (k.to !== undefined) { const e = at(k.to), f = Math.min(1, k.t * 1.4); ctx.lineWidth = 6; ctx.setLineDash([4, 12]); ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(q.x, q.y); ctx.quadraticCurveTo((q.x + e.x) / 2 + 40, Math.min(q.y, e.y) - 60, q.x + (e.x - q.x) * f, q.y + (e.y - q.y) * f); ctx.stroke(); ctx.setLineDash([]); } else { const r = b.z * (k.k === 'big' ? 3 : k.k === 'rain' || k.k === 'fan' ? 4.5 : 1.8) * (0.3 + k.t * 0.8); ctx.lineWidth = b.z * 0.35 * a; ctx.beginPath(); ctx.arc(q.x, q.y, r, 0, 7); ctx.stroke(); }
          }
          ctx.restore(); ctx.globalAlpha = 1; sparks.draw(ctx);
          // Boosters
          const y = h - 72, can = phase === 'play' && stage === 'idle'; if (spoon) { ctx.strokeStyle = '#FFE066'; ctx.lineWidth = 5; roundRect(ctx, w / 2 - 164, y - 4, 156, 58, 20); ctx.stroke(); }
          zones.button(ctx, { x: w / 2 - 160, y, w: 148, h: 48, label: `${t('spoon')} ×${kit.spoon}` }, g.accent, g.shade, () => { if (can) spoon = !spoon; }, kit.spoon > 0);
          zones.button(ctx, { x: w / 2 + 12, y, w: 148, h: 48, label: `${t('mix')} ×${kit.mix}` }, g.accent, g.shade, () => { if (can) { kit.mix--; game.setData('kit', kit); g.reshuffle(s); idle = 0; game.sound.chord([440, 554, 440], 70); } }, kit.mix > 0);
          const tip = spoon ? t('tapOne') : s.level <= tips.length ? tips[s.level - 1]! : ''; if (tip && phase === 'play') label(ctx, tip, w / 2, h - 88, fit(ctx, tip, w - 24, 17), '#fff', 'center', g.shade);
          if (phase === 'end' && since > 0.45) endCard(ctx, w, h, zones, { title: t(result.won ? 'win' : 'lose'), stars: result.stars, lines: result.won ? [t('pts', { n: s.score }), ...(result.bonus ? [t('bonus', { n: result.bonus })] : [])] : [t('left')], since: since - 0.45, main: t(result.won && s.level < g.levels ? 'next' : 'retry'), other: t('map'), accent: g.accent, shade: g.shade, go: () => go(result.won && s.level < g.levels ? s.level + 1 : s.level), back: () => { phase = 'map'; page = Math.floor((prog.open - 1) / 20); } });
        },
      };
    },
  });
}
