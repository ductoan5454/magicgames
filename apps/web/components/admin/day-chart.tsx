'use client';
import { useState } from 'react';

const H = 132, TOP = 18;

/** Smallest "clean" axis maximum (1, 2, 4, 6 × 10ⁿ) that holds the value; its half is a whole number too. */
export function niceMax(v: number): number {
  if (v <= 2) return 2;
  const p = 10 ** Math.floor(Math.log10(v));
  return [1, 2, 4, 6, 10].map((m) => m * p).find((m) => m >= v)!;
}

/** One measure per day as columns. The full numbers are also in the table under the charts. */
export function DayChart({ title, hint, points, locale }: { title: string; hint?: string; points: Array<{ day: string; value: number }>; locale: string }) {
  const [active, setActive] = useState<number | null>(null);
  const max = niceMax(Math.max(...points.map((p) => p.value)));
  const fmt = (day: string) => new Date(`${day}T00:00:00Z`).toLocaleDateString(locale === 'vi' ? 'vi-VN' : 'en-US', { day: 'numeric', month: 'numeric', timeZone: 'UTC' });
  const shown = active === null ? null : points[active];
  return (
    <figure className="min-w-0 rounded-2xl border border-line bg-surface p-4">
      <figcaption>
        <span className="font-bold">{title}</span>
        {hint && <span className="block text-xs text-muted">{hint}</span>}
      </figcaption>
      <div className="relative mt-3 flex gap-2">
        <div className="relative w-8 shrink-0 text-right text-xs tabular-nums text-muted" style={{ height: H }} aria-hidden="true">
          <span className="absolute right-0 -translate-y-1/2" style={{ top: TOP }}>{max.toLocaleString(locale)}</span>
          <span className="absolute right-0 -translate-y-1/2" style={{ top: (H + TOP) / 2 }}>{(max / 2).toLocaleString(locale)}</span>
          <span className="absolute bottom-0 right-0 translate-y-1/2">0</span>
        </div>
        <div className="relative min-w-0 flex-1 border-b border-line" style={{ height: H }} onMouseLeave={() => setActive(null)}>
          <div className="absolute inset-x-0 border-t border-line" style={{ top: TOP }} />
          <div className="absolute inset-x-0 border-t border-line" style={{ top: (H + TOP) / 2 }} />
          <div className="absolute inset-0 flex" role="img" aria-label={`${title}: ${points.map((p) => `${fmt(p.day)} ${p.value}`).join(', ')}`}>
            {points.map((p, i) => (
              <div key={p.day} className="flex h-full min-w-0 flex-1 items-end justify-center px-px" onMouseEnter={() => setActive(i)} onClick={() => setActive(i)}>
                {p.value > 0 && (
                  <div className={`w-full max-w-6 rounded-t bg-primary dark:bg-[#8B5CF6] ${active === i ? 'brightness-125' : ''}`}
                    style={{ height: Math.max(3, (p.value / max) * (H - TOP)) }} />
                )}
              </div>
            ))}
          </div>
          {shown && active !== null && (
            <div className="pointer-events-none absolute -top-2 z-10 whitespace-nowrap rounded-lg border border-line bg-surface-2 px-2 py-1 text-xs shadow-lg"
              style={active < points.length / 2 ? { left: `${(active / points.length) * 100}%` } : { right: `${((points.length - 1 - active) / points.length) * 100}%` }}>
              <strong className="text-sm">{shown.value.toLocaleString(locale)}</strong> <span className="text-muted">{fmt(shown.day)}</span>
            </div>
          )}
        </div>
      </div>
      <div className="mt-2 flex justify-between pl-10 text-xs text-muted" aria-hidden="true">
        <span>{fmt(points[0]!.day)}</span><span>{fmt(points[points.length - 1]!.day)}</span>
      </div>
    </figure>
  );
}
