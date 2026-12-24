import { Game, createI18n, hit, roundRect, text, type Button, type Scene } from '@magic-games/game-engine';
import { bust, oval } from '../../lib/portrait';
import { Talk, wrap, type L } from '../../lib/story';
import { card, chunky, fit, label } from '../../lib/ui';
import { FLAG_ORDER, SH, SW, flag, front, island, scene } from './art';
import { BEAMS, Case, HEARTS, newMirrors, trace, type Mirrors, type Save } from './logic';
import { CAST, CLUES, DEDUCTION, ENDINGS, FLAGS, INTRO, PLACES, RESCUE, TESTIMONY, finale, type Clue, type Ending, type Place, type Suspect } from './story';

const t = createI18n({
  en: { title: 'Fogbell Mystery', sub: 'The Vanished Keeper', start: 'New case', cont: 'Continue', book: 'Notebook', hint: 'Hint', solve: 'Solve the case', more: 'Ask more', show: 'Show evidence', leave: 'Leave', pick: 'Which clue proves this is a lie?', empty: 'No clues yet. Tap things in the room.', open: 'Open', drawer: 'The year she first shone', padlock: 'The thing you hear in the fog', beam: 'Tap the mirrors. Guide the light to the ship!', closed: 'Case closed', rank: 'Rank', wrong: 'Mistakes', ends: 'Endings', again: 'New case', said: 'That is all I have to say.', lie: 'Caught!', no: 'It stays shut.', close: 'Close', tap: 'Tap a clue to read it' },
  vi: { title: 'Bí Ẩn Hải Đăng', sub: 'Người gác đèn mất tích', start: 'Vụ án mới', cont: 'Chơi tiếp', book: 'Sổ tay', hint: 'Gợi ý', solve: 'Phá án', more: 'Hỏi thêm', show: 'Đưa bằng chứng', leave: 'Rời đi', pick: 'Manh mối nào vạch trần câu nói dối này?', empty: 'Chưa có manh mối. Hãy chạm vào đồ vật trong phòng.', open: 'Mở', drawer: 'Năm nàng toả sáng lần đầu', padlock: 'Thứ nghe thấy trong sương mù (tiếng Anh)', beam: 'Chạm để xoay gương. Đưa ánh sáng tới con tàu!', closed: 'Vụ án khép lại', rank: 'Hạng', wrong: 'Lần sai', ends: 'Kết thúc', again: 'Vụ án mới', said: 'Tôi chỉ có thể nói đến thế thôi.', lie: 'Nói dối!', no: 'Khoá vẫn không mở.', close: 'Đóng', tap: 'Chạm vào manh mối để đọc' },
});
const vi = t.lang === 'vi', s = (l: L) => l[vi ? 1 : 0];
type Mode = 'title' | 'room' | 'question' | 'book' | 'solve' | 'drawer' | 'padlock' | 'beam' | 'end';
const INK = '#0B1020', GOLD = '#FBBF24', PAPER = '#F5EBD3';

