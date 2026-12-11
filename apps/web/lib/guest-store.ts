'use client';
/**
 * Guest data kept on the device only (no account needed): favorites, recently played, client id.
 * Merged into the account on sign-in via /v1/me/merge-guest.
 */
const FAV = 'mg:favorites', RECENT = 'mg:recent', CLIENT = 'mg:client-id';
const read = <T,>(k: string, d: T): T => { try { const v = localStorage.getItem(k); return v ? (JSON.parse(v) as T) : d; } catch { return d; } };
const write = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); window.dispatchEvent(new Event('mg:guest-change')); } catch { /* storage full/blocked */ } };

export const guest = {
  favorites: (): string[] => read<string[]>(FAV, []),
  isFavorite: (slug: string) => guest.favorites().includes(slug),
  toggleFavorite(slug: string): boolean {
    const f = guest.favorites();
    const on = !f.includes(slug);
    write(FAV, on ? [slug, ...f].slice(0, 200) : f.filter((s) => s !== slug));
    return on;
  },
  recent: (): Array<{ slug: string; at: string }> => read(RECENT, []),
  addRecent(slug: string) { write(RECENT, [{ slug, at: new Date().toISOString() }, ...guest.recent().filter((r) => r.slug !== slug)].slice(0, 50)); },
  clear() { write(FAV, []); write(RECENT, []); },
  clientId(): string {
    let id = read<string | null>(CLIENT, null);
    if (!id || !/^[A-Za-z0-9_-]{8,64}$/.test(id)) { id = crypto.randomUUID().replace(/-/g, ''); write(CLIENT, id); }
    return id;
  },
};
