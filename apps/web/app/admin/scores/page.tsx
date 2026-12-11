'use client';
import { useState } from 'react';
import { api } from '@/lib/client-api';
import { useApp } from '@/components/providers';
import { Loadable, Notice, Table, fmtDate, td, useAdminData } from '@/components/admin/ui';

interface ScoreRow { id: string; score: number; createdAt: string; game: { slug: string; title: string }; user: { id: string; displayName: string } }

export default function AdminScores() {
  const { t, locale, user } = useApp();
  const [slug, setSlug] = useState('');
  const [filter, setFilter] = useState('');
  const state = useAdminData<ScoreRow[]>(`/v1/admin/scores${filter ? `?game=${encodeURIComponent(filter)}` : ''}`);
  const [msg, setMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const canWrite = !!user?.permissions.includes('reports:write');
  return (
    <div className="space-y-4">
      <p className="text-sm text-muted">{t('admin.scoresNote')}</p>
      <form className="flex items-end gap-2" onSubmit={(e) => { e.preventDefault(); setFilter(slug.trim().toLowerCase()); }}>
        <label className="text-sm">{t('admin.filterGame')}<input className="input mt-1 w-56" value={slug} onChange={(e) => setSlug(e.target.value)} pattern="[a-z0-9-]*" /></label>
        <button type="submit" className="btn-ghost border border-line">{t('admin.search')}</button>
      </form>
      <Notice msg={msg} />
      <Loadable state={state}>{(rows) => (
        <Table caption={t('admin.scores')} head={[t('admin.created'), t('admin.game'), t('admin.player'), t('admin.score'), ...(canWrite ? [t('admin.actions')] : [])]}>
          {rows.map((r) => (
            <tr key={r.id}>
              <td className={`${td} whitespace-nowrap`}>{fmtDate(r.createdAt, locale)}</td>
              <td className={td}>{r.game.title}</td>
              <td className={td}>{r.user.displayName}</td>
              <td className={`${td} tabular-nums`}>{r.score.toLocaleString()}</td>
              {canWrite && (
                <td className={td}>
                  <button type="button" className="btn-ghost h-7 border border-red-500/50 px-2 text-xs text-red-600 dark:text-red-400"
                    aria-label={`${t('admin.remove')}: ${r.user.displayName} ${r.score}`}
                    onClick={async () => {
                      if (!window.confirm(t('admin.confirmRemove'))) return;
                      try { await api(`/v1/admin/scores/${r.id}`, { method: 'DELETE' }); setMsg({ kind: 'ok', text: t('admin.saved') }); await state.reload(); }
                      catch (err) { setMsg({ kind: 'err', text: (err as Error).message }); }
                    }}>{t('admin.remove')}</button>
                </td>
              )}
            </tr>
          ))}
        </Table>
      )}</Loadable>
    </div>
  );
}
