'use client';
import { useApp } from '@/components/providers';

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  const { t } = useApp();
  return (
    <div className="mx-auto max-w-md py-16 text-center" role="alert">
      <h1 className="text-2xl font-bold">{t('error.title')}</h1>
      <button type="button" onClick={reset} className="btn-primary mt-6 h-10 px-6">{t('error.retry')}</button>
    </div>
  );
}
