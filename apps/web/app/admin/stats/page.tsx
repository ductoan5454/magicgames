'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useApp } from '@/components/providers';
import { DayChart } from '@/components/admin/day-chart';
import { Loadable, Table, td, useAdminData } from '@/components/admin/ui';

interface Online { online: number; signedIn: number; playing: number; twoPlayer: number; games: Array<{ slug: string; title: string; twoPlayer: boolean; people: number }> }
interface Insights {
  days: number; accounts: number; newAccounts: number; plays: number; devices: number; activeAccounts: number; peakOnline: number; peakPlaying: number;
  twoPlayer: { plays: number; devices: number; peakPlaying: number };
  daily: Array<{ day: string; newAccounts: number; plays: number; devices: number; peakPlaying: number }>;
  games: Array<{ slug: string; title: string; twoPlayer: boolean; plays: number; devices: number; peak: number | null }>;
}
const RANGES = [7, 30, 90] as const;
const REFRESH_MS = 30_000;

export default function AdminStats() {
  const { t, locale } = useApp();
  const [days, setDays] = useState<number>(30);
  const [onlyTwo, setOnlyTwo] = useState(false);
  const [tz] = useState(() => Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC');
  const online = useAdminData<Online>('/v1/admin/online');
  const stats = useAdminData<Insights>(`/v1/admin/insights?days=${days}&tz=${encodeURIComponent(tz)}`);
  const reloadOnline = online.reload;
  useEffect(() => {
    const timer = setInterval(() => { if (document.visibilityState === 'visible') void reloadOnline(); }, REFRESH_MS);
    return () => clearInterval(timer);
  }, [reloadOnline]);
  const num = (n: number) => n.toLocaleString(locale);
  const tile = (label: string, value: number, note?: string) => (
    <div key={label} className="rounded-2xl border border-line bg-surface p-4">
      <div className="text-sm text-muted">{label}</div>
      <div className="mt-1 text-3xl font-semibold">{num(value)}</div>
      {note && <div className="mt-1 text-xs text-muted">{note}</div>}
    </div>
  );
  return (
    <div className="space-y-6" data-testid="admin-stats">
      <section className="space-y-3" aria-labelledby="stats-now">
        <h2 id="stats-now" className="font-bold">{t('admin.st.now')}</h2>
        <Loadable state={online}>{(o) => (
          <>
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4" data-testid="stats-now">
              {tile(t('admin.st.online'), o.online)}
              {tile(t('admin.st.signedIn'), o.signedIn)}
              {tile(t('admin.st.playing'), o.playing)}
              {tile(t('admin.st.playingTwo'), o.twoPlayer)}
            </div>
            {o.games.length > 0 && (
              <ul className="flex flex-wrap gap-2 text-sm">
                {o.games.map((g) => <li key={g.slug} className="rounded-full border border-line bg-surface px-3 py-1">{g.title} <strong className="tabular-nums">{num(g.people)}</strong></li>)}
              </ul>
            )}
            <p className="text-xs text-muted">{t('admin.st.nowNote')}</p>
          </>
        )}</Loadable>
      </section>

      <section className="space-y-3" aria-labelledby="stats-range">
        <div className="flex flex-wrap items-center gap-3">
          <h2 id="stats-range" className="font-bold">{t('admin.st.range')}</h2>
          <div role="group" aria-labelledby="stats-range" className="flex gap-1">
            {RANGES.map((d) => (
              <button key={d} type="button" aria-pressed={days === d} onClick={() => setDays(d)}
                className={`rounded-lg px-3 py-1.5 text-sm font-medium ${days === d ? 'bg-primary text-white' : 'border border-line hover:bg-surface-2'}`}>{t('admin.st.days', { n: d })}</button>
            ))}
          </div>
        </div>
        <Loadable state={stats}>{(s) => (
          <div className={`space-y-4 transition-opacity ${s.days === days ? '' : 'opacity-60'}`}>
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              {tile(t('admin.st.accounts'), s.accounts, t('admin.st.accountsNew', { n: num(s.newAccounts) }))}
              {tile(t('admin.st.plays'), s.plays)}
              {tile(t('admin.st.devices'), s.devices, t('admin.st.devicesAcc', { n: num(s.activeAccounts) }))}
              {tile(t('admin.st.peak'), s.peakPlaying, t('admin.st.peakSite', { n: num(s.peakOnline) }))}
            </div>
            <div className="rounded-2xl border border-line bg-surface p-4" data-testid="stats-two">
              <h3 className="font-bold">{t('admin.st.two')}</h3>
              <dl className="mt-2 flex flex-wrap gap-x-8 gap-y-2">
                {([['admin.st.plays', s.twoPlayer.plays], ['admin.st.devices', s.twoPlayer.devices], ['admin.st.peak', s.twoPlayer.peakPlaying]] as const).map(([k, v]) => (
                  <div key={k}><dt className="text-xs text-muted">{t(k)}</dt><dd className="text-xl font-semibold">{num(v)}</dd></div>
                ))}
              </dl>
              <p className="mt-2 text-xs text-muted">{t('admin.st.twoNote')}</p>
            </div>
            <div className="grid gap-3 lg:grid-cols-3">
              <DayChart title={t('admin.st.plays')} hint={t('admin.st.perDay')} locale={locale} points={s.daily.map((d) => ({ day: d.day, value: d.plays }))} />
              <DayChart title={t('admin.st.newAccounts')} hint={t('admin.st.perDay')} locale={locale} points={s.daily.map((d) => ({ day: d.day, value: d.newAccounts }))} />
              <DayChart title={t('admin.st.peak')} hint={t('admin.st.perDay')} locale={locale} points={s.daily.map((d) => ({ day: d.day, value: d.peakPlaying }))} />
            </div>
            <details className="rounded-2xl border border-line bg-surface p-4">
              <summary className="cursor-pointer text-sm font-medium">{t('admin.st.dayTable')}</summary>
              <div className="mt-3">
                <Table caption={t('admin.st.dayTable')} head={[t('admin.st.day'), t('admin.st.plays'), t('admin.st.devices'), t('admin.st.newAccounts'), t('admin.st.peak')]}>
                  {[...s.daily].reverse().map((d) => (
                    <tr key={d.day}>
                      <td className={`${td} whitespace-nowrap`}>{new Date(`${d.day}T00:00:00Z`).toLocaleDateString(locale === 'vi' ? 'vi-VN' : 'en-US', { dateStyle: 'medium', timeZone: 'UTC' })}</td>
                      {[d.plays, d.devices, d.newAccounts, d.peakPlaying].map((v, i) => <td key={i} className={`${td} tabular-nums`}>{num(v)}</td>)}
                    </tr>
                  ))}
                </Table>
              </div>
            </details>
            <div className="flex flex-wrap items-center gap-4">
              <h3 className="font-bold">{t('admin.st.byGame')}</h3>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={onlyTwo} onChange={(e) => setOnlyTwo(e.target.checked)} /> {t('admin.st.onlyTwo')}</label>
            </div>
            <GamesTable games={onlyTwo ? s.games.filter((g) => g.twoPlayer) : s.games} />
            <p className="text-xs text-muted">{t('admin.st.note')}</p>
          </div>
        )}</Loadable>
      </section>
    </div>
  );
}

function GamesTable({ games }: { games: Insights['games'] }) {
  const { t, locale } = useApp();
  const num = (n: number) => n.toLocaleString(locale);
  if (!games.length) return <p className="rounded-2xl border border-dashed border-line p-6 text-center text-muted">{t('admin.empty')}</p>;
  return (
    <Table caption={t('admin.st.byGame')} head={[t('admin.game'), t('admin.st.plays'), t('admin.st.devices'), t('admin.st.peak')]}>
      {games.map((g) => (
        <tr key={g.slug} data-testid={`stats-game-${g.slug}`}>
          <td className={td}><Link href={`/game/${g.slug}`} className="hover:underline">{g.title}</Link>{g.twoPlayer && <span className="ml-2 whitespace-nowrap rounded-md border border-line px-1.5 py-0.5 text-xs text-muted">{t('admin.st.twoBadge')}</span>}</td>
          <td className={`${td} tabular-nums`}>{num(g.plays)}</td>
          <td className={`${td} tabular-nums`}>{num(g.devices)}</td>
          <td className={`${td} tabular-nums`}>{g.peak === null ? '—' : num(g.peak)}</td>
        </tr>
      ))}
    </Table>
  );
}
