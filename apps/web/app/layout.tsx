import type { Metadata, Viewport } from 'next';
import { headers } from 'next/headers';
import Link from 'next/link';
import './globals.css';
import { AppProviders } from '@/components/providers';
import { Shell } from '@/components/shell';
import { themeInitScript } from '@/components/theme';
import { apiGet } from '@/lib/api';
import { serverEnv } from '@/lib/env';
import { getT } from '@/lib/i18n-server';
import { LOCALE_TAGS } from '@/lib/i18n';
import type { Category } from '@/lib/types';

export async function generateMetadata(): Promise<Metadata> {
  const env = serverEnv();
  return {
    metadataBase: new URL(env.siteUrl),
    title: { default: 'Magic Games – Play Beyond Imagination', template: '%s | Magic Games' },
    description: 'Play free online browser games instantly on Magic Games. No downloads, no account required.',
    applicationName: 'Magic Games',
    robots: env.allowIndexing ? { index: true, follow: true } : { index: false, follow: false },
    openGraph: { siteName: 'Magic Games', type: 'website', locale: 'en_US' },
    twitter: { card: 'summary_large_image' },
    icons: { icon: '/icon.svg' },
  };
}

export const viewport: Viewport = {
  width: 'device-width', initialScale: 1,
  themeColor: [{ media: '(prefers-color-scheme: dark)', color: '#0B1020' }, { media: '(prefers-color-scheme: light)', color: '#F8FAFC' }],
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const nonce = (await headers()).get('x-nonce') ?? undefined;
  const { locale, t } = await getT();
  let categories: Category[] = [];
  try { categories = (await apiGet<Category[]>('/v1/categories', 300)).filter((c) => c.gameCount > 0); } catch { /* API down: shell still renders */ }
  const year = new Date().getFullYear();
  return (
    <html lang={LOCALE_TAGS[locale]} suppressHydrationWarning>
      <head><script nonce={nonce} dangerouslySetInnerHTML={{ __html: themeInitScript }} /></head>
      <body className="min-h-screen">
        <a href="#main" className="sr-only z-[100] rounded bg-primary px-3 py-2 text-white focus:not-sr-only focus:fixed focus:left-2 focus:top-2">{t('nav.skip')}</a>
        <AppProviders locale={locale}>
          <Shell categories={categories.map(({ slug, name }) => ({ slug, name }))} footer={
            <footer className="mt-10 border-t border-line px-5 py-8 text-sm text-muted">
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
