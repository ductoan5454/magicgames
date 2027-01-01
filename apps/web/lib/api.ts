import 'server-only';
import { serverEnv } from './env';
import { getPathLocale } from './i18n-server';

export class ApiError extends Error { constructor(public status: number, message: string) { super(message); } }

/** Cache tag on every catalog read; admin changes expire it (see app/api/[...path]/route.ts). */
export const CATALOG_TAG = 'catalog';

/** Server-side API fetch with ISR-style data caching. */
export async function apiGet<T>(path: string, revalidate = 60): Promise<T> {
  const env = serverEnv();
  // Translated game content for /vi/ pages; the locale is part of the URL, so it is part of the cache key.
  const locale = await getPathLocale().catch(() => null);
  const url = locale ? `${path}${path.includes('?') ? '&' : '?'}locale=${locale}` : path;
  const res = await fetch(`${env.apiInternalUrl}${url}`, { next: { revalidate, tags: [CATALOG_TAG] }, headers: { Accept: 'application/json', ...(env.internalToken ? { 'X-MG-Internal': env.internalToken } : {}) } });
  if (!res.ok) throw new ApiError(res.status, `API ${res.status} for ${path}`);
  return res.json() as Promise<T>;
}

export async function apiGetOrNull<T>(path: string, revalidate = 60): Promise<T | null> {
  try { return await apiGet<T>(path, revalidate); } catch (e) { if (e instanceof ApiError && e.status === 404) return null; throw e; }
}
