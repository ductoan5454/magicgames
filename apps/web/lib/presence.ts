'use client';
import { api } from './client-api';

/**
 * Tells the API that this page is open, and which game is being played, so the admin can see how many people
 * are on the site. The id is random per page load and never stored; the server keeps it in memory for minutes.
 */
const BEAT_MS = 60_000;
/** Short visits and page previews are not counted as "online". */
const FIRST_BEAT_MS = 5_000;
let id: string | null = null;
let game: string | null = null;
let last = 0;

function beat() {
  if (document.visibilityState !== 'visible') return;
  // getRandomValues, unlike randomUUID, also works on plain-HTTP test addresses.
  id ??= Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');
  last = Date.now();
  void api('/v1/presence', { method: 'POST', body: { id, game } }).catch(() => undefined);
}

/** Called by the player: the game that is being played on this page, or null when it closes. */
export function setPlaying(slug: string | null) {
  if (game === slug) return;
  game = slug;
  beat();
}

export function startPresence(): () => void {
  const first = setTimeout(beat, FIRST_BEAT_MS);
  const timer = setInterval(beat, BEAT_MS);
  const onVisible = () => { if (last && Date.now() - last > BEAT_MS / 2) beat(); };
  const onHide = () => {
    if (!last) return;
    void fetch('/api/v1/presence', { method: 'POST', keepalive: true, credentials: 'same-origin', headers: { 'Content-Type': 'application/json', 'X-MG-CSRF': '1' }, body: JSON.stringify({ id, leave: true }) }).catch(() => undefined);
    last = 0;
  };
  // Back/forward cache: the page comes back alive without loading again.
  const onShow = (e: PageTransitionEvent) => { if (e.persisted) beat(); };
  document.addEventListener('visibilitychange', onVisible);
  window.addEventListener('pagehide', onHide);
  window.addEventListener('pageshow', onShow);
  return () => {
    clearTimeout(first); clearInterval(timer);
    document.removeEventListener('visibilitychange', onVisible);
    window.removeEventListener('pagehide', onHide);
    window.removeEventListener('pageshow', onShow);
  };
}
