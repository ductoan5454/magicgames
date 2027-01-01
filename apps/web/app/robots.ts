import type { MetadataRoute } from 'next';
import { serverEnv } from '@/lib/env';
import { PATH_LOCALES } from '@/lib/i18n';

export const dynamic = 'force-dynamic';

const PRIVATE = ['/search', '/account', '/login', '/register', '/favorites', '/recent', '/random'];

export default function robots(): MetadataRoute.Robots {
  const { siteUrl, allowIndexing } = serverEnv();
  if (!allowIndexing) return { rules: { userAgent: '*', disallow: '/' } };
  return {
    rules: { userAgent: '*', allow: '/', disallow: ['/api/', '/admin', ...PRIVATE, ...PATH_LOCALES.flatMap((l) => PRIVATE.map((p) => `/${l}${p}`))] },
    sitemap: `${siteUrl}/sitemap.xml`,
  };
}
