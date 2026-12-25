import { createRng } from '@magic-games/game-engine';
import { runKartGame, type Extra, type Ride } from '../../lib/kartgame';
import type { Theme } from '../../lib/kart3d';
import { THREE, ball, group, mat, torus, type Stage } from '../../lib/stage3d';
import type { Race } from '../../lib/kart';
import { label } from '../../lib/ui';
import { drawItem } from './icons';
import { ITEMS, newArsenal, stepItems, type Arsenal, type Item } from './items';
import { TRACKS } from './tracks';

const RIDES: Ride[] = [
  { name: 'k0', cost: 0, look: { style: 'donut', body: '#E0A458', trim: '#FB7DB1', fur: '#FDE68A', ears: 'bear' }, stats: { top: 1, acc: 1, turn: 1.02, nitro: 1 } },
  { name: 'k1', cost: 150, look: { style: 'berry', body: '#EF4444', trim: '#22C55E', fur: '#FFFFFF', ears: 'bunny' }, stats: { top: 0.995, acc: 1.3, turn: 1.1, nitro: 1.02 } },
  { name: 'k2', cost: 320, look: { style: 'burger', body: '#E8A552', trim: '#FFC83D', fur: '#A16207', ears: 'bear' }, stats: { top: 1.035, acc: 0.92, turn: 0.99, nitro: 1.08 } },
  { name: 'k3', cost: 600, look: { style: 'toast', body: '#FCD9A0', trim: '#FDE047', fur: '#F97316', ears: 'fox' }, stats: { top: 1.025, acc: 1.25, turn: 1.08, nitro: 1.1 } },
  { name: 'k4', cost: 950, look: { style: 'melon', body: '#16A34A', trim: '#FB4B5F', fur: '#86EFAC', ears: 'frog' }, stats: { top: 1.05, acc: 1.15, turn: 1.12, nitro: 1.15 } },
  { name: 'k5', cost: 1500, look: { style: 'pop', body: '#38BDF8', trim: '#F9A8D4', fur: '#C4B5FD', ears: 'cat' }, stats: { top: 1.07, acc: 1.35, turn: 1.15, nitro: 1.25 } },
  { name: 'k6', cost: 2200, look: { style: 'donut', body: '#7C4A2D', trim: '#4C1D95', fur: '#FDE047', ears: 'horn' }, stats: { top: 1.075, acc: 1.45, turn: 1.18, nitro: 1.32 } },
];
const THEMES: Theme[] = [
  {
    sky: ['#7CC7FF', '#FFE4F3'], fog: { color: '#FBE3F1', near: 120, far: 400 }, sun: { color: '#FFF4DC', intensity: 2.4, dir: [9, 17, -6] }, ambient: { sky: '#FFFFFF', ground: '#D9A7C7', intensity: 1.75 },
    ground: ['#A7E8B4', '#FBC4DC'], road: '#8A5A44', line: '#FFF7ED', curb: ['#F43F5E', '#FFFFFF'], wall: ['#FBCFE8', '#F9A8D4'], land: { base: 0, hills: 16 },
    sky3d: { colors: ['#FB7185', '#FDE047', '#67E8F9', '#C4B5FD'], n: 9 },
    props: [{ kind: 'lolly', n: 70, near: 3, far: 26, scale: [0.8, 1.6] }, { kind: 'cane', n: 46, near: 2, far: 14 }, { kind: 'drop', n: 60, near: 2.5, far: 40, scale: [0.6, 1.7] }, { kind: 'cupcake', n: 26, near: 6, far: 50, scale: [0.9, 2.4] }, { kind: 'donut', n: 14, near: 6, far: 26, scale: [1, 1.9] }],
  },
  {
    sky: ['#4FB6E8', '#FFF3E0'], fog: { color: '#EAF4F8', near: 100, far: 380 }, sun: { color: '#FFE9C9', intensity: 2.3, dir: [10, 14, 6] }, ambient: { sky: '#FFFFFF', ground: '#A9C3DD', intensity: 1.65 },
    ground: ['#FFF6E9', '#F7C9DA'], road: '#5D6B8F', line: '#FFFFFF', curb: ['#38BDF8', '#FFFFFF'], wall: ['#D9A05B', '#F3CF95'], land: { base: 2, hills: 30 },
    sky3d: { colors: ['#FDE68A', '#FDA4AF', '#A5F3FC'], n: 7 },
    props: [{ kind: 'cone', n: 70, near: 5, far: 60, scale: [0.9, 2.2] }, { kind: 'wafer', n: 32, near: 3.5, far: 26 }, { kind: 'drop', n: 50, near: 2.5, far: 34, scale: [0.5, 1.4] }, { kind: 'cupcake', n: 24, near: 8, far: 60, scale: [1, 2.6] }, { kind: 'cane', n: 34, near: 2, far: 12 }],
  },
  {
    sky: ['#120A35', '#C0357E'], fog: { color: '#5B2166', near: 90, far: 340 }, sun: { color: '#C9B8FF', intensity: 1.5, dir: [6, 16, 8] }, ambient: { sky: '#C7B5FF', ground: '#7A3B78', intensity: 1.7 },
    ground: ['#3A2A6B', '#4B2F7D'], road: '#2B2B55', line: '#7DF9FF', curb: ['#FFD23F', '#FF4FA3'], wall: ['#5B2D91', '#8A3FB5'], glowWall: '#2DE2E6', land: { base: 0, hills: 5 },
    sky3d: { colors: ['#FF7AC6', '#7DF9FF', '#FFE066'], n: 34 }, stars: true,
    props: [{ kind: 'neon', n: 44, near: 4, far: 18, scale: [0.9, 1.4] }, { kind: 'burger', n: 26, near: 7, far: 34, scale: [1, 2.4] }, { kind: 'soda', n: 40, near: 5, far: 40, scale: [1, 2.6] }, { kind: 'fries', n: 30, near: 4, far: 28, scale: [1, 2.2] }, { kind: 'tower', n: 20, near: 45, far: 110, scale: [0.9, 1.5] }],
  },
];

