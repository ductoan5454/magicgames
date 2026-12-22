import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { ImageResponse } from 'next/og';
import { serverEnv } from '@/lib/env';
import { translate } from '@/lib/i18n';

export const dynamic = 'force-dynamic';

const FILE = /^(_site|[a-z0-9]+(?:-[a-z0-9]+)*)\.png$/;
const THUMB_TYPES = ['image/svg+xml', 'image/png', 'image/jpeg'];
const THUMB_MAX_BYTES = 3 * 1024 * 1024;

const font = (name: string) => readFile(join(process.cwd(), 'assets/og', name));
let fonts: Promise<[Buffer, Buffer]> | null = null;
const loadFonts = () => (fonts ??= Promise.all([font('exo-2-latin-800-normal.woff'), font('exo-2-vietnamese-800-normal.woff')]).catch((e) => { fonts = null; throw e; }));

async function dataUri(url: string): Promise<string | null> {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(4000), cache: 'no-store' });
    const type = (res.headers.get('content-type') ?? '').split(';')[0]!.trim();
    if (!res.ok || !THUMB_TYPES.includes(type)) return null;
    const body = Buffer.from(await res.arrayBuffer());
    return body.length > THUMB_MAX_BYTES ? null : `data:${type};base64,${body.toString('base64')}`;
  } catch { return null; }
}

/** 1200×630 PNG share image for the site (`_site.png`) or a published game (`<slug>.png`). */
export async function GET(_req: Request, { params }: { params: Promise<{ locale: string; file: string }> }) {
  const { locale, file } = await params;
  const slug = FILE.exec(file)?.[1];
  if (!slug || (locale !== 'en' && locale !== 'vi')) return new Response('Not found', { status: 404 });
  const env = serverEnv();
  let title = 'Magic Games';
  let text: string = translate(locale, 'seo.homeTitle');
  let thumb: string | null = null;
  let accent = '#7C3AED';
  if (slug !== '_site') {
    const res = await fetch(`${env.apiInternalUrl}/v1/games/${slug}${locale === 'vi' ? '?locale=vi' : ''}`, { next: { revalidate: 300, tags: ['catalog'] }, headers: { Accept: 'application/json', ...(env.internalToken ? { 'X-MG-Internal': env.internalToken } : {}) } });
    if (!res.ok) return new Response('Not found', { status: res.status === 404 ? 404 : 502 });
    const g = await res.json() as { title: string; thumbnailUrl: string | null; accentColor: string | null };
    title = g.title;
    text = translate(locale, 'seo.shareTagline');
    if (g.accentColor && /^#[0-9a-f]{6}$/i.test(g.accentColor)) accent = g.accentColor;
    // Read the thumbnail over the internal network when configured; only our own game host is ever contacted.
    if (g.thumbnailUrl?.startsWith(`${env.gameHostUrl}/`)) thumb = await dataUri(env.gameHostInternalUrl + g.thumbnailUrl.slice(env.gameHostUrl.length));
  }
  const [latin, vietnamese] = await loadFonts();
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', padding: 64, gap: 48, color: '#fff', backgroundColor: '#0B1020', backgroundImage: `linear-gradient(120deg, #0B1020 35%, ${accent})`, fontFamily: 'Exo2, Exo2Vi' }}>
        <div style={{ display: 'flex', flexDirection: 'column', flex: 1, gap: 24 }}>
          <div style={{ display: 'flex', fontSize: 32, color: '#C4B5FD' }}>Magic Games</div>
          <div style={{ display: 'flex', fontSize: title.length > 26 ? 56 : 76, lineHeight: 1.1 }}>{title}</div>
          <div style={{ display: 'flex', fontSize: 32, lineHeight: 1.3, color: '#CBD5E1' }}>{text}</div>
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {thumb && <img src={thumb} alt="" width={540} height={360} style={{ borderRadius: 28, objectFit: 'cover' }} />}
      </div>
    ),
    {
      width: 1200, height: 630,
      fonts: [{ name: 'Exo2', data: latin, weight: 800 }, { name: 'Exo2Vi', data: vietnamese, weight: 800 }],
      headers: { 'Cache-Control': 'public, max-age=86400, s-maxage=604800' },
    },
  );
}
