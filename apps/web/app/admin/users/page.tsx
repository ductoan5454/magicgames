'use client';
import { useState } from 'react';
import { useApp } from '@/components/providers';
import { Loadable, Table, fmtDate, td, useAdminData } from '@/components/admin/ui';

interface UserRow { id: string; email: string; displayName: string; createdAt: string; lastLoginAt: string | null; roles: string[]; locked: boolean }

export default function AdminUsers() {
  const { t, locale } = useApp();
  const [q, setQ] = useState('');
  const [query, setQuery] = useState('');
  const state = useAdminData<UserRow[]>(`/v1/admin/users${query ? `?q=${encodeURIComponent(query)}` : ''}`);
  return (
    <div className="space-y-4">
      <form className="flex items-end gap-2" onSubmit={(e) => { e.preventDefault(); setQuery(q.trim()); }}>
        <label className="text-sm">{t('admin.search')}<input className="input mt-1 w-64" value={q} onChange={(e) => setQ(e.target.value)} /></label>
        <button type="submit" className="btn-ghost border border-line">{t('admin.search')}</button>
      </form>
      <Loadable state={state}>{(rows) => (
        <Table caption={t('admin.users')} head={[t('auth.displayName'), t('admin.email'), t('admin.roles'), t('admin.created'), t('admin.lastLogin')]}>
          {rows.map((u) => (
            <tr key={u.id}>
              <td className={td}>{u.displayName}{u.locked && <span className="ml-2 rounded-full bg-red-500/15 px-2 py-0.5 text-xs text-red-700 dark:text-red-300">{t('admin.locked')}</span>}</td>
              <td className={td}>{u.email}</td>
              <td className={td}>{u.roles.join(', ') || 'PLAYER'}</td>
              <td className={`${td} whitespace-nowrap`}>{fmtDate(u.createdAt, locale)}</td>
              <td className={`${td} whitespace-nowrap`}>{fmtDate(u.lastLoginAt, locale, t('admin.never'))}</td>
            </tr>
          ))}
        </Table>
      )}</Loadable>
    </div>
  );
}