new Game({
  id: 'fogbell-mystery', title: 'Fogbell Mystery', width: 560, height: 560, fluid: true, capabilities: { gamepad: false },
  createScene(game): Scene {
    const old = game.getData<Save | null>('case') ?? undefined;
    let c = new Case(), mode: Mode = 'title', clock = 0, since = 0, who: Suspect = 'tilly', at = 0, choosing = false, open: Clue | null = null, dials = [0, 0, 0, 0], mirrors: Mirrors = new Map(), beamWin = 0, ending: Ending = 'trust';
    let flash = 0, shake = 0, toast = '', toastT = 0, fade = 1, pulse = '', pulseT = 0, slam = 0, pointer = { x: 0, y: 0 }, view = { x: 0, y: 0, k: 1 };
    let hot: { b: Button; go: () => void }[] = [];
    const talk = new Talk(CAST, vi, (w) => game.sound.tone(({ tilly: 620, vera: 430, brack: 170, finch: 300, orin: 220 } as Record<string, number>)[w ?? ''] ?? 380, 28, 'triangle', 0.05));
    const set = (m: Mode) => { mode = m; since = 0; toastT = 0; }, save = () => game.setData('case', c.save());
    const say = (m: string) => { toast = m; toastT = 2.4; }, good = () => game.sound.chord([523, 659, 784]), bad = () => { game.sound.tone(150, 260, 'sawtooth', 0.12, 80); shake = 0.35; };
    const go = (p: Place) => { c.place = p; fade = 1; set('room'); save(); game.sound.tone(260, 120, 'triangle', 0.1, 330); };
    const begin = (fresh: boolean) => { c = new Case(fresh ? undefined : old); c.beam = Math.min(c.beam, BEAMS.length - 1); set('room'); fade = 1; game.sdk.gameStart(); if (fresh) { talk.start(INTRO); save(); } else if (c.flags.has('free')) { mirrors = newMirrors(c.beam); set('beam'); } };
    const story = (r: ReturnType<Case['examine']>) => { const n = c.clues.size; talk.start(r.lines ?? [], () => { if (r.puzzle) { dials = [0, 0, 0, 0]; set(r.puzzle); } }); if (n) game.sound.tone(520, 60, 'sine', 0.08); save(); };
    const person = (id: Suspect | 'orin') => {
      if (id === 'orin') { talk.start(RESCUE, () => { c.flags.add('free'); save(); mirrors = newMirrors(c.beam); set('beam'); }); return; }
      if (c.done(id)) { talk.start([{ who: id, mood: 'sad', t: ['That is all I have to say.', 'Tôi chỉ có thể nói đến thế thôi.'] }]); return; }
      who = id; at = 0; choosing = false; set('question');
    };
    const present = (k: Clue) => {
      const before = c.mistakes, r = c.present(who, at, k); choosing = false; save();
      if (r.ok) { slam = 1.3; flash = 1; shake = 0.3; game.sound.chord([330, 494, 660, 880], 240, 'square'); set('room'); talk.start(r.lines); } else { if (c.mistakes > before) bad(); talk.start(r.lines); }
    };
    const answer = (i: number) => { const r = c.answer(i); save(); if (r.ok) good(); else bad(); talk.start(r.lines, () => { if (c.asked >= DEDUCTION.length) go('pier'); }); };
    const finish = () => { const got = new Set(game.getData<Ending[]>('ends') ?? []); got.add(ending); game.setData('ends', [...got]); game.setData('case', null); game.recordScore(c.score()); game.sdk.gameOver(c.score()); set('end'); };
    const btn = (b: Button, f: () => void) => { hot.push({ b, go: f }); return b; };
    const round = (ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number, fill: string, stroke?: string, lw = 3) => { ctx.fillStyle = fill; roundRect(ctx, x, y, w, h, r); ctx.fill(); if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); } };

    function room(ctx: CanvasRenderingContext2D, w: number, h: number): void {
      // The picture fills the space between the bars; on phones it is as wide as the screen.
      const topBar = 62, bottom = 84, row = w > 850, k = Math.min(w / SW, (h - topBar - bottom) / SH), x = (w - SW * k) / 2, y = topBar + Math.max(0, (h - topBar - bottom - SH * k) * 0.42);
      view = { x, y, k };
      const ck = Math.max(w / SW, h / SH) * 1.15; ctx.save(); ctx.translate((w - SW * ck) / 2, (h - SH * ck) / 2); ctx.scale(ck, ck); scene(ctx, c.place); ctx.restore(); ctx.fillStyle = 'rgba(9,13,28,0.84)'; ctx.fillRect(0, 0, w, h);
      ctx.save(); ctx.beginPath(); ctx.rect(x, y, SW * k, SH * k); ctx.clip(); ctx.translate(x, y); ctx.scale(k, k);
      scene(ctx, c.place);
      const ps = PLACES[c.place];
      for (const p of ps.people) if (c.place !== 'boat' || !c.flags.has('free')) { oval(ctx, p.x, p.y + 6, 70 * p.s, 10, 'rgba(0,0,0,0.3)'); bust(ctx, p.x, p.y, p.s, CAST[p.id]!.look, p.id === 'tilly' && !c.done('tilly') ? 'sad' : 'calm', 0, clock + p.x); }
      front(ctx, c.place, clock);
      if (!talk.active) {
        for (const q of ps.spots) {
          const seen = c.flags.has(`seen:${q.id}`), big = pulse === q.id && pulseT > 0, a = 0.5 + 0.5 * Math.sin(clock * 3 + q.x);
          ctx.strokeStyle = big ? '#FDE047' : seen ? 'rgba(226,232,240,0.28)' : `rgba(253,230,138,${0.45 + a * 0.4})`; ctx.lineWidth = big ? 6 : 3; ctx.setLineDash(seen && !big ? [4, 8] : []); ctx.beginPath(); ctx.arc(q.x, q.y, Math.max(20, q.r * 0.62) + a * 3 + (big ? 8 : 0), 0, 7); ctx.stroke(); ctx.setLineDash([]);
          if (!seen) { oval(ctx, q.x, q.y, 6 + a * 2, 6 + a * 2, '#FDE68A'); }
          const hover = Math.hypot((pointer.x - x) / k - q.x, (pointer.y - y) / k - q.y) < q.r;
          if (hover || big) label(ctx, s(q.n), q.x, q.y - q.r - 12, 20);
        }
        for (const p of ps.people) { const by = p.y - 212 * p.s + Math.sin(clock * 3) * 4, d = p.id !== 'orin' && c.done(p.id); round(ctx, p.x - 26, by - 18, 52, 36, 14, d ? 'rgba(148,163,184,0.7)' : pulse === p.id && pulseT > 0 ? '#FDE047' : '#F8FAFC'); for (let i = -1; i < 2; i++) oval(ctx, p.x + i * 12, by, 4, 4, INK); label(ctx, s(CAST[p.id]!.name), p.x, p.y + 14, 19, CAST[p.id]!.color); }
      }
      ctx.restore();
      ctx.strokeStyle = '#B98A45'; ctx.lineWidth = 3; ctx.strokeRect(x, y, SW * k, SH * k);
      // Top bar: goal, clock, trust.
      ctx.fillStyle = 'rgba(11,16,32,0.96)'; ctx.fillRect(0, 0, w, topBar);
      const m = c.minutes, time = `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`;
      text(ctx, time, 18, 24, 24, m > 280 ? '#FCA5A5' : '#FDE68A', 'left', 900); for (let i = 0; i < HEARTS; i++) oval(ctx, 25 + i * 17, 48, 6, 6, i < c.hearts ? '#F87171' : '#334155');
      const goal = s(c.next().goal); text(ctx, `▸ ${goal}`, w - 18, topBar / 2, fit(ctx, `▸ ${goal}`, w - 150, 23), '#F8FAFC', 'right', 800);
      if (talk.active) return;
      const places = c.places(), below = y + SH * k + 14, tall = h - bottom - below > 60, n = places.length, tw = row ? 116 : Math.min(170, (w - 24 - (n - 1) * 8) / n), ty = row ? h - 68 : tall ? below : y + SH * k - 52, tx = row ? 16 : (w - n * tw - (n - 1) * 8) / 2;
      places.forEach((p, i) => { const b = btn({ x: tx + i * (tw + 8), y: ty, w: tw, h: 46, label: s(PLACES[p].n) }, () => { if (p !== c.place) go(p); }), on = p === c.place; round(ctx, b.x, b.y, b.w, b.h, 15, on ? GOLD : 'rgba(20,28,56,0.92)', on ? undefined : '#B98A45', 2); text(ctx, b.label, b.x + tw / 2, b.y + 24, fit(ctx, b.label, tw - 14, 19), on ? INK : '#F8FAFC', 'center', 800); });
      if (tall && !row && h - bottom - below > 150) { const px = 24; round(ctx, px, below + 62, w - 48, h - bottom - below - 76, 20, 'rgba(20,28,56,0.75)'); const lines = wrap(ctx, s(c.next().goal), w - 100, 26, 800); let yy = below + 62 + (h - bottom - below - 76) / 2 - (lines.length - 1) * 17 - 18; for (const l of lines) { text(ctx, l, w / 2, yy, 26, '#F8FAFC', 'center', 800); yy += 34; } text(ctx, `${t('book')}: ${c.clues.size}/${Object.keys(CLUES).length}`, w / 2, yy + 8, 20, '#FDE68A', 'center', 700); }
      const bw = row ? Math.min(150, (w - 56 - 4 * 124) / 2.4 + 20) : Math.min(210, (w - 48) / (c.canDeduce ? 3 : 2)), names: [string, string, string, () => void][] = [[`${t('book')} ${c.clues.size}`, '#B45309', '#78350F', () => { open = null; set('book'); }], [t('hint'), '#0E7490', '#164E63', () => { const g = c.next(); say(s(g.hint)); pulse = g.at ?? ''; pulseT = 3; if (g.place !== c.place) toast = `${s(PLACES[g.place].n)}: ${toast}`; }]];
      if (c.canDeduce) names.push([t('solve'), '#DC2626', '#7F1D1D', () => set('solve')]);
      const total = names.length * bw + (names.length - 1) * 12;
      names.forEach(([n2, col, sh, f], i) => chunky(ctx, btn({ x: (row ? w - total - 16 : (w - total) / 2) + i * (bw + 12), y: h - 72, w: bw, h: 54, label: n2 }, f), col, sh));
    }
    function clueGrid(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, pick: (k: Clue) => void): number {
      const list = [...c.clues], cols = w > 640 ? 4 : 3, cw = (w - (cols - 1) * 10) / cols;
      list.forEach((k, i) => {
        const b = btn({ x: x + (i % cols) * (cw + 10), y: y + Math.floor(i / cols) * 104, w: cw, h: 94, label: s(CLUES[k].n) }, () => pick(k));
        round(ctx, b.x, b.y, b.w, b.h, 14, open === k ? '#FDE68A' : PAPER, '#8A5A34', 2.5); icon(ctx, k, b.x + cw / 2, b.y + 35);
        const ls = wrap(ctx, b.label, cw - 12, 16, 800).slice(0, 2); ls.forEach((l, j) => text(ctx, l, b.x + cw / 2, b.y + (ls.length > 1 ? 66 : 74) + j * 17, 16, '#3E2413', 'center', 800));
      });
      return y + Math.ceil(list.length / cols) * 104;
    }
    function sheet(ctx: CanvasRenderingContext2D, w: number, h: number, title: string): { x: number; w: number; y: number } {
      ctx.fillStyle = 'rgba(4,8,20,0.78)'; ctx.fillRect(0, 0, w, h); const pw = Math.min(w - 20, 820), x = (w - pw) / 2;
      round(ctx, x, 12, pw, h - 24, 24, '#3B2A20', '#B98A45', 4); text(ctx, title, x + 26, 46, fit(ctx, title, pw - 120, 27), '#FDE68A', 'left', 900);
      return { x: x + 20, w: pw - 40, y: 80 };
    }
    const closeBtn = (ctx: CanvasRenderingContext2D, a: { x: number; w: number }, f: () => void) => { const b = btn({ x: a.x + a.w - 44, y: 24, w: 46, h: 46, label: '×' }, f); round(ctx, b.x, b.y, b.w, b.h, 14, '#7F1D1D'); text(ctx, '×', b.x + 23, b.y + 23, 32, '#fff', 'center', 900); };
    function codeLock(ctx: CanvasRenderingContext2D, w: number, h: number, n: number, face: (v: number, x: number, y: number, s2: number) => void, title: string, tryIt: () => void): void {
      const a = sheet(ctx, w, h, title); closeBtn(ctx, a, () => set('room'));
      const d = Math.min(110, (a.w - 30) / 4), x0 = w / 2 - (d * 4 + 30) / 2, cy = h * (n === 6 ? 0.6 : 0.46);
      if (n === 6) FLAG_ORDER.forEach((f, i) => { const fw = Math.min(66, (a.w - 60) / 6), fx = w / 2 - (fw * 6 + 50) / 2 + i * (fw + 10); round(ctx, fx - 4, 92, fw + 8, 84, 8, PAPER); flag(ctx, f, fx + 3, 100, fw - 6, 38); text(ctx, f, fx + fw / 2, 160, 24, '#3E2413', 'center', 900); });
      dials.forEach((v, i) => {
        const x = x0 + i * (d + 10); round(ctx, x, cy - d * 0.5, d, d, 16, PAPER, '#B98A45', 4); face(v, x, cy, d);
        for (const e of [-1, 1]) { const b = btn({ x, y: cy + e * (d * 0.5 + 32) - 23, w: d, h: 46, label: '' }, () => { dials[i] = (v - e + n) % n; game.sound.tone(700, 30, 'square', 0.06); }); round(ctx, b.x, b.y, b.w, b.h, 12, '#8A5A34'); ctx.fillStyle = '#FDE68A'; ctx.beginPath(); ctx.moveTo(x + d / 2 - 14, b.y + 23 - e * 7); ctx.lineTo(x + d / 2 + 14, b.y + 23 - e * 7); ctx.lineTo(x + d / 2, b.y + 23 + e * 9); ctx.fill(); }
      });
      chunky(ctx, btn({ x: w / 2 - 110, y: h - 100, w: 220, h: 60, label: t('open') }, tryIt), '#D97706', '#78350F');
    }
    function beamBoard(ctx: CanvasRenderingContext2D, w: number, h: number): void {
      ctx.fillStyle = '#0A1433'; ctx.fillRect(0, 0, w, h); for (let i = 0; i < 16; i++) { ctx.fillStyle = 'rgba(96,165,250,0.07)'; ctx.fillRect(0, h * 0.1 + i * h / 16 + Math.sin(clock + i) * 4, w, 6); }
      const g = BEAMS[c.beam]!, W = g[0]!.length, H = g.length, k = Math.min((w - 30) / W, (h - 190) / H, 120), x0 = (w - W * k) / 2, y0 = 100 + (h - 170 - H * k) / 2, r = trace(c.beam, mirrors), P = (x: number, y: number) => [x0 + (x + 0.5) * k, y0 + (y + 0.5) * k] as const;
      label(ctx, t('beam'), w / 2, 44, fit(ctx, t('beam'), w - 40, 27), '#FDE68A'); text(ctx, `${c.beam + 1}/${BEAMS.length}`, w / 2, 78, 20, '#94A3B8', 'center', 800);
      round(ctx, x0 - 8, y0 - 8, W * k + 16, H * k + 16, 18, 'rgba(30,48,96,0.75)', '#B98A45', 3);
      ctx.save(); ctx.beginPath(); ctx.rect(x0 - 6, y0 - 6, W * k + 12, H * k + 12); ctx.clip(); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      for (const [lw, col] of [[22, 'rgba(253,224,71,0.2)'], [10, 'rgba(254,240,138,0.6)'], [4, '#FFFDEB']] as const) { ctx.lineWidth = lw + Math.sin(clock * 8); ctx.strokeStyle = col; ctx.beginPath(); r.path.forEach(([x, y]) => ctx.lineTo(...P(x, y))); ctx.stroke(); } ctx.restore();
      g.forEach((row, y) => [...row].forEach((ch, x) => {
        const [cx, cy] = P(x, y); 
        if (ch === '.') { oval(ctx, cx, cy, 2.5, 2.5, 'rgba(148,163,184,0.35)'); return; }
        if (ch === '#') { oval(ctx, cx, cy + k * 0.08, k * 0.36, k * 0.3, '#1E293B'); oval(ctx, cx - k * 0.04, cy, k * 0.32, k * 0.26, '#475569'); return; }
        if (ch === 'S') { oval(ctx, cx, cy, k * 0.34, k * 0.34, '#D3A24C'); oval(ctx, cx, cy, k * 0.24, k * 0.24, '#FFFDEB'); return; }
        if (ch === 'T') { ctx.save(); ctx.translate(cx, cy); ctx.scale(k / 110, k / 110); ctx.rotate(Math.sin(clock * 1.5) * 0.05); ctx.fillStyle = r.hit ? '#FDE68A' : '#CBD5E1'; ctx.fillRect(-26, -16, 46, 18); ctx.fillRect(-6, -36, 12, 20); ctx.fillStyle = '#B4452F'; ctx.beginPath(); ctx.moveTo(-44, 2); ctx.lineTo(46, 2); ctx.lineTo(34, 26); ctx.lineTo(-34, 26); ctx.fill(); ctx.restore(); return; }
        const key = `${x},${y}`; btn({ x: cx - k / 2, y: cy - k / 2, w: k, h: k, label: '' }, () => { if (beamWin) return; mirrors.set(key, !mirrors.get(key)); game.sound.tone(520, 50, 'sine', 0.1); if (trace(c.beam, mirrors).hit) { beamWin = 1.4; good(); } });
        ctx.save(); ctx.translate(cx, cy); oval(ctx, 0, 0, k * 0.4, k * 0.4, 'rgba(15,23,42,0.75)'); ctx.rotate(mirrors.get(key) ? -Math.PI / 4 : Math.PI / 4); round(ctx, -k * 0.36, -k * 0.055, k * 0.72, k * 0.11, 4, '#BAE6FD', '#D3A24C', 3); ctx.restore();
      }));
    }

    return {
      update(dt) {
        clock += dt; since += dt; fade = Math.max(0, fade - dt * 2.2); flash = Math.max(0, flash - dt * 3); shake = Math.max(0, shake - dt); toastT -= dt; pulseT -= dt; slam = Math.max(0, slam - dt);
        if (slam <= 0.35) talk.update(dt);
        if (beamWin > 0) { beamWin -= dt; if (beamWin <= 0) { beamWin = 0; c.beam++; save(); if (c.beam < BEAMS.length) mirrors = newMirrors(c.beam); else { set('end'); c.beam = 0; ending = 'trust'; talk.start(finale((e) => { ending = e; }), finish); } } }
      },
      render(ctx) {
        const w = game.width, h = game.height; hot = [];
        ctx.save(); if (shake > 0) ctx.translate(Math.sin(clock * 90) * 9 * shake, Math.cos(clock * 77) * 7 * shake);
        if (mode === 'title') {
          island(ctx, w, h, clock, false); const wide = w > h * 1.2, cx = wide ? w * 0.34 : w / 2, ty = wide ? h * 0.3 : h * 0.17;
          label(ctx, t('title'), cx, ty, fit(ctx, t('title'), wide ? w * 0.58 : w - 50, 62), '#FDE68A'); label(ctx, t('sub'), cx, ty + 52, 27, '#E2E8F0');
          const keep = !!old, bw = 270; let by = wide ? h * 0.52 : h * 0.74;
          if (keep) { chunky(ctx, btn({ x: cx - bw / 2, y: by, w: bw, h: 64, label: t('cont') }, () => begin(false)), '#D97706', '#78350F'); by += 84; }
          chunky(ctx, btn({ x: cx - bw / 2, y: by, w: bw, h: keep ? 54 : 68, label: t('start') }, () => begin(true)), keep ? '#334155' : '#D97706', keep ? '#0F172A' : '#78350F');
          const e = (game.getData<Ending[]>('ends') ?? []).length; if (e) label(ctx, `${t('ends')} ${e}/3`, cx, by + 86, 20, '#CBD5E1');
        } else if (mode === 'end') {
          island(ctx, w, h, clock, true);
          if (!talk.active) { const got = (game.getData<Ending[]>('ends') ?? []).length; btn(card(ctx, w, h, { title: s(ENDINGS[ending].n), badge: t('closed'), accent: '#D97706', shade: '#78350F', stats: [[t('rank'), c.rank()], [t('wrong'), String(c.mistakes)], [t('ends'), `${got}/3`]], button: t('again') }, since * 1.6), () => { if (since > 0.6) game.restart(); }); }
        } else if (mode === 'beam') beamBoard(ctx, w, h);
        else {
          room(ctx, w, h);
          if (mode !== 'room') hot = [];
          if (mode === 'question' && !talk.active) question(ctx, w, h);
          if (mode === 'book') { const a = sheet(ctx, w, h, t('book')); closeBtn(ctx, a, () => set('room')); const end = clueGrid(ctx, a.x, a.y, a.w, (k) => { open = k; c.flags.delete(`new:${k}`); }); const ls = wrap(ctx, open ? s(CLUES[open].d) : c.clues.size ? t('tap') : t('empty'), a.w - 20, 21, 600), yy = Math.min(end + 26, h - 40 - (ls.length - 1) * 28); if (yy < end + 14) { ctx.fillStyle = 'rgba(30,18,12,0.96)'; ctx.fillRect(a.x - 10, yy - 26, a.w + 20, ls.length * 28 + 26); } ls.forEach((l, i) => text(ctx, l, a.x + 10, yy + i * 28, 21, '#F8EBD0', 'left', 600)); }
          if (mode === 'drawer') codeLock(ctx, w, h, 10, (v, x, y, d) => text(ctx, String(v), x + d / 2, y + 3, d * 0.62, '#3E2413', 'center', 900), t('drawer'), () => { const r = c.tryDrawer(dials); if (r) { good(); set('room'); save(); talk.start(r); } else { bad(); say(t('no')); } });
          if (mode === 'padlock') codeLock(ctx, w, h, 6, (v, x, y, d) => flag(ctx, FLAGS[v]!, x + 14, y - d * 0.27, d - 28, d * 0.54), t('padlock'), () => { if (c.tryPadlock(dials)) { good(); go('boat'); } else { bad(); say(t('no')); } });
          if (mode === 'solve' && !talk.active && c.asked < DEDUCTION.length) {
            const q = DEDUCTION[c.asked]!, a = sheet(ctx, w, h, `${t('solve')} ${c.asked + 1}/${DEDUCTION.length}`); closeBtn(ctx, a, () => set('room'));
            const ls = wrap(ctx, s(q.t), a.w - 20, 28, 900), y0 = Math.max(110, h / 2 - 210); ls.forEach((l, i) => text(ctx, l, w / 2, y0 + i * 36, 28, '#fff', 'center', 900));
            q.options.forEach((o, i) => { const b = btn({ x: a.x + 10, y: y0 + ls.length * 36 + 14 + i * 74, w: a.w - 20, h: 62, label: s(o) }, () => answer(i)); round(ctx, b.x, b.y, b.w, b.h, 16, PAPER, '#8A5A34', 3); text(ctx, b.label, w / 2, b.y + 32, fit(ctx, b.label, b.w - 30, 23), '#3E2413', 'center', 800); });
          }
        }
        ctx.restore();
        if (slam > 0) { const e = Math.min(1, (1.3 - slam) * 7), k = 2.4 - 1.4 * e; ctx.save(); ctx.globalAlpha = Math.min(1, slam * 3); ctx.fillStyle = 'rgba(127,29,29,0.55)'; ctx.fillRect(0, h * 0.36, w, h * 0.22); ctx.translate(w / 2, h * 0.47); ctx.rotate(-0.06); ctx.scale(k, k); label(ctx, t('lie'), 0, 0, 74, '#FDE047'); ctx.restore(); } else talk.draw(ctx, w, h);
        if (toastT > 0) { const ls = wrap(ctx, toast, Math.min(w - 90, 620), 21, 700), tw = Math.min(w - 40, 670), y = h - 140 - ls.length * 28; ctx.save(); ctx.globalAlpha = Math.min(1, toastT * 3); round(ctx, (w - tw) / 2, y, tw, ls.length * 28 + 24, 18, 'rgba(14,116,144,0.96)'); ls.forEach((l, i) => text(ctx, l, w / 2, y + 27 + i * 28, 21, '#fff', 'center', 700)); ctx.restore(); }
        if (flash > 0) { ctx.fillStyle = `rgba(255,255,255,${flash * 0.7})`; ctx.fillRect(0, 0, w, h); }
        if (fade > 0) { ctx.fillStyle = `rgba(5,8,20,${fade})`; ctx.fillRect(0, 0, w, h); }
      },
      onPointer(p) {
        pointer = p;
        if (p.kind !== 'down' || slam > 0.35) return;
        if (talk.active) { talk.tap(p.x, p.y); return; }
        const b = [...hot].reverse().find((q) => hit(q.b, p.x, p.y));
        if (b) { b.go(); return; }
        if (mode !== 'room') return;
        const x = (p.x - view.x) / view.k, y = (p.y - view.y) / view.k, ps = PLACES[c.place];
        const spot = ps.spots.map((q) => ({ q, d: Math.hypot(x - q.x, y - q.y) / Math.max(q.r, 30 / view.k) })).filter((e) => e.d < 1.05).sort((a, b2) => a.d - b2.d)[0];
        if (spot) { story(c.examine(spot.q.id)); return; }
        const man = ps.people.find((q) => Math.abs(x - q.x) < 80 * q.s && y > q.y - 235 * q.s && y < q.y + 20);
        if (man) person(man.id);
      },
      onAction() { if (slam > 0.35) return; if (talk.active) talk.key('ok'); else if (mode === 'title') begin(!old); },
      onDirection(d) { if (talk.active) talk.key(d); else if (mode === 'question' && !choosing && (d === 'left' || d === 'right')) { const n = TESTIMONY[who][c.stage[who]]!.lines.length; at = (at + (d === 'left' ? n - 1 : 1)) % n; } },
    };

    function question(ctx: CanvasRenderingContext2D, w: number, h: number): void {
      const st = TESTIMONY[who][c.stage[who]]; if (!st) { set('room'); return; }
      const person2 = CAST[who]!;
      if (choosing) { const a = sheet(ctx, w, h, t('pick')); closeBtn(ctx, a, () => { choosing = false; }); const ls = wrap(ctx, `“${s(st.lines[at]!.t)}”`, a.w - 10, 21, 700); ls.forEach((l, i) => text(ctx, l, w / 2, 92 + i * 27, 21, '#FECACA', 'center', 700)); clueGrid(ctx, a.x, 92 + ls.length * 27, a.w, present); if (!c.clues.size) text(ctx, t('empty'), w / 2, h / 2, fit(ctx, t('empty'), a.w, 21), '#F8EBD0'); return; }
      ctx.fillStyle = 'rgba(4,8,20,0.72)'; ctx.fillRect(0, 0, w, h);
      const pw = Math.min(w - 24, 780), x = (w - pw) / 2, ls = wrap(ctx, `“${s(st.lines[at]!.t)}”`, pw - 130, 25, 700), ph = Math.max(2, ls.length) * 34 + 50, y = h - ph - 158, k = Math.min(2, (y - 30) / 195);
      bust(ctx, w / 2, y + 6, k, person2.look, 'calm', 0, clock);
      round(ctx, x, y, pw, ph, 22, 'rgba(13,17,35,0.97)', person2.color); label(ctx, s(person2.name), w / 2, y, 23, person2.color);
      ls.forEach((l, i) => text(ctx, l, w / 2, y + 46 + i * 34 + (ls.length < 2 ? 12 : 0), 25, '#F8FAFC', 'center', 700));
      const n = st.lines.length; for (const e of [-1, 1]) { const b = btn({ x: e < 0 ? x + 6 : x + pw - 56, y: y + ph / 2 - 34, w: 50, h: 68, label: '' }, () => { at = (at + e + n) % n; game.sound.tone(420, 40, 'triangle', 0.08); }); text(ctx, e < 0 ? '‹' : '›', b.x + 25, b.y + 28, 52, person2.color, 'center', 900); }
      for (let i = 0; i < n; i++) oval(ctx, w / 2 + (i - (n - 1) / 2) * 20, y + ph - 14, 5, 5, i === at ? person2.color : '#475569');
      const bw = (pw - 12) / 2; chunky(ctx, btn({ x, y: h - 146, w: bw, h: 56, label: t('more') }, () => talk.start(st.lines[at]!.more)), '#0E7490', '#164E63'); chunky(ctx, btn({ x: x + bw + 12, y: h - 146, w: bw, h: 56, label: t('show') }, () => { choosing = true; }), '#DC2626', '#7F1D1D'); chunky(ctx, btn({ x: w / 2 - 90, y: h - 72, w: 180, h: 48, label: t('leave') }, () => set('room')), '#475569', '#1E293B');
    }
  },
});
/** Small drawing for each clue card. */
function icon(ctx: CanvasRenderingContext2D, k: Clue, x: number, y: number): void {
  ctx.save(); ctx.translate(x, y); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const r = (c: string, a: number, b: number, w: number, h: number) => { ctx.fillStyle = c; ctx.fillRect(a, b, w, h); }, l = (c: string, w: number, ...p: number[]) => { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); for (let i = 0; i < p.length; i += 2) ctx.lineTo(p[i]!, p[i + 1]!); ctx.stroke(); }, poly = (c: string, ...p: number[]) => { ctx.fillStyle = c; ctx.beginPath(); for (let i = 0; i < p.length; i += 2) ctx.lineTo(p[i]!, p[i + 1]!); ctx.fill(); };
  if (k === 'clock') { oval(ctx, 0, 0, 21, 21, '#7C4E2D'); oval(ctx, 0, 0, 16, 16, '#fff'); l('#1F2937', 3, 0, 0, -5, -8); l('#1F2937', 2, 0, 0, -11, 5); }
  if (k === 'heart' || k === 'crate') { if (k === 'crate') { r('#A97B4B', -24, -4, 48, 26); l('#7A5430', 3, -24, -2, 24, 20); } poly(k === 'heart' ? '#94B8C6' : '#67E8F9', 0, -23, 15, -5, 0, 20, -15, -5); poly('rgba(255,255,255,0.55)', 0, -23, 4, -5, 0, 20, -15, -5); if (k === 'heart') for (const [a, b] of [[-3, -6], [4, 2], [-5, 4], [2, -12]]) oval(ctx, a!, b!, 2, 2, '#475569'); }
  if (k === 'ink') { oval(ctx, 0, 0, 14, 20, '#7C3AED', 0.2); ctx.strokeStyle = '#DDD6FE'; ctx.lineWidth = 1.8; for (const a of [4, 8, 11]) { ctx.beginPath(); ctx.ellipse(0, 0, a * 0.8, a * 1.4, 0.2, 0, 7); ctx.stroke(); } }
  if (k === 'valve') { ctx.strokeStyle = '#C2410C'; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(0, 0, 17, 0, 7); ctx.stroke(); l('#C2410C', 5, -15, 0, 15, 0); l('#C2410C', 5, 0, -15, 0, 15); }
  if (k === 'log') { r('#7F1D1D', -19, -22, 38, 44); r('#FDE68A', -11, -12, 22, 10); r('#450A0A', -19, -22, 6, 44); }
  if (k === 'boots') for (const a of [-20, 2]) { poly('#2C3E50', a, -20, a + 12, -20, a + 12, 6, a + 22, 12, a + 22, 18, a, 18); r('#D9A441', a, -20, 12, 5); }
  if (k === 'guest') { poly('#fff', -26, -12, 0, -6, 26, -12, 26, 14, 0, 20, -26, 14); l('#94A3B8', 1.5, 0, -6, 0, 20); l('#7C3AED', 3, 6, 4, 12, 0, 16, 5, 21, 1); l('#64748B', 2, -20, 0, -6, 4); }
  if (k === 'receipt') { poly('#FFFDF5', -18, -20, 18, -20, 18, 8, 9, 14, 4, 6, -4, 20, -10, 10, -18, 14); l('#1F2937', 2, 18, 8, 9, 14, 4, 6, -4, 20, -10, 10, -18, 14); for (const a of [-12, -5, 2]) l('#7C3AED', 2, -11, a, 10, a); }
  if (k === 'tide') { r('#24507A', -24, -19, 48, 38); ctx.strokeStyle = '#BAE6FD'; ctx.lineWidth = 3; ctx.beginPath(); for (let a = -20; a <= 20; a += 2) ctx.lineTo(a, Math.cos((a + 20) / 40 * Math.PI * 2) * 11); ctx.stroke(); }
  if (k === 'keys') { ctx.strokeStyle = '#B45309'; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(-10, -8, 9, 0, 7); ctx.stroke(); l('#B45309', 5, -3, -2, 18, 16); l('#B45309', 4, 11, 10, 16, 4); l('#B45309', 4, 17, 15, 22, 9); }
  ctx.restore();
}
