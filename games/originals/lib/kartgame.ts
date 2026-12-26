import { Game, createI18n, hit, roundRect, text, type Button, type Dict, type Scene } from '@magic-games/game-engine';
import { LAPS, buildTrack, clamp, newRace, place, points, prize, ranking, step, wrap, at, type Entry, type Ev, type Input, type Race, type Stats, type Track, type TrackDef } from './kart';
import { KartView, World, type Look, type Theme } from './kart3d';
import { Particles, Stage, THREE } from './stage3d';
import { chunky, coinIcon, fit, label, pill } from './ui';

type Ctx = CanvasRenderingContext2D;
export interface Ride { name: string; look: Look; stats: Stats; cost: number }
/** What a game adds on top of the shared race: item weapons, in the item racer. */
export interface Extra {
  step(r: Race, dt: number): void;
  view(r: Race, dt: number, clock: number, spark: Particles): void;
  /** Icon inside the action button, and the second slot. */
  icon(ctx: Ctx, r: Race, x: number, y: number, size: number, slot: 0 | 1): boolean;
  /** Short message for an event, or a sound. */
  onEvent(e: Ev, r: Race, game: Game): void;
  warn(r: Race): string | null;
}
export interface KartGameOptions {
  id: string; title: string; words: Record<string, Dict>; tracks: TrackDef[]; themes: Theme[]; rides: Ride[]; rivals: string[];
  nitro: boolean; accent: string; shade: string; extra?: (stage: Stage, t: (k: string, v?: Record<string, string | number>) => string) => Extra;
}
const COMMON: Record<string, Dict> = {
  en: { race: 'Race!', kart: 'Kart', track: 'Track', speed: 'Speed', accel: 'Launch', turn: 'Handling', boost: 'Boost', buy: 'Buy {n}', need: 'Need {n}', locked: 'Finish top 3 on {t}', go: 'GO!', perfectStart: 'Perfect start!', lap: 'Lap {n}/{m}', finalLap: 'Final lap!', finish: 'Finish!', you: 'You', time: 'Time', bestLap: 'Best lap', earned: 'Coins', next: 'Next track', again: 'Race again', garage: 'Garage', wrong: 'Turn around!', unlocked: 'New track unlocked!', record: 'New record!', keysL: '← → steer', drift: 'Drift', startTip: 'Press boost right before GO!', newTrack: 'Best {t}', noBest: 'No time yet' },
  vi: { race: 'Vào đua!', kart: 'Xe', track: 'Đường đua', speed: 'Tốc độ', accel: 'Tăng tốc', turn: 'Vào cua', boost: 'Nitro', buy: 'Mua {n}', need: 'Cần {n}', locked: 'Vào top 3 ở {t}', go: 'CHẠY!', perfectStart: 'Xuất phát hoàn hảo!', lap: 'Vòng {n}/{m}', finalLap: 'Vòng cuối!', finish: 'Về đích!', you: 'Bạn', time: 'Thời gian', bestLap: 'Vòng nhanh nhất', earned: 'Xu', next: 'Đường tiếp theo', again: 'Đua lại', garage: 'Gara', wrong: 'Quay đầu lại!', unlocked: 'Đã mở đường đua mới!', record: 'Kỷ lục mới!', keysL: '← → lái', drift: 'Drift', startTip: 'Bấm nitro ngay trước khi xuất phát!', newTrack: 'Tốt nhất {t}', noBest: 'Chưa có kỷ lục' },
};
export const clockText = (s: number): string => `${Math.floor(s / 60)}:${(s % 60).toFixed(2).padStart(5, '0')}`;
const RIVALS = 6;

