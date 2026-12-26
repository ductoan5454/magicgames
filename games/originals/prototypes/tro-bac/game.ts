import { Game, drawButton, hit, roundRect, text, type PointerInfo, type Scene } from '@magic-games/game-engine';
import { Particles, Stage, THREE } from '../../lib/stage3d';
import { World } from './world';
import { loot, Puppet, weapon, type Loot } from './models';
import {
  AFFIX, BAG, DEFS, IDLE, JOBS, JOB_LIST, LAST, RARITY, RCOL, SLOTS, SLOT_NAME, STAT_NAME, ZONES, MAX_PLUS, auto, best, chance, choose, clamp, cost, equip, forge, goal, main, mainName, need, newState, pack, PARTY_MAX, reach, score, sell, sellJunk, sheet, spend, step, way, zoneAt,
  type Act, type Hero, type Input, type Item, type Job, type Kind, type Mob, type Save, type Slot, type Solo, type Stat,
} from '@magic-games/tro-bac';

type Ctx = CanvasRenderingContext2D;
interface Btn { x: number; y: number; w: number; h: number; act: () => void; hold?: 'attack' }
const CAM = new THREE.Vector3(0.5, 0.95, 0.62).normalize(), F = new THREE.Vector2(-CAM.x, -CAM.z).normalize();
const add = THREE.AdditiveBlending;

