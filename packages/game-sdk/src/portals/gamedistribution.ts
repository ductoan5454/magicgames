import type { AdResult, SdkOptions } from '../index';
import { PortalSDK, type PortalDriver } from './base';

export * from './base';

/** https://github.com/GameDistribution/GD-HTML5/wiki/SDK-Implementation. index.html sets GD_OPTIONS and forwards events. */
interface Gd { showAd(type?: string): Promise<unknown> }
type GdWindow = Window & { gdsdk?: Gd; onGdEvent?: (name: string) => void };

function driver(): PortalDriver {
  const w = window as GdWindow;
  return {
    adOnFirstStart: true,
    ad: (format, onStart) => new Promise<AdResult>((resolve) => {
      if (!w.gdsdk || typeof w.gdsdk.showAd !== 'function') { resolve('unavailable'); return; }
      let earned = false;
      const end = (r: AdResult) => { w.onGdEvent = undefined; resolve(r); };
      w.onGdEvent = (name) => {
        if (name === 'SDK_GAME_PAUSE') onStart();
        else if (name === 'SDK_REWARDED_WATCH_COMPLETE') earned = true;
        else if (name === 'SDK_GAME_START') end(format === 'midgame' || earned ? 'completed' : 'skipped');
      };
      const shown = format === 'rewarded' ? w.gdsdk.showAd('rewarded') : w.gdsdk.showAd();
      // Without an ad to show, some versions only reject and send no SDK_GAME_START.
      shown?.catch?.(() => end('unavailable'));
    }),
  };
}

export class MagicGamesSDK extends PortalSDK { constructor(opts: SdkOptions) { super(opts, driver()); } }
