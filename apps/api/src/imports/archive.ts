import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join, resolve, sep } from 'node:path';
import yauzl, { type Entry, type ZipFile } from 'yauzl';
import { LICENSE_FILE } from './licenses';
import { META_FILE, suggestMetadata, type SuggestedMetadata } from './suggest';

/** File types a game package may contain. Anything else (executables, server scripts, archives...) is refused. */
export const ALLOWED_EXTENSIONS = new Set([
  'html', 'htm', 'js', 'mjs', 'css', 'json', 'map', 'txt', 'md', 'xml', 'csv',
  'png', 'jpg', 'jpeg', 'gif', 'webp', 'avif', 'svg', 'ico', 'bmp',
  'mp3', 'ogg', 'oga', 'wav', 'm4a', 'aac', 'flac', 'opus', 'mp4', 'webm',
  'woff', 'woff2', 'ttf', 'otf', 'fnt', 'atlas', 'tmx', 'tsx', 'ldtk',
  'wasm', 'data', 'bin', 'glb', 'gltf', 'ktx2', 'basis', 'pck', 'mem',
]);
const NO_EXT_OK = /^(LICEN[CS]E|COPYING|NOTICE|AUTHORS|CREDITS|README)$/i;
const JUNK = /(^|\/)(__MACOSX\/|\.DS_Store$|Thumbs\.db$|desktop\.ini$)/i;
const SEGMENT = /^[A-Za-z0-9_-][A-Za-z0-9._-]*$/;
const TEXT_SCAN = new Set(['html', 'htm', 'js', 'mjs', 'css']);
const TRACKERS = /(googlesyndication|doubleclick|google-analytics|googletagmanager|gamedistribution|poki(?:-cdn)?\.com|crazygames|facebook\.net|adinplay|applovin|unityads|imasdk\.googleapis)/i;

export interface ArchiveLimits { maxFiles: number; maxUnpackedBytes: number; maxRatio: number }
export interface Problem { code: string; path?: string; detail?: string }
export interface ArchiveReport {
  ok: boolean;
  errors: Problem[];
  warnings: Problem[];
  files: Array<{ path: string; size: number }>;
  /** Folder that wrapped everything in the archive and is removed on extraction ('' when none). */
  stripPrefix: string;
  totalBytes: number;
  licenseFiles: string[];
  externalHosts: string[];
  /** The package uses the Magic Games SDK protocol (ready/pause/score messages). */
  usesSdk: boolean;
  /** Values for the import form read from the package (title, description, license...), for the admin to review. */
  suggested?: SuggestedMetadata;
}

const ext = (p: string) => { const m = /\.([A-Za-z0-9]+)$/.exec(p); return m ? m[1]!.toLowerCase() : ''; };

function open(buf: Buffer): Promise<ZipFile> {
  return new Promise((ok, fail) => yauzl.fromBuffer(buf, { lazyEntries: true, validateEntrySizes: true, strictFileNames: true, decodeStrings: true }, (e, z) => (e ? fail(e) : ok(z!))));
}
function readEntry(z: ZipFile, entry: Entry, cap: number): Promise<Buffer> {
  return new Promise((ok, fail) => z.openReadStream(entry, (e, stream) => {
    if (e) return fail(e);
    const chunks: Buffer[] = []; let n = 0;
    stream!.on('data', (c: Buffer) => { n += c.length; if (n > cap) { stream!.destroy(new Error('entry_too_large')); return; } chunks.push(c); });
    stream!.on('end', () => ok(Buffer.concat(chunks)));
    stream!.on('error', fail);
  }));
}

/** Walks every entry; `onFile` is called for entries that pass the structural checks. */
async function walk(buf: Buffer, onEntry: (z: ZipFile, e: Entry) => Promise<void>): Promise<void> {
  const z = await open(buf);
  await new Promise<void>((ok, fail) => {
    z.on('entry', (e: Entry) => { onEntry(z, e).then(() => z.readEntry(), (err) => { z.close(); fail(err); }); });
    z.on('end', () => ok());
    z.on('error', fail);
    z.readEntry();
  });
}

