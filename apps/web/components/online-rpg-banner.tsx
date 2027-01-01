import { IconPlay } from '@/components/icons';
import type { MessageKey } from '@/lib/i18n';

/** Leads from the home page to the online RPG, which runs on its own address (docs/ONLINE-RPG.md). The art is always dark, so the text is too. */
export function OnlineRpgBanner({ url, t }: { url: string; t: (key: MessageKey) => string }) {
  return (
    <section aria-labelledby="tro-bac" className="mb-8">
      <a href={url} rel="nofollow" className="group relative block overflow-hidden rounded-3xl border border-line bg-[#14121D] text-white sm:min-h-80">
        <span className="block overflow-hidden sm:absolute sm:inset-y-0 sm:right-0 sm:w-[62%]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/promo/tro-bac.webp" alt={t('rpg.alt')} width={1200} height={800} className="aspect-[16/10] w-full object-cover object-top transition duration-500 group-hover:scale-[1.03] sm:aspect-auto sm:h-full" />
          <span aria-hidden className="absolute inset-y-0 left-0 hidden w-2/5 bg-gradient-to-r from-[#14121D] to-transparent sm:block" />
        </span>
        <span className="relative block p-5 sm:max-w-[46%] sm:p-8">
          <span className="inline-block rounded-full border border-[#FFB45A]/60 bg-[#3A2114]/80 px-3 py-1 text-xs font-bold text-[#FFCF94]">{t('rpg.badge')}</span>
          <h2 id="tro-bac" className="mt-3 text-3xl font-black leading-tight sm:text-4xl">Tro Bạc</h2>
          <span className="mt-2 block text-sm text-white/85 sm:text-base">{t('rpg.about')}</span>
          <span className="btn-primary mt-5 h-12 px-6 text-base"><IconPlay size={20} /> {t('rpg.enter')}</span>
          <span className="mt-3 block text-xs text-white/70">{t('rpg.invite')}</span>
        </span>
      </a>
    </section>
  );
}
