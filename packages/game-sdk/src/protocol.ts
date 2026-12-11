/**
 * Magic Games SDK wire protocol (version 1).
 * Shared by the SDK (inside the sandboxed game origin) and the player (main site).
 * Both sides MUST validate every message with the functions below and check event.origin.
 */
export const PROTOCOL = 'magic-games-sdk' as const;
export const PROTOCOL_VERSION = 1 as const;

/** Controls a game can declare in ready(). The player only shows declared controls. */
export interface GameCapabilities {
  pause: boolean;
  mute: boolean;
  restart: boolean;
  /** Input methods the game really supports. */
  keyboard: boolean;
  touch: boolean;
  gamepad: boolean;
}

export type GameToHostMessage =
  | { type: 'init' }
  | { type: 'loading'; progress: number }
  | { type: 'ready'; capabilities: GameCapabilities }
  | { type: 'gameStart' }
  | { type: 'gamePause' }
  | { type: 'gameResume' }
  | { type: 'gameOver'; score?: number }
  | { type: 'levelStart'; level: number }
  | { type: 'levelComplete'; level: number; score?: number }
  | { type: 'submitScore'; score: number }
  | { type: 'unlockAchievement'; id: string }
  | { type: 'requestAd'; format: 'rewarded' | 'interstitial'; requestId: string }
  | { type: 'reportError'; message: string };

export type HostToGameMessage =
  | { type: 'pause' }
  | { type: 'resume' }
  | { type: 'restart' }
  | { type: 'setAudio'; muted: boolean; volume: number }
  | { type: 'adResult'; requestId: string; status: 'completed' | 'skipped' | 'unavailable' }
  | { type: 'playerProfile'; profile: { displayName: string | null; isGuest: boolean } };

export interface Envelope<T> {
  protocol: typeof PROTOCOL;
  v: typeof PROTOCOL_VERSION;
  msg: T;
}

export function wrap<T>(msg: T): Envelope<T> {
  return { protocol: PROTOCOL, v: PROTOCOL_VERSION, msg };
}

const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
const isNum = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);
const isInt = (x: unknown, min: number, max: number): x is number => Number.isInteger(x) && (x as number) >= min && (x as number) <= max;
const isStr = (x: unknown, max: number): x is string => typeof x === 'string' && x.length > 0 && x.length <= max;
const isBool = (x: unknown): x is boolean => typeof x === 'boolean';
const MAX_SCORE = 1_000_000_000;

function unwrap(data: unknown): Record<string, unknown> | null {
  if (!isObj(data) || data.protocol !== PROTOCOL || data.v !== PROTOCOL_VERSION || !isObj(data.msg)) return null;
  return data.msg;
}

/** Validate a message coming FROM a game. Returns null if anything is off. */
export function parseGameMessage(data: unknown): GameToHostMessage | null {
  const m = unwrap(data);
  if (!m || typeof m.type !== 'string') return null;
  switch (m.type) {
    case 'init': case 'gameStart': case 'gamePause': case 'gameResume':
      return { type: m.type };
    case 'loading':
      return isNum(m.progress) && m.progress >= 0 && m.progress <= 1 ? { type: 'loading', progress: m.progress } : null;
    case 'ready': {
      const c = m.capabilities;
      if (!isObj(c)) return null;
      const keys = ['pause', 'mute', 'restart', 'keyboard', 'touch', 'gamepad'] as const;
      if (!keys.every((k) => isBool(c[k]))) return null;
      return { type: 'ready', capabilities: Object.fromEntries(keys.map((k) => [k, c[k]])) as unknown as GameCapabilities };
    }
    case 'gameOver':
      if (m.score === undefined) return { type: 'gameOver' };
      return isInt(m.score, 0, MAX_SCORE) ? { type: 'gameOver', score: m.score } : null;
    case 'levelStart':
      return isInt(m.level, 1, 100_000) ? { type: 'levelStart', level: m.level } : null;
    case 'levelComplete':
      if (!isInt(m.level, 1, 100_000)) return null;
      if (m.score !== undefined && !isInt(m.score, 0, MAX_SCORE)) return null;
      return m.score === undefined ? { type: 'levelComplete', level: m.level } : { type: 'levelComplete', level: m.level, score: m.score };
    case 'submitScore':
      return isInt(m.score, 0, MAX_SCORE) ? { type: 'submitScore', score: m.score } : null;
    case 'unlockAchievement':
      return isStr(m.id, 64) && /^[a-z0-9_-]+$/.test(m.id) ? { type: 'unlockAchievement', id: m.id } : null;
    case 'requestAd':
      return (m.format === 'rewarded' || m.format === 'interstitial') && isStr(m.requestId, 64)
        ? { type: 'requestAd', format: m.format, requestId: m.requestId } : null;
    case 'reportError':
      return isStr(m.message, 500) ? { type: 'reportError', message: m.message } : null;
    default:
      return null;
  }
}

/** Validate a message coming FROM the host (player). */
export function parseHostMessage(data: unknown): HostToGameMessage | null {
  const m = unwrap(data);
  if (!m || typeof m.type !== 'string') return null;
  switch (m.type) {
    case 'pause': case 'resume': case 'restart':
      return { type: m.type };
    case 'setAudio':
      return isBool(m.muted) && isNum(m.volume) && m.volume >= 0 && m.volume <= 1 ? { type: 'setAudio', muted: m.muted, volume: m.volume } : null;
    case 'adResult':
      return isStr(m.requestId, 64) && (m.status === 'completed' || m.status === 'skipped' || m.status === 'unavailable')
        ? { type: 'adResult', requestId: m.requestId, status: m.status } : null;
    case 'playerProfile': {
      const p = m.profile;
      if (!isObj(p) || !isBool(p.isGuest) || !(p.displayName === null || isStr(p.displayName, 64))) return null;
      return { type: 'playerProfile', profile: { displayName: p.displayName as string | null, isGuest: p.isGuest } };
    }
    default:
      return null;
  }
}