/**
 * Validates a game ZIP without extracting it: path safety (no traversal, absolute paths or symlinks),
 * file types, file count, unpacked size and compression ratio (zip bombs), entry point and license file.
 * HTML/JS/CSS are scanned for things the sandbox will block or that are not allowed (external
 * resources, inline scripts, eval, third-party ad/tracking SDKs).
 */
export async function inspectArchive(buf: Buffer, entryPath: string, limits: ArchiveLimits): Promise<ArchiveReport> {
  const errors: Problem[] = [], warnings: Problem[] = [], files: Array<{ path: string; size: number }> = [];
  const hosts = new Set<string>();
  let total = 0, count = 0, ignored = 0, inline = false, evalUse = false, usesSdk = false;
  const scans: Array<{ path: string; text: string }> = [];
  const metaTexts: Array<{ path: string; text: string }> = [];
  try {
    await walk(buf, async (z, e) => {
      const name = e.fileName;
      if (JUNK.test(name)) { ignored++; return; }
      if (name.endsWith('/')) return; // directory entry
      if (e.generalPurposeBitFlag & 0x1) { errors.push({ code: 'encrypted_entry', path: name }); return; }
      const mode = (e.externalFileAttributes >>> 16) & 0o170000;
      if (mode === 0o120000) { errors.push({ code: 'symlink_not_allowed', path: name }); return; }
      const segs = name.split('/');
      if (segs.some((s) => s.startsWith('.'))) { ignored++; return; } // dotfiles (.git, .htaccess...) are never served
      if (!segs.every((s) => SEGMENT.test(s))) { errors.push({ code: 'unsupported_file_name', path: name }); return; }
      const x = ext(name), base = segs[segs.length - 1]!;
      if (x ? !ALLOWED_EXTENSIONS.has(x) : !NO_EXT_OK.test(base)) { errors.push({ code: 'file_type_not_allowed', path: name }); return; }
      if (++count > limits.maxFiles) { if (count === limits.maxFiles + 1) errors.push({ code: 'too_many_files', detail: String(limits.maxFiles) }); return; }
      total += e.uncompressedSize;
      if (total > limits.maxUnpackedBytes) { if (!errors.some((p) => p.code === 'unpacked_too_large')) errors.push({ code: 'unpacked_too_large' }); return; }
      if (e.uncompressedSize > 1_000_000 && e.uncompressedSize / Math.max(1, e.compressedSize) > limits.maxRatio) {
        errors.push({ code: 'suspicious_compression_ratio', path: name }); return;
      }
      files.push({ path: name, size: e.uncompressedSize });
      if (TEXT_SCAN.has(x) && e.uncompressedSize <= 8_000_000) scans.push({ path: name, text: (await readEntry(z, e, 8_000_000)).toString('utf8') });
      else if (segs.length <= 3 && META_FILE.test(segs.slice(-2).join('/')) && e.uncompressedSize <= 256_000) metaTexts.push({ path: name, text: (await readEntry(z, e, 256_000)).toString('utf8') });
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : '';
    errors.push(/relative path|absolute path|invalid characters/i.test(msg) ? { code: 'unsafe_path', detail: msg.slice(0, 200) } : { code: 'invalid_archive', detail: msg.slice(0, 200) || 'unreadable' });
  }

  // A single wrapping folder (common when zipping a project directory) is removed.
  const first = files[0]?.path.split('/')[0];
  const stripPrefix = first && files.length && files.every((f) => f.path.startsWith(`${first}/`)) ? `${first}/` : '';
  const rel = (p: string) => p.slice(stripPrefix.length);
  if (files.length === 0 && !errors.length) errors.push({ code: 'empty_archive' });
  if (files.length && !files.some((f) => rel(f.path) === entryPath)) errors.push({ code: 'entry_missing', path: entryPath });

  for (const s of scans) {
    if (s.text.includes('magic-games-sdk')) usesSdk = true;
    const isHtml = /\.html?$/i.test(s.path);
    if (isHtml) {
      for (const m of s.text.matchAll(/<(?:script|link|img|iframe|audio|video|source)\b[^>]*?\b(?:src|href)\s*=\s*["']?\s*(?:https?:)?\/\/([^"'\/\s>]+)/gi)) hosts.add(m[1]!.toLowerCase());
      if (/<script\b(?![^>]*\bsrc\s*=)[^>]*>\s*[^<\s]/i.test(s.text)) inline = true;
      if (/\son[a-z]+\s*=\s*["'][^"']+["']/i.test(s.text)) inline = true;
    } else {
      if (/\beval\s*\(|new\s+Function\s*\(/.test(s.text)) evalUse = true;
      for (const m of s.text.matchAll(/["'`](?:https?:)?\/\/([a-z0-9.-]+\.[a-z]{2,})[/"'`]/gi)) if (TRACKERS.test(m[1]!)) hosts.add(m[1]!.toLowerCase());
    }
    if (TRACKERS.test(s.text)) warnings.push({ code: 'third_party_ads_or_tracking', path: rel(s.path) });
  }
  if (hosts.size) warnings.push({ code: 'external_resources_blocked', detail: [...hosts].slice(0, 10).join(', ') });
  if (inline) warnings.push({ code: 'inline_script_blocked' });
  if (evalUse) warnings.push({ code: 'eval_blocked' });
  if (ignored) warnings.push({ code: 'ignored_files', detail: String(ignored) });

  // Prefer the actual licence text (LICENSE/LICENCE/COPYING) over NOTICE-style files, shallowest first.
  const rank = (p: string) => (/(^|\/)(licen[cs]e|copying)[^/]*$/i.test(p) ? 0 : 1) * 100 + p.split('/').length;
  const licenseFiles = files
    .map((f) => rel(f.path))
    .filter((p) => LICENSE_FILE.test(p))
    .sort((a, b) => rank(a) - rank(b) || a.localeCompare(b));
  const relFiles = files.map((f) => ({ path: rel(f.path), size: f.size }));
  let suggested: SuggestedMetadata | undefined;
  try {
    suggested = files.length ? suggestMetadata([...metaTexts, ...scans].map((t) => ({ path: rel(t.path), text: t.text })), relFiles, entryPath) : undefined;
  } catch { suggested = undefined; } // suggestions are a convenience: never fail the upload because of them
  return { ok: errors.length === 0, errors, warnings, files: relFiles, stripPrefix, totalBytes: total, licenseFiles, externalHosts: [...hosts], usesSdk, suggested };
}

/** Extracts the files a successful inspection accepted into `dest` (which must be a fresh directory). */
export async function extractArchive(buf: Buffer, report: ArchiveReport, dest: string): Promise<void> {
  if (!report.ok) throw new Error('archive_not_validated');
  const root = resolve(dest);
  const accepted = new Map(report.files.map((f) => [report.stripPrefix + f.path, f.size]));
  let written = 0;
  await walk(buf, async (z, e) => {
    const size = accepted.get(e.fileName);
    if (size === undefined || e.fileName.endsWith('/')) return;
    const target = resolve(root, e.fileName.slice(report.stripPrefix.length));
    if (!target.startsWith(root + sep)) throw new Error('unsafe_path');
    const data = await readEntry(z, e, size);
    written += data.length;
    if (written > report.totalBytes) throw new Error('unpacked_too_large');
    await mkdir(dirname(target), { recursive: true });
    await writeFile(target, data, { flag: 'wx', mode: 0o644 });
  });
}

export const joinSafe = (root: string, ...parts: string[]) => {
  const p = resolve(join(root, ...parts));
  if (!p.startsWith(resolve(root) + sep)) throw new Error('unsafe_path');
  return p;
};
