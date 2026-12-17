import { serverEnv } from '@/lib/env';
import { isPathLocale, localePath, PATH_LOCALE_HEADER } from '@/lib/i18n';

export const dynamic = 'force-dynamic';

/** Redirects to a random published game (302, not cached). */
export async function GET(req: Request) {
  const base = new URL(req.url);
  const locale = req.headers.get(PATH_LOCALE_HEADER);
  const lp = (p: string) => (isPathLocale(locale) ? localePath(locale, p) : p);
  try {
    const r = await fetch(`${serverEnv().apiInternalUrl}/v1/games/random`, { cache: 'no-store' });
    if (r.ok) {
      const { slug } = (await r.json()) as { slug: string };
      if (/^[a-z0-9-]+$/.test(slug)) return new Response(null, { status: 302, headers: { Location: lp(`/game/${slug}`), 'Cache-Control': 'no-store' } });
    }
  } catch { /* fall through */ }
  return new Response(null, { status: 302, headers: { Location: lp(new URL('/', base).pathname) } });
}
