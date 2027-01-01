import { MagicGamesSDK, type GameCapabilities } from '@magic-games/game-sdk';
import { GamepadPoller, keyToDirection, type Direction, type PointerInfo } from './input';
import { PointerTracker, type RawPointer } from './pointers';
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
  /** Key released (for hold-to-act controls). Also called for every held key when the game is paused or loses focus. */
  onKeyUp?(code: string): void;
}

export interface GameOptions {
  id: string;
  title: string;
  width: number;
  height: number;
  /** Fill the whole player: width × height becomes the guaranteed safe box and game.width / game.height grow to match the window. */
  fluid?: boolean;
  /** For drag, aim and joystick games: while one finger is down, other fingers (a resting palm, a second thumb) are ignored. */
  singleTouch?: boolean;
  /** Send 'long' after 450 ms on one spot, instead of 'up' when the finger lifts. Off, a slow tap is still a tap. */
  longPress?: boolean;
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
  private readonly pointers: PointerTracker;
  private readonly heldKeys = new Set<string>();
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
    document.body.style.cssText = `margin:0;background:${palette.bg};overflow:hidden;height:100vh;width:100vw;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;-webkit-tap-highlight-color:transparent;touch-action:none;overscroll-behavior:none`;
    document.body.appendChild(this.canvas);
    const ctx = this.canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D not supported');
    this.ctx = ctx;
    this.pointers = new PointerTracker({ pointer: (p) => this.scene.onPointer?.(p), swipe: (d) => this.scene.onDirection?.(d) }, opts);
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

  /** Fingers (or a mouse button) held on the game right now. Already lowered when a 'release' arrives. */
  get touching(): number { return this.pointers.count; }

  restart(): void { this.paused = false; this.scene = this.opts.createScene(this); }
  pause(): void { if (!this.paused) { this.letGo(); this.paused = true; this.sdk.gamePause(); } }
  resume(): void { if (this.paused) { this.paused = false; this.last = performance.now(); this.sdk.gameResume(); } }

  /** Releases every key and finger, so nothing is still "pressed" when the game goes on. */
  private letGo(): void { this.pointers.endAll(); this.releaseKeys(); }
  private releaseKeys(): void { const keys = [...this.heldKeys]; this.heldKeys.clear(); for (const c of keys) this.scene.onKeyUp?.(c); }

  private bind(): void {
    window.addEventListener('resize', () => this.resize());
    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
      this.sound.unlock();
      if (e.code === 'KeyP' || e.code === 'Escape') { this.paused ? this.resume() : this.pause(); return; }
      if (this.paused) return;
      this.heldKeys.add(e.code);
      const dir = keyToDirection(e.code);
      if (dir) this.scene.onDirection?.(dir);
      if (e.code === 'Space' || e.code === 'Enter') this.scene.onAction?.();
      this.scene.onKey?.(e.code);
    });
    window.addEventListener('keyup', (e) => {
      this.heldKeys.delete(e.code); this.scene.onKeyUp?.(e.code);
      // macOS never reports the keyup of a key that was let go while Command was down.
      if (e.key === 'Meta') this.releaseKeys();
    });
    // Touches are left alone here: they report their own end, and a host that takes the focus must not drop a held button.
    window.addEventListener('blur', () => { this.releaseKeys(); this.pointers.endAll('mouse'); });
    window.addEventListener('pagehide', () => this.letGo());
    this.bindPointers();
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.pause(); });
    this.sdk.on('pause', () => this.pause());
    this.sdk.on('resume', () => this.resume());
    this.sdk.on('restart', () => this.restart());
    this.sdk.on('audio', ({ muted, volume }) => { this.sound.muted = muted; this.sound.volume = volume; });
  }

  private bindPointers(): void {
    const c = this.canvas;
    const raw = (e: PointerEvent): RawPointer => ({ ...this.toLogical(e.clientX, e.clientY), id: e.pointerId, type: e.pointerType, button: e.button });
    c.addEventListener('contextmenu', (e) => e.preventDefault());
    c.addEventListener('pointerdown', (e) => {
      c.focus();
      this.sound.unlock();
      if (this.paused) { this.resume(); return; }
      // Keeps the mouse ours until the button is up, even outside the frame. Touches are captured by the browser itself.
      if (e.pointerType === 'mouse') try { c.setPointerCapture(e.pointerId); } catch { /* the pointer is already gone */ }
      this.pointers.down(raw(e));
    });
    c.addEventListener('pointermove', (e) => {
      if (this.paused) return;
      // A mouse that moves with no button down was let go where we could not see it.
      if (e.pointerType === 'mouse' && e.buttons === 0) this.pointers.end(e.pointerId);
      this.pointers.move(raw(e));
    });
    c.addEventListener('pointerup', (e) => { this.sound.unlock(); this.pointers.up(raw(e)); });
    c.addEventListener('pointercancel', (e) => this.pointers.end(e.pointerId));
    c.addEventListener('lostpointercapture', (e) => this.pointers.end(e.pointerId));
    // Pointer events drive the games; touch events only say which fingers are really still there. Cancelling them also
    // stops the iOS gestures that steal a held finger: long-press menu and magnifier, double-tap zoom, text selection.
    const touch = (e: TouchEvent) => {
      if (e.cancelable) e.preventDefault();
      this.pointers.syncTouches(Array.from(e.touches, (q) => this.toLogical(q.clientX, q.clientY)));
    };
    for (const n of ['touchstart', 'touchmove', 'touchend', 'touchcancel'] as const) c.addEventListener(n, touch, { passive: false });
    document.addEventListener('gesturestart', (e) => e.preventDefault());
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
