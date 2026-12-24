import { MagicGamesSDK, type GameCapabilities } from '@magic-games/game-sdk';
import { GamepadPoller, keyToDirection, swipeDirection, type Direction, type PointerInfo } from './input';
import { SoundManager } from './sound';
import { overlay, palette } from './draw';
import { createI18n } from './i18n';

export interface Scene {
  update(dt: number): void;
  render(ctx: CanvasRenderingContext2D): void;
  onDirection?(dir: Direction): void;
  onAction?(): void;
  onPointer?(p: PointerInfo): void;
  onKey?(code: string): void;
  /** Key released (for hold-to-act controls). Also called for every held key when the window loses focus. */
  onKeyUp?(code: string): void;
}

export interface GameOptions {
  id: string;
  title: string;
  width: number;
  height: number;
  /** Fill the whole player: width × height becomes the guaranteed safe box and game.width / game.height grow to match the window. */
  fluid?: boolean;
  capabilities?: Partial<GameCapabilities>;
  createScene(game: Game): Scene;
}

interface SaveData { best: number; [k: string]: unknown }

/**
 * Game runtime: responsive canvas (logical resolution scaled to fit with DPR),
 * fixed-step loop, unified input (keyboard, pointer/touch with swipe & long-press, gamepad),
 * pause/resume/restart/mute wired to the Magic Games SDK, and a save manager.
 */
export class Game {
  readonly sdk: MagicGamesSDK;
  readonly sound = new SoundManager();
  width: number;
  height: number;
  readonly canvas: HTMLCanvasElement;
  readonly ctx: CanvasRenderingContext2D;
  paused = false;
  private scene!: Scene;
  private last = 0;
  private scale = 1;
  private offX = 0;
  private offY = 0;
  private gamepad = new GamepadPoller();
  private pointerStart: { x: number; y: number; t: number; id: number } | null = null;
  private longTimer: ReturnType<typeof setTimeout> | null = null;
  private longFired = false;
  private save: SaveData;
  private words = createI18n({});

  constructor(private readonly opts: GameOptions) {
    this.width = opts.width;
    this.height = opts.height;
    this.sdk = new MagicGamesSDK({ gameId: opts.id }).init();
    this.sdk.loading(0.2);
    this.save = { best: 0, ...(this.sdk.loadProgress<SaveData>() ?? {}) };
    this.canvas = document.createElement('canvas');
    this.canvas.setAttribute('role', 'img');
    this.canvas.setAttribute('aria-label', opts.title);
    this.canvas.tabIndex = 0;
    Object.assign(this.canvas.style, { display: 'block', touchAction: 'none', outline: 'none', position: 'absolute' });
    document.body.style.cssText = `margin:0;background:${palette.bg};overflow:hidden;height:100vh;width:100vw;user-select:none;-webkit-user-select:none`;
    document.body.appendChild(this.canvas);
    const ctx = this.canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D not supported');
    this.ctx = ctx;
    this.bind();
    this.resize();
    this.scene = opts.createScene(this);
    this.sdk.loading(1);
    this.sdk.ready({
      pause: true, mute: true, restart: true, keyboard: true, touch: true, gamepad: true, ...opts.capabilities,
    });
    requestAnimationFrame((t) => { this.last = t; this.frame(t); });
  }

  get best(): number { return this.save.best; }
  /** Records a score; returns true if it is a new personal best (stored in the game origin). */
  recordScore(score: number): boolean {
    const isBest = score > this.save.best;
    if (isBest) { this.save.best = score; this.sdk.saveProgress(this.save); }
    return isBest;
  }
  getData<T>(key: string): T | undefined { return this.save[key] as T | undefined; }
  setData(key: string, value: unknown): void { this.save[key] = value; this.sdk.saveProgress(this.save); }

  restart(): void { this.paused = false; this.scene = this.opts.createScene(this); }
  pause(): void { if (!this.paused) { this.paused = true; this.sdk.gamePause(); } }
  resume(): void { if (this.paused) { this.paused = false; this.last = performance.now(); this.sdk.gameResume(); } }

