'use client';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { api } from '@/lib/client-api';
import { useApp } from '@/components/providers';

export function useAdminData<T>(path: string | null) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const reload = useCallback(async () => {
    if (!path) return;
    try { setData(await api<T>(path)); setError(null); } catch (e) { setError((e as Error).message); }
  }, [path]);
  useEffect(() => { void reload(); }, [reload]);
  return { data, error, reload };
}

export function Loadable<T>({ state, children }: { state: { data: T | null; error: string | null }; children: (d: T) => ReactNode }) {
  const { t } = useApp();
  if (state.error) return <p role="alert" className="text-red-600 dark:text-red-400">{t('admin.error', { error: state.error })}</p>;
  if (state.data === null) return <p className="text-muted">{t('admin.loading')}</p>;
  if (Array.isArray(state.data) && state.data.length === 0) return <p className="rounded-2xl border border-dashed border-line p-6 text-center text-muted">{t('admin.empty')}</p>;
  return <>{children(state.data)}</>;
}

export function Table({ caption, head, children }: { caption: string; head: string[]; children: ReactNode }) {
  return (
    <div className="overflow-x-auto rounded-2xl border border-line bg-surface">
      <table className="w-full text-left text-sm">
        <caption className="sr-only">{caption}</caption>
        <thead className="border-b border-line text-xs uppercase tracking-wide text-muted">
          <tr>{head.map((h) => <th key={h} scope="col" className="px-3 py-2 font-semibold">{h}</th>)}</tr>
        </thead>
        <tbody className="divide-y divide-line">{children}</tbody>
      </table>
    </div>
  );
}

export const td = 'px-3 py-2 align-top';

export function fmtDate(iso: string | null | undefined, locale: string, never = '—') {
  if (!iso) return never;
  return new Date(iso).toLocaleString(locale === 'vi' ? 'vi-VN' : 'en-US', { dateStyle: 'medium', timeStyle: 'short' });
}

export function Notice({ msg }: { msg: { kind: 'ok' | 'err'; text: string } | null }) {
  if (!msg) return null;
  return <p role="status" className={`text-sm ${msg.kind === 'ok' ? 'text-green-700 dark:text-green-400' : 'text-red-600 dark:text-red-400'}`}>{msg.text}</p>;
}
