'use client';
import { useCallback, useState, type ReactNode } from 'react';
import { Header } from './header';
import { MobileNav, Sidebar } from './sidebar';

export function Shell({ categories, children, footer }: { categories: Array<{ slug: string; name: string }>; children: ReactNode; footer: ReactNode }) {
  const [menu, setMenu] = useState(false);
  const close = useCallback(() => setMenu(false), []);
  return (
    <>
      <Header onMenu={() => setMenu(true)} />
      <MobileNav open={menu} onClose={close} />
      <div className="flex">
        <Sidebar categories={categories} />
        <div className="min-w-0 flex-1">
          <main id="main" className="mx-auto max-w-[1400px] px-3 py-5 sm:px-5">{children}</main>
          {footer}
        </div>
      </div>
    </>
  );
}
