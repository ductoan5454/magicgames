import {
  parseHostMessage, wrap,
  type GameCapabilities, type GameToHostMessage, type HostToGameMessage,
} from './protocol';

export * from './protocol';
export const SDK_VERSION = '1.0.0';

export type AdResult = 'completed' | 'skipped' | 'unavailable';
export interface PlayerProfile { displayName: string | null; isGuest: boolean }
type HostEvents = {
  pause: () => void;
  resume: () => void;
  restart: () => void;
  audio: (state: { muted: boolean; volume: number }) => void;
};

export interface SdkOptions {
  /** Unique game id (slug). Used to namespace saved progress. */
  gameId: string;
  /** Window to talk to; defaults to window.parent. Injected for tests. */
  target?: Window;
  /** Self window (for listening); defaults to window. */
  self?: Window;
  /** Storage for progress; defaults to localStorage of the game origin. */
  storage?: Storage;
  /** Parent origin; defaults to the `host` query parameter. */
  hostOrigin?: string;
}

/**
 * Magic Games SDK. Works standalone (no host): every call is a safe no-op and
 * ad requests resolve to "unavailable", so games remain playable outside the portal.
 */
export class MagicGamesSDK {
  private readonly target: Window | null;
  private readonly self: Window;
  private readonly hostOrigin: string | null;
  private readonly storage: Storage | null;
  private readonly listeners: { [K in keyof HostEvents]: Set<HostEvents[K]> } = {
    pause: new Set(), resume: new Set(), restart: new Set(), audio: new Set(),
  };
  private readonly pendingAds = new Map<string, (r: AdResult) => void>();
  private profile: PlayerProfile = { displayName: null, isGuest: true };
  private profileWaiters: Array<(p: PlayerProfile) => void> = [];
  private profileReceived = false;
  private seq = 0;
  private initialized = false;
  audio = { muted: false, volume: 1 };

  constructor(private readonly opts: SdkOptions) {
    this.self = opts.self ?? window;
    const parent = opts.target ?? (this.self.parent !== this.self ? this.self.parent : null);
    this.target = parent;
    this.hostOrigin = opts.hostOrigin ?? readHostOrigin(this.self);
    let storage: Storage | null = null;
    try { storage = opts.storage ?? this.self.localStorage; } catch { storage = null; }
    this.storage = storage;
  }

  get embedded(): boolean { return this.target !== null && this.hostOrigin !== null; }

  init(): this {
    if (this.initialized) return this;
    this.initialized = true;
    this.self.addEventListener('message', this.onMessage);
    this.post({ type: 'init' });
    return this;
  }

  loading(progress: number): void { this.post({ type: 'loading', progress: Math.max(0, Math.min(1, progress)) }); }
  ready(capabilities: GameCapabilities): void { this.post({ type: 'ready', capabilities }); }
  gameStart(): void { this.post({ type: 'gameStart' }); }
  gamePause(): void { this.post({ type: 'gamePause' }); }
  gameResume(): void { this.post({ type: 'gameResume' }); }
  gameOver(score?: number): void { this.post(score === undefined ? { type: 'gameOver' } : { type: 'gameOver', score: toScore(score) }); }
  levelStart(level: number): void { this.post({ type: 'levelStart', level: Math.max(1, Math.floor(level)) }); }
  levelComplete(level: number, score?: number): void {
    this.post(score === undefined ? { type: 'levelComplete', level: Math.max(1, Math.floor(level)) }
      : { type: 'levelComplete', level: Math.max(1, Math.floor(level)), score: toScore(score) });
  }
  submitScore(score: number): void { this.post({ type: 'submitScore', score: toScore(score) }); }
  unlockAchievement(id: string): void { this.post({ type: 'unlockAchievement', id }); }
  reportError(message: string): void { this.post({ type: 'reportError', message: String(message).slice(0, 500) || 'unknown' }); }

  /** Progress is stored in the game origin only (never on the main site). */
  saveProgress<T>(data: T): boolean {
    if (!this.storage) return false;
    try { this.storage.setItem(this.key(), JSON.stringify(data)); return true; } catch { return false; }
  }
  loadProgress<T>(): T | null {
    if (!this.storage) return null;
    try { const raw = this.storage.getItem(this.key()); return raw ? (JSON.parse(raw) as T) : null; } catch { return null; }
  }

  requestRewardedAd(): Promise<AdResult> { return this.requestAd('rewarded'); }
  requestInterstitialAd(): Promise<AdResult> { return this.requestAd('interstitial'); }

  /** Resolves with what the host shares (display name only, never tokens). Guest when standalone. */
  getPlayerProfile(timeoutMs = 1500): Promise<PlayerProfile> {
    if (this.profileReceived || !this.embedded) return Promise.resolve(this.profile);
    return new Promise((resolve) => {
      this.profileWaiters.push(resolve);
      setTimeout(() => resolve(this.profile), timeoutMs);
    });
  }

  setAudioState(muted: boolean, volume = this.audio.volume): void {
    this.audio = { muted, volume: Math.max(0, Math.min(1, volume)) };
    this.listeners.audio.forEach((cb) => cb(this.audio));
  }

  on<K extends keyof HostEvents>(event: K, cb: HostEvents[K]): () => void {
    this.listeners[event].add(cb);
    return () => { this.listeners[event].delete(cb); };
  }

  destroy(): void { this.self.removeEventListener('message', this.onMessage); }

  private requestAd(format: 'rewarded' | 'interstitial'): Promise<AdResult> {
    if (!this.embedded) return Promise.resolve('unavailable');
    const requestId = `ad${++this.seq}`;
    return new Promise((resolve) => {
      this.pendingAds.set(requestId, resolve);
      this.post({ type: 'requestAd', format, requestId });
      setTimeout(() => { if (this.pendingAds.delete(requestId)) resolve('unavailable'); }, 30_000);
    });
  }

  private key(): string { return `mg:progress:${this.opts.gameId}`; }

  private post(msg: GameToHostMessage): void {
    if (!this.target || !this.hostOrigin) return;
    this.target.postMessage(wrap(msg), this.hostOrigin);
  }

  private readonly onMessage = (ev: MessageEvent): void => {
    if (!this.hostOrigin || ev.origin !== this.hostOrigin) return;
    if (this.target && ev.source !== this.target) return;
    const msg = parseHostMessage(ev.data);
    if (msg) this.handle(msg);
  };

  /** @internal exposed for tests */
  handle(msg: HostToGameMessage): void {
    switch (msg.type) {
      case 'pause': this.listeners.pause.forEach((cb) => cb()); break;
      case 'resume': this.listeners.resume.forEach((cb) => cb()); break;
      case 'restart': this.listeners.restart.forEach((cb) => cb()); break;
      case 'setAudio': this.setAudioState(msg.muted, msg.volume); break;
      case 'adResult': {
        const r = this.pendingAds.get(msg.requestId);
        if (r) { this.pendingAds.delete(msg.requestId); r(msg.status); }
        break;
      }
      case 'playerProfile':
        this.profile = msg.profile; this.profileReceived = true;
        this.profileWaiters.splice(0).forEach((w) => w(msg.profile));
        break;
    }
  }
}

function toScore(n: number): number { return Math.max(0, Math.min(1_000_000_000, Math.floor(Number(n) || 0))); }

function readHostOrigin(w: Window): string | null {
  try {
    const raw = new URL(w.location.href).searchParams.get('host');
    if (!raw) return null;
    const u = new URL(raw);
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
    return u.origin;
  } catch { return null; }
}
