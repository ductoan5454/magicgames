'use client';
import { useApp } from '@/components/providers';
import { Loadable, useAdminData } from '@/components/admin/ui';

interface Stats { gamesByStatus: Record<string, number>; users: number; openReports: number; playsLast7Days: number }

export default function AdminOverview() {
  const { t } = useApp();
  const state = useAdminData<Stats>('/v1/admin/stats');
  return (
    <Loadable state={state}>{(s) => (
      <div className="space-y-5" data-testid="admin-overview">
        <div className="grid gap-3 sm:grid-cols-3">
          {[[t('admin.users_count'), s.users], [t('admin.openReports'), s.openReports], [t('admin.plays7d'), s.playsLast7Days]].map(([label, value]) => (
            <div key={String(label)} className="rounded-2xl border border-line bg-surface p-4">
              <div className="text-sm text-muted">{label}</div>
              <div className="mt-1 text-3xl font-extrabold tabular-nums">{Number(value).toLocaleString()}</div>
            </div>
          ))}
        </div>
        <section className="rounded-2xl border border-line bg-surface p-4">
          <h2 className="mb-3 font-bold">{t('admin.gamesByStatus')}</h2>
          <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {Object.entries(s.gamesByStatus).sort().map(([k, v]) => (
              <div key={k} className="rounded-xl bg-surface-2 px-3 py-2"><dt className="text-xs text-muted">{k}</dt><dd className="text-lg font-bold tabular-nums">{v}</dd></div>
            ))}
          </dl>
        </section>
      </div>
    )}</Loadable>
  );
}
