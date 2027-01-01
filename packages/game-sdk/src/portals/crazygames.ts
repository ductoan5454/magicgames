import type { AdResult, SdkOptions } from '../index';
import { PortalSDK, type PortalDriver } from './base';

export * from './base';

/** The parts of the CrazyGames HTML5 SDK v3 used here: https://docs.crazygames.com/sdk/intro/ */
interface CrazySdk {
  environment: 'local' | 'crazygames' | 'disabled';
  game: {
    loadingStop(): void; gameplayStart(): void; gameplayStop(): void;
    settings: { muteAudio: boolean };
    addSettingsChangeListener(cb: (s: { muteAudio: boolean }) => void): void;
  };
  ad: { requestAd(type: 'midgame' | 'rewarded', cb: { adStarted(): void; adFinished(): void; adError(e: unknown): void }): void };
  data: { getItem(k: string): string | null; setItem(k: string, v: string): void; removeItem(k: string): void; clear(): void };
}

/** index.html has already awaited SDK.init(); null when the script was blocked or the page runs elsewhere. */
function crazy(): CrazySdk | null {
  const sdk = (window as { CrazyGames?: { SDK?: CrazySdk } }).CrazyGames?.SDK;
  try { return sdk && (sdk.environment === 'crazygames' || sdk.environment === 'local') ? sdk : null; } catch { return null; }
}

/** Progress follows the player's CrazyGames account. Throws unless "Progress Save" was ticked in the submission. */
function accountStorage(sdk: CrazySdk): Storage | undefined {
  try { sdk.data.getItem('probe'); return sdk.data as unknown as Storage; } catch { return undefined; }
}

function driver(): PortalDriver {
  const sdk = crazy();
  if (!sdk) return { ad: () => Promise.resolve('unavailable') };
  return {
    ready: () => sdk.game.loadingStop(),
    gameplayStart: () => sdk.game.gameplayStart(),
    gameplayStop: () => sdk.game.gameplayStop(),
    storage: accountStorage(sdk),
    onMute: (cb) => { try { cb(sdk.game.settings.muteAudio); sdk.game.addSettingsChangeListener((s) => cb(s.muteAudio)); } catch { /* older SDK */ } },
    ad: (format, onStart) => new Promise<AdResult>((resolve) => {
      sdk.ad.requestAd(format, { adStarted: onStart, adFinished: () => resolve('completed'), adError: () => resolve('unavailable') });
    }),
  };
}

export class MagicGamesSDK extends PortalSDK { constructor(opts: SdkOptions) { super(opts, driver()); } }