export function runKartGame(o: KartGameOptions): Game {
  const words = Object.fromEntries(['en', 'vi'].map((l) => [l, { ...COMMON[l], ...o.words[l] }])), t = createI18n(words);
  const touchy = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;
  return new Game({
    id: o.id, title: o.title, width: 640, height: 600, fluid: true, capabilities: { gamepad: false, keyboard: true },
    createScene(game): Scene {
      // ---- saved state
      const read = <T>(k: string, d: T): T => game.getData<T>(k) ?? d;
      let owned = read<number[]>('owned', [0]), coins = read('coins', 0), kart = Math.min(read('kart', 0), o.rides.length - 1), track = Math.min(read('track', 0), o.tracks.length - 1), level = read('level', 0), open = read('open', 1);
      const bests = read<Record<string, number>>('bests', {});
      // ---- scene
      let stage!: Stage, tr!: Track, race!: Race, world!: World, views: KartView[] = [], smoke!: Particles, spark!: Particles, extra: Extra | null = null;
      let phase: 'menu' | 'race' | 'end' = 'menu', clock = 0, since = 0, acc = 0, shake = 0, camH = 0, touch = touchy, saved = { pay: 0, unlock: false, record: false }, hum = 0;
      const cam = { x: 0, y: 0, z: 0, fov: 60 };
      let table: Race['karts'] = [];
      let banner: { s: string; t: number; c: string } | null = null;
      const say = (s: string, c = '#FDE68A', d = 1.4) => { banner = { s, t: d, c }; };
      const build = () => {
        const th = o.themes[track]!, ride = o.rides[kart]!;
        stage?.scene.traverse((m) => { if (m instanceof THREE.Mesh || m instanceof THREE.Points) { m.geometry.dispose(); if (m instanceof THREE.InstancedMesh) m.dispose(); for (const x of [m.material].flat()) (x as THREE.MeshBasicMaterial).map?.dispose(); } });
        stage?.sun.dispose();
        stage = new Stage(game, { sky: th.sky, fog: th.fog, fov: 60, sun: { ...th.sun, range: 46 }, ambient: th.ambient });
        stage.camera.far = 900; stage.camera.updateProjectionMatrix();
        tr = buildTrack(o.tracks[track]!);
        // Rivals drive the other karts of the garage.
        const entries: Entry[] = [{ stats: ride.stats, look: kart }];
        for (let i = 0; i < RIVALS; i++) entries.push({ stats: { top: 1, acc: 1, turn: 1.04, nitro: 1 }, look: (kart + 1 + i) % o.rides.length });
        race = newRace(tr, entries, level, o.nitro);
        smoke = new Particles(stage.scene, 170, false, true); spark = new Particles(stage.scene, 150, true);
        world = new World(stage, tr, th, race.pickups);
        views = race.karts.map((k) => new KartView(stage, o.rides[k.look]!.look));
        extra = o.extra?.(stage, t) ?? null;
        race.karts.forEach((k, i) => views[i]!.update(k, tr, 0, 0, smoke, spark));
        camH = race.karts[0]!.h; Object.assign(cam, { x: race.karts[0]!.x, y: race.karts[0]!.y + 3, z: race.karts[0]!.z, fov: 60 });
      };
      build();
      const begin = () => { game.setData('kart', kart); game.setData('track', track); game.setData('level', level); build(); phase = 'race'; since = 0; banner = null; held.clear(); keys.clear(); game.sound.tone(520, 160, 'square', 0.07); game.sdk.gameStart(); };
      const finish = () => {
        // Let the rest of the field drive home so the table shows everybody's real time.
        const rest = structuredClone(race); for (let i = 0; i < 3600 && rest.karts.some((k) => !k.finished); i++) { rest.over = false; rest.events = []; step(rest, 1 / 60, { steer: 0, drift: false, use: false, brake: false }); }
        table = ranking(rest);
        const p = place(race), me = race.karts[0]!, id = o.tracks[track]!.id, key = id;
        saved = { pay: me.finished ? prize(race) : 0, unlock: false, record: false };
        coins += saved.pay; game.setData('coins', coins);
        if (me.finished && (!bests[key] || me.finished < bests[key]!)) { saved.record = !!bests[key]; bests[key] = me.finished; game.setData('bests', bests); }
        if (me.finished && p <= 3 && track + 1 === open && open < o.tracks.length) { open++; game.setData('open', open); saved.unlock = true; }
        const sc = points(race); game.recordScore(sc); game.sdk.gameOver(sc); phase = 'end'; since = 0;
      };
      const ownedNow = () => owned.includes(kart);
      const buy = () => { const c = o.rides[kart]!.cost; if (coins < c) { game.sound.tone(180, 140, 'square', 0.06); return; } coins -= c; owned = [...owned, kart]; game.setData('coins', coins); game.setData('owned', owned); game.sound.chord([523, 659, 784, 1047], 140); };
      const pickKart = (d: number) => { kart = (kart + d + o.rides.length) % o.rides.length; const old = views[0]!; stage.scene.remove(old.root); views[0] = new KartView(stage, o.rides[kart]!.look); game.sound.tone(620, 50, 'triangle', 0.08); };
      const pickTrack = (d: number) => { track = (track + d + o.tracks.length) % o.tracks.length; build(); game.sound.tone(540, 50, 'triangle', 0.08); };
      const main = () => { if (!ownedNow()) buy(); else if (track < open) begin(); else game.sound.tone(180, 140, 'square', 0.06); };

      // ---- input
      const keys = new Set<string>(), held = new Map<number, string>();
      const has = (...c: string[]) => c.some((k) => keys.has(k)), on = (z: string) => [...held.values()].includes(z);
      const input = (): Input => ({ steer: (has('ArrowRight', 'KeyD') || on('right') ? 1 : 0) - (has('ArrowLeft', 'KeyA') || on('left') ? 1 : 0), drift: has('Space', 'ShiftLeft', 'ShiftRight') || on('drift'), use: has('KeyX', 'KeyC', 'KeyN', 'Enter', 'ControlRight') || on('use'), brake: has('ArrowDown', 'KeyS') });
      const zones = () => {
        const { width: w, height: h } = game, b = Math.min(132, w * 0.2), y = h - b - 22;
        return { left: { x: 16, y, w: b, h: b }, right: { x: 28 + b, y, w: b, h: b }, drift: { x: w - b - 16, y, w: b, h: b }, use: { x: w - b * 1.9 - 30, y: y + b * 0.1, w: b * 0.9, h: b * 0.9 } };
      };
      const zoneAt = (x: number, y: number): string => {
        const z = zones(), { width: w, height: h } = game;
        if (y < h * 0.4) return '';
        // Generous areas: the whole lower half reacts, not just the drawn circles.
        if (x < w * 0.5) return x < z.right.x - 6 ? 'left' : 'right';
        return x > z.drift.x - 8 ? 'drift' : 'use';
      };
      let hits: [Button, () => void][] = [];

      const events = () => {
        for (const e of race.events) {
          const me = e.k === 0, k = race.karts[e.k]!;
          extra?.onEvent(e, race, game);
          if (e.type === 'land') views[e.k]!.land();
          if (e.type === 'count') game.sound.tone(440, 130, 'square', 0.08);
          if (e.type === 'go') { say(t('go'), '#86EFAC', 0.9); game.sound.tone(880, 340, 'square', 0.1); }
          if (!me) continue;
          if (e.type === 'perfect') { say(t('perfectStart'), '#7DD3FC'); game.sound.noise(600, 0.25, 1400); } else if (e.type === 'lap') { say(k.laps === LAPS - 1 ? t('finalLap') : t('lap', { n: k.laps + 1, m: LAPS })); game.sound.chord([659, 880], 120); } else if (e.type === 'finish') { say(t('finish'), '#FDE68A', 3); game.sound.chord(place(race) <= 3 ? [523, 659, 784, 1047, 1319] : [523, 494, 440], 260); spark.burst(60, k.x, k.y + 4, k.z, ['#F43F5E', '#FDE047', '#38BDF8', '#4ADE80'], { size: 0.4, spread: 18, life: 1.6, gravity: 8 }); } else if (e.type === 'wall') { shake = 0.35; game.sound.noise(160, 0.3, 320); } else if (e.type === 'bump') { shake = 0.15; game.sound.noise(90, 0.2, 500); } else if (e.type === 'coin') { game.sound.tone(1050, 60, 'square', 0.04); game.sound.tone(1400, 110, 'square', 0.035); } else if (e.type === 'pad') game.sound.noise(420, 0.22, 1500);
          else if (e.type === 'jump') game.sound.tone(300, 320, 'triangle', 0.12, 720); else if (e.type === 'land') { shake = 0.18; game.sound.noise(120, 0.22, 260); } else if (e.type === 'nitro') { shake = 0.2; game.sound.noise(900, 0.34, 1100); game.sound.tone(130, 500, 'sawtooth', 0.08, 420); } else if (e.type === 'mini') game.sound.noise(260, 0.18, 1900); else if (e.type === 'bottle') game.sound.chord([784, 988, 1175], 90);
        }
        race.events = [];
      };

      const camera = (dt: number) => {
        const me = race.karts[0]!, c = stage.camera, aspect = game.width / game.height;
        if (phase === 'menu' || (phase === 'end') || me.finished) {
          const a = me.h + (phase === 'menu' ? 0.55 + Math.sin(clock * 0.25) * 0.5 : since * 0.35 + 2.6), wide = aspect < 1 ? 1.5 : 1, r = (phase === 'menu' ? 6.4 : 8) * wide, lift = phase === 'menu' ? (aspect < 1 ? -0.5 : -1.5) : 0;
          const tx = me.x + Math.sin(a) * r, ty = me.y + (phase === 'menu' ? 1.7 : 2.3), tz = me.z + Math.cos(a) * r, q = phase === 'menu' ? 1 : Math.min(1, dt * 2.5);
          cam.x += (tx - cam.x) * q; cam.y += (ty - cam.y) * q; cam.z += (tz - cam.z) * q;
          c.position.set(cam.x, cam.y, cam.z); c.lookAt(me.x, me.y + 0.8 + lift, me.z); c.fov = 52; c.updateProjectionMatrix();
        } else {
          const fast = me.nitro > 0 ? 1 : me.mini > 0 ? 0.5 : 0, slip = wrap(me.h - me.m);
          camH += wrap(me.m + slip * 0.35 - camH) * Math.min(1, dt * 6.5);
          const d = 6 + fast * 0.9 + (aspect < 1 ? 1.6 : 0), hgt = 2.75 + (aspect < 1 ? 0.9 : 0), q = Math.min(1, dt * 9);
          cam.y += (me.y + hgt - cam.y) * q; cam.x = me.x - Math.sin(camH) * d; cam.z = me.z - Math.cos(camH) * d;
          const want = 60 + fast * 15 + me.v * 0.12; cam.fov += (want - cam.fov) * Math.min(1, dt * 5);
          c.position.set(cam.x + (Math.random() - 0.5) * shake, cam.y + (Math.random() - 0.5) * shake, cam.z);
          const p = at(tr, me.s + 9); c.lookAt(me.x + Math.sin(camH) * 5, me.y * 0.7 + p.y * 0.3 + 1.3, me.z + Math.cos(camH) * 5);
          // Keep the road visible to both sides on tall phone screens.
          c.fov = aspect < 1.1 ? Math.min(92, 2 * Math.atan(Math.tan(cam.fov * Math.PI / 360) * Math.min(1.75, 1.1 / aspect)) * 180 / Math.PI) : cam.fov; c.updateProjectionMatrix();
        }
        stage.lightAt(me.x + Math.sin(camH) * 16, me.y, me.z + Math.cos(camH) * 16);
        shake = Math.max(0, shake - dt * 0.9);
      };

      return {
        onKey(c) {
          keys.add(c); touch = false;
          if (phase === 'menu') { if (c === 'ArrowLeft' || c === 'KeyA') pickKart(-1); else if (c === 'ArrowRight' || c === 'KeyD') pickKart(1); else if (c === 'ArrowUp' || c === 'KeyW') pickTrack(1); else if (c === 'ArrowDown' || c === 'KeyS') pickTrack(-1); else if (c === 'Enter' || c === 'Space') main(); } else if (phase === 'end' && since > 0.8 && (c === 'Enter' || c === 'Space')) begin();
        },
        onKeyUp(c) { keys.delete(c); },
        onPointer(p) {
          const id = p.pointerId ?? 0;
          if (p.pointerType !== 'mouse') touch = true;
          if (p.kind === 'release') { held.delete(id); return; }
          if (phase !== 'race') { if (p.kind === 'down') { const b = hits.find(([z]) => hit(z, p.x, p.y)); if (b) b[1](); } return; }
          if (p.kind === 'down' || (p.kind === 'move' && held.has(id))) held.set(id, zoneAt(p.x, p.y));
        },
        update(dt) {
          clock += dt; since += dt;
          if (banner && (banner.t -= dt) <= 0) banner = null;
          if (phase !== 'menu') {
            acc = Math.min(acc + dt, 0.06);
            const inp = phase === 'race' ? input() : { steer: 0, drift: false, use: false, brake: false };
            while (acc >= 1 / 90) {
              acc -= 1 / 90;
              if (!race.over) { step(race, 1 / 90, inp); extra?.step(race, 1 / 90); } else for (const k of race.karts) { k.v *= 0.985; k.x += Math.sin(k.m) * k.v / 90; k.z += Math.cos(k.m) * k.v / 90; k.nitro = k.mini = 0; }
            }
            events();
            const me = race.karts[0]!;
            if (phase === 'race') { hum = race.countdown > 0 ? 62 + (has('ArrowUp') ? 20 : 0) : 58 + me.v * 2.6 + (me.nitro > 0 ? 40 : 0); game.sound.hum(hum, 0.035); if (me.drift && Math.random() < dt * 9) game.sound.noise(140, 0.05, 2300); }
            if (race.over && phase === 'race') finish();
          }
          race.karts.forEach((k, i) => views[i]!.update(k, tr, dt, clock, smoke, spark));
          extra?.view(race, dt, clock, spark);
          smoke.update(dt); spark.update(dt); world.update(race, dt, clock); camera(dt);
        },
        render(ctx) {
          stage.draw(ctx); hits = [];
          if (phase === 'menu') menu(ctx); else { hud(ctx); if (phase === 'end') results(ctx); }
        },
      };

      // ---- drawing
      function panel(ctx: Ctx, x: number, y: number, w: number, h: number, r = 22): void { ctx.fillStyle = 'rgba(11,16,32,0.74)'; roundRect(ctx, x, y, w, h, r); ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,0.14)'; ctx.lineWidth = 1.5; ctx.stroke(); }
      function arrow(ctx: Ctx, x: number, y: number, d: number, fn: () => void): void {
        const b = { x: x - 24, y: y - 28, w: 48, h: 56, label: '' }; hits.push([b, fn]);
        ctx.fillStyle = 'rgba(255,255,255,0.14)'; roundRect(ctx, b.x, b.y, b.w, b.h, 14); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(x + d * 9, y); ctx.lineTo(x - d * 7, y - 12); ctx.lineTo(x - d * 7, y + 12); ctx.closePath(); ctx.fill();
      }
      function menu(ctx: Ctx): void {
        const { width: w, height: h } = game, bw = Math.min(w - 24, 760), x = (w - bw) / 2, cw = (bw - 12) / 2, top = h - 292, ride = o.rides[kart]!, def = o.tracks[track]!, lock = track >= open;
        const name = t('title'), g = ctx.createLinearGradient(0, 0, 0, 110); g.addColorStop(0, 'rgba(11,16,32,0.65)'); g.addColorStop(1, 'rgba(11,16,32,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, w, 120);
        label(ctx, name, 20, 40, fit(ctx, name, w - 190, 42), '#fff', 'left'); pill(ctx, String(coins), w - 16, 40, { align: 'right', icon: coinIcon(ctx), size: 22 });
        // Kart
        panel(ctx, x, top, cw, 190); text(ctx, t(ride.name), x + cw / 2, top + 30, fit(ctx, t(ride.name), cw - 120, 24), '#fff', 'center', 900);
        arrow(ctx, x + 34, top + 36, -1, () => pickKart(-1)); arrow(ctx, x + cw - 34, top + 36, 1, () => pickKart(1));
        ([['speed', ride.stats.top, 0.95, 1.075], ['accel', ride.stats.acc, 0.8, 1.5], ['turn', ride.stats.turn, 0.9, 1.2], ['boost', ride.stats.nitro, 0.85, 1.35]] as const).forEach(([k, v, lo, hi], i) => {
          const yy = top + 82 + i * 27, bx = x + cw * 0.42, l = cw * 0.52, f = clamp((v - lo) / (hi - lo), 0.08, 1);
          text(ctx, t(k), x + 18, yy, fit(ctx, t(k), cw * 0.42 - 28, 16), '#CBD5E1', 'left', 700); ctx.fillStyle = 'rgba(255,255,255,0.14)'; roundRect(ctx, bx, yy - 6, l, 12, 6); ctx.fill(); ctx.fillStyle = ['#F43F5E', '#FBBF24', '#34D399', '#38BDF8'][i]!; roundRect(ctx, bx, yy - 6, l * f, 12, 6); ctx.fill();
        });
        // Track
        const tx = x + cw + 12; panel(ctx, tx, top, cw, 190); text(ctx, t(def.id), tx + cw / 2, top + 30, fit(ctx, t(def.id), cw - 120, 24), '#fff', 'center', 900);
        arrow(ctx, tx + 34, top + 36, -1, () => pickTrack(-1)); arrow(ctx, tx + cw - 34, top + 36, 1, () => pickTrack(1));
        map(ctx, tx + cw / 2 - 46, top + 60, 92, false, lock ? '#64748B' : '#F8FAFC');
        const b = bests[def.id], line = lock ? t('locked', { t: t(o.tracks[track - 1]!.id) }) : b ? t('newTrack', { t: clockText(b) }) : t('noBest');
        text(ctx, line, tx + cw / 2, top + 172, fit(ctx, line, cw - 24, 15), lock ? '#FCA5A5' : '#FDE68A', 'center', 700);
        // Level and start
        const y2 = top + 204, lw = (cw - 16) / 3;
        (['easy', 'medium', 'hard'] as const).forEach((k, i) => { const q = { x: x + i * (lw + 8), y: y2, w: lw, h: 64, label: t(k) }; hits.push([q, () => { level = i; game.sound.tone(500 + i * 120, 50, 'triangle', 0.08); }]); ctx.fillStyle = level === i ? '#F8FAFC' : 'rgba(11,16,32,0.74)'; roundRect(ctx, q.x, q.y, q.w, q.h, 16); ctx.fill(); text(ctx, q.label, q.x + lw / 2, y2 + 33, fit(ctx, q.label, lw - 14, 20), level === i ? '#0F172A' : '#E2E8F0', 'center', 800); });
        const can = ownedNow() ? !lock : coins >= ride.cost, go = { x: tx, y: y2, w: cw, h: 64, label: ownedNow() ? t('race') : t(can ? 'buy' : 'need', { n: ride.cost }) };
        hits.push([go, main]); chunky(ctx, go, can ? (ownedNow() ? o.accent : '#F59E0B') : '#64748B', can ? (ownedNow() ? o.shade : '#B45309') : '#475569');
      }
      function map(ctx: Ctx, x: number, y: number, size: number, dots: boolean, color: string): void {
        let ax = Infinity, bx = -Infinity, az = Infinity, bz = -Infinity; for (const p of tr.pts) { ax = Math.min(ax, p.x); bx = Math.max(bx, p.x); az = Math.min(az, p.z); bz = Math.max(bz, p.z); }
        const k = size / Math.max(bx - ax, bz - az), X = (v: number) => x + size / 2 - (v - (ax + bx) / 2) * k, Y = (v: number) => y + size / 2 - (v - (az + bz) / 2) * k;
        ctx.beginPath(); tr.pts.forEach((p, i) => { if (i % 3) return; i ? ctx.lineTo(X(p.x), Y(p.z)) : ctx.moveTo(X(p.x), Y(p.z)); }); ctx.closePath(); ctx.lineJoin = 'round'; ctx.strokeStyle = 'rgba(2,6,23,0.7)'; ctx.lineWidth = 9; ctx.stroke(); ctx.strokeStyle = color; ctx.lineWidth = 4; ctx.stroke();
        const s = tr.pts[0]!; ctx.fillStyle = '#F43F5E'; ctx.fillRect(X(s.x) - 6, Y(s.z) - 2, 12, 4);
        if (dots) for (const q of [...race.karts].reverse()) { ctx.fillStyle = q.id ? String(o.rides[q.look]!.look.body) : '#FDE047'; ctx.strokeStyle = q.id ? '#0F172A' : '#fff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(X(q.x), Y(q.z), q.id ? 4.5 : 7, 0, 7); ctx.fill(); ctx.stroke(); }
      }
      function hud(ctx: Ctx): void {
        const { width: w, height: h } = game, me = race.karts[0]!, tall = h > w, order = ranking(race), pl = order.indexOf(me) + 1;
        // Speed streaks
        const rush = me.nitro > 0 ? 1 : me.mini > 0 ? 0.45 : 0;
        if (rush && phase === 'race') { ctx.strokeStyle = `rgba(255,255,255,${0.32 * rush})`; ctx.lineWidth = 3; ctx.beginPath(); for (let i = 0; i < 26; i++) { const a = Math.random() * 6.28, r1 = Math.max(w, h) * (0.36 + Math.random() * 0.12), r2 = r1 + 60 + Math.random() * 120; ctx.moveTo(w / 2 + Math.cos(a) * r1, h * 0.45 + Math.sin(a) * r1); ctx.lineTo(w / 2 + Math.cos(a) * r2, h * 0.45 + Math.sin(a) * r2); } ctx.stroke(); }
        // Rival name tags
        if (phase === 'race') for (const k of race.karts) if (k.id && Math.abs(k.dist - me.dist) < 42 && k.dist > me.dist - 2) { const p = stage.project(k.x, k.y + 3.1, k.z); if (p.visible) { ctx.globalAlpha = clamp(1.5 - (k.dist - me.dist) / 30, 0.25, 0.95); label(ctx, o.rivals[k.id - 1]!, p.x, p.y, 14, '#fff'); ctx.globalAlpha = 1; } }
        if (phase === 'end') return;
        // Place, lap, time
        const suffix = `/${race.karts.length}`; label(ctx, String(pl), 22, 58, 76, pl === 1 ? '#FDE047' : '#fff', 'left'); const pw = ctx.measureText(String(pl)).width; label(ctx, suffix, 26 + pw, 76, 28, '#E2E8F0', 'left');
        pill(ctx, t('lap', { n: Math.min(LAPS, me.laps + 1), m: LAPS }), w / 2, 30, { size: 20, align: 'center' }); label(ctx, clockText(me.finished || race.time), w / 2, 64, 22, '#fff');
        if (me.coins) pill(ctx, String(me.coins), 20, 116, { icon: coinIcon(ctx), size: 17 });
        map(ctx, w - 128, 14, 112, true, '#F8FAFC');
        // Standings on wide screens
        if (!tall && w > 900) order.forEach((k, i) => { const y = 150 + i * 25; ctx.fillStyle = k.id ? 'rgba(11,16,32,0.5)' : 'rgba(253,224,71,0.92)'; roundRect(ctx, 16, y - 11, 132, 22, 8); ctx.fill(); text(ctx, `${i + 1}  ${k.id ? o.rivals[k.id - 1] : t('you')}`, 26, y + 1, 14, k.id ? '#F8FAFC' : '#1E293B', 'left', 800); });
        if (race.countdown > 0) {
          const n = Math.ceil(race.countdown), f = race.countdown % 1; label(ctx, String(n), w / 2, h * 0.27, 80 + f * 50, '#fff'); pill(ctx, t('startTip'), w / 2, h * 0.4, { size: fit(ctx, t('startTip'), w - 60, 18), align: 'center' });
        }
        const warn = extra?.warn(race) ?? null;
        if (me.back > 0.25) label(ctx, t('wrong'), w / 2, h * 0.32, 38, '#FCA5A5'); else if (banner) label(ctx, banner.s, w / 2, h * 0.27, fit(ctx, banner.s, w - 60, 48), banner.c); else if (warn) label(ctx, warn, w / 2, h * 0.3, fit(ctx, warn, w - 60, 30), Math.sin(clock * 20) > 0 ? '#FCA5A5' : '#fff');
        gauges(ctx, w, h, touch);
      }
      function bottle(ctx: Ctx, x: number, y: number, s: number, full: boolean): void {
        ctx.save(); ctx.translate(x, y); ctx.rotate(0.3); ctx.scale(s, s);
        ctx.fillStyle = full ? '#0EA5E9' : 'rgba(148,163,184,0.35)'; roundRect(ctx, -9, -12, 18, 30, 7); ctx.fill(); ctx.fillStyle = full ? '#E0F2FE' : 'rgba(148,163,184,0.4)'; ctx.fillRect(-5, -19, 10, 6);
        if (full) { ctx.fillStyle = 'rgba(255,255,255,0.55)'; roundRect(ctx, -6, -8, 4, 20, 2); ctx.fill(); ctx.fillStyle = '#FDE047'; ctx.beginPath(); ctx.moveTo(3, -6); ctx.lineTo(-3, 5); ctx.lineTo(1, 5); ctx.lineTo(-1, 13); ctx.lineTo(6, 2); ctx.lineTo(2, 2); ctx.closePath(); ctx.fill(); }
        ctx.restore();
      }
      function gauges(ctx: Ctx, w: number, h: number, pads: boolean): void {
        const me = race.karts[0]!, z = zones(), cx = w / 2, gy = pads && w < 900 ? z.drift.y - 34 : h - 34, gw = Math.min(300, w * 0.42);
        // Speed
        const sp = Math.round(me.v * 6.2); label(ctx, String(sp), cx - 6, gy - 36, 44, me.nitro > 0 ? '#7DD3FC' : '#fff', 'center'); label(ctx, 'km/h', cx + 46, gy - 27, 15, '#CBD5E1', 'left');
        const f = o.nitro ? (me.bottles >= 2 ? 1 : me.gauge) : me.drift ? clamp(me.charge, 0, 1) : clamp(me.mini, 0, 1), live = me.drift !== 0;
        ctx.fillStyle = 'rgba(11,16,32,0.72)'; roundRect(ctx, cx - gw / 2 - 4, gy - 11, gw + 8, 22, 11); ctx.fill();
        if (f > 0.02) { const g = ctx.createLinearGradient(cx - gw / 2, 0, cx + gw / 2, 0); g.addColorStop(0, '#22D3EE'); g.addColorStop(1, live ? '#F0ABFC' : '#6366F1'); ctx.fillStyle = g; roundRect(ctx, cx - gw / 2, gy - 7, Math.max(14, gw * f), 14, 7); ctx.fill(); }
        if (pads) {
          const round = (b: { x: number; y: number; w: number; h: number }, on: boolean, c: string) => { ctx.fillStyle = on ? c : 'rgba(11,16,32,0.42)'; ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(b.x + b.w / 2, b.y + b.h / 2, b.w / 2 - 3, 0, 7); ctx.fill(); ctx.stroke(); };
          for (const [k, d] of [['left', -1], ['right', 1]] as const) { const b = z[k], x = b.x + b.w / 2, y = b.y + b.h / 2, q = b.w * 0.2; round(b, on(k), 'rgba(255,255,255,0.35)'); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(x + d * q, y); ctx.lineTo(x - d * q * 0.8, y - q * 1.2); ctx.lineTo(x - d * q * 0.8, y + q * 1.2); ctx.closePath(); ctx.fill(); }
          round(z.drift, on('drift'), 'rgba(244,114,182,0.75)'); label(ctx, t('drift'), z.drift.x + z.drift.w / 2, z.drift.y + z.drift.h / 2, fit(ctx, t('drift'), z.drift.w - 34, 26));
          const u = z.use, x = u.x + u.w / 2, y = u.y + u.h / 2; round(u, on('use') || (o.nitro && me.bottles > 0 && Math.sin(clock * 6) > 0.6), 'rgba(56,189,248,0.6)');
          if (o.nitro) { bottle(ctx, x - 17, y, 1.15, me.bottles > 0); bottle(ctx, x + 17, y, 1.15, me.bottles > 1); } else { extra?.icon(ctx, race, x, y, u.w * 0.5, 0); ctx.globalAlpha = 0.9; extra?.icon(ctx, race, u.x + u.w * 0.95, u.y + 4, u.w * 0.26, 1); ctx.globalAlpha = 1; }
        } else {
          const rx = cx + gw / 2 + 44;
          if (o.nitro) { bottle(ctx, rx, gy - 10, 1.35, me.bottles > 0); bottle(ctx, rx + 40, gy - 10, 1.35, me.bottles > 1); } else { panel(ctx, rx - 24, gy - 58, 76, 76, 18); extra?.icon(ctx, race, rx + 14, gy - 20, 50, 0); panel(ctx, rx + 60, gy - 30, 48, 48, 12); extra?.icon(ctx, race, rx + 84, gy - 6, 30, 1); }
          if (race.time < 9) { const s = `${t('keysL')}   ·   Space: ${t('drift')}   ·   X: ${t(o.nitro ? 'boost' : 'item')}`; pill(ctx, s, cx, gy - 92, { size: fit(ctx, s, w - 60, 16), align: 'center' }); }
        }
      }
      function results(ctx: Ctx): void {
        const { width: w, height: h } = game, me = race.karts[0]!, e = 1 - (1 - Math.min(1, since * 2.2)) ** 3, bw = Math.min(520, w - 28), order = table, pl = place(race), rows = order.length, bh = 226 + rows * 28 + (saved.unlock || saved.record ? 32 : 0), x = (w - bw) / 2, y = Math.max(8, (h - bh) / 2) + (1 - e) * 80;
        ctx.save(); ctx.globalAlpha = e; ctx.fillStyle = 'rgba(2,6,23,0.35)'; ctx.fillRect(0, 0, w, h); panel(ctx, x, y, bw, bh, 28); ctx.fillStyle = 'rgba(11,16,32,0.45)'; ctx.fill();
        const medal = ['#FDE047', '#E2E8F0', '#FDBA74'][pl - 1] ?? '#94A3B8'; ctx.fillStyle = medal; ctx.beginPath(); ctx.arc(x + 60, y + 58, 36, 0, 7); ctx.fill(); text(ctx, String(pl), x + 60, y + 61, 46, '#1E293B', 'center', 900);
        text(ctx, t(o.tracks[track]!.id), x + 112, y + 34, fit(ctx, t(o.tracks[track]!.id), bw - 250, 24), '#fff', 'left', 900); text(ctx, `${t('time').replace(' {t}', '')} ${clockText(me.finished)}`, x + 112, y + 61, 17, '#CBD5E1', 'left', 700); text(ctx, `${t('bestLap')} ${clockText(me.bestLap)}`, x + 112, y + 85, 17, '#CBD5E1', 'left', 700);
        pill(ctx, `+${Math.round(saved.pay * Math.min(1, since))}`, x + bw - 18, y + 36, { align: 'right', icon: coinIcon(ctx), size: 21 });
        let yy = y + 122; if (saved.unlock || saved.record) { text(ctx, t(saved.unlock ? 'unlocked' : 'record'), w / 2, yy, 20, '#86EFAC', 'center', 900); yy += 32; }
        order.forEach((k, i) => { if (!k.id) { ctx.fillStyle = 'rgba(253,224,71,0.92)'; roundRect(ctx, x + 18, yy - 13, bw - 36, 26, 9); ctx.fill(); } const c = k.id ? '#E2E8F0' : '#1E293B'; text(ctx, `${i + 1}`, x + 42, yy + 1, 17, c, 'center', 900); text(ctx, k.id ? o.rivals[k.id - 1]! : t('you'), x + 70, yy + 1, 17, c, 'left', 800); text(ctx, k.finished ? clockText(k.finished) : '–', x + bw - 34, yy + 1, 16, c, 'right', 700); yy += 28; });
        const by = y + bh - 82, third = track + 1 < open, n = third ? 3 : 2, gw2 = (bw - 36 - (n - 1) * 10) / n, btn = (i: number, k: string, c: string, s: string, fn: () => void) => { const b = { x: x + 18 + i * (gw2 + 10), y: by, w: gw2, h: 58, label: t(k) }; chunky(ctx, b, c, s); if (since > 0.6) hits.push([b, fn]); };
        btn(0, 'garage', '#475569', '#334155', () => { phase = 'menu'; since = 0; build(); }); btn(1, 'again', third ? '#6366F1' : o.accent, third ? '#4338CA' : o.shade, begin); if (third) btn(2, 'next', o.accent, o.shade, () => { track++; begin(); });
        ctx.restore();
      }
    },
  });
}
