'use client';
import { useApp } from '@/components/providers';
import { Loadable, Table, fmtDate, td, useAdminData } from '@/components/admin/ui';

interface Log { id: string; actorId: string | null; action: string; resource: string; resourceId: string | null; oldValue: unknown; newValue: unknown; createdAt: string }

export default function AdminAudit() {
  const { t, locale } = useApp();
  const state = useAdminData<Log[]>('/v1/admin/audit-logs');
  return (
    <Loadable state={state}>{(rows) => (
      <Table caption={t('admin.audit')} head={[t('admin.when'), t('admin.actor'), t('admin.action'), t('admin.resource'), t('admin.change')]}>
        {rows.map((l) => (
          <tr key={l.id}>
            <td className={`${td} whitespace-nowrap`}>{fmtDate(l.createdAt, locale)}</td>
            <td className={`${td} font-mono text-xs`}>{l.actorId?.slice(0, 8) ?? 'system'}</td>
            <td className={td}>{l.action}</td>
            <td className={`${td} font-mono text-xs`}>{l.resource}:{l.resourceId?.slice(0, 12) ?? '—'}</td>
            <td className={`${td} max-w-md break-words font-mono text-xs`}>{JSON.stringify(l.oldValue)} → {JSON.stringify(l.newValue)}</td>
          </tr>
        ))}
      </Table>
    )}</Loadable>
  );
}
