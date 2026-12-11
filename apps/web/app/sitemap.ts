import type { MetadataRoute } from 'next';
import { apiGet } from '@/lib/api';
import { serverEnv } from '@/lib/env';

export const dynamic = 'force-dynamic';

/** Only canonical, indexable URLs: published + licensed games and non-empty categories. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const { siteUrl } = serverEnv();
  const data = await apiGet<{ games: Array<{ slug: string; lastModified: string }>; categories: Array<{ slug: string; lastModified: string | null }> }>('/v1/seo/sitemap', 600);
  return [
    { url: `${siteUrl}/`, changeFrequency: 'daily', priority: 1 },
    { url: `${siteUrl}/categories`, changeFrequency: 'weekly', priority: 0.6 },
    ...data.games.map((g) => ({ url: `${siteUrl}/game/${g.slug}`, lastModified: g.lastModified, changeFrequency: 'weekly' as const, priority: 0.8 })),
    ...data.categories.map((c) => ({ url: `${siteUrl}/category/${c.slug}`, lastModified: c.lastModified ?? undefined, changeFrequency: 'daily' as const, priority: 0.7 })),
  ];
}
