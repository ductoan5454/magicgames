import { serverEnv } from '@/lib/env';

export const dynamic = 'force-dynamic';

/** Redirects to a random published game (302, not cached). */
export async function GET(req: Request) {
  const base = new URL(req.url);
  try {
    const r = await fetch(`${serverEnv().apiInternalUrl}/v1/games/random`, { cache: 'no-store' });
    if (r.ok) {
      const { slug } = (await r.json()) as { slug: string };
      if (/^[a-z0-9-]+$/.test(slug)) return new Response(null, { status: 302, headers: { Location: `/game/${slug}`, 'Cache-Control': 'no-store' } });
    }
  } catch { /* fall through */ }
  return new Response(null, { status: 302, headers: { Location: new URL('/', base).pathname } });
}