  private bind(): void {
    window.addEventListener('resize', () => this.resize());
    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
      this.sound.unlock();
      if (e.code === 'KeyP' || e.code === 'Escape') { this.paused ? this.resume() : this.pause(); return; }
      if (this.paused) return;
      const dir = keyToDirection(e.code);
      if (dir) this.scene.onDirection?.(dir);
      if (e.code === 'Space' || e.code === 'Enter') this.scene.onAction?.();
      this.scene.onKey?.(e.code);
    });
    const held = new Set<string>();
    window.addEventListener('keydown', (e) => held.add(e.code));
    window.addEventListener('keyup', (e) => { held.delete(e.code); this.scene.onKeyUp?.(e.code); });
    window.addEventListener('blur', () => { held.forEach((c) => this.scene.onKeyUp?.(c)); held.clear(); });
    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    this.canvas.addEventListener('pointerdown', (e) => {
      this.canvas.focus();
      this.sound.unlock();
      if (this.paused) { this.resume(); return; }
      const p = this.toLogical(e.clientX, e.clientY);
      this.pointerStart = { ...p, t: performance.now(), id: e.pointerId };
      this.longFired = false;
      if (this.longTimer) clearTimeout(this.longTimer);
      if (e.pointerType !== 'mouse') {
        this.longTimer = setTimeout(() => {
          this.longFired = true;
          this.scene.onPointer?.({ ...p, kind: 'long', button: 0, pointerType: e.pointerType, pointerId: e.pointerId });
        }, 450);
      }
      this.scene.onPointer?.({ ...p, kind: 'down', button: e.button, pointerType: e.pointerType, pointerId: e.pointerId });
    });
    this.canvas.addEventListener('pointermove', (e) => {
      const p = this.toLogical(e.clientX, e.clientY);
      if (this.pointerStart && Math.hypot(p.x - this.pointerStart.x, p.y - this.pointerStart.y) > 12 && this.longTimer) {
        clearTimeout(this.longTimer); this.longTimer = null;
      }
      if (!this.paused) this.scene.onPointer?.({ ...p, kind: 'move', button: e.button, pointerType: e.pointerType, pointerId: e.pointerId });
    });
    const up = (e: PointerEvent) => {
      if (this.longTimer) { clearTimeout(this.longTimer); this.longTimer = null; }
      const start = this.pointerStart;
      this.pointerStart = null;
      const p = this.toLogical(e.clientX, e.clientY);
      if (!this.paused && start && !this.longFired) {
        const dir = swipeDirection(p.x - start.x, p.y - start.y, 28);
        if (dir && performance.now() - start.t < 600) this.scene.onDirection?.(dir);
        this.scene.onPointer?.({ ...p, kind: 'up', button: e.button, pointerType: e.pointerType, pointerId: e.pointerId });
      }
      // 'release' always follows, even after a long press or a cancel, so hold/drag controls never get stuck.
      this.scene.onPointer?.({ ...p, kind: 'release', button: e.button, pointerType: e.pointerType, pointerId: e.pointerId });
    };
    this.canvas.addEventListener('pointerup', up);
    this.canvas.addEventListener('pointercancel', up);
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.pause(); });
    this.sdk.on('pause', () => this.pause());
    this.sdk.on('resume', () => this.resume());
    this.sdk.on('restart', () => this.restart());
    this.sdk.on('audio', ({ muted, volume }) => { this.sound.muted = muted; this.sound.volume = volume; });
  }

  private resize(): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    const vw = window.innerWidth, vh = window.innerHeight;
    this.scale = Math.min(vw / this.opts.width, vh / this.opts.height) || 1;
    if (this.opts.fluid) { this.width = vw / this.scale; this.height = vh / this.scale; }
    const cssW = Math.floor(this.width * this.scale + 0.01), cssH = Math.floor(this.height * this.scale + 0.01);
    this.offX = Math.floor((vw - cssW) / 2);
    this.offY = Math.floor((vh - cssH) / 2);
    Object.assign(this.canvas.style, { width: `${cssW}px`, height: `${cssH}px`, left: `${this.offX}px`, top: `${this.offY}px` });
    this.canvas.width = Math.floor(cssW * dpr);
    this.canvas.height = Math.floor(cssH * dpr);
    this.ctx.setTransform(this.scale * dpr, 0, 0, this.scale * dpr, 0, 0);
  }

  private toLogical(cx: number, cy: number): { x: number; y: number } {
    return { x: (cx - this.offX) / this.scale, y: (cy - this.offY) / this.scale };
  }

  private frame = (t: number): void => {
    const dt = Math.min(0.05, (t - this.last) / 1000);
    this.last = t;
    for (const k of this.gamepad.poll().pressed) {
      if (k === 'start') { this.paused ? this.resume() : this.pause(); continue; }
      if (this.paused) continue;
      if (k === 'action') this.scene.onAction?.();
      else this.scene.onDirection?.(k as Direction);
    }
    if (!this.paused) this.scene.update(dt);
    this.ctx.fillStyle = palette.bg;
    this.ctx.fillRect(0, 0, this.width, this.height);
    this.scene.render(this.ctx);
    if (this.paused) overlay(this.ctx, this.width, this.height, this.words('paused'), this.words('resume'));
    requestAnimationFrame(this.frame);
  };
}
