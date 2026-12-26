import { Game, createI18n, hit, roundRect, text, type Button, type Scene } from '@magic-games/game-engine';
import { oval } from '../../lib/portrait';
import { Talk, say, wrap, type L, type Line } from '../../lib/story';
import { card, chunky, fit, label } from '../../lib/ui';
import { DRESS, T, chibi, cinder, flame, foe, glow, ground, hearth, house, snow, tree, vista } from './art';
import { COST, canLeave, foeAct, friends, goal, guardOf, heroAct, judge, maxEmber, maxHp, near, newBattle, newSave, present, score, settle, startOf, walk, willAttack, xpFor, type Act, type Battle, type Placed, type Save, type Timing } from './logic';
import { BRAM, CAST, ENDINGS, FOES, INTRO, LINES, MAPS, MEMORIES, finale, type Ending, type FoeKind } from './story';

const t = createI18n({
  en: { title: 'Emberwren', sub: 'The Long Winter', start: 'New story', cont: 'Continue', strike: 'Strike', flare: 'Flare', warm: 'Warm', mend: 'Mend', now: 'Tap when the ring closes!', dodge: 'Tap to dodge!', perfect: 'Perfect!', good: 'Good', miss: 'Missed', dodged: 'Dodged!', lv: 'Level {n}!', fell: 'Wren falls, and Cinder carries her back to the fire. You feel a little tougher.', talk: 'Talk', light: 'Light', rest: 'Rest', look: 'Look', ends: 'Endings', again: 'New story', the: 'The End', mem: 'Memories', friends: 'Warmed', how: 'Drag or use the arrow keys to walk', shut: 'The ice will not let you pass until the hearth burns.', first: 'Talk to Elder Bram first.', saved: 'Saved', guard: 'The guardian will not let you near the hearth.', cold: 'The cold strikes back…' },
  vi: { title: 'Emberwren', sub: 'Mùa Đông Bất Tận', start: 'Truyện mới', cont: 'Chơi tiếp', strike: 'Đánh', flare: 'Bùng cháy', warm: 'Sưởi ấm', mend: 'Hồi phục', now: 'Chạm khi vòng tròn khép lại!', dodge: 'Chạm để né!', perfect: 'Tuyệt đỉnh!', good: 'Tốt', miss: 'Trượt', dodged: 'Né được!', lv: 'Lên cấp {n}!', fell: 'Wren gục ngã, Cinder đưa cô về bên lò lửa. Bạn thấy mình cứng cáp hơn một chút.', talk: 'Nói chuyện', light: 'Thắp lửa', rest: 'Nghỉ', look: 'Xem', ends: 'Kết thúc', again: 'Truyện mới', the: 'Hết truyện', mem: 'Ký ức', friends: 'Đã sưởi ấm', how: 'Kéo ngón tay hoặc dùng phím mũi tên để đi', shut: 'Băng chắn lối cho tới khi lò lửa được thắp.', first: 'Hãy gặp trưởng làng Bram trước.', saved: 'Đã lưu', guard: 'Thần hộ vệ không cho bạn tới gần lò lửa.', cold: 'Cái lạnh đánh trả…' },
});
const vi = t.lang === 'vi', s$ = (l: L) => l[vi ? 1 : 0];
const ACTS: { a: Act; c: string; d: string }[] = [{ a: 'strike', c: '#DC2626', d: '#7F1D1D' }, { a: 'warm', c: '#F59E0B', d: '#92400E' }, { a: 'flare', c: '#EA580C', d: '#7C2D12' }, { a: 'mend', c: '#16A34A', d: '#14532D' }];
type Phase = 'menu' | 'hero' | 'text' | 'foe' | 'end';
interface Fight { b: Battle; id: string; phase: Phase; act: Act; clock: number; ring: number; tapped: Timing | null; msg: string; wait: number; hurtFoe: number; hurtHero: number; next: 'foe' | 'menu'; lunge: number; foeLunge: number }

