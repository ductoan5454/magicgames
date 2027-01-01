'use client';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { translate, type Locale, type MessageKey } from '@/lib/i18n';
import { api } from '@/lib/client-api';
import { guest } from '@/lib/guest-store';
import { startPresence } from '@/lib/presence';

export interface SessionUser { id: string; email: string; displayName: string; roles: string[]; isStaff: boolean; permissions: string[]; mfaEnabled: boolean; mfaRequiredForStaff: boolean }
interface Ctx {
  locale: Locale;
  t: (k: MessageKey, vars?: Record<string, string | number>) => string;
  user: SessionUser | null;
  sessionLoaded: boolean;
  refreshSession: () => Promise<SessionUser | null>;
  favorites: Set<string>;
  toggleFavorite: (slug: string) => Promise<boolean>;
}
const AppCtx = createContext<Ctx | null>(null);

export function AppProviders({ locale, children }: { locale: Locale; children: ReactNode }) {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [sessionLoaded, setLoaded] = useState(false);
  const [favorites, setFavorites] = useState<Set<string>>(new Set());

  const loadFavorites = useCallback(async (u: SessionUser | null) => {
    if (u) {
      try { setFavorites(new Set((await api<Array<{ slug: string }>>('/v1/me/favorites')).map((g) => g.slug))); } catch { /* keep */ }
    } else setFavorites(new Set(guest.favorites()));
  }, []);

  const refreshSession = useCallback(async () => {
    let u: SessionUser | null = null;
    try { u = (await api<{ user: SessionUser | null }>('/v1/auth/session')).user; } catch { u = null; }
    setUser(u); setLoaded(true);
    await loadFavorites(u);
    return u;
  }, [loadFavorites]);

  useEffect(() => { void refreshSession(); }, [refreshSession]);
  useEffect(startPresence, []);
  useEffect(() => {
    const onChange = () => { if (!user) setFavorites(new Set(guest.favorites())); };
    window.addEventListener('mg:guest-change', onChange);
    return () => window.removeEventListener('mg:guest-change', onChange);
  }, [user]);

  const toggleFavorite = useCallback(async (slug: string) => {
    const on = !favorites.has(slug);
    if (user) await api(`/v1/me/favorites/${slug}`, { method: on ? 'PUT' : 'DELETE' });
    else guest.toggleFavorite(slug);
    setFavorites((prev) => { const n = new Set(prev); if (on) n.add(slug); else n.delete(slug); return n; });
    return on;
  }, [favorites, user]);

  const value = useMemo<Ctx>(() => ({
    locale, t: (k, vars) => translate(locale, k, vars), user, sessionLoaded, refreshSession, favorites, toggleFavorite,
  }), [locale, user, sessionLoaded, refreshSession, favorites, toggleFavorite]);
  return <AppCtx.Provider value={value}>{children}</AppCtx.Provider>;
}

export function useApp(): Ctx {
  const c = useContext(AppCtx);
  if (!c) throw new Error('useApp outside AppProviders');
  return c;
}
