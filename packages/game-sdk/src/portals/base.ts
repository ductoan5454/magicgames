import { MagicGamesSDK, type AdResult, type SdkOptions } from '../index';

export * from '../index';

/** What another game portal offers. Every call may fail: a game must stay playable without the portal's SDK. */
export interface PortalDriver {
  ready?(): void;
  gameplayStart?(): void;
  gameplayStop?(): void;
  /** Shows an ad; `onStart` when it really begins. Resolves when play may go on, whatever happened. */
  ad(format: 'midgame' | 'rewarded', onStart: () => void): Promise<AdResult>;
  /** Show an ad already on the first start of a visit. */
  adOnFirstStart?: boolean;
  storage?: Storage;
  onMute?(cb: (muted: boolean) => void): void;
}

/** An ad request that never answers must not lock the game. */
const REQUEST_TIMEOUT_MS = 8_000;
const AD_TIMEOUT_MS = 120_000;

/**
 * Same interface as MagicGamesSDK, for a build that runs on another portal. scripts/build-portal.mjs swaps it in,
 * so the games themselves do not change. Ads come only between rounds, when the player starts the next one; the
 * game is paused and takes no input until the ad is over.
 */
export class PortalSDK extends MagicGamesSDK {
  private playing = false;
  private starts = 0;
  private inAd = false;
  private portalMuted = false;
  private readonly driver: PortalDriver;

  constructor(opts: SdkOptions, driver: PortalDriver) {
    super({ ...opts, storage: driver.storage ?? opts.storage });
    this.driver = driver;
    driver.onMute?.((muted) => { this.portalMuted = muted; this.applySound(); });
  }

  override ready(): void { this.safe(() => this.driver.ready?.()); this.applySound(); }
  override gameStart(): void {
    this.starts++;
    if (this.starts > 1 || this.driver.adOnFirstStart) void this.breakThenPlay();
    else this.play();
  }
  override gamePause(): void { if (!this.inAd) this.stop(); }
  override gameResume(): void { if (!this.inAd && this.starts > 0) this.play(); }
  override gameOver(): void { this.stop(); }
  override requestRewardedAd(): Promise<AdResult> { return this.showAd('rewarded'); }
  override requestInterstitialAd(): Promise<AdResult> { return this.showAd('midgame'); }

  private play(): void { if (!this.playing) { this.playing = true; this.safe(() => this.driver.gameplayStart?.()); } }
  private stop(): void { if (this.playing) { this.playing = false; this.safe(() => this.driver.gameplayStop?.()); } }
  private applySound(adRunning = false): void { this.setAudioState(this.portalMuted || adRunning); }

  private async breakThenPlay(): Promise<void> {
    this.stop();
    await this.showAd('midgame');
    this.play();
  }

  private async showAd(format: 'midgame' | 'rewarded'): Promise<AdResult> {
    if (this.inAd) return 'unavailable';
    this.inAd = true;
    this.handle({ type: 'pause' });
    const unblock = blockInput();
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      return await new Promise<AdResult>((resolve) => {
        timer = setTimeout(() => resolve('unavailable'), REQUEST_TIMEOUT_MS);
        const started = () => { clearTimeout(timer); timer = setTimeout(() => resolve('unavailable'), AD_TIMEOUT_MS); this.applySound(true); };
        this.driver.ad(format, started).then(resolve, () => resolve('unavailable'));
      });
    } catch { return 'unavailable'; } finally {
      clearTimeout(timer);
      unblock();
      this.applySound();
      this.handle({ type: 'resume' });
      this.inAd = false;
    }
  }

  private safe(fn: () => void): void { try { fn(); } catch { /* the portal's SDK is optional */ } }
}

/** Covers the page and swallows keys, so nothing reaches the paused game. Returns the undo function. */
function blockInput(): () => void {
  if (typeof document === 'undefined') return () => {};
  const cover = document.createElement('div');
  cover.style.cssText = 'position:fixed;inset:0;z-index:9;background:#0B1020';
  document.body.appendChild(cover);
  const swallow = (e: Event) => e.stopImmediatePropagation();
  window.addEventListener('keydown', swallow, true);
  return () => { cover.remove(); window.removeEventListener('keydown', swallow, true); };
}
