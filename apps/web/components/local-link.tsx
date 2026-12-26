'use client';
import NextLink from 'next/link';
import type { ComponentProps } from 'react';
import { localePath } from '@/lib/i18n';
import { useApp } from './providers';

/** Drop-in for next/link that keeps visitors inside their language's URLs (`/vi/…`). */
export default function Link({ href, ...rest }: ComponentProps<typeof NextLink>) {
  const { locale } = useApp();
  return <NextLink href={typeof href === 'string' ? localePath(locale, href) : href} {...rest} />;
}
