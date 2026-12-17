'use client';
import { useRouter } from 'next/navigation';
import { useEffect, useId, useRef, useState } from 'react';
import { IconSearch } from './icons';
import { useApp } from './providers';
import { localePath } from '@/lib/i18n';

interface Suggestion { slug: string; title: string }

/** Instant search with debounced autocomplete (ARIA combobox pattern). */
export function SearchBox({ initial = '' }: { initial?: string }) {
  const { t, locale } = useApp();
  const router = useRouter();
  const [q, setQ] = useState(initial);
  const [items, setItems] = useState<Suggestion[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const listId = useId();
  const abort = useRef<AbortController | null>(null);

  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) { setItems([]); return; }
    const h = setTimeout(async () => {
      abort.current?.abort();
      const ac = new AbortController(); abort.current = ac;
      try {
        const r = await fetch(`/api/v1/search/suggest?q=${encodeURIComponent(term)}`, { signal: ac.signal });
        if (r.ok) { setItems(await r.json()); setOpen(true); setActive(-1); }
      } catch { /* aborted */ }
    }, 150);
    return () => clearTimeout(h);
  }, [q]);

  const submit = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (active >= 0 && items[active]) { router.push(localePath(locale, `/game/${items[active].slug}`)); setOpen(false); return; }
    const term = q.trim();
    if (term) { router.push(localePath(locale, `/search?q=${encodeURIComponent(term)}`)); setOpen(false); }
  };

  return (
    <form role="search" onSubmit={submit} className="relative w-full max-w-xl">
      <label htmlFor={`${listId}-input`} className="sr-only">{t('search.label')}</label>
      <IconSearch className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" size={18} />
      <input
        id={`${listId}-input`} type="search" value={q} autoComplete="off" placeholder={t('search.placeholder')}
        role="combobox" aria-expanded={open && items.length > 0} aria-controls={listId} aria-autocomplete="list"
        aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
        className="h-10 w-full rounded-full border border-line bg-surface pl-10 pr-4 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/30"
        onChange={(e) => setQ(e.target.value)} onFocus={() => items.length && setOpen(true)} onBlur={() => setTimeout(() => setOpen(false), 120)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => Math.min(items.length - 1, a + 1)); setOpen(true); }
          if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(-1, a - 1)); }
          if (e.key === 'Escape') setOpen(false);
        }}
        data-testid="search-input"
      />
      {open && items.length > 0 && (
        <ul id={listId} role="listbox" className="menu left-0 right-0 top-12 max-h-80 overflow-auto">
          {items.map((s, i) => (
            <li key={s.slug} id={`${listId}-${i}`} role="option" aria-selected={i === active}
              className={`menu-item cursor-pointer ${i === active ? 'bg-primary/15' : ''}`}
              onMouseDown={(e) => { e.preventDefault(); router.push(localePath(locale, `/game/${s.slug}`)); setOpen(false); }}>
              <IconSearch size={14} /> {s.title}
            </li>
          ))}
        </ul>
      )}
    </form>
  );
}
