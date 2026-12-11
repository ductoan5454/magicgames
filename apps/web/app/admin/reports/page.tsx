'use client';
import Link from 'next/link';
import { useState } from 'react';
import { api } from '@/lib/client-api';
import { useApp } from '@/components/providers';
import { Loadable, Notice, Table, fmtDate, td, useAdminData } from '@/components/admin/ui';

const STATUSES = ['OPEN', 'TRIAGED', 'RESOLVED', 'REJECTED'];
interface Report { id: string; reason: string; details: string | null; status: string; createdAt: string; game: { id: string; slug: string; title: string } }

export default function AdminReports() {
  const { t, locale, user } = useApp();
  const [status, setStatus] = useState('OPEN');
  const state = useAdminData<Report[]>(`/v1/admin/reports${status ? `?status=${status}` : ''}`);
  const [msg, setMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const canWrite = !!user?.permissions.includes('reports:write');
  return (
    <div className="space-y-4">
      <label className="text-sm">{t('admin.status')}
        <select className="input ml-2 inline-block w-44" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">{t('admin.all')}</option>
          {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
      </label>
      <Notice msg={msg} />
      <Loadable state={state}>{(rows) => (
        <Table caption={t('admin.reports')} head={[t('admin.created'), t('admin.game'), t('report.reason'), t('admin.details'), t('admin.status')]}>
          {rows.map((r) => (
            <tr key={r.id}>
              <td className={`${td} whitespace-nowrap`}>{fmtDate(r.createdAt, locale)}</td>
              <td className={td}><Link href={`/game/${r.game.slug}`} className="text-accent hover:underline">{r.game.title}</Link></td>
              <td className={td}>{r.reason}</td>
              <td className={`${td} max-w-sm break-words`}>{r.details ?? '—'}</td>
              <td className={td}>
                {canWrite ? (
                  <select className="input h-8 w-32 py-0 text-xs" aria-label={`${t('admin.status')}: ${r.game.title}`} value={r.status}
                    onChange={async (e) => {
                      try { await api(`/v1/admin/reports/${r.id}`, { method: 'PATCH', body: { status: e.target.value } }); setMsg({ kind: 'ok', text: t('admin.saved') }); await state.reload(); }
                      catch (err) { setMsg({ kind: 'err', text: (err as Error).message }); }
                    }}>
                    {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                ) : r.status}
              </td>
            </tr>
          ))}
        </Table>
      )}</Loadable>
    </div>
  );
}
