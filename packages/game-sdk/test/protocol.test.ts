import { describe, expect, it, vi } from 'vitest';
import { MagicGamesSDK, parseGameMessage, parseHostMessage, wrap } from '../src/index';

describe('protocol validation', () => {
  it('accepts valid game messages', () => {
    expect(parseGameMessage(wrap({ type: 'gameStart' }))).toEqual({ type: 'gameStart' });
    expect(parseGameMessage(wrap({ type: 'submitScore', score: 42 }))).toEqual({ type: 'submitScore', score: 42 });
    const caps = { pause: true, mute: false, restart: true, keyboard: true, touch: true, gamepad: false };
    expect(parseGameMessage(wrap({ type: 'ready', capabilities: { ...caps, evil: 'x' } }))).toEqual({ type: 'ready', capabilities: caps });
  });
  it('rejects wrong protocol, unknown types and bad payloads', () => {
    expect(parseGameMessage({ protocol: 'other', v: 1, msg: { type: 'gameStart' } })).toBeNull();
    expect(parseGameMessage({ protocol: 'magic-games-sdk', v: 2, msg: { type: 'gameStart' } })).toBeNull();
    expect(parseGameMessage(wrap({ type: 'navigate', url: 'https://evil' }))).toBeNull();
    expect(parseGameMessage(wrap({ type: 'submitScore', score: -1 }))).toBeNull();
    expect(parseGameMessage(wrap({ type: 'submitScore', score: 1.5 }))).toBeNull();
    expect(parseGameMessage(wrap({ type: 'unlockAchievement', id: '<script>' }))).toBeNull();
    expect(parseGameMessage(wrap({ type: 'ready', capabilities: { pause: 'yes' } }))).toBeNull();
    expect(parseGameMessage('string')).toBeNull();
    expect(parseGameMessage(null)).toBeNull();
  });
  it('validates host messages', () => {
    expect(parseHostMessage(wrap({ type: 'setAudio', muted: true, volume: 0.5 }))).toEqual({ type: 'setAudio', muted: true, volume: 0.5 });
    expect(parseHostMessage(wrap({ type: 'setAudio', muted: true, volume: 3 }))).toBeNull();
    expect(parseHostMessage(wrap({ type: 'playerProfile', profile: { displayName: null, isGuest: true } }))).not.toBeNull();
  });
});

function fakeWindow() {
  const listeners: Array<(e: MessageEvent) => void> = [];
  return {
    listeners,
    addEventListener: (_: string, cb: (e: MessageEvent) => void) => listeners.push(cb),
    removeEventListener: () => undefined,
    location: { href: 'https://games.example.test/g/x/1/index.html?host=https://site.example.test' },
    parent: null as unknown,
    localStorage: undefined,
  };
}

describe('MagicGamesSDK', () => {
  it('posts wrapped messages only to the declared host origin', () => {
    const self = fakeWindow();
    const parent = { postMessage: vi.fn() };
    const sdk = new MagicGamesSDK({ gameId: 'x', self: self as unknown as Window, target: parent as unknown as Window });
    sdk.init();
    sdk.submitScore(12.9);
    expect(parent.postMessage).toHaveBeenLastCalledWith(wrap({ type: 'submitScore', score: 12 }), 'https://site.example.test');
  });

  it('ignores messages from other origins or sources and handles valid ones', () => {
    const self = fakeWindow();
    const parent = { postMessage: vi.fn() };
    const sdk = new MagicGamesSDK({ gameId: 'x', self: self as unknown as Window, target: parent as unknown as Window });
    sdk.init();
    const onPause = vi.fn();
    sdk.on('pause', onPause);
    const dispatch = (origin: string, source: unknown, data: unknown) =>
      self.listeners.forEach((l) => l({ origin, source, data } as MessageEvent));
    dispatch('https://evil.test', parent, wrap({ type: 'pause' }));
    dispatch('https://site.example.test', {}, wrap({ type: 'pause' }));
    dispatch('https://site.example.test', parent, { type: 'pause' });
    expect(onPause).not.toHaveBeenCalled();
    dispatch('https://site.example.test', parent, wrap({ type: 'pause' }));
    expect(onPause).toHaveBeenCalledTimes(1);
  });

  it('resolves ads as unavailable when standalone and via host result when embedded', async () => {
    const standalone = new MagicGamesSDK({ gameId: 'x', self: { ...fakeWindow(), location: { href: 'https://g.test/' } } as unknown as Window });
    await expect(standalone.requestRewardedAd()).resolves.toBe('unavailable');

    const self = fakeWindow();
    const parent = { postMessage: vi.fn() };
    const sdk = new MagicGamesSDK({ gameId: 'x', self: self as unknown as Window, target: parent as unknown as Window }).init();
    const p = sdk.requestInterstitialAd();
    const sent = parent.postMessage.mock.calls.at(-1)![0].msg;
    sdk.handle({ type: 'adResult', requestId: sent.requestId, status: 'skipped' });
    await expect(p).resolves.toBe('skipped');
  });

  it('saves and loads progress in namespaced storage', () => {
    const store = new Map<string, string>();
    const storage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) } as Storage;
    const sdk = new MagicGamesSDK({ gameId: 'snake', self: fakeWindow() as unknown as Window, storage });
    expect(sdk.saveProgress({ best: 10 })).toBe(true);
    expect(store.has('mg:progress:snake')).toBe(true);
    expect(sdk.loadProgress<{ best: number }>()).toEqual({ best: 10 });
  });
});
