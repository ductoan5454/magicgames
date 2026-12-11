import Link from 'next/link';
import type { ReactNode } from 'react';

export function Section({ title, href, linkLabel, children, id }: { title: string; href?: string; linkLabel?: string; children: ReactNode; id?: string }) {
  const hid = id ?? title.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  return (
    <section aria-labelledby={hid} className="mb-10">
      <div className="mb-3 flex items-end justify-between gap-4">
        <h2 id={hid} className="text-lg font-bold sm:text-xl">{title}</h2>
        {href && <Link href={href} className="text-sm font-medium text-accent hover:underline">{linkLabel}</Link>}
      </div>
      {children}
    </section>
  );
}
