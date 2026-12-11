'use client';
import Link from 'next/link';
import { useState } from 'react';
import { api } from '@/lib/client-api';
import { useApp } from '@/components/providers';
import { Loadable, Notice, Table, fmtDate, td, useAdminData } from '@/components/admin/ui';

const STATUSES = ['DRAFT', 'IMPORTED', 'PENDING_REVIEW', 'APPROVED', 'PUBLISHED', 'UNPUBLISHED', 'BROKEN', 'SUSPENDED', 'LICENSE_EXPIRED', 'ARCHIVED'];
interface AdminGame {
  id: string; slug: string; title: string; status: string; playCount: number; publishedAt: string | null; updatedAt: string;
  license: { type: string; verifiedAt: string | null; distributionAllowed: boolean; expiresAt: string | null } | null;
  versions: Array<{ id: string; version: string; isActive: boolean; createdAt: string }>;
  _count: { reports: number }; allowedTransitions: string[];
}

export default function AdminGames() {
  const { t, locale, user } = useApp();
  const [status, setStatus] = useState('');
  const [q, setQ] = useState('');
  const [query, setQuery] = useState('');
  const params = new URLSearchParams({ ...(status ? { status } : {}), ...(query ? { q: query } : {}) }).toString();
  const state = useAdminData<AdminGame[]>(`/v1/admin/games${params ? `?${params}` : ''}`);
  const [msg, setMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const can = (p: string) => !!user?.permissions.includes(p);

  async function run(fn: () => Promise<unknown>) {
    try { await fn(); setMsg({ kind: 'ok', text: t('admin.saved') }); await state.reload(); }
    catch (e) {
      const data = (e as { data?: { error?: string; failures?: string[] } }).data;
      setMsg({ kind: 'err', text: data?.failures ? t('admin.gateFailed', { failures: data.failures.join(', ') }) : (data?.error ?? (e as Error).message) });
    }
  }

  return (
    <div className="space-y-4">
      <form className="flex flex-wrap items-end gap-2" onSubmit={(e) => { e.preventDefault(); setQuery(q.trim()); }}>
        <label className="text-sm">{t('admin.search')}<input className="input mt-1 w-56" value={q} onChange={(e) => setQ(e.target.value)} name="q" /></label>
        <label className="text-sm">{t('admin.status')}
          <select className="input mt-1 w-48" value={status} onChange={(e) => setStatus(e.target.value)} name="status">
            <option value="">{t('admin.all')}</option>
            {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </label>
        <button type="submit" className="btn-ghost border border-line">{t('admin.search')}</button>
      </form>
      <Notice msg={msg} />
      <Loadable state={state}>{(games) => (
        <Table caption={t('admin.games')} head={[t('admin.title_col'), t('admin.status'), t('admin.plays'), t('admin.license'), t('admin.version'), t('admin.openReports'), t('admin.actions')]}>
          {games.map((g) => <GameRow key={g.id} g={g} locale={locale} can={can} run={run} />)}
        </Table>
      )}</Loadable>
    </div>
  );
}

function GameRow({ g, locale, can, run }: { g: AdminGame; locale: string; can: (p: string) => boolean; run: (fn: () => Promise<unknown>) => Promise<void> }) {
  const { t } = useApp();
  const [next, setNext] = useState(g.allowedTransitions[0] ?? '');
  const [reason, setReason] = useState('');
  const active = g.versions.find((v) => v.isActive);
  return (
    <tr data-testid={`admin-game-${g.slug}`}>
      <td className={td}>
        <Link href={`/game/${g.slug}`} className="font-semibold text-accent hover:underline">{g.title}</Link>
        <div className="text-xs text-muted">{g.slug} · {fmtDate(g.updatedAt, locale)}</div>
      </td>
      <td className={td}><span className="rounded-full bg-surface-2 px-2 py-0.5 text-xs font-semibold" data-testid="status">{g.status}</span></td>
      <td className={`${td} tabular-nums`}>{g.playCount.toLocaleString()}</td>
      <td className={td}>
        {g.license ? (
          <div className="space-y-1">
            <div className="text-xs">{g.license.type} · {g.license.verifiedAt ? t('admin.verified') : t('admin.unverified')}</div>
            {!g.license.verifiedAt && can('licenses:verify') && (
              <button type="button" className="btn-ghost h-7 border border-line px-2 text-xs" onClick={() => run(() => api(`/v1/admin/games/${g.id}/license/verify`, { method: 'POST' }))}>{t('admin.verify')}</button>
            )}
          </div>
        ) : '—'}
      </td>
      <td className={td}>
        {can('games:publish') && g.versions.length > 1 ? (
          <select className="input h-8 w-32 py-0 text-xs" aria-label={`${t('admin.version')}: ${g.title}`} value={active?.id ?? ''}
            onChange={(e) => run(() => api(`/v1/admin/games/${g.id}/versions/${e.target.value}/activate`, { method: 'POST' }))}>
            {g.versions.map((v) => <option key={v.id} value={v.id}>{v.version}</option>)}
          </select>
        ) : (active?.version ?? '—')}
      </td>
      <td className={`${td} tabular-nums`}>{g._count.reports}</td>
      <td className={td}>
        {can('games:publish') && g.allowedTransitions.length > 0 && (
          <form className="flex flex-wrap gap-1" onSubmit={(e) => { e.preventDefault(); void run(() => api(`/v1/admin/games/${g.id}/status`, { method: 'POST', body: { status: next, ...(reason ? { reason } : {}) } })); setReason(''); }}>
            <select className="input h-8 w-40 py-0 text-xs" aria-label={`${t('admin.changeStatus')}: ${g.title}`} value={next} onChange={(e) => setNext(e.target.value)} name="next">
              {g.allowedTransitions.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
            <input className="input h-8 w-40 py-0 text-xs" placeholder={t('admin.reason')} aria-label={t('admin.reason')} value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} />
            <button type="submit" className="btn-ghost h-8 border border-line px-2 text-xs">{t('admin.apply')}</button>
          </form>
        )}
      </td>
    </tr>
  );
}