/** Items on screen and in the button. */
class Snacks implements Extra {
  private a: Arsenal | null = null;
  private race: Race | null = null;
  private readonly jams: THREE.Object3D[] = [];
  private readonly balls: THREE.Object3D[] = [];
  private readonly beams: THREE.Mesh[] = [];
  private clock = 0;
  private note: { s: string; t: number } | null = null;
  constructor(private readonly stage: Stage, private readonly t: (k: string, v?: Record<string, string | number>) => string) {}
  step(r: Race, dt: number): void {
    if (r !== this.race) { this.race = r; this.a = newArsenal(r, createRng((Math.random() * 1e9) >>> 0)); }
    stepItems(r, this.a!, dt);
  }
  private pool<T extends THREE.Object3D>(list: T[], n: number, make: () => T): void { while (list.length < n) { const o = make(); this.stage.scene.add(o); list.push(o); } list.forEach((o, i) => { o.visible = i < n; }); }
  view(r: Race, dt: number, clock: number, spark: Parameters<Extra['view']>[3]): void {
    this.clock = clock; if (this.note && (this.note.t -= dt) <= 0) this.note = null;
    if (!this.a) return;
    const { puddles, shots, pulls } = this.a, jam = mat('#A21CAF', { smooth: true }), light = mat('#D946EF', { smooth: true });
    this.pool(this.jams, puddles.length, () => { const g = group(ball(1.3, jam, [0, 0, 0], 2), ball(0.8, light, [0.8, 0.1, 0.5], 2), ball(0.7, light, [-0.8, 0.1, -0.4], 2)); g.scale.y = 0.2; return g; });
    puddles.forEach((p, i) => { const o = this.jams[i]!; o.position.set(p.x, p.y + 0.12, p.z); const k = Math.min(1, p.t * 4 + 0.2); o.scale.set(k, 0.2, k); });
    this.pool(this.balls, shots.length, () => group(ball(0.85, mat('#22C55E', { smooth: true, glow: 0.35 }), [0, 0, 0], 3), torus(0.84, 0.13, mat('#FFFFFF', { glow: 0.5 })), (() => { const x = torus(0.84, 0.13, mat('#FFFFFF', { glow: 0.5 })); x.rotation.y = Math.PI / 2; return x; })()));
    shots.forEach((s, i) => { const o = this.balls[i]!; o.position.set(s.x, s.y + 0.95, s.z); o.rotation.x += dt * 14; if (Math.random() < 0.6) spark.emit(s.x, s.y + 0.9, s.z, '#86EFAC', { v: [0, 1, 0], spread: 2, size: 0.2, life: 0.35, gravity: 0 }); });
    this.pool(this.beams, pulls.length, () => new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 1, 6).rotateX(Math.PI / 2).translate(0, 0, 0.5), new THREE.MeshBasicMaterial({ color: '#FB7185', transparent: true, opacity: 0.75 })));
    pulls.forEach((p, i) => { const b = this.beams[i]!, k = r.karts[p.from]!, o = r.karts[p.to]!; b.position.set(k.x, k.y + 0.9, k.z); b.lookAt(o.x, o.y + 0.9, o.z); const w = 1 + Math.sin(clock * 40) * 0.4; b.scale.set(w, w, Math.hypot(o.x - k.x, o.y - k.y, o.z - k.z)); });
    for (const k of r.karts) if (k.slow > 0.2 && Math.random() < dt * 25) spark.emit(k.x, k.y + 1.6, k.z, '#A5F3FC', { v: [0, 3, 0], spread: 3, size: 0.24, life: 0.6, gravity: -2 });
  }
  icon(ctx: CanvasRenderingContext2D, r: Race, x: number, y: number, size: number, slot: 0 | 1): boolean {
    const it = r.karts[0]!.items[slot]; if (!it) return false;
    // While the box spins, flick through the items.
    if (it === '?') drawItem(ctx, ITEMS[Math.floor(this.clock * 14) % ITEMS.length]!, x, y, size * 0.9); else drawItem(ctx, it as Item, x, y, size);
    if (slot === 0 && it !== '?' && r.time < 40) label(ctx, this.t(it), x, y - size * 0.8, Math.max(13, size * 0.26));
    return true;
  }
  onEvent(e: Parameters<Extra['onEvent']>[0], r: Race, game: Parameters<Extra['onEvent']>[2]): void {
    const s = game.sound, me = e.k === 0;
    if (e.type === 'spin') { const k = r.karts[e.k]!; if (me) { s.tone(700, 600, 'triangle', 0.14, 160); s.noise(200, 0.2, 400); } else if (Math.abs(k.dist - r.karts[0]!.dist) < 60) s.tone(500, 260, 'triangle', 0.07, 200); }
    if (!me && e.type === 'item' && e.what === 'fizz' && r.karts[0]!.slow > 1) { this.note = { s: this.t('fizzed'), t: 1.4 }; s.noise(500, 0.2, 2600); }
    if (!me) return;
    if (e.type === 'box') s.chord([660, 880, 990], 70); else if (e.type === 'block') { this.note = { s: this.t('blocked'), t: 1.2 }; s.tone(900, 160, 'sine', 0.16, 1500); } else if (e.type === 'item') { if (e.what === 'chili') s.noise(800, 0.32, 1100); else if (e.what === 'gum') s.tone(320, 220, 'square', 0.07, 880); else if (e.what === 'bubble') s.tone(500, 260, 'sine', 0.18, 1200); else if (e.what === 'jam') s.tone(240, 200, 'triangle', 0.16, 90); else if (e.what === 'fizz') s.noise(700, 0.25, 2600); else s.tone(200, 700, 'sawtooth', 0.05, 520); }
  }
  warn(r: Race): string | null {
    const me = r.karts[0]!;
    if (this.a?.shots.some((s) => s.target === 0 && me.dist > 0 && ((me.s - s.s) % r.tr.len + r.tr.len) % r.tr.len < 60)) return this.t('incoming');
    return this.note?.s ?? null;
  }
}

