import Link from '@/components/local-link';
import type { ReactNode } from 'react';

export function Section({ title, href, linkLabel, children, id }: { title: string; href?: string; linkLabel?: string; children: ReactNode; id?: string }) {
  const hid = id ?? title.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  return (
    <section aria-labelledby={hid} className="mb-10">
      <div className="mb-4 flex items-center justify-between gap-4">
        <h2 id={hid} className="flex items-center gap-2.5 text-xl font-extrabold sm:text-2xl">
          <span className="h-2.5 w-2.5 shrink-0 rotate-45 rounded-[3px] bg-gradient-to-br from-primary to-secondary shadow-[0_0_14px_rgb(124_58_237/0.9)]" aria-hidden />
          {title}
        </h2>
        {href && <Link href={href} className="btn-outline h-8 shrink-0 px-3.5 text-xs">{linkLabel}</Link>}
      </div>
      {children}
    </section>
  );
}
