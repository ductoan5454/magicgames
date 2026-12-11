import type { MetadataRoute } from 'next';
import { serverEnv } from '@/lib/env';

export const dynamic = 'force-dynamic';

export default function robots(): MetadataRoute.Robots {
  const { siteUrl, allowIndexing } = serverEnv();
  if (!allowIndexing) return { rules: { userAgent: '*', disallow: '/' } };
  return {
    rules: { userAgent: '*', allow: '/', disallow: ['/api/', '/search', '/account', '/login', '/register', '/favorites', '/recent', '/random'] },
    sitemap: `${siteUrl}/sitemap.xml`,
  };
}
