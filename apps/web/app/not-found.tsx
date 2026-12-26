import Link from '@/components/local-link';
import { getT } from '@/lib/i18n-server';

export async function generateMetadata() {
  const { t } = await getT();
  return { title: t('notFound.title'), robots: { index: false } };
}

export default async function NotFound() {
  const { t } = await getT();
  return (
    <div className="mx-auto max-w-md py-16 text-center">
      <p className="text-6xl font-black text-accent">404</p>
      <h1 className="mt-3 text-2xl font-bold">{t('notFound.title')}</h1>
      <p className="mt-2 text-muted">{t('notFound.body')}</p>
      <Link href="/" className="btn-primary mt-6 h-10 px-6">{t('notFound.home')}</Link>
    </div>
  );
}
