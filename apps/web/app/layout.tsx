import type { Metadata, Viewport } from 'next';
import { headers } from 'next/headers';
import Link from '@/components/local-link';
import './globals.css';
import { AppProviders } from '@/components/providers';
import { Shell } from '@/components/shell';
import '@fontsource-variable/exo-2';
import { themeInitScript } from '@/components/theme';
import { apiGet } from '@/lib/api';
import { serverEnv } from '@/lib/env';
import { getT } from '@/lib/i18n-server';
import { SITE_NAME, socialMeta } from '@/lib/seo';
import { LOCALE_TAGS } from '@/lib/i18n';
import type { Category } from '@/lib/types';

export async function generateMetadata(): Promise<Metadata> {
  const env = serverEnv();
  const { t, locale } = await getT();
  return {
    metadataBase: new URL(env.siteUrl),
    title: { default: t('seo.siteTitle'), template: '%s | Magic Games' },
    description: t('seo.siteDescription'),
    applicationName: SITE_NAME,
    robots: env.allowIndexing ? { index: true, follow: true } : { index: false, follow: false },
    openGraph: { ...socialMeta({ locale, title: t('seo.siteTitle'), description: t('seo.siteDescription'), url: '/' }).openGraph, title: undefined, description: undefined, url: undefined },
    twitter: { card: 'summary_large_image' },
    icons: { icon: [{ url: '/favicon.ico', sizes: '48x48' }, { url: '/icon.svg', type: 'image/svg+xml' }], apple: '/apple-touch-icon.png' },
    verification: { google: env.googleVerification, other: env.bingVerification ? { 'msvalidate.01': env.bingVerification } : undefined },
  };
}

export const viewport: Viewport = {
  width: 'device-width', initialScale: 1,
  themeColor: '#06070D',
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const nonce = (await headers()).get('x-nonce') ?? undefined;
  const { locale, t } = await getT();
  let categories: Category[] = [];
  try { categories = (await apiGet<Category[]>('/v1/categories', 300)).filter((c) => c.gameCount > 0); } catch { /* API down: shell still renders */ }
  const year = new Date().getFullYear();
  return (
    <html lang={LOCALE_TAGS[locale]} className="dark" suppressHydrationWarning>
      <head><script nonce={nonce} dangerouslySetInnerHTML={{ __html: themeInitScript }} /></head>
      <body className="min-h-screen">
        <a href="#main" className="sr-only z-[100] rounded bg-primary px-3 py-2 text-white focus:not-sr-only focus:fixed focus:left-2 focus:top-2">{t('nav.skip')}</a>
        <AppProviders locale={locale}>
          <Shell categories={categories.map(({ slug, name }) => ({ slug, name }))} footer={
            <footer className="mt-10 border-t border-line bg-surface/40 px-5 py-8 text-sm text-muted">
              <nav aria-label="Footer" className="flex flex-wrap gap-x-5 gap-y-2">
                <Link href="/about" className="hover:text-fg">{t('footer.about')}</Link>
                <Link href="/privacy" className="hover:text-fg">{t('footer.privacy')}</Link>
                <Link href="/terms" className="hover:text-fg">{t('footer.terms')}</Link>
                <Link href="/cookies" className="hover:text-fg">{t('footer.cookies')}</Link>
                <Link href="/copyright" className="hover:text-fg">{t('footer.copyright')}</Link>
              </nav>
              <p className="mt-4">© {year} Magic Games · Play Beyond Imagination. {t('footer.rights')}</p>
            </footer>
          }>
            {children}
          </Shell>
        </AppProviders>
      </body>
    </html>
  );
}
