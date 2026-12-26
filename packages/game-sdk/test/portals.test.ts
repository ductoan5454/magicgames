import { afterEach, describe, expect, it, vi } from 'vitest';
import { PortalSDK, type PortalDriver } from '../src/portals/base';

const self = { addEventListener() {}, removeEventListener() {}, location: { href: 'https://portal.test/' } } as unknown as Window;
function setup(over: Partial<PortalDriver> = {}) {
  const log: string[] = [];
  let mute: (m: boolean) => void = () => {};
  const sdk = new PortalSDK({ gameId: 'g', self, target: undefined }, {
    gameplayStart: () => log.push('start'), gameplayStop: () => log.push('stop'), onMute: (cb) => { mute = cb; },
    ad: async (_f, onStart) => { log.push('ad'); onStart(); log.push(`muted ${sdk.audio.muted}`); return 'completed'; }, ...over,
  });
  // The engine answers pause and resume by reporting them back.
  sdk.on('pause', () => { log.push('pause'); sdk.gamePause(); });
  sdk.on('resume', () => { log.push('resume'); sdk.gameResume(); });
  return { sdk, log, mute: (m: boolean) => mute(m) };
}
const settle = () => vi.advanceTimersByTimeAsync(0);
afterEach(() => { vi.useRealTimers(); });

describe('portal builds', () => {
  it('reports play and shows an ad only when the next round starts', async () => {
    vi.useFakeTimers();
    const { sdk, log } = setup();
    sdk.gameStart(); sdk.gameOver(); sdk.gameOver();
    expect(log).toEqual(['start', 'stop']);
    sdk.gameStart(); await settle();
    expect(log).toEqual(['start', 'stop', 'pause', 'ad', 'muted true', 'resume', 'start']);
    expect(sdk.audio.muted).toBe(false);
  });

  it('never sends the same event twice in a row', () => {
    const { sdk, log } = setup();
    sdk.gameResume(); sdk.gameStart(); sdk.gameResume(); sdk.gamePause(); sdk.gamePause(); sdk.gameResume();
    expect(log).toEqual(['start', 'stop', 'start']);
  });

  it('goes on when the ad fails, throws or never answers', async () => {
    vi.useFakeTimers();
    for (const ad of [() => Promise.reject(new Error('unfilled')), () => { throw new Error('disabled'); }, () => new Promise<never>(() => {})]) {
      const { sdk, log } = setup({ ad, adOnFirstStart: true });
      sdk.gameStart(); await vi.advanceTimersByTimeAsync(9_000);
      expect(log.slice(-2)).toEqual(['resume', 'start']);
    }
  });

  it("keeps the portal's mute after an ad", async () => {
    vi.useFakeTimers();
    const { sdk, mute } = setup({ adOnFirstStart: true });
    mute(true); sdk.gameStart(); await settle();
    expect(sdk.audio.muted).toBe(true);
    mute(false);
    expect(sdk.audio.muted).toBe(false);
  });
});