new Game({
  id: 'emberwren', title: 'Emberwren', width: 560, height: 560, fluid: true, capabilities: { gamepad: false },
  createScene(game): Scene {
    const old = game.getData<Save | null>('story') ?? undefined;
    let s = newSave(), mode: 'title' | 'world' | 'battle' | 'finale' | 'end' = 'title', clock = 0, since = 0, fade = 1, step = 0, face = 1, back = false, moving = false, warmR = 0, toast = '', toastT = 0, shake = 0, cool = 0, ending: Ending = 'hearth', f: Fight | null = null, pick = 0, target: Placed | null = null, dawn = 0;
    let fx = { x: 0, y: 0 }, cam = { x: 0, y: 0 }, stick: { x: number; y: number; dx: number; dy: number; t: number; id: number } | null = null, hot: { b: Button; go: () => void }[] = [];
    const keys = new Set<string>(), sparks: { x: number; y: number; vx: number; vy: number; l: number; c: string }[] = [], nums: { x: number; y: number; s: string; c: string; l: number }[] = [];
    const VOICE: Record<string, number> = { cinder: 520, bram: 200, oda: 400, pip: 720, rook: 300, tobb: 180, maren: 460, sister: 440, wren: 600 };
    const talk = new Talk(CAST, vi, (w) => game.sound.tone(VOICE[w ?? ''] ?? 340, 28, 'triangle', 0.05));
    const save = () => game.setData('story', { ...s }), tell = (m: string) => { toast = m; toastT = 2.6; };
    const btn = (b: Button, go: () => void) => { hot.push({ b, go }); return b; };
    const lit = () => s.lit.includes(s.map);
    const burst = (x: number, y: number, n: number, cols: string[], v = 260) => { for (let i = 0; i < n; i++) { const a = Math.random() * 7, p = Math.random() * v; sparks.push({ x, y, vx: Math.cos(a) * p, vy: Math.sin(a) * p - 80, l: 0.5 + Math.random() * 0.7, c: cols[i % cols.length]! }); } };
    const arrive = () => { warmR = lit() ? 3000 : 0; fx = { x: s.x - 0.6, y: s.y }; cam = { x: s.x * T, y: s.y * T }; fade = 1; };
    const begin = (fresh: boolean) => { s = fresh ? newSave() : { ...newSave(), ...old }; mode = 'world'; since = 0; arrive(); game.sdk.gameStart(); if (fresh) { save(); talk.start(INTRO, () => tell(t('how'))); } };
    const enter = (id: string, kind: FoeKind) => { stick = null; keys.clear(); f = { b: newBattle(kind, s), id, phase: 'menu', act: 'strike', clock: 0, ring: 1, tapped: null, msg: '', wait: 0, hurtFoe: 0, hurtHero: 0, next: 'foe', lunge: 0, foeLunge: 0 }; mode = 'battle'; fade = 1; pick = 0; game.sound.chord([220, 277, 330], 220, 'sawtooth'); };
    const chat = (lines: Line[], done?: () => void) => { stick = null; keys.clear(); talk.start(lines, done); };
    const theEnd = () => { const got = new Set(game.getData<Ending[]>('ends') ?? []); got.add(ending); game.setData('ends', [...got]); game.setData('story', null); game.recordScore(score(s)); game.sdk.gameOver(score(s)); mode = 'end'; since = 0; };
    const goFinale = () => { mode = 'finale'; fade = 1; dawn = 0; talk.start(finale(friends(s), s.foes.queen === 'thaw', (e) => { ending = e; dawn = 0.001; game.sound.chord([392, 494, 587, 784], 400); }), theEnd); };

    function use(p: Placed): void {
      const e = p.e, L2 = LINES;
      if (e.t === 'npc') {
        if (e.id === 'bram') { if (s.flags.includes('bram')) chat(L2.bram2!); else chat(BRAM, () => { s.flags.push('bram'); save(); }); } else if (e.id === 'pip') {
          if (s.flags.includes('marble')) chat(L2.pip3!); else if (s.flags.includes('bird')) chat(L2.pipBird!, () => { s.flags.push('marble'); save(); game.sound.chord([523, 659, 784]); }); else chat(L2.pip!);
        } else chat(L2[e.id]!);
      } else if (e.t === 'memory') { game.sound.chord([659, 784, 988], 300, 'sine'); burst(p.x * T + 30, p.y * T + 20, 24, ['#BAE6FD', '#fff', '#C4B5FD']); s.mem.push(e.id); s.hp = Math.min(maxHp(s), s.hp + 3); save(); chat([{ t: MEMORIES[e.id]! }]); } else if (e.t === 'bird') { s.flags.push('bird'); save(); game.sound.chord([784, 988]); chat(L2.bird!); } else if (e.t === 'hearth') {
        const g = guardOf(s.map);
        if (s.map === 'spire') return;
        if (lit() || s.map === 'village') { s.hp = maxHp(s); save(); tell(t('saved')); game.sound.chord([392, 523]); return; }
        if (g && !s.foes[g]) { tell(t('guard')); return; }
        s.lit.push(s.map); s.hp = maxHp(s); warmR = 1; save(); shake = 0.4; game.sound.chord([262, 330, 392, 523, 659], 420); burst(p.x * T + 30, p.y * T, 60, ['#FDE047', '#F97316', '#fff'], 460); chat(s.map === 'wood' ? L2.woodLit! : L2.lakeLit!);
      }
    }
    function bump(): void {
      for (const p of present(s)) {
        const d = Math.hypot(p.x + 0.5 - s.x, p.y + 0.5 - s.y), e = p.e;
        if (e.t === 'foe' && cool <= 0 && d < (FOES[e.kind].big ? 2.3 : 0.95)) { const go = () => enter(e.id, e.kind); if (LINES[e.kind] && FOES[e.kind].big) chat(LINES[e.kind]!, go); else go(); return; }
        if (e.t === 'exit' && d < 1.15) {
          if (canLeave(s)) { s.map = e.to; Object.assign(s, startOf(e.to)); s.hp = maxHp(s); save(); arrive(); game.sdk.levelStart(['village', 'wood', 'lake', 'spire'].indexOf(e.to) + 1); tell(s$(MAPS[e.to].name)); game.sound.tone(330, 300, 'triangle', 0.12, 500); return; }
          if (toastT <= 0) tell(t(s.map === 'village' ? 'first' : 'shut'));
        }
      }
    }

    // ---- Battle flow ----
    const RING = 0.95;
    function act(a: Act): void { if (!f || f.phase !== 'menu' || f.b.ember < COST[a]) { if (f) game.sound.tone(140, 80, 'square', 0.06); return; } f.act = a; f.phase = 'hero'; f.clock = 0; f.tapped = null; }
    function ringTap(): void {
      if (!f || f.tapped || (f.phase !== 'hero' && f.phase !== 'foe') || f.clock < 0.15) return;
      f.tapped = judge(f.clock - f.ring); if (f.tapped === 'miss' && f.clock < f.ring * 0.35) { f.tapped = null; return; }
      if (f.phase === 'hero') resolveHero(); else resolveFoe();
    }
    const spot = () => { const w = game.width, h = game.height, wide = w > h * 1.15; return wide ? { hero: [w * 0.27, h * 0.7, 2.3], foe: [w * 0.7, h * 0.71, 1.22] } : { hero: [w * 0.27, h * 0.62, 2], foe: [w * 0.66, h * 0.5, 1.45] }; };
    function resolveHero(): void {
      if (!f) return; const k = f.tapped ?? 'miss', n = heroAct(f.b, s, f.act, k), p = spot(), fxy = [p.foe[0]!, p.foe[1]! - 80 * p.foe[2]!] as const;
      f.lunge = 0.35; const word = t(k), col = k === 'perfect' ? '#FDE047' : k === 'good' ? '#A7F3D0' : '#CBD5E1';
      nums.push({ x: p.hero[0]!, y: p.hero[1]! - 190, s: word, c: col, l: 1.1 });
      if (f.act === 'mend') { nums.push({ x: p.hero[0]!, y: p.hero[1]! - 120, s: `+${n}`, c: '#86EFAC', l: 1.2 }); game.sound.chord([523, 659, 784]); burst(p.hero[0]!, p.hero[1]! - 60, 20, ['#86EFAC', '#FDE68A'], 160); } else if (f.act === 'warm') { game.sound.chord(k === 'perfect' ? [440, 554, 659, 880] : [440, 554], 220, 'sine'); burst(fxy[0], fxy[1], k === 'perfect' ? 36 : 18, ['#FDBA74', '#FDE68A', '#F472B6'], 180); const lines = FOES[f.b.kind].warm; f.msg = s$(lines[Math.min(lines.length - 1, Math.floor(f.b.warmth / f.b.need * lines.length))]!); } else { f.hurtFoe = 0.5; shake = k === 'perfect' ? 0.4 : 0.2; nums.push({ x: fxy[0], y: fxy[1] - 40, s: String(n), c: '#FFFFFF', l: 1.2 }); game.sound.tone(k === 'perfect' ? 320 : 220, 160, 'sawtooth', 0.16, 70); burst(fxy[0], fxy[1], 26, f.act === 'flare' ? ['#FDE047', '#F97316', '#EF4444'] : ['#E0F2FE', '#7DD3FC'], 340); }
      if (f.act !== 'warm') f.msg = ''; f.phase = 'text'; f.next = 'foe'; f.wait = f.act === 'warm' ? 1.5 : 0.8;
    }
    function resolveFoe(): void {
      if (!f) return; const k = f.tapped ?? 'miss', p = spot(), big = f.b.charging, n = foeAct(f.b, s, k); f.foeLunge = 0.35; f.phase = 'text'; f.next = 'menu'; f.wait = 0.8; f.msg = '';
      if (n === 0) { nums.push({ x: p.hero[0]!, y: p.hero[1]! - 170, s: t('dodged'), c: '#FDE047', l: 1.1 }); game.sound.tone(700, 120, 'sine', 0.12, 1100); } else { nums.push({ x: p.hero[0]!, y: p.hero[1]! - 150, s: `-${n}`, c: k === 'good' ? '#FED7AA' : '#FCA5A5', l: 1.2 }); f.hurtHero = 0.5; shake = big ? 0.6 : 0.25; game.sound.tone(130, 200, 'square', 0.13, 60); }
    }
    function after(): void {
      if (!f) return; const { b } = f;
      if (b.over) { finishBattle(); return; }
      if (b.kind === 'queen' && !b.half && (b.hp < b.max / 2 || b.warmth > b.need / 2)) { b.half = true; talk.start(LINES.half!); }
      if (f.next === 'menu') { f.phase = 'menu'; return; }
      // Hero has just acted: now the foe.
      if (!willAttack(b)) { foeAct(b, s, 'miss'); f.msg = s$(FOES[b.kind].big!); f.phase = 'text'; f.wait = 1.5; f.next = 'menu'; game.sound.tone(90, 700, 'sawtooth', 0.12, 160); return; }
      f.phase = 'foe'; f.clock = 0; f.tapped = null; f.ring = RING / FOES[b.kind].speed;
    }
    function finishBattle(): void {
      if (!f) return; const { b, id } = f, res = b.over!, up = settle(b, s, id), lines: Line[] = [];
      if (res === 'lost') { lines.push(say('', 'Wren falls, and Cinder carries her back to the fire. You feel a little tougher.', 'Wren gục ngã, Cinder đưa cô về bên lò lửa. Bạn thấy mình cứng cáp hơn một chút.')); game.sound.tone(300, 700, 'triangle', 0.15, 80); Object.assign(s, startOf(s.map)); } else { const quiet: L = b.kind === 'queen' ? FOES.queen.thaw : FOES[b.kind].big ? ['The guardian breaks apart and sleeps under the snow. The wind sounds lonely.', 'Thần hộ vệ vỡ ra và ngủ vùi dưới tuyết. Tiếng gió nghe thật cô đơn.'] : ['It shatters into quiet snow.', 'Nó vỡ tan thành tuyết lặng.'];
        lines.push({ t: res === 'thaw' ? FOES[b.kind].thaw : quiet }); game.sound.chord(res === 'thaw' ? [523, 659, 784, 1047] : [330, 392, 523], 260); }
      if (up) lines.push(say('cinder:smile', `You burn a little brighter! Level ${s.lv}.`, `Cháu rực sáng hơn rồi! Lên cấp ${s.lv}.`)); 
      f.phase = 'end'; cool = 1.2; if (b.kind !== 'queen' || res === 'lost') save();
      talk.start(lines, () => { f = null; mode = 'world'; fade = 1; if (res === 'lost') arrive(); if (b.kind === 'queen' && res !== 'lost') goFinale(); });
    }

    // ---- Drawing ----
    const bar = (ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, k: number, c: string, bg = 'rgba(15,23,42,0.7)') => { ctx.fillStyle = bg; roundRect(ctx, x, y, w, h, h / 2); ctx.fill(); if (k > 0.01) { ctx.fillStyle = c; roundRect(ctx, x + 2, y + 2, Math.max(h - 4, (w - 4) * Math.min(1, k)), h - 4, h / 2 - 2); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,0.28)'; roundRect(ctx, x + 6, y + 4, Math.max(2, (w - 12) * Math.min(1, k)), (h - 4) * 0.3, 3); ctx.fill(); } };
    const embers = (ctx: CanvasRenderingContext2D, x: number, y: number, n: number, max: number) => { for (let i = 0; i < max; i++) { ctx.globalAlpha = i < n ? 1 : 0.22; flame(ctx, x + i * 21, y + 9, 0.42, i < n ? clock + i : 0); } ctx.globalAlpha = 1; };
    function world(ctx: CanvasRenderingContext2D, w: number, h: number): void {
      const M = MAPS[s.map], W = M.rows[0]!.length * T, H = M.rows.length * T, cx = W < w ? W / 2 : Math.max(w / 2, Math.min(W - w / 2, cam.x)), cy = H < h ? H / 2 : Math.max(h / 2, Math.min(H - h / 2, cam.y)), ox = w / 2 - cx, oy = h / 2 - cy, ents = present(s), hp = ents.find((p) => p.e.t === 'hearth')!, hx = hp.x * T + 30, hy = hp.y * T + 30, isWarm = (x: number, y: number) => Math.hypot(x - hx, y - hy) < warmR;
      ctx.fillStyle = s.map === 'spire' ? '#4A5F92' : lit() ? '#4C8A45' : '#7E9CC2'; ctx.fillRect(0, 0, w, h); ctx.save(); ctx.translate(ox, oy);
      ctx.drawImage(ground(s.map, false), 0, 0, W, H);
      if (warmR > 0) { ctx.save(); ctx.beginPath(); ctx.arc(hx, hy, warmR, 0, 7); ctx.clip(); ctx.drawImage(ground(s.map, true), 0, 0, W, H); ctx.restore(); if (warmR < 1700) { ctx.strokeStyle = 'rgba(253,224,71,0.7)'; ctx.lineWidth = 14; ctx.beginPath(); ctx.arc(hx, hy, warmR, 0, 7); ctx.stroke(); } }
      const items: { y: number; d: () => void }[] = [], see = (x: number, y: number) => x + ox > -160 && x + ox < w + 160 && y + oy > -60 && y + oy < h + 220;
      let hv = 0;
      M.rows.forEach((r, y) => [...r].forEach((c, x) => {
        const px = x * T, py = y * T;
        if (c === '^') { const v = hv++; if (see(px, py)) items.push({ y: py + T * 2 - 8, d: () => ctx.drawImage(house(isWarm(px, py), v), px - 10, py - 62, 200, 190) }); }
        if (!see(px, py)) return;
        if (c === '#') items.push({ y: py + 50, d: () => ctx.drawImage(tree(s.map, isWarm(px, py), x * 7 + y * 3), px - 15 + ((x * 13 + y * 7) % 9) - 4, py - 62, 90, 122) });
        if (c === 'i' && !lit()) items.push({ y: py + 50, d: () => { ctx.fillStyle = 'rgba(147,214,250,0.85)'; roundRect(ctx, px + 1, py - 24, 58, 80, 10); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.fillRect(px + 10, py - 16, 8, 60); } });
      }));
      const near2 = !talk.active ? target : null;
      for (const p of ents) {
        const px = p.x * T + 30, py = p.y * T + 44, e = p.e;
        if (e.t === 'npc') items.push({ y: py, d: () => { chibi(ctx, px, py, 1.12, DRESS[e.id]!, s.x * T < px ? -1 : 1, false, 0, clock + p.x); if (e.id === 'bram' && !s.flags.includes('bram')) label(ctx, '!', px, py - 98 + Math.sin(clock * 5) * 4, 36, '#FDE047'); if (e.id === 'pip' && s.flags.includes('bird') && !s.flags.includes('marble')) label(ctx, '!', px, py - 84 + Math.sin(clock * 5) * 4, 36, '#FDE047'); } });
        if (e.t === 'hearth') items.push({ y: py, d: () => hearth(ctx, px, py - 4, lit() || s.map === 'village', s.map === 'spire', clock) });
        if (e.t === 'memory') items.push({ y: py, d: () => { glow(ctx, px, py - 22, 60, 'rgba(165,180,252,0.8)'); ctx.save(); ctx.translate(px, py - 26 + Math.sin(clock * 2) * 5); ctx.rotate(Math.sin(clock) * 0.2); ctx.fillStyle = '#C7D2FE'; ctx.beginPath(); ctx.moveTo(0, -20); ctx.lineTo(12, 0); ctx.lineTo(0, 20); ctx.lineTo(-12, 0); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.beginPath(); ctx.moveTo(0, -20); ctx.lineTo(3, 0); ctx.lineTo(0, 20); ctx.lineTo(-12, 0); ctx.fill(); ctx.restore(); } });
        if (e.t === 'bird') items.push({ y: py, d: () => { glow(ctx, px, py - 10, 34, 'rgba(253,224,71,0.5)'); oval(ctx, px, py - 8, 14, 9, '#B7793F'); oval(ctx, px + 11, py - 17, 8, 7, '#C98F53'); ctx.fillStyle = '#F59E0B'; ctx.fillRect(px + 18, py - 18, 7, 4); oval(ctx, px + 13, py - 18, 1.6, 2, '#1F1720'); oval(ctx, px - 3, py - 10, 8, 4, '#8B5A2B'); } });
        if (e.t === 'foe') { const big = !!FOES[e.kind].big, wob = big ? 0 : Math.sin(clock * 0.9 + p.x) * 16; items.push({ y: py, d: () => { glow(ctx, px + wob, py - 30, big ? 130 : 60, 'rgba(125,211,252,0.45)'); foe(ctx, e.kind, px + wob, py, big ? (e.kind === 'queen' ? 0.8 : 0.72) : 0.62, clock + p.x, 0); } }); }
      }
      // Guardians you warmed stay as friends beside their hearth.
      const g = guardOf(s.map); if (g && s.foes[g] === 'thaw') items.push({ y: hy + 10, d: () => foe(ctx, g as FoeKind, hx - 110, hy + 14, 0.6, clock, 1) });
      const px = s.x * T, py = s.y * T + 8; items.push({ y: py, d: () => chibi(ctx, px, py, 1.12, DRESS.wren!, face, back, moving ? step : 0, clock) }, { y: fx.y * T + 8, d: () => cinder(ctx, fx.x * T, fx.y * T + 8, 0.95, face, clock, moving) });
      items.sort((a, b) => a.y - b.y).forEach((i) => i.d());
      for (const p of sparks) { ctx.globalAlpha = Math.min(1, p.l * 2); oval(ctx, p.x, p.y, 4, 4, p.c); } ctx.globalAlpha = 1; ctx.restore();
      // Cold light around the ember, daylight once the hearth burns.
      const sx = px + ox, sy = py + oy - 20, day = Math.min(1, warmR / 900), dark = ctx.createRadialGradient(sx, sy, 60, sx, sy, 430), a = (s.map === 'village' ? 0.5 : 0.62) * (1 - day);
      if (a > 0.02) { dark.addColorStop(0, 'rgba(255,170,80,0.10)'); dark.addColorStop(0.35, `rgba(16,28,78,${a * 0.35})`); dark.addColorStop(1, `rgba(10,18,60,${a})`); ctx.fillStyle = dark; ctx.fillRect(0, 0, w, h); for (const p of ents) if (p.e.t === 'hearth' && s.map === 'village') glow(ctx, p.x * T + 30 + ox, p.y * T + oy, 200, 'rgba(251,146,60,0.35)'); }
      snow(ctx, w, h, clock, 1 - day, cam.x, cam.y);
      if (day > 0.5) for (let i = 0; i < 16; i++) oval(ctx, ((i * 97 + clock * 16) % (w + 40)) - 20, (i * 61 + Math.sin(clock + i) * 30) % h, 4, 2.6, i % 2 ? 'rgba(249,168,212,0.85)' : 'rgba(253,230,138,0.9)', clock + i);
      if (near2) { const u = near2.e, word = u.t === 'npc' ? t('talk') : u.t === 'hearth' ? t(lit() || s.map === 'village' ? 'rest' : 'light') : t('look'), x = near2.x * T + 30 + ox, y = near2.y * T + oy - (u.t === 'npc' ? 58 : 44); if (!(u.t === 'hearth' && s.map === 'spire')) { ctx.font = '900 20px system-ui'; const bw = ctx.measureText(word).width + 30; ctx.fillStyle = '#FDE68A'; roundRect(ctx, x - bw / 2, y - 18, bw, 36, 14); ctx.fill(); ctx.beginPath(); ctx.moveTo(x - 7, y + 17); ctx.lineTo(x + 7, y + 17); ctx.lineTo(x, y + 27); ctx.fill(); text(ctx, word, x, y + 1, 20, '#7C2D12', 'center', 900); btn({ x: x - bw / 2 - 12, y: y - 30, w: bw + 24, h: 110, label: word }, () => use(near2)); } }
      // HUD
      ctx.fillStyle = 'rgba(11,16,40,0.72)'; roundRect(ctx, 10, 10, 250, 74, 18); ctx.fill(); oval(ctx, 44, 47, 25, 25, '#C2503A'); text(ctx, String(s.lv), 44, 49, 26, '#fff', 'center', 900); bar(ctx, 80, 20, 168, 22, s.hp / maxHp(s), '#EF4444'); text(ctx, `${s.hp}/${maxHp(s)}`, 164, 32, 15, '#fff', 'center', 900); bar(ctx, 80, 45, 168, 10, s.xp / xpFor(s.lv), '#FBBF24'); text(ctx, `${t('mem')} ${s.mem.length}/5`, 80, 69, 15, '#C7D2FE', 'left', 800);
      const go = s$(goal(s)), gw = Math.min(w - 290, 400), gl = wrap(ctx, go, gw - 28, 18, 800); ctx.fillStyle = 'rgba(11,16,40,0.72)'; roundRect(ctx, w - gw - 10, 10, gw, gl.length * 23 + 20, 16); ctx.fill(); gl.forEach((l, i) => text(ctx, l, w - 24, 32 + i * 23, 18, '#FDE68A', 'right', 800));
      if (stick && Math.hypot(stick.dx, stick.dy) > 8) { ctx.globalAlpha = 0.35; oval(ctx, stick.x, stick.y, 56, 56, '#0B1020'); ctx.globalAlpha = 0.7; const d = Math.hypot(stick.dx, stick.dy), k = Math.min(1, 42 / d); oval(ctx, stick.x + stick.dx * k, stick.y + stick.dy * k, 24, 24, '#FDE68A'); ctx.globalAlpha = 1; }
    }
    function battle(ctx: CanvasRenderingContext2D, w: number, h: number): void {
      if (!f) return; const { b } = f, p = spot(), wide = w > h * 1.15, info = FOES[b.kind], heat = b.over === 'thaw' ? 1 : b.warmth / b.need * 0.85;
      vista(ctx, w, h, s.map, clock, heat * 0.55); snow(ctx, w, h, clock, 1 - heat);
      const lu = Math.sin(Math.max(0, f.lunge) / 0.35 * Math.PI) * 60, fl = Math.sin(Math.max(0, f.foeLunge) / 0.35 * Math.PI) * 70, [hx, hy, hs] = p.hero as [number, number, number], [ex, ey, es] = p.foe as [number, number, number], size = FOES[b.kind].big ? (b.kind === 'queen' ? 1.05 : b.kind === 'serpent' ? 0.8 : 0.88) : 1.15;
      if (b.charging) glow(ctx, ex, ey - 90, 230, 'rgba(96,165,250,0.8)', 0.7 + Math.sin(clock * 12) * 0.3);
      ctx.globalAlpha = b.over === 'beat' ? Math.max(0, 1 - since) : 1; if (b.over !== 'beat') since = 0; foe(ctx, b.kind, ex - fl, ey, es * size, clock, heat, Math.max(0, f.hurtFoe)); ctx.globalAlpha = 1;
      if (b.warmth > 0) glow(ctx, ex, ey - 80, 180, 'rgba(251,146,60,0.5)', heat);
      cinder(ctx, hx - 70, hy + 14, hs * 0.75, 1, clock, false); ctx.save(); if (b.over === 'lost') { ctx.translate(hx, hy); ctx.rotate(-1.3); ctx.translate(-hx, -hy); } chibi(ctx, hx + lu + Math.sin(f.hurtHero * 60) * Math.max(0, f.hurtHero) * 16, hy, hs, DRESS.wren!, 1, false, f.lunge > 0 ? clock * 14 : 0, clock); ctx.restore();
      // Foe panel: health and warmth race to the finish.
      const pw = Math.min(w - 24, 430), x = wide ? w - pw - 14 : (w - pw) / 2; ctx.fillStyle = 'rgba(11,16,40,0.8)'; roundRect(ctx, x, 12, pw, 92, 18); ctx.fill(); const nm = s$(info.name); text(ctx, nm, x + 18, 32, fit(ctx, nm, pw - 36, 22), '#E0F2FE', 'left', 900); flame(ctx, x + 26, 95, 0.4, clock); text(ctx, '♥', x + 26, 58, 20, '#7DD3FC', 'center', 900); bar(ctx, x + 44, 48, pw - 62, 18, b.hp / b.max, '#38BDF8'); bar(ctx, x + 44, 75, pw - 62, 18, b.warmth / b.need, '#F59E0B');
      const narrow = !wide, row = narrow ? 2 : 4, mw = Math.min(w - 24, narrow ? 536 : 820), bw = (mw - (row - 1) * 10) / row, bh = 58, top = h - (narrow ? 2 : 1) * (bh + 12) - 8, mx = (w - mw) / 2;
      const sy = narrow ? top - 62 : 12, sx = narrow ? mx : 14, sw = narrow ? mw : 330; ctx.fillStyle = 'rgba(11,16,40,0.8)'; roundRect(ctx, sx, sy, sw, narrow ? 50 : 72, 16); ctx.fill(); text(ctx, `Wren ${s.lv}`, sx + 14, sy + (narrow ? 26 : 22), 18, '#FDE9C9', 'left', 900); const bx = narrow ? sx + 96 : sx + 96; bar(ctx, bx, sy + (narrow ? 14 : 11), narrow ? sw * 0.4 : 220, 22, s.hp / maxHp(s), '#EF4444'); text(ctx, `${s.hp}/${maxHp(s)}`, bx + (narrow ? sw * 0.2 : 110), sy + (narrow ? 26 : 23), 15, '#fff', 'center', 900); embers(ctx, narrow ? sx + sw - maxEmber(s) * 21 : sx + 110, sy + (narrow ? 26 : 52), b.ember, maxEmber(s));
      if (f.phase === 'menu' && !talk.active) ACTS.forEach(({ a, c, d }, i) => {
        const can = b.ember >= COST[a], r = btn({ x: mx + (i % row) * (bw + 10), y: top + Math.floor(i / row) * (bh + 12), w: bw, h: bh, label: t(a) }, () => act(a)); ctx.globalAlpha = can ? 1 : 0.45; if (i === pick) { ctx.fillStyle = '#FDE68A'; roundRect(ctx, r.x - 4, r.y - 4, r.w + 8, r.h + 14, 21); ctx.fill(); } chunky(ctx, COST[a] ? { ...r, label: '' } : r, c, d); if (COST[a]) { text(ctx, r.label, r.x + r.w / 2 - 28, r.y + r.h / 2 + 1, fit(ctx, r.label, r.w - 96, 25), '#fff', 'center', 900); for (let k = 0; k < COST[a]; k++) flame(ctx, r.x + r.w - 58 + k * 17, r.y + 39, 0.38, clock + k); } ctx.globalAlpha = 1;
      });
      if (f.phase === 'hero' || f.phase === 'foe') {
        const mine = f.phase === 'hero', [cx, cy] = mine && f.act !== 'mend' ? [ex, ey - 78 * es] : [hx, hy - 38 * hs], k = 1 - f.clock / f.ring, r = 44 + Math.max(-0.3, k) * 150, col = mine ? (f.act === 'mend' ? '#4ADE80' : '#FDE047') : '#F87171', close = Math.abs(f.clock - f.ring) < 0.17;
        ctx.fillStyle = 'rgba(5,10,30,0.35)'; ctx.fillRect(0, 0, w, h); ctx.lineWidth = close ? 13 : 7; ctx.strokeStyle = '#fff'; ctx.beginPath(); ctx.arc(cx, cy, 44, 0, 7); ctx.stroke(); ctx.lineWidth = 9; ctx.strokeStyle = col; ctx.beginPath(); ctx.arc(cx, cy, Math.max(4, r), 0, 7); ctx.stroke(); label(ctx, t(mine ? 'now' : 'dodge'), w / 2, h - 60, fit(ctx, t(mine ? 'now' : 'dodge'), w - 40, 32), col);
      }
      if (f.msg && f.phase === 'text') { const ls = wrap(ctx, f.msg, Math.min(w - 80, 640), 23, 700), mw2 = Math.min(w - 40, 690), y = h - 40 - ls.length * 31; ctx.fillStyle = 'rgba(11,16,40,0.88)'; roundRect(ctx, (w - mw2) / 2, y - 14, mw2, ls.length * 31 + 28, 18); ctx.fill(); ls.forEach((l, i) => text(ctx, l, w / 2, y + 16 + i * 31, 23, '#FDE9C9', 'center', 700)); }
      for (const q of sparks) { ctx.globalAlpha = Math.min(1, q.l * 2); oval(ctx, q.x, q.y, 5, 5, q.c); } ctx.globalAlpha = 1;
      for (const n of nums) label(ctx, n.s, n.x, n.y - (1.2 - n.l) * 50, 38, n.c);
    }
    /** Summit scene: the choice, then each ending changes the light. */
    function summit(ctx: CanvasRenderingContext2D, w: number, h: number): void {
      const made = dawn > 0, warm = !made ? 0 : ending === 'crown' ? 0.25 * dawn : dawn; vista(ctx, w, h, 'spire', clock, warm); const gy = h * 0.64, k = Math.min(1.7, h / 420); hearth(ctx, w / 2, gy - 26, made && ending === 'hearth', true, clock);
      if (made && ending === 'lamps') for (let i = 0; i < 46; i++) { const a = i * 2.4, r = dawn * (60 + i * 13), x = w / 2 + Math.cos(a + clock * 0.1) * r * 1.3, y = h * 0.4 - Math.abs(Math.sin(a)) * r * 0.5 + Math.sin(clock * 2 + i) * 6; glow(ctx, x, y, 30, 'rgba(253,186,116,0.9)'); oval(ctx, x, y, 3.5, 4.5, '#FFF7CD'); }
      if (friends(s)) { foe(ctx, 'stag', w * 0.84, gy + 10, 0.72 * k, clock, 1); ctx.save(); ctx.translate(w * 0.15, 0); ctx.scale(-1, 1); foe(ctx, 'serpent', 0, gy + 8, 0.66 * k, clock, 1); ctx.restore(); }
      chibi(ctx, w / 2 + 62 * k, gy + 34, k * 1.15, DRESS.sister!, -1, false, 0, clock); chibi(ctx, w / 2 - 62 * k, gy + 34, k * 1.15, made && ending === 'crown' ? { ...DRESS.wren!, crown: '#BAE6FD' } : DRESS.wren!, 1, false, 0, clock + 1); if (!(made && ending === 'lamps')) cinder(ctx, w / 2 - 112 * k, gy + 40, k, 1, clock, false); snow(ctx, w, h, clock, 1 - warm);
    }

    return {
      update(dt) {
        clock += dt; since += dt; fade = Math.max(0, fade - dt * 2); shake = Math.max(0, shake - dt); toastT -= dt; cool -= dt; talk.update(dt);
        if (dawn > 0) dawn = Math.min(1, dawn + dt * 0.35);
        for (let i = sparks.length - 1; i >= 0; i--) { const p = sparks[i]!; p.l -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 260 * dt; if (p.l <= 0) sparks.splice(i, 1); }
        for (let i = nums.length - 1; i >= 0; i--) if ((nums[i]!.l -= dt) <= 0) nums.splice(i, 1);
        if (mode === 'world') {
          if (warmR > 0 && warmR < 3000) warmR += dt * (200 + warmR * 0.9);
          let dx = 0, dy = 0; if (!talk.active && fade < 0.6) {
            if (keys.has('ArrowLeft') || keys.has('KeyA')) dx--; if (keys.has('ArrowRight') || keys.has('KeyD')) dx++; if (keys.has('ArrowUp') || keys.has('KeyW')) dy--; if (keys.has('ArrowDown') || keys.has('KeyS')) dy++;
            if (stick && Math.hypot(stick.dx, stick.dy) > 12) { dx = stick.dx; dy = stick.dy; }
          }
          const d = Math.hypot(dx, dy); moving = d > 0;
          if (moving) { const v = 4.3 * dt / d; walk(s, dx * v, dy * v); step += dt * 13; if (Math.abs(dx) > 0.2 * d) face = dx < 0 ? -1 : 1; back = dy < -0.7 * d; bump(); }
          const gx = s.x - face * 0.75, gy = s.y + 0.05, gd = Math.hypot(gx - fx.x, gy - fx.y), m = Math.min(1, dt * (gd > 3 ? 20 : 5)); fx.x += (gx - fx.x) * m; fx.y += (gy - fx.y) * m;
          cam.x += (s.x * T - cam.x) * Math.min(1, dt * 6); cam.y += (s.y * T - cam.y) * Math.min(1, dt * 6); if (mode === 'world') { const n = near(s); target = n && n.e.t !== 'foe' && n.e.t !== 'exit' ? n : null; }
        } else if (mode === 'battle' && f && !talk.active) {
          f.clock += dt; f.hurtFoe -= dt; f.hurtHero -= dt; f.lunge -= dt; f.foeLunge -= dt;
          if (f.phase === 'hero') { f.ring = 0.85; if (f.clock > f.ring + 0.2) { f.tapped = 'miss'; resolveHero(); } } else if (f.phase === 'foe') { if (f.clock > f.ring + 0.18) { f.tapped = 'miss'; resolveFoe(); } } else if (f.phase === 'text' && (f.wait -= dt) <= 0) after();
        }
      },
      render(ctx) {
        const w = game.width, h = game.height; hot = []; ctx.save(); if (shake > 0) ctx.translate(Math.sin(clock * 90) * 12 * shake, Math.cos(clock * 77) * 9 * shake);
        if (mode === 'world') world(ctx, w, h); else if (mode === 'battle') battle(ctx, w, h); else if (mode === 'title') {
          vista(ctx, w, h, 'spire', clock, 0.12); snow(ctx, w, h, clock, 1); const wide = w > h * 1.15, k = Math.min(2.6, h / 260), gx = wide ? w * 0.72 : w / 2, gy = wide ? h * 0.84 : h * 0.64, cx = wide ? w * 0.34 : w / 2; glow(ctx, gx, gy - 40, 260, 'rgba(251,146,60,0.55)'); chibi(ctx, gx - 20, gy, k, DRESS.wren!, 1, false, 0, clock); cinder(ctx, gx + 74, gy + 8, k * 0.95, -1, clock, false);
          label(ctx, t('title'), cx, h * (wide ? 0.25 : 0.13), Math.min(80, w * 0.12), '#FDE68A'); label(ctx, t('sub'), cx, h * (wide ? 0.25 : 0.13) + 58, 29, '#E0F2FE'); const bw = 270; let y = h * (wide ? 0.5 : 0.74);
          if (old) { chunky(ctx, btn({ x: cx - bw / 2, y, w: bw, h: 64, label: t('cont') }, () => begin(false)), '#EA580C', '#7C2D12'); y += 84; } chunky(ctx, btn({ x: cx - bw / 2, y, w: bw, h: old ? 54 : 68, label: t('start') }, () => begin(true)), old ? '#475569' : '#EA580C', old ? '#1E293B' : '#7C2D12'); const e = (game.getData<Ending[]>('ends') ?? []).length; if (e) label(ctx, `${t('ends')} ${e}/3`, cx, y + 88, 20, '#E2E8F0');
        } else { summit(ctx, w, h); if (mode === 'end') { const thaw = Object.values(s.foes).filter((r) => r === 'thaw').length; btn(card(ctx, w, h, { title: s$(ENDINGS[ending].n), badge: t('the'), accent: '#EA580C', shade: '#7C2D12', stats: [[t('friends'), `${thaw}/${Object.keys(s.foes).length}`], [t('mem'), `${s.mem.length}/5`], [t('ends'), `${(game.getData<Ending[]>('ends') ?? []).length}/3`]], button: t('again') }, since * 1.6), () => { if (since > 0.6) game.restart(); }); } }
        ctx.restore(); talk.draw(ctx, w, h);
        if (toastT > 0 && !talk.active) { ctx.save(); ctx.globalAlpha = Math.min(1, toastT * 3); const ls = wrap(ctx, toast, w - 90, 24, 800); ls.forEach((l, i) => label(ctx, l, w / 2, h - 70 - (ls.length - 1 - i) * 32, 24, '#FDE68A')); ctx.restore(); }
        if (fade > 0) { ctx.fillStyle = `rgba(230,242,255,${fade})`; ctx.fillRect(0, 0, w, h); }
      },
      onPointer(p) {
        if (p.kind === 'down') {
          if (talk.active) { talk.tap(p.x, p.y); return; }
          const b = [...hot].reverse().find((q) => hit(q.b, p.x, p.y)); if (b) { b.go(); return; }
          if (mode === 'battle') { ringTap(); return; }
          if (mode === 'world' && !stick) stick = { x: p.x, y: p.y, dx: 0, dy: 0, t: clock, id: p.pointerId ?? 0 };
        } else if (p.kind === 'move' && stick?.id === (p.pointerId ?? 0)) { stick.dx = p.x - stick.x; stick.dy = p.y - stick.y; } else if (p.kind === 'release' && stick?.id === (p.pointerId ?? 0)) stick = null;
      },
      onAction() {
        if (talk.active) { talk.key('ok'); return; }
        if (mode === 'title') begin(!old); else if (mode === 'world' && target) use(target); else if (mode === 'battle' && f) { if (f.phase === 'menu') act(ACTS[pick]!.a); else ringTap(); }
      },
      onDirection(d) { if (talk.active) talk.key(d); else if (mode === 'battle') pick = (pick + (d === 'left' || d === 'up' ? 3 : 1)) % 4; },
      onKey(c) { keys.add(c); },
      onKeyUp(c) { keys.delete(c); },
    };
  },
});
