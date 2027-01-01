import { AsyncLocalStorage } from 'node:async_hooks';
import { Injectable, type NestMiddleware } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';

/** Locales that may carry translated game content. English is the base language stored on the game itself. */
export const CONTENT_LOCALES = ['vi'] as const;
export type ContentLocale = (typeof CONTENT_LOCALES)[number];

const store = new AsyncLocalStorage<{ locale: ContentLocale | null }>();

export function parseContentLocale(v: unknown): ContentLocale | null {
  return typeof v === 'string' && (CONTENT_LOCALES as readonly string[]).includes(v) ? (v as ContentLocale) : null;
}

/** Content locale of the current request (`?locale=vi` or `X-MG-Locale: vi`), or null for English. */
export function requestLocale(): ContentLocale | null { return store.getStore()?.locale ?? null; }

/** Runs `fn` with a given content locale (tests and scripts). */
export function withLocale<T>(locale: ContentLocale | null, fn: () => T): T { return store.run({ locale }, fn); }

@Injectable()
export class LocaleMiddleware implements NestMiddleware {
  use(req: Request, _res: Response, next: NextFunction) {
    const q = (req.query as Record<string, unknown> | undefined)?.locale;
    const locale = parseContentLocale(q) ?? parseContentLocale(req.headers['x-mg-locale']);
    store.run({ locale }, next);
  }
}

interface TranslationRow { locale: string }
/** The translation for the current request's locale, if one exists. */
export function pickTranslation<T extends TranslationRow>(rows: T[] | undefined, locale = requestLocale()): T | undefined {
  return locale ? rows?.find((r) => r.locale === locale) : undefined;
}
