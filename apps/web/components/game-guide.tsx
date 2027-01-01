import { Fragment } from 'react';
import Link from '@/components/local-link';
import type { Locale } from '@/lib/i18n';
import { gameAnchor, type GameGuide as Guide } from '@/lib/game-guides';

/** Long-form guide below the rules on a game page, with links to related games. */
export function GameGuide({ guide, locale, moreLabel }: { guide: Guide; locale: Locale; moreLabel: string }) {
  return (
    <section data-testid="game-guide" className="prose-mg">
      {guide.sections.map((s) => (
        <Fragment key={s.h}>
          <h2>{s.h}</h2>
          {s.p?.map((x) => <p key={x}>{x}</p>)}
          {s.steps && <ol>{s.steps.map((x) => <li key={x}>{x}</li>)}</ol>}
          {s.list && <ul>{s.list.map((x) => <li key={x}>{x}</li>)}</ul>}
          {s.table && (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead><tr>{s.table.head.map((x) => <th key={x} scope="col" className="border border-line bg-surface-2 px-3 py-2 font-semibold">{x}</th>)}</tr></thead>
                <tbody>{s.table.rows.map((r) => <tr key={r[0]}>{r.map((x, i) => <td key={i} className="border border-line px-3 py-2 align-top">{x}</td>)}</tr>)}</tbody>
              </table>
            </div>
          )}
        </Fragment>
      ))}
      <h2>{moreLabel}</h2>
      <ul>{guide.related.map((slug) => <li key={slug}><Link href={`/game/${slug}`} className="text-accent hover:underline">{gameAnchor(locale, slug) ?? slug}</Link></li>)}</ul>
    </section>
  );
}
