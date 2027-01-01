'use client';
import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { api } from '@/lib/client-api';
import { useApp } from '@/components/providers';
import { Notice, useAdminData } from '@/components/admin/ui';

interface Problem { code: string; path?: string; detail?: string }
interface Suggested {
  title?: string; slug?: string; version?: string; thumbnail?: string; shortDescription?: string; description?: string; howToPlay?: string[];
  controls?: { mouse?: string; touch?: string; keyboard?: string };
  inputs?: { keys: Array<'arrows' | 'wasd' | 'space' | 'enter'>; mouse: boolean; touch: boolean };
  tags?: string[]; categoryHints?: string[]; categories?: string[]; orientation?: 'ANY' | 'PORTRAIT' | 'LANDSCAPE'; mobileFriendly?: boolean;
  developerName?: string; developerWebsite?: string; sourceUrl?: string; codeLicense?: string; assetLicense?: string; copyrightOwner?: string; attribution?: string;
  licenseMixed?: boolean; sources: string[];
}
interface Report { ok: boolean; errors: Problem[]; warnings: Problem[]; files: Array<{ path: string; size: number }>; totalBytes: number; licenseFiles: string[]; suggested?: Suggested }
interface UploadResult { uploadId: string; sha256: string; sizeBytes: number; report: Report }
interface LicenseRule { spdx: string; name: string; scope: 'code' | 'assets' | 'both'; attribution: boolean }
interface Category { slug: string; name: string }