runKartGame({
  id: 'snack-dash-karts', title: 'Snack Dash Karts', tracks: TRACKS, themes: THEMES, rides: RIDES, nitro: false, accent: '#DB2777', shade: '#9D174D',
  extra: (stage, t) => new Snacks(stage, t),
  rivals: ['Waffle', 'Mochi', 'Pepper', 'Cocoa', 'Peanut', 'Tofu'],
  words: {
    en: { title: 'Snack Dash Karts', item: 'item', boost: 'Boost', startTip: 'Press the item button right before GO!', candy: 'Candy Valley', sundae: 'Sundae Peak', diner: 'Midnight Diner', chili: 'Chili boost', jam: 'Jam trap', gum: 'Gumball', bubble: 'Bubble shield', magnet: 'Magnet', fizz: 'Soda storm', incoming: 'Gumball incoming!', blocked: 'Blocked!', fizzed: 'Soda storm!', k0: 'Pink Donut', k1: 'Berry Bug', k2: 'Big Burger', k3: 'Butter Toast', k4: 'Melon Roller', k5: 'Ice Pop', k6: 'Midnight Donut' },
    vi: { title: 'Kart Bánh Kẹo', item: 'đạo cụ', boost: 'Đẩy', startTip: 'Bấm nút đạo cụ ngay trước khi xuất phát!', candy: 'Thung Lũng Kẹo', sundae: 'Đỉnh Kem Tuyết', diner: 'Quán Ăn Đêm', chili: 'Ớt tăng tốc', jam: 'Bẫy mứt', gum: 'Kẹo truy đuổi', bubble: 'Khiên bong bóng', magnet: 'Nam châm', fizz: 'Bão soda', incoming: 'Kẹo đang đuổi theo!', blocked: 'Đã chặn!', fizzed: 'Dính bão soda!', k0: 'Donut Hồng', k1: 'Bọ Dâu', k2: 'Burger Bự', k3: 'Bánh Mì Bơ', k4: 'Dưa Hấu Lăn', k5: 'Kem Que', k6: 'Donut Đêm' },
  },
});