const SHOT = ['#C9A7FF', '#FFD9A0', '#FF8A2A', '#FFF0B8'];
/** The other side of an online game; solo play has none and runs the rules itself. */
export interface Link {
  readonly s: Solo; readonly status: string; readonly people: number; readonly channel: number;
  readonly party: { id: number; name: string; lv: number; hp: number }[]; invite: { id: number; name: string; until: number } | null;
  /** Moves the own hero at once, sends the input, and lets everything else glide. */
  tick(dt: number, i: Input): void;
  act(a: Act): void; askParty(k: 'invite' | 'accept' | 'leave', id?: number): void; openChat(): void;
  onDid?: (act: Act['t'], r: number | string) => void; onBag?: () => void;
}
export const launch = (link?: Link): Game => new Game({
  id: 'tro-bac', title: 'Tro Bạc', width: 480, height: 480, fluid: true,
  createScene(game): Scene {
    const stage = new Stage(game, { sky: ['#151824', '#5B5F72'], fog: { color: '#4A4E5F', near: 24, far: 58 }, fov: 38, sun: { color: '#C9D6F2', dir: [-9, 17, 5], range: 21, intensity: 2.1 }, ambient: { sky: '#A9B6D6', ground: '#4A4038', intensity: 1.35 } });
    const { scene, camera } = stage, snd = game.sound;
    let saved = link ? undefined : game.getData<Save>('trobac'); const s: Solo = link?.s ?? newState(Math.random, saved), world = new World(stage, s);
    let phase: 'menu' | 'play' = link ? 'play' : 'menu', clock = 0, touch = matchMedia('(pointer: coarse)').matches, sure = false, panel = false, sel: Item | null = null, saveT = 0, shake = 0, punch = 0, slow = 0, note = '', noteT = 0, noteC = '#fff', big = '', bigSub = '', bigT = 0, bigK = 1, autoOn = false, walking = false, dirty = 0;
    /** A drawn hero with the weapon in hand. */
    interface Figure { p: Puppet; job: Job; held: { g: THREE.Group; hand: 'armL' | 'armR' } | null; key: string; spin: number }
    const figures = new Map<number, Figure>(), dying = new Set<number>(); let picked = 0;
    const figure = (h: Hero): Figure => { let f = figures.get(h.id); if (f && f.job !== h.job) { scene.remove(f.p.root); f = undefined; } if (!f) { f = { p: new Puppet(h.job), job: h.job, held: null, key: '', spin: 0 }; figures.set(h.id, f); scene.add(f.p.root); } return f; };
    const fx = new Particles(scene, 260, true), dust = new Particles(scene, 120);
    const pups = new Map<number, { p: Puppet; m: Mob; gone: number }>(), loots = new Map<number, THREE.Group>();
    const floats: { x: number; y: number; z: number; t: number; s: string; c: string; k: number }[] = [];
    const keys = new Set<string>(); let btns: Btn[] = [], stick: { id: number; x: number; y: number; dx: number; dy: number } | null = null, atkHold = false, atkId = -1, mouse: { x: number; y: number } | null = null, go: { x: number; z: number } | null = null, target = 0, skill = -1, drink = false;

    // Flat effects: attack arcs, warning circles, shots.
    const flatMat = (c: string, o: number, blend: THREE.Blending = add) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, blending: blend, depthWrite: false, side: THREE.DoubleSide });
    const arcs: { m: THREE.Mesh; t: number; T: number; grow: number; o: number }[] = [];
    const arc = (x: number, z: number, a: number, half: number, r0: number, r1: number, c: string, T: number, y = 1, grow = 0, o = 0.75) => { const m = new THREE.Mesh(new THREE.RingGeometry(r0, r1, 28, 1, Math.PI / 2 - half, half * 2).rotateX(-Math.PI / 2).rotateY(Math.PI), flatMat(c, o)); m.position.set(x, y, z); m.rotation.y = a; scene.add(m); arcs.push({ m, t: 0, T, grow, o }); };
    const circle = new THREE.CircleGeometry(1, 36).rotateX(-Math.PI / 2), rim = new THREE.RingGeometry(0.93, 1, 40).rotateX(-Math.PI / 2);
    const warn = Array.from({ length: 48 }, () => { const a = new THREE.Mesh(circle, flatMat('#FF3B1A', 0.3, THREE.NormalBlending)), b = new THREE.Mesh(rim, flatMat('#FFD0A0', 0.95, THREE.NormalBlending)), star = new THREE.Mesh(new THREE.OctahedronGeometry(0.5, 0), new THREE.MeshBasicMaterial({ color: '#FFE2A8' })); a.visible = b.visible = star.visible = false; scene.add(a, b, star); return { a, b, star }; });
    const orbGeo = new THREE.IcosahedronGeometry(0.26, 1), dartGeo = new THREE.ConeGeometry(0.09, 1.1, 5).rotateX(Math.PI / 2);
    const orbs = Array.from({ length: 48 }, () => { const m = new THREE.Mesh<THREE.BufferGeometry>(orbGeo, new THREE.MeshBasicMaterial({ color: '#C9A7FF' })); m.visible = false; scene.add(m); return m; });
    const ring = new THREE.Mesh(rim, flatMat('#FFB45A', 0.8)); ring.visible = false; scene.add(ring);
    const pin = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.7, 4).rotateX(Math.PI), new THREE.MeshBasicMaterial({ color: '#FFD27A' })); scene.add(pin);

    const say = (t: string, c = '#F8FAFC') => { note = t; noteT = 2.6; noteC = c; };
    /** Story moments get the big banner; k < 1 is for level-ups, which must not cover a fight or replace a story banner. */
    const shout = (t: string, sub = '', k = 1) => { if (k < 1 && bigT > 0.6 && bigK === 1) return; big = t; bigSub = sub; bigT = 3.2; bigK = k; };
    const float = (x: number, y: number, z: number, t: string, c: string, k = 1) => { floats.push({ x: x + (Math.random() - 0.5) * 0.7, y, z, t: 0, s: t, c, k }); if (floats.length > 40) floats.shift(); };
    const save = () => { if (link) return; game.setData('trobac', pack(s)); saved = pack(s); };
    const start = (fresh: boolean) => {
      if (fresh && saved && !sure) { sure = true; return; }
      if (fresh && saved) { game.setData('trobac', undefined); saved = undefined; game.restart(); return; }
      phase = 'play'; game.sdk.gameStart(); snd.chord([196, 262, 330]); shout(ZONES[s.lit ? s.lit : 0]!.name, saved ? 'Chào mừng trở lại, Người Giữ Lửa' : 'Đốt lại các đài lửa và hạ Vua Tro');
    };
    if (!saved) sure = false;
    if (link) shout(ZONES[0]!.name, `Kênh ${link.channel}. Cùng nhau đốt lại các đài lửa`);
    /** What the menus ask for. Solo play answers at once; online the server decides and the answer comes later. */
    const told = (a: Act['t'], r: number | string) => {
      if (a === 'sell' || a === 'junk') say(r ? `Bán được ${r} xu` : 'Không có gì để bán', '#FACC15'); else if (a === 'best') say(r ? `Đã thay ${r} món` : 'Đồ đang mặc đã tốt nhất', '#86EFAC');
      else if (a === 'forge') { if (r === 'ok') { say('Cường hoá thành công', '#FFD27A'); snd.chord([523, 659, 784]); } else if (r === 'fail') { say('Chưa được. Đồ giữ nguyên, lần sau dễ hơn', '#FCA5A5'); snd.tone(180, 240, 'square', 0.1, 90); } }
    };
    const act = (a: Act) => {
      if (link) { link.act(a); return; }
      const h = s.hero;
      if (a.t === 'equip') equip(h, a.id); else if (a.t === 'sell') told('sell', sell(h, a.id)); else if (a.t === 'best') told('best', best(h)); else if (a.t === 'junk') told('junk', sellJunk(h)); else if (a.t === 'spend') spend(h, a.k); else { const i = [...h.bag, ...Object.values(h.gear)].find((o) => o.id === a.id); if (i) told('forge', forge(s, h, i)); }
    };
    if (link) { link.onDid = told; link.onBag = () => { const id = sel?.id; sel = [...s.hero.bag, ...Object.values(s.hero.gear)].find((i) => i.id === id) ?? null; }; }

    // ------------------------------------------------------------ input
    const ground = (px: number, py: number) => { const v = new THREE.Vector3(px / game.width * 2 - 1, 1 - py / game.height * 2, 0.5).unproject(camera).sub(camera.position), t = -camera.position.y / v.y; return { x: camera.position.x + v.x * t, z: camera.position.z + v.z * t }; };
    const read = (): Input => {
      const i: Input = { ...IDLE, skill, potion: drink }; skill = -1; drink = false;
      let r = 0, f = 0;
      if (keys.has('KeyD') || keys.has('ArrowRight')) r++; if (keys.has('KeyA') || keys.has('ArrowLeft')) r--; if (keys.has('KeyW') || keys.has('ArrowUp')) f++; if (keys.has('KeyS') || keys.has('ArrowDown')) f--;
      if (stick) { const d = Math.hypot(stick.dx, stick.dy); if (d > 7) { const k = Math.min(1, d / 34) / d; r += stick.dx * k; f -= stick.dy * k; } }
      const l = Math.hypot(r, f); if (l > 1) { r /= l; f /= l; }
      i.mx = F.x * f - F.y * r; i.mz = F.y * f + F.x * r;
      const press = keys.has('Space') || keys.has('KeyJ') || atkHold; i.attack = press;
      if (l > 0.05) { go = null; target = 0; walking = false; }
      if (mouse && !panel) { const g = ground(mouse.x, mouse.y); if (!target) go = g; }
      const foe = s.mobs.find((m) => m.id === target); if (target && !foe) { target = 0; go = null; }
      const h = s.hero, to = (p: { x: number; z: number }, stop: number) => { const d = Math.hypot(p.x - h.x, p.z - h.z); if (d > stop) { i.mx = (p.x - h.x) / d; i.mz = (p.z - h.z) / d; return false; } return true; };
      if (foe) { i.target = foe.id; if (to(foe, reach(h) + DEFS[foe.kind].r)) i.attack = true; } else if (go) { if (to(go, 0.3)) go = null; } else if (l <= 0.05 && walking) { const g = goal(s); if (zoneAt(h) === g.zone && Math.hypot(g.at.x - h.x, g.at.z - h.z) < (g.kind === 'hunt' ? 12 : 2.4)) walking = false; else to(way(h, g.zone, g.at), 0.2); } else if (l <= 0.05 && autoOn && !press) { const a = auto(s, s.hero, goal(s).kind === 'hunt'); if (i.skill >= 0) a.skill = i.skill; if (i.potion) a.potion = true; return a; } else if (press && l <= 0.05) {
        // Holding attack steps towards the nearest foe, so a phone player never swings at air.
        const near = s.mobs.filter((m) => Math.hypot(m.x - h.x, m.z - h.z) < Math.max(6.5, JOBS[h.job].range + 2)).sort((a, b) => Math.hypot(a.x - h.x, a.z - h.z) - Math.hypot(b.x - h.x, b.z - h.z))[0]; if (near) { i.target = near.id; to(near, reach(h) - 0.1 + DEFS[near.kind].r); }
      }
      return i;
    };

    // ------------------------------------------------------------ events from the rules
    const handle = () => {
      for (const e of s.events.splice(0)) {
        const mine = !e.who || e.who === s.hero.id, by = mine ? s.hero : s.heroes.find((h) => h.id === e.who); if (e.type === 'kill' && e.id) dying.add(e.id);
        if (!mine && !['swing', 'skill', 'kill', 'boom', 'beacon', 'wave', 'shot', 'level'].includes(e.type)) continue;
        if (!by && (e.type === 'swing' || e.type === 'skill')) continue;
        switch (e.type) {
        case 'swing': { if (by!.job !== 'blade') { if (mine) { if (by!.job === 'bow') { snd.noise(60, 0.1, 2400); snd.tone(420, 60, 'triangle', 0.05, 180); } else snd.tone(560, 110, 'sine', 0.07, 880); } break; } const third = e.n === 2, p = by!.gear.weapon?.plus ?? 0; arc(e.x, e.z, by!.a, third ? 1.5 : 1.05, 1.2, third ? 3.3 : 2.7, p >= 6 ? '#FFC96B' : p >= 3 ? '#FF9A4A' : '#DCE7FF', 0.2, 1.05, 0, mine ? 0.75 : 0.22); if (mine) snd.noise(110, 0.09, third ? 700 : 1300); break; }
        case 'hit': float(e.x, 2, e.z, String(e.n), e.big ? '#FFD23F' : '#FFFFFF', e.big ? 1.5 : 1); fx.burst(e.big ? 9 : 5, e.x, 1.1, e.z, ['#FFE2A8', '#FF9A3D'], { life: 0.35, size: 0.14 }); snd.tone(e.big ? 190 : 150, 70, 'square', 0.09, 70); punch = Math.max(punch, e.big ? 0.05 : 0.02); break;
        case 'hurt': float(s.hero.x, 2.4, s.hero.z, `-${e.n}`, '#FF6B6B', 1.1); shake = Math.max(shake, 0.25); snd.tone(110, 130, 'sawtooth', 0.12, 60); dirty = 0.35; break;
        case 'kill': fx.burst(e.big ? 40 : 14, e.x, 0.9, e.z, ['#FF8A2A', '#8D95A8', '#FFE2A8'], { life: 0.8, size: 0.2, v: [0, 4, 0] }); snd.noise(200, 0.12, 420); if (e.big) shake = 0.4; break;
        case 'drop': break;
        case 'pick': if (e.s === 'item') { say(`Nhặt được đồ ${RARITY[e.n ?? 0]}`, RCOL[e.n ?? 0]); snd.chord(e.n! >= 2 ? [523, 659, 784, 1047] : [523, 659], 110); } else if (e.s === 'ember') { float(e.x, 1.4, e.z, '+1 tàn lửa', '#FFB45A'); snd.tone(620, 120, 'triangle', 0.14, 900); } else { float(e.x, 1.2, e.z, e.s === 'gold' ? `+${e.n} xu` : e.s === 'stone' ? `+${e.n} đá tro` : '+1 bình máu', e.s === 'gold' ? '#FACC15' : '#CFE6FF', 0.85); snd.tone(980, 60, 'sine', 0.08, 1300); } break;
        case 'level': if (mine) shout(`Cấp ${e.n}`, 'Có 3 điểm để cộng trong túi đồ', 0.62); arc(e.x, e.z, 0, Math.PI, 0.6, 1.2, '#FFD27A', 0.8, 0.1, 4); fx.burst(40, e.x, 0.4, e.z, ['#FFD27A', '#FFF3DC'], { v: [0, 7, 0], life: 1, size: 0.16 }); if (mine) { snd.chord([392, 494, 587, 784]); const k = JOBS[s.hero.job].skills.find((q) => q.lv === e.n && q.lv > 1); if (k) say(`Mở kỹ năng ${k.name}`, '#FFB45A'); } break;
        case 'skill': {
          const j = by!.job, light = j === 'lamp', c = light ? ['#FFF0B8', '#FFD27A'] : ['#FF8A2A', '#FFD27A'];
          if (e.n === 0 && j === 'bow') { arc(e.x, e.z, by!.a, 0.35, 0.8, 3.6, '#FFB45A', 0.3, 1.05, 0.4); snd.noise(260, 0.18, 1900); snd.tone(240, 260, 'sawtooth', 0.08, 900); } else if (e.n === 0) {
            const R = light ? 1.25 : 1; arc(e.x, e.z, 0, Math.PI, 0.9 * R, 1.5 * R, c[0]!, 0.42, 0.7, 2.1); arc(e.x, e.z, 0, Math.PI, 0.5 * R, 0.9 * R, '#FFE2A8', 0.34, 1, 2.8);
            for (let i = 0; i < 34; i++) { const a = i / 34 * 6.283; fx.emit(e.x + Math.cos(a), 0.7, e.z + Math.sin(a), c[i % 2]!, { v: [Math.cos(a) * 8 * R, 1.5, Math.sin(a) * 8 * R], spread: 1, life: 0.45, size: 0.22 }); }
            if (light) snd.chord([523, 659, 784], 90); else { figure(by!).spin = 0.4; snd.noise(380, 0.2, 600); }
          } else if (e.n === 1) snd.noise(260, 0.18, 1500); else snd.tone(300, 600, 'sawtooth', 0.08, 1200); break;
        }
        case 'boom': if (e.s === 'light') { arc(e.x, e.z, 0, Math.PI, e.n! * 0.6, e.n!, '#FFE7A8', 0.22, 0.5, 0.2, mine ? 0.5 : 0.2); fx.burst(mine ? 8 : 4, e.x, 1, e.z, ['#FFF0B8', '#FFC46B'], { life: 0.4, size: 0.18 }); if (mine) snd.noise(90, 0.08, 1500); break; } arc(e.x, e.z, 0, Math.PI, e.n! * 0.5, e.n!, e.big ? '#FFB45A' : '#FF4A1A', 0.35, 0.12, 0.25); fx.burst(e.big ? 16 : 26, e.x, 0.3, e.z, e.big ? ['#FFE2A8', '#FF8A2A'] : ['#FF6A1A', '#8D95A8'], { v: [0, 6, 0], life: 0.6, size: 0.24 }); shake = Math.max(shake, e.big ? 0.14 : 0.34); snd.noise(320, 0.2, 260); break;
        case 'beacon': say('Lửa đã bén! Giữ đài lửa đến khi hết quái', '#FFB45A'); snd.chord([262, 330, 392, 523]); fx.burst(60, e.x, 2.6, e.z, ['#FF8A2A', '#FFF0B8'], { v: [0, 8, 0], life: 1.2, size: 0.24 }); break;
        case 'wave': shake = 0.3; snd.tone(90, 500, 'sawtooth', 0.14, 60); break;
        case 'gate': shout(['', 'Đồng Tro hồi sinh', 'Rừng Cháy hồi sinh', 'Tiếng chuông trở lại', 'Vua Tro đã ngã', 'Mặt hồ lại sáng', 'Lò rèn đỏ lửa'][e.n!] ?? '', `Bức tường tro tan ra, mở đường tới ${ZONES[e.n! + 1]!.name}`); snd.chord([330, 415, 494, 659, 831], 260); save(); break;
        case 'boss': { const k = s.mobs.find((m) => m.id === s.boss)?.kind ?? e.s as Kind | undefined ?? ZONES[Math.min(LAST, s.lit + 1)]!.boss!; shout(DEFS[k].name.toUpperCase(), k === 'mother' ? 'Lách qua khe hở giữa các vòng đạn sáng' : 'Tránh khỏi vòng đỏ trước khi nó nổ'); } shake = 0.6; snd.tone(70, 900, 'sawtooth', 0.2, 40); break;
        case 'win': shout('CHIẾN THẮNG', link ? 'Mẹ Sao Lạc đã ngã trước những Người Giữ Lửa' : `Hạ Mẹ Sao Lạc sau ${Math.floor(s.time / 60)} phút, ${s.hero.kills} quái`); slow = 1.4; shake = 0.8; snd.chord([392, 494, 587, 784, 988, 1175], 320); game.recordScore(s.hero.lv * 100 + s.wins * 1000); game.sdk.submitScore(s.hero.lv * 100 + s.wins * 1000); save(); break;
        case 'die': shout('Ngọn lửa vụt tắt', 'Hồi sinh ở đài lửa gần nhất'); snd.tone(220, 900, 'sawtooth', 0.16, 50); walking = false; go = null; target = 0; break;
        case 'heal': if (e.n) { float(e.x, 2.4, e.z, `+${e.n}`, '#4ADE80', 1.2); snd.tone(520, 200, 'sine', 0.16, 880); fx.burst(16, e.x, 0.6, e.z, ['#4ADE80', '#BBF7D0'], { v: [0, 4, 0], life: 0.7, size: 0.13 }); } else say(e.s!, '#7CF5B0'); break;
        case 'deny': say(e.s!, '#FCA5A5'); break;
        case 'dodge': break;
        case 'night': shout('Đêm tro trở lại', 'Các đài lửa đã tắt. Đốt lại từ Đồng Tro'); snd.tone(120, 1200, 'sawtooth', 0.14, 50); shake = 0.4; break;
        case 'shot': snd.tone(700, 160, 'triangle', 0.06, 300); break;
        }
      }
    };

    // ------------------------------------------------------------ 3D view
    const view = (dt: number) => {
      const h = s.hero, here = new Set(s.heroes.map((o) => o.id));
      for (const [id, f] of figures) if (!here.has(id)) { scene.remove(f.p.root); figures.delete(id); }
      for (const o of s.heroes) {
        const f = figure(o), w = o.gear.weapon, key = w ? `${w.rar}|${w.plus}` : '';
        if (key !== f.key) { f.key = key; if (f.held) f.p.limb[f.held.hand]!.remove(f.held.g); f.held = w ? weapon(o.job, w.rar, w.plus) : null; if (f.held) f.p.limb[f.held.hand]!.add(f.held.g); }
        f.spin = Math.max(0, f.spin - dt); f.p.fall = clamp(o.dead > 0 ? (3.2 - o.dead) * 3 : 0, 0, 1);
        f.p.pose(dt, { x: o.x, z: o.z, a: phase === 'menu' ? 0.45 + Math.sin(clock * 0.5) * 0.35 : o.a, moving: o.moving, speed: o === h ? sheet(h).speed * 0.95 : 5.9, swing: o.swing >= 0 ? o.swing / 0.36 : f.spin > 0 ? 0.6 : -1, combo: f.spin > 0 ? 1 : o.combo, spin: f.spin / 0.4 * -12.56, clock }); f.p.root.visible = !(o === h && o.safe > 0 && o.dash <= 0 && o.dead <= 0 && Math.sin(clock * 30) > 0.5);
        if (o !== h && o.dash > 0) fx.emit(o.x, 0.9, o.z, '#FF8A2A', { v: [0, 0.6, 0], spread: 1, life: 0.4, size: 0.34, gravity: 0 });
      }
      if (h.dash > 0) for (let i = 0; i < 3; i++) fx.emit(h.x, 0.5 + i * 0.5, h.z, '#FF8A2A', { v: [0, 0.6, 0], spread: 1, life: 0.5, size: 0.34, gravity: 0 });
      else if (h.moving && Math.random() < dt * 9) dust.emit(h.x, 0.1, h.z, '#A3ACBD', { v: [0, 0.9, 0], spread: 0.7, life: 0.5, size: 0.17, gravity: 1 });
      for (const m of s.mobs) if (!pups.has(m.id)) { const p = new Puppet(m.kind, m.elite); pups.set(m.id, { p, m, gone: 0 }); scene.add(p.root); }
      const alive = new Set(s.mobs);
      for (const [id, q] of pups) {
        const { m, p } = q, d = DEFS[m.kind];
        if (!alive.has(m)) { if (!q.gone && !dying.delete(id)) { scene.remove(p.root); pups.delete(id); continue; } q.gone += dt * (d.boss ? 0.7 : 2.6); p.fall = Math.min(1, q.gone); p.root.position.y = -Math.max(0, q.gone - 1) * 1.4; p.root.rotation.x = -p.fall * 1.45; if (q.gone > 2) { scene.remove(p.root); pups.delete(id); } continue; }
        p.root.visible = Math.hypot(m.x - h.x, m.z - h.z) < 34;
        if (p.root.visible) p.pose(dt, { x: m.x, z: m.z, a: m.a, moving: m.moving, speed: d.speed, swing: m.wind > 0 ? 1 - m.wind / d.wind * 0.72 - 0.28 * (m.wind < 0.12 ? 0 : 1) : -1, hurt: m.hurt > 0, clock });
      }
      for (const q of s.drops) { let g = loots.get(q.id); if (!g) { g = loot((q.item ? (q.item.slot === 'weapon' && h.job !== 'blade' ? h.job : q.item.slot) : q.gold ? 'gold' : q.stone ? 'stone' : q.potion ? 'potion' : 'ember') as Loot); loots.set(q.id, g); scene.add(g); } const k = Math.min(1, q.t / 0.45); g.position.set(q.x, Math.sin(k * Math.PI) * 1.6 + (k >= 1 ? 0.06 + Math.sin(clock * 3 + q.id) * 0.06 : 0), q.z); g.rotation.y = clock * 1.6 + q.id; }
      if (loots.size > s.drops.length) { const ids = new Set(s.drops.map((q) => q.id)); for (const [id, g] of loots) if (!ids.has(id)) { scene.remove(g); loots.delete(id); } }
      for (const q of s.drops) if (q.item && q.item.rar >= 2 && Math.random() < dt * 12) fx.emit(q.x, 0.4, q.z, RCOL[q.item.rar]!, { v: [0, 3, 0], spread: 0.4, life: 0.9, size: 0.12, gravity: 0 });
      warn.forEach((q, i) => { const m = s.marks[i]; q.a.visible = q.b.visible = !!m; q.star.visible = !!m?.mine; if (!m) return; const k = 1 - m.t / m.T; q.a.position.set(m.x, 0.07, m.z); q.b.position.set(m.x, 0.09, m.z); q.b.scale.setScalar(m.r); q.a.scale.setScalar(Math.max(0.01, m.r * k)); (q.a.material as THREE.MeshBasicMaterial).color.set(m.mine ? '#FFB45A' : '#FF3B1A'); (q.a.material as THREE.MeshBasicMaterial).opacity = m.mine ? 0.22 : 0.42; if (m.mine) { q.star.position.set(m.x + m.t * 5, m.t * 24, m.z - m.t * 5); fx.emit(q.star.position.x, q.star.position.y, q.star.position.z, '#FFB45A', { v: [0, 0, 0], spread: 0.5, life: 0.3, size: 0.3, gravity: 0 }); } });
      orbs.forEach((o, i) => { const q = s.shots[i]; o.visible = !!q; if (q) { const c = SHOT[q.look]!, dart = q.look === 1 || q.look === 2; o.geometry = dart ? dartGeo : orbGeo; (o.material as THREE.MeshBasicMaterial).color.set(c); o.rotation.y = Math.atan2(q.vx, q.vz); o.scale.setScalar(q.look === 2 ? 1.9 : 1); o.position.set(q.x, 1.1, q.z); if (Math.random() < (q.look === 2 ? 1 : 0.5)) fx.emit(q.x, 1.1, q.z, q.look ? c : '#A78BFA', { v: [0, 0, 0], spread: 0.6, life: 0.35, size: 0.18, gravity: 0 }); } });
      for (const a of [...arcs]) { a.t += dt; const k = a.t / a.T; if (k >= 1) { scene.remove(a.m); a.m.geometry.dispose(); arcs.splice(arcs.indexOf(a), 1); continue; } (a.m.material as THREE.MeshBasicMaterial).opacity = a.o * (1 - k); a.m.scale.setScalar(1 + a.grow * k); }
      const foe = s.mobs.find((m) => m.id === target); ring.visible = !!foe || !!go; if (foe) { ring.position.set(foe.x, 0.08, foe.z); ring.scale.setScalar(DEFS[foe.kind].r + 0.5); } else if (go) { ring.position.set(go.x, 0.08, go.z); ring.scale.setScalar(0.35 + Math.sin(clock * 10) * 0.06); }
      const g = goal(s); pin.visible = phase === 'play' && g.kind !== 'hunt' && g.kind !== 'wave' && !s.boss; pin.position.set(g.at.x, 5.2 + Math.sin(clock * 3) * 0.3, g.at.z); pin.rotation.y = clock * 2;
      world.update(s, dt, clock, fx); fx.update(dt); dust.update(dt);
      const portrait = game.height > game.width, R = (phase === 'menu' ? 10.5 : s.boss ? 25 : 20) * (portrait ? (phase === 'menu' ? 1.45 : 1.22) : 1);
      const look = phase === 'menu' ? { x: h.x, z: h.z + (portrait ? 0 : 0.35) } : h, j = () => (Math.random() - 0.5) * shake;
      camT.set(look.x + CAM.x * R, CAM.y * R, look.z + CAM.z * R); camera.position.lerp(camT, first ? 1 : Math.min(1, dt * 7)); first = false; camera.lookAt(camera.position.x - CAM.x * R + j(), 1 + j(), camera.position.z - CAM.z * R + j());
      camera.updateMatrixWorld();
    };
    const camT = new THREE.Vector3(); let first = true;

    // ------------------------------------------------------------ 2D interface
    const bar = (c: Ctx, x: number, y: number, w: number, h: number, k: number, col: string, label = '') => { c.fillStyle = 'rgba(8,10,18,0.75)'; roundRect(c, x, y, w, h, h / 2); c.fill(); if (k > 0) { c.fillStyle = col; roundRect(c, x + 1, y + 1, Math.max(h - 2, (w - 2) * Math.min(1, k)), h - 2, h / 2 - 1); c.fill(); } if (label) text(c, label, x + w / 2, y + h / 2 + 0.5, h * 0.72, '#fff', 'center', 700); };
    const plate = (c: Ctx, x: number, y: number, w: number, h: number, r = 12, col = 'rgba(14,17,28,0.8)') => { c.fillStyle = col; roundRect(c, x, y, w, h, r); c.fill(); c.strokeStyle = 'rgba(203,213,225,0.18)'; c.lineWidth = 1; c.stroke(); };
    const outline = (c: Ctx, t: string, x: number, y: number, size: number, col: string, w = 800) => { c.font = `${w} ${size}px system-ui, -apple-system, "Segoe UI", sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = Math.max(2.5, size * 0.2); c.lineJoin = 'round'; c.strokeStyle = 'rgba(8,10,18,0.85)'; c.strokeText(t, x, y); c.fillStyle = col; c.fillText(t, x, y); };
    const wrapText = (c: Ctx, t: string, x: number, y: number, w: number, size: number, col: string, align: CanvasTextAlign = 'center'): number => { c.font = `500 ${size}px system-ui, -apple-system, "Segoe UI", sans-serif`; let line = '', n = 0; const put = () => { text(c, line, x, y + n * size * 1.35, size, col, align, 500); n++; }; for (const q of t.split(' ')) { if (line && c.measureText(`${line} ${q}`).width > w) { put(); line = q; } else line = line ? `${line} ${q}` : q; } if (line) put(); return n * size * 1.35; };
    const icon = (c: Ctx, slot: Slot, x: number, y: number, r: number, col: string) => {
      c.save(); c.translate(x, y); c.scale(r / 10, r / 10); c.fillStyle = col; c.strokeStyle = col; c.lineWidth = 2.4; c.lineCap = 'round'; c.lineJoin = 'round'; c.beginPath(); const k = slot === 'weapon' && s.hero.job !== 'blade' ? s.hero.job : slot;
      if (k === 'bow') { c.arc(-4, 4, 11, -1.75, 0.18); c.stroke(); c.lineWidth = 1.2; c.beginPath(); c.moveTo(-6, -7); c.lineTo(7, 6); c.stroke(); c.lineWidth = 2; c.beginPath(); c.moveTo(-7, 7); c.lineTo(7, -7); c.moveTo(2, -7); c.lineTo(7, -7); c.lineTo(7, -2); c.stroke(); } else if (k === 'lamp') { c.arc(0, -6, 3, Math.PI, 0); c.stroke(); c.beginPath(); c.moveTo(-6, -3); c.lineTo(6, -3); c.moveTo(-5, 8); c.lineTo(5, 8); c.moveTo(-5, -3); c.lineTo(-5, 8); c.moveTo(5, -3); c.lineTo(5, 8); c.stroke(); c.beginPath(); c.arc(0, 3, 2.6, 0, 6.3); c.fill(); } else if (k === 'weapon') { c.moveTo(8, -9); c.lineTo(8, -5); c.lineTo(-2, 5); c.lineTo(-5, 2); c.lineTo(5, -8); c.closePath(); c.fill(); c.beginPath(); c.moveTo(-6, 0); c.lineTo(0, 6); c.moveTo(-3, 3); c.lineTo(-8, 8); c.stroke(); } else if (k === 'armor') { c.moveTo(-9, -6); c.lineTo(-4, -9); c.lineTo(0, -6); c.lineTo(4, -9); c.lineTo(9, -6); c.lineTo(6, 0); c.lineTo(6, 8); c.lineTo(-6, 8); c.lineTo(-6, 0); c.closePath(); c.fill(); } else if (k === 'helm') { c.arc(0, 0, 8, Math.PI, 0); c.lineTo(8, 7); c.lineTo(3, 7); c.lineTo(3, 1); c.lineTo(-3, 1); c.lineTo(-3, 7); c.lineTo(-8, 7); c.closePath(); c.fill(); } else { c.arc(0, -1, 6, 0, 6.3); c.stroke(); c.beginPath(); c.moveTo(0, -5); c.quadraticCurveTo(5, 1, 0, 3); c.quadraticCurveTo(-5, 1, 0, -5); c.fill(); }
      c.restore();
    };
    const round = (c: Ctx, x: number, y: number, r: number, label: string, o: { sub?: string; k?: number; off?: boolean; col?: string; act: () => void; hold?: 'attack'; count?: number; art?: number }) => {
      c.beginPath(); c.arc(x, y, r, 0, 6.3); c.fillStyle = o.off ? 'rgba(20,23,34,0.7)' : o.col ?? 'rgba(36,41,60,0.85)'; c.fill(); c.lineWidth = 1.6; c.strokeStyle = o.off ? 'rgba(148,163,184,0.3)' : 'rgba(255,214,150,0.7)'; c.stroke();
      c.save(); c.globalAlpha = o.off ? 0.4 : 1; if (o.art !== undefined) glyph(c, o.art, x, y - (label ? r * 0.12 : 0), r * 0.5); c.restore();
      if (label) text(c, label, x, y + (o.art !== undefined ? r * 0.62 : 0), o.art !== undefined ? r * 0.3 : r * 0.42, o.off ? '#64748B' : '#F8FAFC', 'center', 700);
      if (o.k && o.k > 0) { c.beginPath(); c.moveTo(x, y); c.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + o.k * 6.283); c.closePath(); c.fillStyle = 'rgba(8,10,18,0.68)'; c.fill(); }
      if (o.sub && !touch) { c.beginPath(); c.arc(x + r * 0.72, y - r * 0.72, 9, 0, 6.3); c.fillStyle = '#0B0E18'; c.fill(); text(c, o.sub, x + r * 0.72, y - r * 0.72 + 0.5, 10.5, '#FFD27A', 'center', 700); }
      if (o.count !== undefined) { c.beginPath(); c.arc(x - r * 0.72, y - r * 0.72, 9, 0, 6.3); c.fillStyle = '#BE123C'; c.fill(); text(c, String(o.count), x - r * 0.72, y - r * 0.72 + 0.5, 11, '#fff', 'center', 800); }
      btns.push({ x: x - r - 3, y: y - r - 3, w: r * 2 + 6, h: r * 2 + 6, act: o.act, hold: o.hold });
    };
    /** Button art: 0 spin, 1 dash, 2 star rain, 3 weapon, 4 potion, 5 bag, 6 auto, 7 chat, 8 piercing arrow, 9 step back, 10 arrow rain, 11 ring of light, 12 pillar of light. */
    const glyph = (c: Ctx, k: number, x: number, y: number, r: number) => {
      c.save(); c.translate(x, y); c.scale(r / 10, r / 10); c.strokeStyle = c.fillStyle = k === 4 ? '#FB7185' : k >= 5 ? '#CBD5E1' : '#FFC46B'; c.lineWidth = 2.6; c.lineCap = 'round'; c.beginPath();
      if (k === 0) { for (let i = 0; i < 3; i++) { const a = i * 2.094; c.moveTo(Math.cos(a) * 9, Math.sin(a) * 9); c.arc(0, 0, 9, a, a + 1.5); } c.stroke(); c.beginPath(); c.arc(0, 0, 3, 0, 6.3); c.fill(); } else if (k === 1) { c.moveTo(-9, -5); c.lineTo(0, -5); c.moveTo(-10, 0); c.lineTo(2, 0); c.moveTo(-9, 5); c.lineTo(0, 5); c.moveTo(3, -7); c.lineTo(10, 0); c.lineTo(3, 7); c.stroke(); } else if (k === 2) { for (const [a, b, q] of [[-4, 4, 1], [5, 0, 0.7], [0, -5, 0.6]] as const) { c.moveTo(a, b - 5 * q); c.lineTo(a + 1.6 * q, b - 1.6 * q); c.lineTo(a + 5 * q, b); c.lineTo(a + 1.6 * q, b + 1.6 * q); c.lineTo(a, b + 5 * q); c.lineTo(a - 1.6 * q, b + 1.6 * q); c.lineTo(a - 5 * q, b); c.lineTo(a - 1.6 * q, b - 1.6 * q); c.closePath(); } c.fill(); } else if (k === 4) { c.rect(-2.5, -9, 5, 5); c.fill(); c.beginPath(); c.arc(0, 3, 6.5, 0, 6.3); c.fill(); } else if (k === 5) { roundRect(c, -8, -4, 16, 13, 3); c.fill(); c.beginPath(); c.arc(0, -4, 4.5, Math.PI, 0); c.stroke(); } else if (k === 6) { c.arc(0, 0, 8, 0.6, 5.2); c.stroke(); c.beginPath(); c.moveTo(3, -9); c.lineTo(9, -5); c.lineTo(3, -1); c.closePath(); c.fill(); } else if (k === 8) { c.moveTo(-9, 9); c.lineTo(8, -8); c.moveTo(1, -8); c.lineTo(8, -8); c.lineTo(8, -1); c.stroke(); c.lineWidth = 1.6; c.beginPath(); c.moveTo(-3, 9); c.lineTo(1, 5); c.moveTo(-9, 3); c.lineTo(-5, -1); c.stroke(); } else if (k === 9) { c.moveTo(9, -5); c.lineTo(0, -5); c.moveTo(10, 0); c.lineTo(-2, 0); c.moveTo(9, 5); c.lineTo(0, 5); c.moveTo(-3, -7); c.lineTo(-10, 0); c.lineTo(-3, 7); c.stroke(); } else if (k === 10) { for (const [a, b] of [[-6, -1], [0, 4], [6, -1]] as const) { c.moveTo(a, b - 9); c.lineTo(a, b + 5); c.moveTo(a - 3, b + 2); c.lineTo(a, b + 5); c.lineTo(a + 3, b + 2); } c.lineWidth = 2; c.stroke(); } else if (k === 11) { c.arc(0, 0, 9, 0, 6.3); c.stroke(); c.beginPath(); c.rect(-1.6, -5, 3.2, 10); c.rect(-5, -1.6, 10, 3.2); c.fill(); } else if (k === 12) { c.rect(-3, -10, 6, 15); c.fill(); c.lineWidth = 1.8; c.beginPath(); c.ellipse(0, 6, 9, 3.4, 0, 0, 6.3); c.stroke(); } else if (k === 7) { roundRect(c, -9, -8, 18, 13, 4); c.fill(); c.beginPath(); c.moveTo(-5, 4); c.lineTo(-5, 10); c.lineTo(1, 4); c.fill(); }
      c.restore(); if (k === 3) icon(c, 'weapon', x, y, r, '#FFE2B0');
    };
    const flatBtn = (c: Ctx, x: number, y: number, w: number, h: number, label: string, col: string, act: () => void, on = true) => { c.globalAlpha = on ? 1 : 0.4; drawButton(c, { x, y, w, h, label: '' }, col); text(c, label, x + w / 2, y + h / 2 + 0.5, Math.min(14.5, h * 0.44), '#fff', 'center', 700); c.globalAlpha = 1; if (on) btns.push({ x, y, w, h, act }); };

    const hud = (c: Ctx) => {
      const W = game.width, H = game.height, h = s.hero, sh = sheet(h), wide = W > 700, boss = s.mobs.find((m) => m.id === s.boss);
      // Names, health bars and numbers over the 3D view
      for (const m of s.mobs) { if (DEFS[m.kind].boss || (!m.angry && !m.elite && m.id !== target) || Math.hypot(m.x - h.x, m.z - h.z) > 17) continue; const p = stage.project(m.x, (['hollow', 'stump', 'smith', 'moth'].includes(m.kind) ? 2.8 : 1.9) * (m.elite ? 1.3 : 1), m.z); if (m.elite) outline(c, `${DEFS[m.kind].name} Thủ Lĩnh`, p.x, p.y - 12, 11, '#FFB45A', 700); bar(c, p.x - 21, p.y, 42, 6, m.hp / m.max, m.elite ? '#FB923C' : '#EF4444'); }
      for (const q of s.drops) if (q.item && Math.hypot(q.x - h.x, q.z - h.z) < 15) { const p = stage.project(q.x, 1.2, q.z); outline(c, q.item.name, p.x, p.y, 11.5, RCOL[q.item.rar]!, 700); }
      for (const f of floats) { const p = stage.project(f.x, f.y + f.t * 1.9, f.z); c.globalAlpha = Math.min(1, (0.95 - f.t) * 3); outline(c, f.s, p.x, p.y, 15 * f.k * (1 + Math.max(0, 0.12 - f.t) * 3), f.c); c.globalAlpha = 1; }
      const np = stage.project(-5, 2.3, -3); if (Math.hypot(h.x + 5, h.z + 3) < 14) outline(c, 'Bà Mộc, thầy thuốc', np.x, np.y, 11.5, '#7CF5B0', 700);
      if (dirty > 0 || h.hp < sh.hp * 0.3) { const g = c.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.62); g.addColorStop(0, 'rgba(190,18,60,0)'); g.addColorStop(1, `rgba(190,18,60,${h.hp < sh.hp * 0.3 ? 0.35 + Math.sin(clock * 6) * 0.1 : dirty})`); c.fillStyle = g; c.fillRect(0, 0, W, H); }

      // Hero plate
      plate(c, 10, 10, 214, 74); c.beginPath(); c.arc(38, 40, 20, 0, 6.3); c.fillStyle = '#7C2D12'; c.fill(); c.strokeStyle = '#FFB45A'; c.lineWidth = 2; c.stroke(); text(c, String(h.lv), 38, 41, 19, '#FFF3DC', 'center', 800);
      bar(c, 66, 19, 148, 16, h.hp / sh.hp, '#DC2626', `${Math.ceil(h.hp)} / ${sh.hp}`); bar(c, 66, 39, 148, 11, h.mp / sh.mp, '#2563EB', `${Math.floor(h.mp)}`); bar(c, 18, 70, 196, 6, h.xp / need(h.lv), '#F59E0B');
      text(c, `${h.gold} xu`, 66, 60, 11.5, '#FACC15', 'left', 700); text(c, `${h.stone} đá tro`, 214, 60, 11.5, '#CFE6FF', 'right', 700);
      // Quest line: tap to walk there
      const g = goal(s), qw = wide ? 340 : Math.min(W - 128, 300), qx = wide ? W / 2 - qw / 2 : 10, qy = wide ? 10 : 90;
      plate(c, qx, qy, qw, 40); c.fillStyle = '#FF8A2A'; c.beginPath(); c.arc(qx + 17, qy + 20, 5 + Math.sin(clock * 4), 0, 6.3); c.fill();
      c.font = '600 12.5px system-ui'; const fit = Math.min(12.5, 12.5 * (qw - 44) / c.measureText(g.text).width); text(c, g.text, qx + 32, qy + 14, fit, '#F8FAFC', 'left', 600); text(c, walking ? 'Đang tự đi tới, di chuyển để dừng' : 'Bấm vào đây để tự đi tới', qx + 32, qy + 29, 10.5, walking ? '#FFD27A' : '#94A3B8', 'left', 500);
      btns.push({ x: qx, y: qy, w: qw, h: 40, act: () => { walking = !walking; go = null; target = 0; } });
      if (boss) { const bw = Math.min(360, W - 40), by = wide ? 72 : 146; outline(c, `${DEFS[boss.kind].name}  cấp ${boss.lv}`, W / 2, by - 2, 14, '#FFB45A'); bar(c, W / 2 - bw / 2, by + 9, bw, 14, boss.hp / boss.max, '#EA580C', `${Math.ceil(boss.hp / boss.max * 100)}%`); }
      // Map
      const ms = 100, mx = W - ms - 10, my = 10, k = ms / 200, X = (x: number) => mx + (x + 66) * k, Z = (z: number) => my + (z + 158) * k; plate(c, mx, my, ms, ms, 10); c.lineCap = 'round';
      for (let i = 0; i < LAST; i++) { c.strokeStyle = i < s.open ? '#64748B' : '#2B3040'; c.lineWidth = 3; c.beginPath(); c.moveTo(X(ZONES[i]!.x), Z(ZONES[i]!.z)); c.lineTo(X(ZONES[i + 1]!.x), Z(ZONES[i + 1]!.z)); c.stroke(); }
      ZONES.forEach((q, i) => { c.beginPath(); c.arc(X(q.x), Z(q.z), q.r * k, 0, 6.3); c.fillStyle = i > s.open ? '#232838' : i && i > s.lit ? '#64748B' : '#6B8A4B'; c.fill(); });
      c.fillStyle = '#EF4444'; for (const m of s.mobs) if (Math.hypot(m.x - h.x, m.z - h.z) < 24) c.fillRect(X(m.x) - 1, Z(m.z) - 1, 2, 2);
      c.fillStyle = '#FFB45A'; c.beginPath(); c.arc(X(g.at.x), Z(g.at.z), 3 + Math.sin(clock * 5), 0, 6.3); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(X(h.x), Z(h.z), 3, 0, 6.3); c.fill();
      if (link) social(c, qy, wide);
      // Buttons
      const bx = W - 62, by = H - 62, ks = JOBS[h.job].skills, art = { blade: [0, 1, 2], bow: [8, 9, 10], lamp: [11, 1, 12] }[h.job], sk = (i: number) => ({ sub: String(i + 1), k: h.cds[i]! / ks[i]!.cd, off: h.lv < ks[i]!.lv, art: art[i], act: () => { skill = i; } });
      round(c, bx, by, 42, '', { art: 3, col: 'rgba(124,45,18,0.92)', act: () => undefined, hold: 'attack' });
      round(c, bx - 80, by + 14, 27, '', sk(0)); round(c, bx - 62, by - 52, 27, h.lv < 3 ? 'Cấp 3' : '', sk(1)); round(c, bx + 8, by - 80, 27, h.lv < 6 ? 'Cấp 6' : '', sk(2));
      round(c, bx - 142, by + 20, 23, '', { sub: 'Q', count: h.potions, k: h.potionCd / 5, art: 4, act: () => { drink = true; } });
      const up = h.points > 0 || SLOTS.some((q) => h.bag.some((i) => i.slot === q && (!h.gear[q] || score(i) > score(h.gear[q]!))));
      round(c, W - 32, 136, 21, '', { sub: 'B', art: 5, act: () => { panel = true; sel = null; } }); if (up) { c.beginPath(); c.arc(W - 47, 121, 6 + Math.sin(clock * 5), 0, 6.3); c.fillStyle = '#22C55E'; c.fill(); }
      round(c, W - 82, 136, 21, '', { sub: 'F', art: 6, col: autoOn ? 'rgba(21,128,61,0.95)' : undefined, act: () => { autoOn = !autoOn; say(autoOn ? 'Bật tự đánh' : 'Tắt tự đánh'); } }); text(c, link || !autoOn ? 'Tự đánh' : 'Tự đánh: bật', W - 82, 166, 10, autoOn ? '#86EFAC' : '#CBD5E1', 'center', 700); text(c, 'Túi đồ', W - 32, 166, 10, '#CBD5E1', 'center', 700);
      if (touch) { const x = stick?.x ?? 82, y = stick?.y ?? H - 84, d = stick ? Math.hypot(stick.dx, stick.dy) : 0, q = d > 40 ? 40 / d : 1; c.beginPath(); c.arc(x, y, 50, 0, 6.3); c.fillStyle = 'rgba(148,163,184,0.16)'; c.fill(); c.strokeStyle = 'rgba(203,213,225,0.35)'; c.lineWidth = 2; c.stroke(); c.beginPath(); c.arc(x + (stick?.dx ?? 0) * q, y + (stick?.dy ?? 0) * q, 22, 0, 6.3); c.fillStyle = 'rgba(255,196,107,0.65)'; c.fill(); } else if (s.time < 40) text(c, 'WASD hoặc bấm chuột để đi · Space đánh · 1 2 3 kỹ năng · Q uống máu · B túi đồ', 14, H - 16, 11.5, '#CBD5E1', 'left', 500);
      if (noteT > 0 && !panel) { c.globalAlpha = Math.min(1, noteT * 2); outline(c, note, W / 2, H * 0.68, 15, noteC, 700); c.globalAlpha = 1; }
      if (bigT > 0 && !panel) { c.globalAlpha = Math.min(1, bigT * 1.5, (3.2 - bigT) * 4); const y = bigK < 1 ? H * 0.25 : H * 0.3, z = Math.min(38, W * 0.07) * bigK; outline(c, big, W / 2, y, z, '#FFE2B0', 900); if (bigSub) { c.font = '600 15px system-ui'; const q = Math.min(15, 15 * (W - 30) / c.measureText(bigSub).width) * (bigK < 1 ? 0.85 : 1); outline(c, bigSub, W / 2, y + z * 0.95, q, '#E2E8F0', 600); } c.globalAlpha = 1; }
    };

    /** Online only: names over the others, the party, invitations, the chat button and the state of the connection. */
    const social = (c: Ctx, qy: number, wide: boolean) => {
      const l = link!, W = game.width, H = game.height, h = s.hero;
      for (const o of s.heroes) if (o !== h && Math.hypot(o.x - h.x, o.z - h.z) < 20) {
        const p = stage.project(o.x, 2.7, o.z), mate = !!h.party && o.party === h.party; outline(c, `${o.name}  ${o.lv}`, p.x, p.y, 11.5, mate ? '#7DD3FC' : '#E2E8F0', 700); if (mate || o.hp < 100) bar(c, p.x - 18, p.y + 8, 36, 5, o.hp / 100, mate ? '#38BDF8' : '#94A3B8');
        btns.push({ x: p.x - 34, y: p.y - 12, w: 68, h: 64, act: () => { picked = o.id; } });
      }
      let y = wide ? 94 : qy + 48; text(c, l.status || `Kênh ${l.channel} · ${l.people} người đang chơi`, 14, y + 6, 11.5, l.status ? '#FCA5A5' : '#CBD5E1', 'left', 600); y += 18;
      const mates = l.party.filter((o) => o.id !== h.id);
      for (const o of mates) { plate(c, 10, y, 150, 30, 8); text(c, `${o.lv}  ${o.name}`, 18, y + 10, 11.5, '#BAE6FD', 'left', 700); bar(c, 18, y + 19, 134, 6, o.hp / 100, '#38BDF8'); y += 34; }
      if (mates.length) flatBtn(c, 10, y, 84, 26, 'Rời tổ đội', '#334155', () => l.askParty('leave'));
      const who = s.heroes.find((o) => o.id === picked && o !== h), ask = l.invite && l.invite.until > Date.now() ? l.invite : null, cw = Math.min(300, W - 40), cx = W / 2 - cw / 2, cy = H * 0.5 + 60;
      if (ask) { plate(c, cx, cy, cw, 78, 12, 'rgba(14,17,28,0.95)'); text(c, `${ask.name} mời bạn vào tổ đội`, W / 2, cy + 20, 13, '#F8FAFC', 'center', 700); flatBtn(c, cx + 14, cy + 36, cw / 2 - 20, 32, 'Đồng ý', '#15803D', () => { l.askParty('accept', ask.id); l.invite = null; }); flatBtn(c, W / 2 + 6, cy + 36, cw / 2 - 20, 32, 'Bỏ qua', '#475569', () => { l.invite = null; }); } else if (who) {
        const can = !who.party && mates.length < PARTY_MAX - 1; plate(c, cx, cy, cw, 78, 12, 'rgba(14,17,28,0.95)'); text(c, `${who.name}, cấp ${who.lv}`, W / 2, cy + 20, 13, '#F8FAFC', 'center', 700);
        flatBtn(c, cx + 14, cy + 36, cw / 2 - 20, 32, who.party && who.party === h.party ? 'Cùng tổ đội' : 'Mời tổ đội', '#15803D', () => { l.askParty('invite', who.id); picked = 0; }, can); flatBtn(c, W / 2 + 6, cy + 36, cw / 2 - 20, 32, 'Đóng', '#475569', () => { picked = 0; });
      } else picked = 0;
      round(c, W - 132, 136, 21, '', { sub: '↵', art: 7, act: () => l.openChat() }); text(c, 'Chat', W - 132, 166, 10, '#CBD5E1', 'center', 700);
    };
    const lines = (i: Item): string[] => [`${mainName(i.slot)} ${main(i)}`, ...i.aff.map(([k, n]) => AFFIX[k].replace('{n}', String(n)))];
    const bag = (c: Ctx) => {
      const W = game.width, H = game.height, h = s.hero, sh = sheet(h), x = W / 2 - 232, y = H / 2 - 230;
      c.fillStyle = 'rgba(6,8,15,0.72)'; c.fillRect(0, 0, W, H); btns.push({ x: 0, y: 0, w: W, h: H, act: () => undefined });
      plate(c, x, y, 464, 460, 16, 'rgba(19,23,37,0.97)'); text(c, `Túi đồ · ${JOBS[h.job].name}`, x + 18, y + 24, 18, '#FFE2B0', 'left', 800); text(c, `${h.gold} xu`, x + 312, y + 24, 13, '#FACC15', 'right', 700); text(c, `${h.stone} đá tro`, x + 400, y + 24, 13, '#CFE6FF', 'right', 700); flatBtn(c, x + 420, y + 9, 32, 30, '×', '#334155', () => { panel = false; save(); });
      SLOTS.forEach((k, i) => {
        const it = h.gear[k], yy = y + 48 + i * 47, on = !!it && sel === it; plate(c, x + 14, yy, 196, 42, 9, on ? 'rgba(124,45,18,0.7)' : 'rgba(36,41,60,0.8)'); icon(c, k, x + 35, yy + 21, 11, it ? RCOL[it.rar]! : '#475569');
        if (it) { text(c, `${it.name}${it.plus ? ` +${it.plus}` : ''}`, x + 56, yy + 14, 11.5, RCOL[it.rar], 'left', 700); text(c, `${mainName(k)} ${main(it)}`, x + 56, yy + 30, 11, '#CBD5E1', 'left', 500); btns.push({ x: x + 14, y: yy, w: 196, h: 42, act: () => { sel = it; } }); } else text(c, SLOT_NAME[k], x + 56, yy + 21, 12, '#64748B', 'left', 600);
      });
      const sy = y + 240; plate(c, x + 14, sy, 196, 166, 9, 'rgba(36,41,60,0.5)');
      ([['Tấn công', sh.atk], ['Phòng thủ', sh.def], ['Máu', sh.hp], ['Chí mạng', `${Math.round(sh.crit)}%`]] as const).forEach(([a, b], i) => { const xx = x + 24 + (i % 2) * 94, yy = sy + 15 + Math.floor(i / 2) * 17; text(c, a, xx, yy, 11, '#94A3B8', 'left', 500); text(c, String(b), xx + 84, yy, 11.5, '#F8FAFC', 'right', 700); });
      text(c, h.points ? `Còn ${h.points} điểm để cộng` : 'Lên cấp để có thêm điểm', x + 24, sy + 54, 11.5, h.points ? '#86EFAC' : '#94A3B8', 'left', 700);
      (['str', 'vit', 'fire'] as Stat[]).forEach((k, i) => { const yy = sy + 68 + i * 31; text(c, `${STAT_NAME[k]} ${h.stats[k]}`, x + 24, yy + 9, 12, '#F8FAFC', 'left', 700); text(c, { str: 'tăng tấn công', vit: 'tăng máu', fire: 'tăng kỹ năng' }[k], x + 24, yy + 22, 10, '#94A3B8', 'left', 500); flatBtn(c, x + 168, yy, 34, 27, '+', '#15803D', () => { act({ t: 'spend', k }); snd.tone(700, 70, 'sine', 0.1, 900); }, h.points > 0); });
      const gx = x + 222;
      for (let i = 0; i < BAG; i++) { const it = h.bag[i], xx = gx + (i % 5) * 46, yy = y + 48 + Math.floor(i / 5) * 46, better = it && (!h.gear[it.slot] || score(it) > score(h.gear[it.slot]!)); plate(c, xx, yy, 42, 42, 8, it && sel === it ? 'rgba(124,45,18,0.85)' : 'rgba(36,41,60,0.8)'); if (!it) continue; if (it.rar) { c.strokeStyle = RCOL[it.rar]!; c.lineWidth = 1.5; roundRect(c, xx + 1, yy + 1, 40, 40, 7); c.stroke(); } icon(c, it.slot, xx + 21, yy + 21, 11, RCOL[it.rar]!); if (it.plus) text(c, `+${it.plus}`, xx + 39, yy + 34, 10, '#FFD27A', 'right', 800); if (better) { c.fillStyle = '#22C55E'; c.beginPath(); c.moveTo(xx + 34, yy + 4); c.lineTo(xx + 39, yy + 11); c.lineTo(xx + 29, yy + 11); c.fill(); } btns.push({ x: xx, y: yy, w: 42, h: 42, act: () => { sel = it; snd.tone(500, 40, 'sine', 0.06); } }); }
      const dy = y + 240; plate(c, gx, dy, 228, 166, 9, 'rgba(36,41,60,0.5)');
      if (sel) {
        const it = sel, worn = h.gear[it.slot] === it, now = h.gear[it.slot], p = cost(it), full = it.plus >= MAX_PLUS, d = main(it) - (now ? main(now) : 0);
        text(c, `${it.name}${it.plus ? ` +${it.plus}` : ''}`, gx + 12, dy + 16, 13, RCOL[it.rar], 'left', 800); text(c, `${RARITY[it.rar]} · cấp ${it.lv}${worn ? ' · đang mặc' : ''}`, gx + 12, dy + 32, 10.5, '#94A3B8', 'left', 500);
        lines(it).forEach((t, i) => { const xx = i ? gx + 12 + ((i - 1) % 2) * 104 : gx + 12, yy = dy + 49 + (i ? 1 + Math.floor((i - 1) / 2) : 0) * 15; text(c, t, xx, yy, i ? 10 : 12, i ? '#C4D2EA' : '#F8FAFC', 'left', 600); }); if (!worn) text(c, d >= 0 ? `+${d}` : String(d), gx + 216, dy + 49, 12, d >= 0 ? '#4ADE80' : '#F87171', 'right', 800);
        text(c, full ? 'Đã cường hoá tối đa' : `Lên +${it.plus + 1}: ${p.gold} xu, ${p.stone} đá · tỉ lệ ${Math.round(chance(it) * 100)}%`, gx + 12, dy + 101, 10.5, '#FFD27A', 'left', 600);
        flatBtn(c, gx + 10, dy + 114, worn ? 208 : 104, 40, 'Cường hoá', '#C2410C', () => act({ t: 'forge', id: it.id }), !full && h.gold >= p.gold && h.stone >= p.stone);
        if (!worn) { flatBtn(c, gx + 118, dy + 114, 50, 40, 'Mặc', '#15803D', () => { act({ t: 'equip', id: it.id }); snd.tone(420, 90, 'triangle', 0.14, 640); }); flatBtn(c, gx + 172, dy + 114, 48, 40, 'Bán', '#475569', () => { act({ t: 'sell', id: it.id }); sel = null; }); }
      } else wrapText(c, 'Chọn một món để xem, mặc, cường hoá hoặc bán. Mũi tên xanh là món mạnh hơn đồ đang mặc.', gx + 114, dy + 60, 196, 12, '#94A3B8');
      flatBtn(c, x + 14, y + 414, 214, 36, 'Mặc đồ tốt nhất', '#15803D', () => { sel = null; act({ t: 'best' }); }); flatBtn(c, x + 236, y + 414, 214, 36, 'Bán đồ yếu hơn', '#475569', () => { sel = null; act({ t: 'junk' }); });
      if (noteT > 0) { plate(c, x + 222, y + 372, 228, 34, 9, 'rgba(8,10,18,0.96)'); text(c, note, x + 336, y + 389, 13, noteC, 'center', 700); }
    };
    const menu = (c: Ctx) => {
      const W = game.width, H = game.height, g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, 'rgba(8,10,18,0.75)'); g.addColorStop(0.45, 'rgba(8,10,18,0.1)'); g.addColorStop(1, 'rgba(8,10,18,0.85)'); c.fillStyle = g; c.fillRect(0, 0, W, H);
      const top = H * (H > W ? 0.17 : 0.12); outline(c, 'TRO BẠC', W / 2, top, H > W ? 60 : 52, '#F1F5FB', 900); outline(c, 'Bản chơi thử', W / 2, top + 46, 16, '#FFB45A', 700);
      const cw = Math.min(196, (W - 32) / 3 - 6), ch = saved ? 0 : cw > 170 ? 66 : 84, y = H - 74, cy = y - ch - 14;
      wrapText(c, saved ? `Người Giữ Lửa của bạn: ${JOBS[saved.hero.job ?? 'blade'].name}` : 'Một ngôi sao rơi, cả vương quốc hoá tro. Chọn Người Giữ Lửa của bạn.', W / 2, top + 78, Math.min(620, W - 40), 15, '#E2E8F0');
      if (!saved) JOB_LIST.forEach((j, i) => {
        const x = W / 2 + (i - 1.5) * (cw + 6) + 3, on = s.hero.job === j; plate(c, x, cy, cw, ch, 12, on ? 'rgba(124,45,18,0.92)' : 'rgba(14,17,28,0.85)'); if (on) { c.strokeStyle = '#FFB45A'; c.lineWidth = 2; roundRect(c, x, cy, cw, ch, 12); c.stroke(); }
        text(c, JOBS[j].name, x + cw / 2, cy + 20, 15.5, on ? '#FFE2B0' : '#F1F5FB', 'center', 800); wrapText(c, JOBS[j].about, x + cw / 2, cy + 42, cw - 14, 12, '#CBD5E1'); btns.push({ x, y: cy, w: cw, h: ch, act: () => { pick(j); } });
      });
      const bw = Math.min(210, W / 2 - 14);
      if (saved) { flatBtn(c, W / 2 - bw - 4, y, bw, 50, `Chơi tiếp, cấp ${saved.hero.lv}`, '#C2410C', () => start(false)); flatBtn(c, W / 2 + 4, y, bw, 50, sure ? 'Bấm lần nữa để xoá' : 'Chơi lại từ đầu', sure ? '#B91C1C' : '#334155', () => start(true)); } else flatBtn(c, W / 2 - bw / 2, y, bw, 52, 'Bắt đầu', '#C2410C', () => start(false));
    };
    const pick = (j: Job) => { if (s.hero.job === j) return; choose(s, s.hero, j); snd.tone(520, 80, 'triangle', 0.1, 780); };

    const scenePart: Scene = {
      update(dt) {
        clock += dt; shake = Math.max(0, shake - dt * 1.4); noteT -= dt; bigT -= dt; dirty = Math.max(0, dirty - dt); slow = Math.max(0, slow - dt);
        for (const f of [...floats]) { f.t += dt; if (f.t > 0.95) floats.splice(floats.indexOf(f), 1); }
        if (link) { const i = panel ? { ...IDLE } : read(); link.tick(dt, i); handle(); } else if (phase === 'play' && !panel) {
          // A tiny freeze on heavy hits makes blows feel solid.
          let t = dt * (slow > 0 ? 0.35 : 1); if (punch > 0) { punch -= dt; t *= 0.25; }
          const i = read(); step(s, t, i); handle(); saveT += dt; if (saveT > 10) { saveT = 0; save(); }
        }
        view(panel && !link ? 0.0001 : dt);
      },
      render(c) { stage.draw(c); btns = []; if (phase === 'menu') menu(c); else { hud(c); if (panel) bag(c); } },
      onPointer(p: PointerInfo) {
        if (p.kind === 'down') {
          touch = p.pointerType !== 'mouse';
          if (p.button === 2) { skill = 0; return; }
          const b = [...btns].reverse().find((q) => hit(q, p.x, p.y));
          if (b) { if (b.hold) { atkHold = true; atkId = p.pointerId ?? 0; } b.act(); return; }
          if (phase !== 'play' || panel) return;
          if (touch) { if (p.x < game.width * 0.55 && p.y > game.height * 0.35) stick = { id: p.pointerId ?? 0, x: p.x, y: p.y, dx: 0, dy: 0 }; return; }
          const g = ground(p.x, p.y), foe = s.mobs.filter((m) => Math.hypot(m.x - g.x, m.z - g.z) < DEFS[m.kind].r + 1.3).sort((a, d) => Math.hypot(a.x - g.x, a.z - g.z) - Math.hypot(d.x - g.x, d.z - g.z))[0]; walking = false; target = foe?.id ?? 0; go = foe ? null : g; mouse = { x: p.x, y: p.y };
        } else if (p.kind === 'move') { if (stick && stick.id === (p.pointerId ?? 0)) { stick.dx = p.x - stick.x; stick.dy = p.y - stick.y; } else if (mouse) mouse = { x: p.x, y: p.y }; } else if (p.kind === 'release') { if (stick?.id === (p.pointerId ?? 0)) stick = null; if (atkId === (p.pointerId ?? 0)) { atkHold = false; atkId = -1; } if (p.pointerType === 'mouse') mouse = null; }
      },
      onKey(k) {
        touch = false;
        if (phase === 'menu') { if (k === 'Enter' || k === 'Space') start(false); const d = k === 'ArrowRight' ? 1 : k === 'ArrowLeft' ? 2 : 0; if (d && !saved) pick(JOB_LIST[(JOB_LIST.indexOf(s.hero.job) + d) % 3]!); return; }
        if (k === 'Enter' && link) { link.openChat(); return; }
        if (k === 'KeyB' || k === 'KeyI') { panel = !panel; sel = null; if (!panel) save(); return; }
        keys.add(k); if (panel) return;
        if (k === 'Digit1') skill = 0; if (k === 'Digit2') skill = 1; if (k === 'Digit3') skill = 2; if (k === 'KeyQ') drink = true; if (k === 'KeyF') { autoOn = !autoOn; say(autoOn ? 'Bật tự đánh' : 'Tắt tự đánh'); }
      },
      onKeyUp(k) { keys.delete(k); },
    };
    // Lets the screenshot script pose the game; only with #test in the address.
    if (location.hash === '#test') Object.assign(globalThis, { tb: { get s() { return s; }, scene: scenePart, game, stage, step: (n: number, quest = true) => { for (let i = 0; i < n; i++) { step(s, 1 / 30, auto(s, s.hero, quest)); if (i % 200 === 0) best(s.hero); } handle(); arcs.splice(0).forEach((a) => scene.remove(a.m)); floats.length = 0; first = true; }, gl: () => (stage as unknown as { r: THREE.WebGLRenderer }).r.info.render } });
    return scenePart;
  },
});
