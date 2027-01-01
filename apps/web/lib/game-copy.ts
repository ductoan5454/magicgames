import type { Locale } from './i18n';
import vi from '../content/game-copy.vi.json';

export interface GameCopy {
  /** Search title, written around the words people type ("cờ caro online"), at most 60 characters. */
  title: string;
  /** Search snippet, 100 to 160 characters. */
  description: string;
  /** Questions shown on the game page. Answers must match how the game really works. */
  faq: Array<{ q: string; a: string }>;
}

/** Search texts per language, by game slug. Games without an entry use their own title and short description. */
const COPY: Partial<Record<Locale, Record<string, GameCopy>>> = { vi };

export function gameCopy(locale: Locale, slug: string): GameCopy | null {
  const table = COPY[locale];
  return table && Object.hasOwn(table, slug) ? table[slug]! : null;
}

/** schema.org FAQPage for questions that are visible on the page. */
export function faqLd(faq: GameCopy['faq']) {
  return {
    '@context': 'https://schema.org', '@type': 'FAQPage',
    mainEntity: faq.map(({ q, a }) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })),
  };
}

/** Title without its descriptive part ("Aqua Pipes – Xoay ống dẫn nước" gives "Aqua Pipes"), for headings. */
export function shortGameTitle(title: string): string { return title.split(' – ')[0]!; }
