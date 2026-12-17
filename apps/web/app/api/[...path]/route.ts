import { revalidateTag } from 'next/cache';
import type { NextRequest } from 'next/server';
import { serverEnv } from '@/lib/env';
import { isPathLocale, LOCALE_COOKIE } from '@/lib/i18n';

/**
 * Same-origin proxy to the API so the session cookie is first-party and the browser never talks to the
 * API origin directly. Only /v1/* is forwarded; hop-by-hop and unexpected headers are dropped.
 */
const FORWARD_REQ = ['content-type', 'cookie', 'x-mg-csrf', 'origin', 'accept', 'user-agent', 'x-request-id'];
// location: the OAuth start and callback answer with redirects (to the provider, then back to /login).
const FORWARD_RES = ['content-type', 'set-cookie', 'x-request-id', 'retry-after', 'cache-control', 'location'];
const MAX_BODY = 64 * 1024;

async function handler(req: NextRequest, ctx: { params: Promise<{ path: string[] }> }) {
  const { path } = await ctx.params;
  if (path[0] !== 'v1' || path.some((p) => p === '..' || p.includes('\\'))) return Response.json({ error: 'not_found' }, { status: 404 });
  const url = new URL(`${serverEnv().apiInternalUrl}/${path.map(encodeURIComponent).join('/')}`);
  url.search = req.nextUrl.search;
  const headers = new Headers();
  for (const h of FORWARD_REQ) { const v = req.headers.get(h); if (v) headers.set(h, v); }
  // Browser-side lists (search, favorites, recent) use the visitor's content language.
  const locale = req.cookies.get(LOCALE_COOKIE)?.value;
  if (isPathLocale(locale)) headers.set('x-mg-locale', locale);
  // The reverse proxy (nginx) appends the real client IP as the LAST X-Forwarded-For entry; earlier entries
  // are client-controlled. Forward only that one so the API (TRUST_PROXY=true, 1 hop) rate-limits per client.
  const last = req.headers.get('x-forwarded-for')?.split(',').pop()?.trim();
  if (last && /^[0-9a-fA-F:.]{2,45}$/.test(last)) headers.set('x-forwarded-for', last);
  // Game ZIP uploads (Import Center) are the only large bodies; the API re-checks size, session and permission.
  const isUpload = req.method === 'POST' && path.join('/') === 'v1/admin/imports/upload';
  const limit = isUpload ? serverEnv().importMaxZipBytes : MAX_BODY;
  let body: ArrayBuffer | undefined;
  if (!['GET', 'HEAD'].includes(req.method)) {
    if (Number(req.headers.get('content-length') ?? 0) > limit) return Response.json({ error: 'payload_too_large' }, { status: 413 });
    body = await req.arrayBuffer();
    if (body.byteLength > limit) return Response.json({ error: 'payload_too_large' }, { status: 413 });
  }
  let upstream: Response;
  try {
    upstream = await fetch(url, { method: req.method, headers, body, redirect: 'manual', cache: 'no-store', signal: AbortSignal.timeout(isUpload ? 120_000 : 15_000) });
  } catch {
    return Response.json({ error: 'upstream_unavailable' }, { status: 502 });
  }
  const out = new Headers();
  for (const h of FORWARD_RES) {
    if (h === 'set-cookie') upstream.headers.getSetCookie().forEach((c) => out.append('set-cookie', c));
    else { const v = upstream.headers.get(h); if (v) out.set(h, v); }
  }
  if (!out.has('cache-control')) out.set('cache-control', 'no-store');
  // A successful admin change (unpublish, takedown, version rollback...) must not linger in cached pages.
  // Expires this instance's data cache; multi-instance deployments need a shared cache handler (SCALING-PLAN).
  if (path[1] === 'admin' && req.method !== 'GET' && upstream.ok) revalidateTag('catalog', { expire: 0 });
  return new Response(upstream.body, { status: upstream.status, headers: out });
}

export { handler as GET, handler as POST, handler as PUT, handler as PATCH, handler as DELETE };
