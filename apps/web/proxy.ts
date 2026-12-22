import { NextResponse, type NextRequest } from 'next/server';
import { isPathLocale, LOCALE_COOKIE, localePath, negotiateLocale, PATH_LOCALE_HEADER, splitLocalePath } from './lib/i18n';
import { wwwRedirect } from './lib/seo';

/** Crawlers and audit tools always get the URL they asked for (no language redirects). */
const BOT_UA = /bot|crawl|spider|slurp|facebookexternalhit|embedly|preview|lighthouse|pagespeed|headless/i;
const NO_PREFIX = /^\/(admin)(\/|$)/;

/** Per-request nonce-based Content Security Policy (docs: app/guides/content-security-policy). */
export function proxy(request: NextRequest) {
  const apex = wwwRedirect(process.env.SITE_URL, request.headers.get('host'), request.nextUrl.pathname + request.nextUrl.search);
  if (apex) return NextResponse.redirect(apex, 308);
  const { pathname, search } = request.nextUrl;
  const { locale: urlLocale, path } = splitLocalePath(pathname);
  if (urlLocale && NO_PREFIX.test(path)) return NextResponse.redirect(new URL(path + search, request.url), 308);
  // Client-side navigations and prefetches (RSC requests) are never redirected: the router follows the page's own links.
  const isRsc = request.headers.has('rsc') || request.headers.has('next-router-prefetch') || request.nextUrl.searchParams.has('_rsc');
  if (!urlLocale && !isRsc && !NO_PREFIX.test(pathname) && !/\.[a-z0-9]+$/i.test(pathname) && !BOT_UA.test(request.headers.get('user-agent') ?? '')) {
    // People who chose Vietnamese (cookie), or whose browser prefers it on a first visit, go to the /vi/ URL.
    const cookie = request.cookies.get(LOCALE_COOKIE)?.value;
    const wanted = cookie ?? negotiateLocale(request.headers.get('accept-language'));
    if (isPathLocale(wanted)) {
      const res = NextResponse.redirect(new URL(localePath(wanted, pathname) + search, request.url), 307);
      res.headers.set('Vary', 'Cookie, Accept-Language');
      return res;
    }
  }
  return withCsp(request, urlLocale ?? (NO_PREFIX.test(pathname) ? null : 'en'), urlLocale ? path + search : null);
}

function withCsp(request: NextRequest, pathLocale: string | null, rewriteTo: string | null) {
  const nonce = Buffer.from(crypto.randomUUID()).toString('base64');
  const isDev = process.env.NODE_ENV === 'development';
  const gameOrigin = safeOrigin(process.env.GAME_HOST_URL ?? 'http://localhost:4100');
  const csp = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${isDev ? " 'unsafe-eval'" : ''}`,
    "style-src 'self' 'unsafe-inline'",
    `img-src 'self' data: blob: ${gameOrigin}`,
    "font-src 'self'",
    "connect-src 'self'",
    `frame-src ${gameOrigin}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    ...(process.env.COOKIE_SECURE === 'true' ? ['upgrade-insecure-requests'] : []),
  ].join('; ');
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set('x-nonce', nonce);
  requestHeaders.set('Content-Security-Policy', csp);
  requestHeaders.delete(PATH_LOCALE_HEADER);
  if (pathLocale) requestHeaders.set(PATH_LOCALE_HEADER, pathLocale);
  const response = rewriteTo
    ? NextResponse.rewrite(new URL(rewriteTo, request.url), { request: { headers: requestHeaders } })
    : NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set('Content-Security-Policy', csp);
  return response;
}

function safeOrigin(u: string): string { try { return new URL(u).origin; } catch { return "'none'"; } }

export const config = {
  // Prefetches must pass through too: /vi/... only exists as a rewrite, so skipping them here made every
  // Vietnamese prefetch a 404 and client-side navigation fell back to full page loads.
  matcher: ['/((?!api|_next/static|_next/image|favicon.ico|icon.svg|og/).*)'],
};
