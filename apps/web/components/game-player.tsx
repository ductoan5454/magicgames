'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { parseGameMessage, wrap, type GameCapabilities, type HostToGameMessage } from '@magic-games/game-sdk/protocol';
import { api } from '@/lib/client-api';
import { guest } from '@/lib/guest-store';
import { setPlaying } from '@/lib/presence';
import { IconExpand, IconMute, IconPause, IconPlay, IconRestart, IconTheater, IconVolume } from './icons';
import { useApp } from './providers';

type Phase = 'idle' | 'loading' | 'ready' | 'error';
const LOAD_TIMEOUT_MS = 20_000;
/**
 * Sandbox: scripts run, but on the separate game origin. No top navigation, no popups, no forms, no modals.
 * allow-same-origin is safe here ONLY because the game origin differs from the site origin; it lets
 * games use their own localStorage for saves.
 */
const SANDBOX = 'allow-scripts allow-same-origin allow-pointer-lock';
const ALLOW = 'fullscreen; gamepad; autoplay; accelerometer; gyroscope; clipboard-write \'none\'; camera \'none\'; microphone \'none\'; geolocation \'none\'; payment \'none\'';

export function GamePlayer(props: { slug: string; title: string; playUrl: string; gameOrigin: string; thumbnailUrl: string | null; orientation: 'ANY' | 'PORTRAIT' | 'LANDSCAPE'; accent: string | null; sdk: boolean }) {
  const { t, user, locale } = useApp();
  const [phase, setPhase] = useState<Phase>('idle');
  const [progress, setProgress] = useState(0);
  const [caps, setCaps] = useState<GameCapabilities | null>(null);
  const [paused, setPaused] = useState(false);
  const [muted, setMuted] = useState(false);
  const [volume, setVolume] = useState(0.8);
  const [theater, setTheater] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [score, setScore] = useState<number | null>(null);
  const [rotateHint, setRotateHint] = useState(false);
  const [frameKey, setFrameKey] = useState(0);
  const frame = useRef<HTMLIFrameElement>(null);
  const wrapper = useRef<HTMLDivElement>(null);
  const counted = useRef(false);
  const playReq = useRef<Promise<unknown> | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const send = useCallback((msg: HostToGameMessage) => {
    frame.current?.contentWindow?.postMessage(wrap(msg), props.gameOrigin);
  }, [props.gameOrigin]);

  const recordPlay = useCallback(() => {
    if (counted.current) return;
    counted.current = true;
    guest.addRecent(props.slug);
    playReq.current = api(`/v1/games/${props.slug}/plays`, { method: 'POST', body: { clientId: guest.clientId() } }).catch(() => undefined);
  }, [props.slug]);

  /** Signed-in players' final scores go to the leaderboard; the leaderboard panel listens for the result. */
  const submitScore = useCallback(async (value: number) => {
    if (!user || value <= 0) return;
    await playReq.current;
    try {
      const r = await api<{ accepted: boolean; best: number; personalBest?: boolean }>(`/v1/games/${props.slug}/scores`, { method: 'POST', body: { score: value } });
      window.dispatchEvent(new CustomEvent('mg:score', { detail: { slug: props.slug, score: value, ...r } }));
    } catch { /* rate-limited or no recent play: the game still shows the score locally */ }
  }, [user, props.slug]);

  useEffect(() => {
    if (phase === 'idle') return;
    const onMessage = (ev: MessageEvent) => {
      if (ev.origin !== props.gameOrigin || ev.source !== frame.current?.contentWindow) return;
      const msg = parseGameMessage(ev.data);
      if (!msg) return;
      switch (msg.type) {
        case 'loading': setProgress(msg.progress); break;
        case 'ready':
          if (timer.current) clearTimeout(timer.current);
          setCaps(msg.capabilities); setPhase('ready');
          send({ type: 'setAudio', muted, volume });
          send({ type: 'playerProfile', profile: { displayName: user?.displayName ?? null, isGuest: !user } });
          frame.current?.focus();
          break;
        case 'gameStart': recordPlay(); setScore(null); setPaused(false); break;
        case 'gamePause': setPaused(true); break;
        case 'gameResume': setPaused(false); break;
        case 'gameOver': if (msg.score !== undefined) { setScore(msg.score); void submitScore(msg.score); } break;
        case 'submitScore': void submitScore(msg.score); break;
        case 'requestAd':
          // No ad provider is configured in this build (see Advertising Manager roadmap): report honestly.
          send({ type: 'adResult', requestId: msg.requestId, status: 'unavailable' });
          break;
        case 'reportError': console.warn('[game]', props.slug, msg.message); break;
        default: break;
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [phase, props.gameOrigin, props.slug, send, recordPlay, submitScore, muted, volume, user]);

  useEffect(() => {
    if (props.orientation === 'ANY') return;
    const check = () => {
      const touch = matchMedia('(pointer: coarse)').matches;
      const portrait = innerHeight >= innerWidth;
      setRotateHint(touch && ((props.orientation === 'PORTRAIT' && !portrait) || (props.orientation === 'LANDSCAPE' && portrait)));
    };
    check();
    addEventListener('resize', check);
    return () => removeEventListener('resize', check);
  }, [props.orientation]);

  const start = () => {
    setPhase('loading'); setProgress(0); setCaps(null); setFrameKey((k) => k + 1);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setPhase((p) => (p === 'loading' ? 'error' : p)), LOAD_TIMEOUT_MS);
  };
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  // "Playing now" in the admin statistics: from the moment the game is open until the player leaves the page.
  useEffect(() => {
    if (phase !== 'ready') return;
    setPlaying(props.slug);
    return () => setPlaying(null);
  }, [phase, props.slug]);

  /** Games without the SDK cannot say "ready": treat the loaded page as started. Host pause/mute controls stay hidden. */
  const onPlainLoad = () => {
    if (timer.current) clearTimeout(timer.current);
    setCaps({ pause: false, mute: false, restart: false, keyboard: true, touch: true, gamepad: false });
    setPhase('ready');
    recordPlay();
    frame.current?.focus();
  };

  // Our own games, and the imported ones we localised (2048, A Dark Room, Star Battle, Trap the Cat), read ?lang=
  // to show their in-game text in the visitor's language; other games ignore it.
  const src = `${props.playUrl}?host=${encodeURIComponent(typeof window === 'undefined' ? '' : location.origin)}&lang=${locale}`;
  /**
   * Real fullscreen where the browser allows it on an element (desktop, Android, iPad with the webkit prefix).
   * iPhone Safari only allows fullscreen for videos, so there (or when the request is refused) the player fills
   * the window instead, which is the theater view.
   */
  const fullscreen = () => {
    const el = wrapper.current as (HTMLDivElement & { webkitRequestFullscreen?: () => Promise<void> | void }) | null;
    const doc = document as Document & { webkitFullscreenElement?: Element | null; webkitExitFullscreen?: () => Promise<void> | void };
    if (!el) return;
    if (doc.fullscreenElement || doc.webkitFullscreenElement) { void Promise.resolve((doc.exitFullscreen ?? doc.webkitExitFullscreen)?.call(doc)).catch(() => undefined); return; }
    if (theater) { setTheater(false); return; }
    const request = el.requestFullscreen ?? el.webkitRequestFullscreen;
    if (!request) { setTheater(true); return; }
    try {
      void Promise.resolve(request.call(el)).then(() => frame.current?.focus()).catch(() => setTheater(true));
    } catch { setTheater(true); }
  };
  useEffect(() => {
    const doc = document as Document & { webkitFullscreenElement?: Element | null };
    const onChange = () => setIsFullscreen(!!(doc.fullscreenElement || doc.webkitFullscreenElement));
    document.addEventListener('fullscreenchange', onChange);
    document.addEventListener('webkitfullscreenchange', onChange);
    return () => { document.removeEventListener('fullscreenchange', onChange); document.removeEventListener('webkitfullscreenchange', onChange); };
  }, []);
  useEffect(() => {
    if (!theater) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setTheater(false); };
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow; document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = prev; };
  }, [theater]);

  return (
    <div className={theater ? 'fixed inset-0 z-50 flex flex-col bg-black p-2 sm:p-4' : ''} data-testid="player">
      <div ref={wrapper} className={`relative w-full overflow-hidden rounded-2xl bg-black ${theater ? 'flex-1' : 'aspect-[4/3] max-h-[78vh] sm:aspect-video'}`}
        style={{ background: props.accent ? `radial-gradient(circle at 30% 20%, ${props.accent}55, #0B1020 70%)` : undefined }}>
        {phase !== 'idle' && (
          <iframe key={frameKey} ref={frame} src={src} title={props.title} sandbox={SANDBOX} allow={ALLOW} referrerPolicy="no-referrer"
            loading="eager" className="absolute inset-0 h-full w-full border-0" data-testid="game-frame"
            onLoad={props.sdk ? undefined : onPlainLoad} />
        )}
        {(isFullscreen || theater) && (
          <button type="button" onClick={fullscreen} className="absolute right-2 top-2 z-20 flex h-11 w-11 items-center justify-center rounded-full bg-black/60 text-xl text-white hover:bg-black/80"
            aria-label={t('game.exitFullscreen')} title={t('game.exitFullscreen')} data-testid="exit-fullscreen">✕</button>
        )}
        {phase === 'idle' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 p-4 text-center">
            {props.thumbnailUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={props.thumbnailUrl} alt="" width={480} height={320} className="w-56 rounded-xl shadow-2xl sm:w-72" fetchPriority="high" />
            )}
            <button type="button" onClick={start} className="btn-primary h-12 px-8 text-base" data-testid="play-button"><IconPlay size={20} /> {t('game.play')}</button>
          </div>
        )}
        {phase === 'loading' && (
          <div className="pointer-events-none absolute inset-x-0 bottom-0 p-4" role="status" aria-live="polite">
            <div className="mb-1 text-center text-sm text-white/80">{t('game.loading')}</div>
            <div className="h-1.5 overflow-hidden rounded-full bg-white/20"><div className="h-full bg-secondary transition-all" style={{ width: `${Math.round(progress * 100)}%` }} /></div>
          </div>
        )}
        {phase === 'error' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black/80 p-4 text-center text-white" role="alert">
            <p>{t('game.error')}</p>
            <button type="button" className="btn-primary h-10 px-5" onClick={start}>{t('game.retry')}</button>
          </div>
        )}
        {rotateHint && phase !== 'idle' && <div className="absolute inset-x-0 top-0 bg-black/70 p-2 text-center text-xs text-white">{t('game.rotate')}</div>}
        {score !== null && phase === 'ready' && <div className="pointer-events-none absolute right-3 top-3 rounded-full bg-black/60 px-3 py-1 text-sm text-white" aria-live="polite">{t('game.over', { score })}</div>}
      </div>
      {phase === 'ready' && caps && (
        <div className="mt-2 flex flex-wrap items-center gap-1 rounded-xl border border-line bg-surface p-1.5" role="toolbar" aria-label="Game controls">
          {caps.pause && (
            <button type="button" className="btn-ghost" onClick={() => { send({ type: paused ? 'resume' : 'pause' }); setPaused(!paused); }} data-testid="pause-button">
              {paused ? <IconPlay size={18} /> : <IconPause size={18} />}<span className="hidden sm:inline">{paused ? t('game.resume') : t('game.pause')}</span>
            </button>
          )}
          {caps.restart && (
            <button type="button" className="btn-ghost" onClick={() => { send({ type: 'restart' }); setPaused(false); setScore(null); frame.current?.focus(); }}>
              <IconRestart size={18} /><span className="hidden sm:inline">{t('game.restart')}</span>
            </button>
          )}
          {caps.mute && (
            <>
              <button type="button" className="btn-ghost" aria-pressed={muted} onClick={() => { const m = !muted; setMuted(m); send({ type: 'setAudio', muted: m, volume }); }}>
                {muted ? <IconMute size={18} /> : <IconVolume size={18} />}<span className="sr-only">{muted ? t('game.unmute') : t('game.mute')}</span>
              </button>
              <label className="flex items-center gap-2 px-1 text-xs text-muted">
                <span className="sr-only">{t('game.volume')}</span>
                <input type="range" min={0} max={1} step={0.05} value={volume} className="w-20 accent-[var(--color-primary)]"
                  onChange={(e) => { const v = Number(e.target.value); setVolume(v); send({ type: 'setAudio', muted, volume: v }); }} />
              </label>
            </>
          )}
          <span className="flex-1" />
          <button type="button" className="btn-ghost" onClick={() => setTheater((x) => !x)} aria-pressed={theater} aria-label={theater ? t('game.exitTheater') : t('game.theater')}>
            <IconTheater size={18} /><span className="hidden sm:inline">{theater ? t('game.exitTheater') : t('game.theater')}</span>
          </button>
          <button type="button" className="btn-ghost" onClick={fullscreen} aria-label={t('game.fullscreen')} title={t('game.fullscreen')} data-testid="fullscreen-button"><IconExpand size={18} /><span className="hidden sm:inline">{t('game.fullscreen')}</span></button>
        </div>
      )}
    </div>
  );
}