const fmtSize = (n: number) => (n > 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
const problemText = (p: Problem) => [p.code.replaceAll('_', ' '), p.path, p.detail].filter(Boolean).join(' · ');
const lines = (s: string) => s.split('\n').map((x) => x.trim()).filter(Boolean);
/** Too broad to pick from a package's words. */
const GENERIC_CATEGORIES = new Set(['html5-games', 'webgl-games', '2d-games', '3d-games', 'classic-games', 'casual', 'family', 'kids']);

/** Categories whose words all appear in the package's keywords, title or description (explicit ones first). */
function matchCategories(sug: Suggested | undefined, categories: Category[]): string[] {
  if (!sug) return [];
  const known = new Set(categories.map((c) => c.slug));
  const explicit = (sug.categories ?? []).filter((c) => known.has(c));
  if (explicit.length) return explicit.slice(0, 5);
  const hints = new Set((sug.categoryHints ?? []).flatMap((h) => [h, h.replace(/s$/, '')]));
  return categories
    .filter((c) => !GENERIC_CATEGORIES.has(c.slug))
    .filter((c) => { const words = c.slug.split('-').filter((w) => w !== 'games' && w !== 'game'); return words.length > 0 && words.every((w) => hints.has(w) || hints.has(w.replace(/s$/, ''))); })
    .map((c) => c.slug)
    .slice(0, 3);
}

export default function AdminImport() {
  const { t } = useApp();
  const licenses = useAdminData<LicenseRule[]>('/v1/admin/imports/licenses');
  const categories = useAdminData<Category[]>('/v1/categories');
  const [file, setFile] = useState<File | null>(null);
  const [entry, setEntry] = useState('index.html');
  const [busy, setBusy] = useState(false);
  const [upload, setUpload] = useState<UploadResult | null>(null);
  const [msg, setMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [cats, setCats] = useState<string[]>([]);

  async function check(e: FormEvent) {
    e.preventDefault();
    if (!file) return;
    setBusy(true); setMsg(null); setUpload(null); setDone(null);
    try {
      const res = await fetch(`/api/v1/admin/imports/upload?entry=${encodeURIComponent(entry)}`, {
        method: 'POST', credentials: 'same-origin', body: file,
        headers: { 'Content-Type': 'application/zip', 'X-MG-CSRF': '1', Accept: 'application/json' },
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? `HTTP ${res.status}`);
      const result = data as UploadResult;
      setUpload(result);
      setCats(matchCategories(result.report.suggested, categories.data ?? []));
    } catch (err) { setMsg({ kind: 'err', text: (err as Error).message }); }
    finally { setBusy(false); }
  }

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!upload) return;
    const f = new FormData(e.currentTarget);
    const s = (k: string) => String(f.get(k) ?? '').trim();
    const controls = Object.fromEntries((['mouse', 'touch', 'keyboard'] as const).map((k) => [k, s(`controls_${k}`)]).filter(([, v]) => v));
    const body = {
      uploadId: upload.uploadId, entry, slug: s('slug'), title: s('title'), version: s('version') || '1.0.0',
      ...(s('thumbnail') ? { thumbnail: s('thumbnail') } : {}),
      shortDescription: s('shortDescription'), description: s('description'), howToPlay: lines(s('howToPlay')), controls,
      categories: cats, tags: s('tags').split(',').map((x) => x.trim()).filter(Boolean),
      orientation: s('orientation') || 'ANY', mobileFriendly: f.get('mobileFriendly') === 'on',
      developerName: s('developerName'), ...(s('developerWebsite') ? { developerWebsite: s('developerWebsite') } : {}),
      sourceUrl: s('sourceUrl'), codeLicense: s('codeLicense'), assetLicense: s('assetLicense'), copyrightOwner: s('copyrightOwner'),
      attribution: s('attribution'), confirmRights: f.get('confirmRights') === 'on',
    };
    setBusy(true); setMsg(null);
    try {
      const r = await api<{ slug: string }>('/v1/admin/imports', { method: 'POST', body });
      setDone(body.title); setUpload(null); setFile(null); setCats([]);
      setMsg({ kind: 'ok', text: t('imp.done', { title: body.title }) + ` (${r.slug})` });
    } catch (err) {
      const data = (err as { data?: { error?: string; failures?: string[]; issues?: Array<{ path: string; message: string }> } }).data;
      const detail = data?.failures?.join(', ') ?? data?.issues?.map((i) => `${i.path}: ${i.message}`).join('; ') ?? data?.error ?? (err as Error).message;
      setMsg({ kind: 'err', text: t('imp.rejected', { failures: detail }) });
    } finally { setBusy(false); }
  }

  const rep = upload?.report;
  const sug = rep?.ok ? rep.suggested : undefined;
  const field = 'block text-sm';
  const licenseIds = new Set((licenses.data ?? []).map((l) => l.spdx));
  // Controls from the package, else described from the input the code listens for.
  const keyNames = sug?.inputs?.keys.map((k) => t(`imp.key.${k}`)) ?? [];
  const controls = {
    keyboard: sug?.controls?.keyboard ?? (keyNames.length ? keyNames.join(', ') : undefined),
    mouse: sug?.controls?.mouse ?? (sug?.inputs?.mouse ? t('imp.input.mouse') : undefined),
    touch: sug?.controls?.touch ?? (sug?.inputs?.touch ? t('imp.input.touch') : undefined),
  };
  /** Pre-filled fields get an amber outline so the admin knows to review them. */
  const auto = (v: unknown) => (v !== undefined && v !== '' ? ' ring-2 ring-amber-400/70' : '');
  return (
    <div className="max-w-3xl space-y-6" data-testid="admin-import">
      <p className="text-sm text-muted">{t('imp.intro')}</p>

      <form onSubmit={check} className="space-y-3 rounded-2xl border border-line bg-surface p-5">
        <h2 className="text-lg font-bold">{t('imp.step1')}</h2>
        <label className={field}>{t('imp.file')}
          <input type="file" accept=".zip,application/zip" required className="input mt-1 w-full" name="zip" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
        </label>
        <label className={field}>{t('imp.entry')}<input className="input mt-1 w-64" value={entry} onChange={(e) => setEntry(e.target.value)} name="entry" required /></label>
        <button type="submit" className="btn-primary" disabled={!file || busy}>{busy && !upload ? t('imp.checking') : t('imp.check')}</button>
      </form>

      {rep && (
        <section className="space-y-2 rounded-2xl border border-line bg-surface p-5 text-sm" data-testid="import-report" aria-live="polite">
          {rep.ok ? <p className="font-semibold text-green-700 dark:text-green-400">{t('imp.ok', { files: rep.files.length, size: fmtSize(rep.totalBytes) })}</p> : (
            <>
              <p className="font-semibold text-red-600 dark:text-red-400">{t('imp.failed')}</p>
              <ul className="list-disc pl-5" data-testid="import-errors">{rep.errors.map((p, i) => <li key={i}>{problemText(p)}</li>)}</ul>
            </>
          )}
          {rep.warnings.length > 0 && (
            <>
              <p className="font-semibold text-amber-700 dark:text-amber-400">{t('imp.warnings')}</p>
              <ul className="list-disc pl-5">{rep.warnings.map((p, i) => <li key={i}>{problemText(p)}</li>)}</ul>
            </>
          )}
          {rep.ok && <p>{rep.licenseFiles.length ? t('imp.licenseFiles', { files: rep.licenseFiles.join(', ') }) : t('imp.noLicenseFile')}</p>}
        </section>
      )}

      {rep?.ok && (
        <form key={upload!.uploadId} onSubmit={submit} className="space-y-3 rounded-2xl border border-line bg-surface p-5" data-testid="import-form">
          <h2 className="text-lg font-bold">{t('imp.step2')}</h2>
          {sug && sug.sources.length > 0 && (
            <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-900/20 dark:text-amber-200" data-testid="import-autofill">
              {t('imp.autofilled', { files: sug.sources.join(', ') })}
              {sug.licenseMixed && <><br /><strong>{t('imp.licenseMixed')}</strong></>}
            </p>
          )}
          <div className="grid gap-3 sm:grid-cols-3">
            <label className={field}>{t('imp.title')}<input name="title" defaultValue={sug?.title} className={`input mt-1 w-full${auto(sug?.title)}`} required minLength={2} maxLength={120} /></label>
            <label className={field}>{t('imp.slug')}<input name="slug" defaultValue={sug?.slug} className={`input mt-1 w-full${auto(sug?.slug)}`} required pattern="[a-z0-9][a-z0-9-]{1,79}" /></label>
            <label className={field}>{t('imp.version')}<input name="version" className={`input mt-1 w-full${auto(sug?.version)}`} defaultValue={sug?.version ?? '1.0.0'} pattern="[0-9A-Za-z][0-9A-Za-z.+-]{0,39}" /></label>
          </div>
          <label className={field}>{t('imp.thumbnail')}
            <select name="thumbnail" className={`input mt-1 w-full${auto(sug?.thumbnail)}`} defaultValue={sug?.thumbnail ?? ''}>
              <option value="">—</option>
              {rep.files.filter((x) => /\.(png|jpe?g|webp|avif|svg|gif)$/i.test(x.path)).map((x) => <option key={x.path} value={x.path}>{x.path}</option>)}
            </select>
          </label>
          <label className={field}>{t('imp.short')}<input name="shortDescription" defaultValue={sug?.shortDescription} className={`input mt-1 w-full${auto(sug?.shortDescription)}`} required minLength={50} maxLength={300} /></label>
          <label className={field}>{t('imp.description')}<textarea name="description" defaultValue={sug?.description} className={`input mt-1 h-32 w-full${auto(sug?.description)}`} required minLength={200} maxLength={5000} /></label>
          <label className={field}>{t('imp.howTo')}<textarea name="howToPlay" defaultValue={sug?.howToPlay?.join('\n')} className={`input mt-1 h-24 w-full${auto(sug?.howToPlay?.length)}`} required /></label>
          <div className="grid gap-3 sm:grid-cols-3">
            <label className={field}>{t('imp.controlsMouse')}<input name="controls_mouse" defaultValue={controls.mouse} className={`input mt-1 w-full${auto(controls.mouse)}`} maxLength={200} /></label>
            <label className={field}>{t('imp.controlsTouch')}<input name="controls_touch" defaultValue={controls.touch} className={`input mt-1 w-full${auto(controls.touch)}`} maxLength={200} /></label>
            <label className={field}>{t('imp.controlsKeyboard')}<input name="controls_keyboard" defaultValue={controls.keyboard} className={`input mt-1 w-full${auto(controls.keyboard)}`} maxLength={200} /></label>
          </div>
          <fieldset className="text-sm">
            <legend>{t('imp.categories')}</legend>
            <div className="mt-1 flex max-h-40 flex-wrap gap-1.5 overflow-y-auto rounded-xl border border-line p-2">
              {(categories.data ?? []).map((c) => {
                const on = cats.includes(c.slug);
                return (
                  <label key={c.slug} className={`cursor-pointer rounded-full border px-2.5 py-0.5 ${on ? 'border-primary bg-primary text-white' : 'border-line'}`}>
                    <input type="checkbox" className="sr-only" checked={on} disabled={!on && cats.length >= 5}
                      onChange={() => setCats(on ? cats.filter((x) => x !== c.slug) : [...cats, c.slug])} />{c.name}
                  </label>
                );
              })}
            </div>
          </fieldset>
          <div className="grid gap-3 sm:grid-cols-3">
            <label className={field}>{t('imp.tags')}<input name="tags" defaultValue={sug?.tags?.join(', ')} className={`input mt-1 w-full${auto(sug?.tags?.length)}`} /></label>
            <label className={field}>{t('imp.orientation')}
              <select name="orientation" className={`input mt-1 w-full${auto(sug?.orientation)}`} defaultValue={sug?.orientation ?? 'ANY'}><option>ANY</option><option>PORTRAIT</option><option>LANDSCAPE</option></select>
            </label>
            <label className="flex items-center gap-2 pt-6 text-sm"><input type="checkbox" name="mobileFriendly" defaultChecked={sug?.mobileFriendly ?? false} />{t('imp.mobile')}</label>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className={field}>{t('imp.developer')}<input name="developerName" defaultValue={sug?.developerName} className={`input mt-1 w-full${auto(sug?.developerName)}`} required minLength={2} maxLength={120} /></label>
            <label className={field}>{t('imp.developerSite')}<input name="developerWebsite" type="url" pattern="https://.*" defaultValue={sug?.developerWebsite} className={`input mt-1 w-full${auto(sug?.developerWebsite)}`} /></label>
          </div>
          <label className={field}>{t('imp.source')}<input name="sourceUrl" type="url" pattern="https://.*" defaultValue={sug?.sourceUrl} className={`input mt-1 w-full${auto(sug?.sourceUrl)}`} required /></label>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className={field}>{t('imp.codeLicense')}
              <select name="codeLicense" className={`input mt-1 w-full${auto(sug?.codeLicense)}`} required defaultValue={sug?.codeLicense && licenseIds.has(sug.codeLicense) ? sug.codeLicense : ''}>
                <option value="" disabled>—</option>
                {(licenses.data ?? []).filter((l) => l.scope !== 'assets').map((l) => <option key={l.spdx} value={l.spdx}>{l.name} ({l.spdx})</option>)}
              </select>
            </label>
            <label className={field}>{t('imp.assetLicense')}
              <select name="assetLicense" className={`input mt-1 w-full${auto(sug?.assetLicense)}`} required defaultValue={sug?.assetLicense && licenseIds.has(sug.assetLicense) ? sug.assetLicense : ''}>
                <option value="" disabled>—</option>
                {(licenses.data ?? []).filter((l) => l.scope !== 'code').map((l) => <option key={l.spdx} value={l.spdx}>{l.name} ({l.spdx})</option>)}
              </select>
            </label>
          </div>
          <label className={field}>{t('imp.owner')}<input name="copyrightOwner" defaultValue={sug?.copyrightOwner} className={`input mt-1 w-full${auto(sug?.copyrightOwner)}`} required minLength={2} maxLength={200} /></label>
          <label className={field}>{t('imp.attribution')}<input name="attribution" defaultValue={sug?.attribution} className={`input mt-1 w-full${auto(sug?.attribution)}`} maxLength={1000} /></label>
          <label className="flex items-start gap-2 text-sm"><input type="checkbox" name="confirmRights" required className="mt-1" />{t('imp.confirm')}</label>
          <button type="submit" className="btn-primary" disabled={busy || cats.length === 0}>{t('imp.submit')}</button>
        </form>
      )}

      <Notice msg={msg} />
      {done && <Link href="/admin/games" className="text-accent hover:underline">{t('imp.toGames')}</Link>}
    </div>
  );
}
