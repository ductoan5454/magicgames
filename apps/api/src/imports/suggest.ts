/**
 * Reads what a game package says about itself (an optional magic-games.json, package.json, the web manifest,
 * README, LICENSE and the start page) and turns it into suggested values for the import form.
 * Everything here is a suggestion: the admin reviews every field before importing, and the license
 * checks on import are unchanged.
 */
import { ALLOWED_LICENSES, findLicense } from './licenses';

export interface SuggestedMetadata {
  title?: string;
  slug?: string;
  version?: string;
  thumbnail?: string;
  shortDescription?: string;
  description?: string;
  howToPlay?: string[];
  /** Free-text controls from the package itself (magic-games.json or a README "Controls" section). */
  controls?: { mouse?: string; touch?: string; keyboard?: string };
  /** Input the code listens for, so the form can describe the controls in the admin's language. */
  inputs?: { keys: Array<'arrows' | 'wasd' | 'space' | 'enter'>; mouse: boolean; touch: boolean };
  tags?: string[];
  /** Words from the package that the form matches against the catalog's categories. */
  categoryHints?: string[];
  /** Category slugs given explicitly by magic-games.json. */
  categories?: string[];
  orientation?: 'ANY' | 'PORTRAIT' | 'LANDSCAPE';
  mobileFriendly?: boolean;
  developerName?: string;
  developerWebsite?: string;
  sourceUrl?: string;
  codeLicense?: string;
  assetLicense?: string;
  copyrightOwner?: string;
  attribution?: string;
  /** The license file names several licenses (or one that is not allowed): the admin must choose them by hand. */
  licenseMixed?: boolean;
  /** Files the suggestions were read from, shown to the admin. */
  sources: string[];
}

export interface PackageText { path: string; text: string }

/** Small text files read for metadata (path relative to the package root). */
export const META_FILE = /^(?:[^/]+\/)?(?:magic-games\.json|package\.json|manifest\.json|[^/]*\.webmanifest|readme(?:\.(?:md|txt|markdown))?|(?:licen[cs]e|copying)(?:[-_.][a-z0-9-]+)?(?:\.(?:md|txt))?)$/i;

const SLUG = /^[a-z0-9][a-z0-9-]{1,79}$/;
const GENERIC_TAGS = new Set(['game', 'games', 'html', 'html5', 'javascript', 'js', 'typescript', 'ts', 'css', 'canvas', 'webgl', 'web', 'browser', 'node', 'npm', 'open source', 'opensource']);

export const slugifyTitle = (s: string) =>
  s.replace(/[đĐ]/g, 'd').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 80);

const clean = (s: string) => s.replace(/\s+/g, ' ').trim();
const decodeEntities = (s: string) =>
  s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'").replace(/&nbsp;/g, ' ')
    .replace(/&#(\d+);/g, (_, n: string) => String.fromCodePoint(Number(n)));
const isHttps = (u: unknown): u is string => typeof u === 'string' && /^https:\/\/[^\s/]+\.[^\s]+$/i.test(u);
const str = (v: unknown, max = 5000) => (typeof v === 'string' && clean(v) ? clean(v).slice(0, max) : undefined);

function parseJson(text: string): Record<string, unknown> | null {
  try { const v = JSON.parse(text.replace(/^\uFEFF/, '')); return v && typeof v === 'object' && !Array.isArray(v) ? v as Record<string, unknown> : null; } catch { return null; }
}

/** Turns git URLs and GitHub shorthands into an https page URL. */
export function repoUrl(v: unknown): string | undefined {
  const raw = typeof v === 'string' ? v : v && typeof v === 'object' ? (v as { url?: unknown }).url : undefined;
  if (typeof raw !== 'string') return undefined;
  let u = raw.trim().replace(/^git\+/, '').replace(/\.git$/, '');
  const short = /^(?:github:)?([A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+)$/.exec(u);
  if (short) u = `https://github.com/${short[1]}`;
  u = u.replace(/^git@([^:]+):/, 'https://$1/').replace(/^(?:git|ssh|http):\/\/(?:git@)?/, 'https://');
  return isHttps(u) ? u : undefined;
}

/** "Name <mail> (https://site)" or { name, url } → name and https site. */
function person(v: unknown): { name?: string; url?: string } {
  if (typeof v === 'string') {
    const m = /^([^<(]+?)\s*(?:<[^>]*>)?\s*(?:\(([^)]+)\))?$/.exec(v.trim());
    return { name: str(m?.[1] ?? v, 120), url: isHttps(m?.[2]) ? m![2] : undefined };
  }
  if (v && typeof v === 'object') { const o = v as { name?: unknown; url?: unknown }; return { name: str(o.name, 120), url: isHttps(o.url) ? o.url : undefined }; }
  return {};
}

/** Recognises the allowed licenses from their text. Order matters: the more specific texts come first. */
const LICENSE_TEXTS: Array<[RegExp, string]> = [
  [/Mozilla Public License,? (?:Version|v\.?)\s*2\.0/i, 'MPL-2.0'],
  [/Apache License,?\s*(?:Version\s*)?2\.0/i, 'Apache-2.0'],
  [/SIL OPEN FONT LICENSE/i, 'OFL-1.1'],
  [/free and unencumbered software released into the public domain/i, 'Unlicense'],
  [/CC0 1\.0|creativecommons\.org\/publicdomain\/zero/i, 'CC0-1.0'],
  [/Attribution-ShareAlike 4\.0|creativecommons\.org\/licenses\/by-sa\/4\.0/i, 'CC-BY-SA-4.0'],
  [/Attribution-ShareAlike 3\.0|creativecommons\.org\/licenses\/by-sa\/3\.0/i, 'CC-BY-SA-3.0'],
  [/Attribution 4\.0 International|creativecommons\.org\/licenses\/by\/4\.0/i, 'CC-BY-4.0'],
  [/Attribution 3\.0|creativecommons\.org\/licenses\/by\/3\.0/i, 'CC-BY-3.0'],
  [/Permission is hereby granted, free of charge/i, 'MIT'],
  [/Permission to use, copy, modify, and(?:\/or)? distribute this software for any purpose/i, 'ISC'],
  [/provided ['‘’]as-is['‘’].*?altered source versions must be plainly marked/is, 'Zlib'],
  [/Redistribution and use in source and binary forms.*?Neither the name/is, 'BSD-3-Clause'],
  [/Redistribution and use in source and binary forms/i, 'BSD-2-Clause'],
];
const NOT_ALLOWED = /\bBY-NC\b|\bBY-ND\b|NonCommercial|NoDerivatives|GNU (?:Affero |Lesser )?General Public License|\bA?GPL(?:-?[23]|v[23])/;

export function detectLicense(text: string): string | undefined {
  return detectLicenses(text)[0];
}

/** Every allowed license named in a text, most specific first (a file can list one per part of the game). */
export function detectLicenses(text: string): string[] {
  const found = LICENSE_TEXTS.filter(([re]) => re.test(text)).map(([, id]) => id);
  return found.includes('BSD-3-Clause') ? found.filter((id) => id !== 'BSD-2-Clause') : found;
}

/** Maps a package.json "license" value (an SPDX id or expression) to an allowed id, if it is one. */
function spdxFromField(v: unknown): string | undefined {
  const s = typeof v === 'string' ? v : v && typeof v === 'object' ? (v as { type?: unknown }).type : undefined;
  if (typeof s !== 'string' || NOT_ALLOWED.test(s)) return undefined;
  for (const part of s.replace(/[()]/g, ' ').split(/\s+(?:OR|AND)\s+/i)) {
    const rule = findLicense(part.trim());
    if (rule) return rule.spdx;
  }
  const loose = s.trim().toLowerCase().replace(/\s+/g, '-');
  return ALLOWED_LICENSES.find((l) => l.spdx.toLowerCase() === loose || l.spdx.toLowerCase().replace(/-?(?:clause|\.0)$/, '') === loose)?.spdx;
}

/** "Copyright (c) 2014-2020 Jane Doe <mail>" → "Jane Doe". Template placeholders are ignored. */
export function copyrightHolder(text: string): string | undefined {
  for (const m of text.matchAll(/^\s*(?:\/\/|#|\*)?\s*Copyright\s*(?:\(c\)|©|&copy;)?\s*(?:\(c\)|©)?\s*((?:\d{4}\s*(?:[-–,]\s*(?:\d{4}|present)\s*)*)*)(?:by\s+)?(.+)$/gim)) {
    const name = clean(m[2]!.replace(/<[^>]*>/g, '').replace(/\(?https?:\/\/\S+\)?/g, '').replace(/\ball rights reserved\.?/i, '').replace(/[.,;]+$/, ''));
    if (name.length >= 2 && !/^[<[{]|copyright holder|\[year\]|<year>|\bname of\b/i.test(name)) return name.slice(0, 200);
  }
  return undefined;
}

interface Markdown { title?: string; paragraphs: string[]; sections: Map<string, string[]> }

/** A tiny Markdown reader: the first H1, the prose paragraphs, and the list items under each heading. */
export function readMarkdown(md: string): Markdown {
  const out: Markdown = { paragraphs: [], sections: new Map() };
  const inline = (s: string) => clean(s
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/<[^>]+>/g, '')
    .replace(/[*_`~]+/g, ''));
  let heading = '', inCode = false, para: string[] = [];
  const flush = () => { const p = inline(para.join(' ')); if (p.length >= 20 && !heading.match(/install|build|develop|licen|contribut|credit|changelog|deploy|setup|running/i)) out.paragraphs.push(p); para = []; };
  for (const raw of md.replace(/\r/g, '').split('\n')) {
    const line = raw.trimEnd();
    if (/^\s*(```|~~~)/.test(line)) { flush(); inCode = !inCode; continue; }
    if (inCode) continue;
    const h = /^\s*(#{1,6})\s+(.*?)\s*#*\s*$/.exec(line) ?? null;
    const setext = !h && para.length === 1 && /^\s*(=+|-+)\s*$/.test(line) && !out.title ? para[0] : null;
    if (setext) { out.title ??= inline(setext); para = []; heading = out.title ?? ''; continue; }
    if (h) {
      flush();
      const text = inline(h[2]!);
      if (h[1] === '#' && !out.title && text) out.title = text;
      heading = text.toLowerCase();
      continue;
    }
    const item = /^\s*(?:[-*+]|\d+[.)])\s+(.*)$/.exec(line);
    if (item) {
      flush();
      const text = inline(item[1]!);
      if (heading && text.length >= 3) { const list = out.sections.get(heading) ?? []; list.push(text); out.sections.set(heading, list); }
      continue;
    }
    if (!line.trim() || /^\s*(>|\||<!--|\[!\[)/.test(line)) { flush(); continue; }
    if (/^\s*<\/?[a-z]/i.test(line) && !/^\s*<(?:p|b|i|em|strong)\b/i.test(line)) { flush(); continue; }
    para.push(line.trim());
  }
  flush();
  return out;
}

function htmlMeta(html: string) {
  const attr = (tag: string, name: string) => new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, 'i').exec(tag)?.slice(1).find((x) => x !== undefined);
  const metas = [...html.matchAll(/<meta\b[^>]*>/gi)].map((m) => m[0]);
  const meta = (key: string) => {
    for (const tag of metas) {
      const k = (attr(tag, 'name') ?? attr(tag, 'property') ?? '').toLowerCase();
      if (k === key) { const c = attr(tag, 'content'); if (c) return clean(decodeEntities(c)); }
    }
    return undefined;
  };
  const title = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1];
  return {
    title: title ? clean(decodeEntities(title.replace(/<[^>]+>/g, ''))) || undefined : undefined,
    description: meta('description') ?? meta('og:description'),
    keywords: meta('keywords'),
    author: meta('author'),
    ogImage: meta('og:image'),
    ogTitle: meta('og:title'),
    viewport: !!meta('viewport'),
    orientation: meta('screen-orientation') ?? meta('x5-orientation'),
  };
}

function detectInputs(code: string): NonNullable<SuggestedMetadata['inputs']> | undefined {
  const keys: NonNullable<SuggestedMetadata['inputs']>['keys'] = [];
  const keyboard = /\bkey(?:down|up|press)\b|onkey(?:down|up)/i.test(code);
  if (keyboard) {
    if (/Arrow(?:Left|Right|Up|Down)|\bkeyCode\s*===?\s*3[7-9]\b|\b(?:37|38|39|40)\s*:/.test(code)) keys.push('arrows');
    if (/["'`]Key[WASD]["'`]|["'`][wasd]["'`]\s*[:)\]]|\bkeyCode\s*===?\s*(?:87|65|83|68)\b/.test(code)) keys.push('wasd');
    if (/["'`]Space["'`]|\bkey\s*===?\s*["'` ]{3}|\bkeyCode\s*===?\s*32\b|\b32\s*:\s*(?:true|['"a-z])/i.test(code)) keys.push('space');
    if (/["'`]Enter["'`]|\bkeyCode\s*===?\s*13\b/.test(code)) keys.push('enter');
  }
  const mouse = /\b(?:mousedown|mouseup|mousemove|click|pointerdown|pointerup|pointermove)\b/i.test(code);
  const touch = /\btouch(?:start|move|end)\b|\bpointerdown\b|hammer/i.test(code);
  if (!keyboard && !mouse && !touch) return undefined;
  return { keys, mouse, touch };
}

const THUMB_RANK: Array<[RegExp, number]> = [
  [/(^|[/_-])thumb(nail)?s?[^/]*$/i, 1], [/(^|[/_-])cover[^/]*$/i, 2], [/(^|[/_-])(screenshot|screen|preview|banner|og-image|social)[^/]*$/i, 3],
  [/apple-touch-icon[^/]*$/i, 4], [/(^|[/_-])(icon|logo)[^/]*$/i, 5],
];
const IMAGE = /\.(png|jpe?g|webp|avif|svg|gif)$/i;

export function pickThumbnail(files: Array<{ path: string; size: number }>, ogImage?: string): string | undefined {
  if (ogImage && !/^(?:https?:)?\/\//i.test(ogImage)) {
    const p = ogImage.replace(/^\.?\//, '');
    if (IMAGE.test(p) && files.some((f) => f.path === p)) return p;
  }
  const scored = files
    .filter((f) => IMAGE.test(f.path) && f.size >= 512 && !/favicon/i.test(f.path))
    .map((f) => ({ f, rank: THUMB_RANK.find(([re]) => re.test(f.path))?.[1] ?? 99 }))
    .filter((x) => x.rank < 99)
    .sort((a, b) => a.rank - b.rank || b.f.size - a.f.size || a.f.path.split('/').length - b.f.path.split('/').length);
  return scored[0]?.f.path;
}

/** "my-cool_game" → "My Cool Game". */
const titleCase = (s: string) => s.replace(/^@[^/]+\//, '').replace(/[-_]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()).trim();

/** Cuts text at a sentence end at or below `max` characters (or at a word if there is none). */
function cut(text: string, max: number): string {
  if (text.length <= max) return text;
  const head = text.slice(0, max);
  const stop = Math.max(head.lastIndexOf('. '), head.lastIndexOf('! '), head.lastIndexOf('? '));
  if (stop >= max * 0.4) return head.slice(0, stop + 1);
  return head.slice(0, head.lastIndexOf(' ') > 0 ? head.lastIndexOf(' ') : max).replace(/[,;:]$/, '') + '…';
}

const HOWTO = /how to play|gameplay|instructions|rules|how it works|play|cách chơi|hướng dẫn|luật chơi/;
const CONTROLS = /controls?|keys|keyboard|điều khiển/;

/**
 * Builds form suggestions. `texts` are the metadata files and HTML/JS read from the package (paths relative
 * to its root); `entry` is the start page.
 */
export function suggestMetadata(texts: PackageText[], files: Array<{ path: string; size: number }>, entry: string): SuggestedMetadata {
  const s: SuggestedMetadata = { sources: [] };
  const used = (p: string) => { if (texts.some((t) => t.path === p) && !s.sources.includes(p)) s.sources.push(p); };
  const depth = (p: string) => p.split('/').length;
  const find = (re: RegExp) => texts.filter((t) => re.test(t.path)).sort((a, b) => depth(a.path) - depth(b.path))[0];
  const set = <K extends keyof SuggestedMetadata>(k: K, v: SuggestedMetadata[K] | undefined, from: string) => {
    if (v === undefined || s[k] !== undefined || (Array.isArray(v) && !v.length)) return;
    s[k] = v; used(from);
  };

  // 1. An explicit magic-games.json (same field names as the import form) wins over everything else.
  const mgFile = find(/(^|\/)magic-games\.json$/i);
  const mg = mgFile ? parseJson(mgFile.text) : null;
  if (mg && mgFile) {
    const list = (v: unknown, max: number) => (Array.isArray(v) ? v.map((x) => str(x, 300)).filter((x): x is string => !!x).slice(0, max) : undefined);
    set('title', str(mg.title, 120), mgFile.path);
    set('slug', typeof mg.slug === 'string' && SLUG.test(mg.slug) ? mg.slug : undefined, mgFile.path);
    set('version', typeof mg.version === 'string' && /^[0-9A-Za-z][0-9A-Za-z.+-]{0,39}$/.test(mg.version) ? mg.version : undefined, mgFile.path);
    set('thumbnail', typeof mg.thumbnail === 'string' && files.some((f) => f.path === mg.thumbnail) ? mg.thumbnail : undefined, mgFile.path);
    set('shortDescription', str(mg.shortDescription, 300), mgFile.path);
    set('description', str(mg.description, 5000), mgFile.path);
    set('howToPlay', list(mg.howToPlay, 10), mgFile.path);
    if (mg.controls && typeof mg.controls === 'object') {
      const c = mg.controls as Record<string, unknown>;
      const controls = Object.fromEntries((['mouse', 'touch', 'keyboard'] as const).map((k) => [k, str(c[k], 200)]).filter(([, v]) => v));
      if (Object.keys(controls).length) set('controls', controls, mgFile.path);
    }
    set('categories', list(mg.categories, 5)?.filter((c) => SLUG.test(c)), mgFile.path);
    set('tags', list(mg.tags, 10)?.filter((t) => t.length >= 2 && t.length <= 40), mgFile.path);
    if (mg.orientation === 'ANY' || mg.orientation === 'PORTRAIT' || mg.orientation === 'LANDSCAPE') set('orientation', mg.orientation, mgFile.path);
    if (typeof mg.mobileFriendly === 'boolean') set('mobileFriendly', mg.mobileFriendly, mgFile.path);
    set('developerName', str(mg.developerName, 120), mgFile.path);
    set('developerWebsite', isHttps(mg.developerWebsite) ? mg.developerWebsite : undefined, mgFile.path);
    set('sourceUrl', isHttps(mg.sourceUrl) ? mg.sourceUrl : undefined, mgFile.path);
    set('codeLicense', typeof mg.codeLicense === 'string' ? findLicense(mg.codeLicense)?.spdx : undefined, mgFile.path);
    set('assetLicense', typeof mg.assetLicense === 'string' ? findLicense(mg.assetLicense)?.spdx : undefined, mgFile.path);
    set('copyrightOwner', str(mg.copyrightOwner, 200), mgFile.path);
    set('attribution', str(mg.attribution, 1000), mgFile.path);
  }

  // 2. The start page: title, description, keywords, author, preview image, viewport.
  const page = texts.find((t) => t.path === entry);
  const html = page ? htmlMeta(page.text) : null;
  // 3. package.json and the web app manifest.
  const pkgFile = find(/(^|\/)package\.json$/i);
  const pkg = pkgFile ? parseJson(pkgFile.text) : null;
  const manFile = find(/(^|\/)(manifest\.json|[^/]*\.webmanifest)$/i);
  const man = manFile ? parseJson(manFile.text) : null;
  // 4. README and LICENSE.
  const readmeFile = find(/(^|\/)readme(\.(md|txt|markdown))?$/i);
  const md = readmeFile ? readMarkdown(readmeFile.text) : null;
  const licFile = texts.filter((t) => /(^|\/)(licen[cs]e|copying)[^/]*$/i.test(t.path)).sort((a, b) => depth(a.path) - depth(b.path))[0];

  // Title: the page title (without a " - subtitle"), else manifest, README heading, package name.
  const pageTitle = html?.ogTitle ?? html?.title;
  if (page && pageTitle) set('title', pageTitle.split(/\s+[|–—-]\s+/)[0]!.replace(/\s+by\s+\S.*$/i, '').slice(0, 120), page.path);
  if (manFile) set('title', str(man?.name, 120) ?? str(man?.short_name, 120), manFile.path);
  if (readmeFile) set('title', md?.title?.slice(0, 120), readmeFile.path);
  if (pkgFile) set('title', str(pkg?.productName, 120) ?? (typeof pkg?.name === 'string' ? titleCase(pkg.name).slice(0, 120) : undefined), pkgFile.path);
  if (s.title && (s.title.length < 2 || /^(index|untitled|document|game)$/i.test(s.title))) delete s.title;
  if (s.title) { const slug = slugifyTitle(s.title); set('slug', SLUG.test(slug) ? slug : undefined, s.sources[0] ?? ''); }

  if (pkgFile && typeof pkg?.version === 'string' && /^[0-9A-Za-z][0-9A-Za-z.+-]{0,39}$/.test(pkg.version) && pkg.version !== '0.0.0') set('version', pkg.version, pkgFile.path);

  // Descriptions: README prose, else the page / package / manifest description.
  const short = html?.description ?? str(pkg?.description) ?? str(man?.description);
  const JUNK_PARA = /donat|bitcoin|\bBTC\b|buy me|coffee|sponsor|patreon|ko-fi|paypal|screenshot|play (?:it|the latest|online)|click to play|play store|app store|pull request|issues?\b|fork|star this|launch|install|several ways|clone (?:the|this)|^(?:license|copyright|build|npm |yarn |pnpm |git clone)/i;
  const prose = (md?.paragraphs ?? []).map((p) => clean(p.replace(/\(?https?:\/\/\S+\)?/g, '').replace(/:[a-z_]+:/g, ''))).filter((p) => p.length >= 20 && !JUNK_PARA.test(p));
  if (prose.length && readmeFile) {
    let desc = '';
    for (const p of prose) { if (desc.length >= 600) break; desc = desc ? `${desc}\n\n${p}` : p; }
    set('description', cut(desc, 5000), readmeFile.path);
  }
  const shortSrc = html?.description ? page?.path : pkg?.description ? pkgFile?.path : manFile?.path;
  if (short && shortSrc) set('shortDescription', cut(short, 300), shortSrc);
  else if (prose[0] && readmeFile) set('shortDescription', cut(prose[0], 300), readmeFile.path);
  if (short && shortSrc && !s.description) set('description', short, shortSrc);
  // The form needs at least 50 characters: fall back to the longer text when the meta description is a tagline.
  if (s.shortDescription && s.shortDescription.length < 50 && s.description && s.description.length > s.shortDescription.length) {
    s.shortDescription = cut(s.description.split('\n')[0]!, 300);
  }

  // How to play and controls from README sections.
  if (md && readmeFile) {
    for (const [h, items] of md.sections) if (HOWTO.test(h) && !CONTROLS.test(h)) { set('howToPlay', items.slice(0, 10).map((x) => cut(x, 300)), readmeFile.path); break; }
    for (const [h, items] of md.sections) if (CONTROLS.test(h)) {
      set('controls', { keyboard: cut(items.join('; '), 200) }, readmeFile.path);
      set('howToPlay', items.slice(0, 10).map((x) => cut(x, 300)), readmeFile.path);
      break;
    }
  }

  // Inputs the code listens for.
  const code = texts.filter((t) => /\.(m?js|html?)$/i.test(t.path)).map((t) => t.text).join('\n');
  const inputs = code ? detectInputs(code) : undefined;
  if (inputs) set('inputs', inputs, page?.path ?? 'code');

  // Tags and category hints.
  const words = [
    ...(Array.isArray(pkg?.keywords) ? (pkg!.keywords as unknown[]) : []),
    ...(html?.keywords?.split(/[,;]/) ?? []),
    ...(Array.isArray(man?.categories) ? (man!.categories as unknown[]) : []),
  ].map((w) => (typeof w === 'string' ? clean(w).toLowerCase() : '')).filter((w) => w.length >= 2 && w.length <= 40);
  const tags = [...new Set(words.filter((w) => !GENERIC_TAGS.has(w)))].slice(0, 10);
  set('tags', tags, pkg?.keywords ? pkgFile!.path : html?.keywords ? page!.path : manFile?.path ?? 'package');
  const STOP = new Set(['the', 'and', 'for', 'with', 'you', 'your', 'this', 'that', 'are', 'was', 'can', 'its', 'from', 'game', 'games', 'play', 'here', 'just', 'made', 'built', 'using', 'also', 'based', 'now', 'all', 'one', 'not', 'but', 'have', 'has', 'http', 'https', 'www', 'com', 'github', 'source', 'code']);
  const hints = [...new Set([...words, ...`${s.title ?? ''} ${s.shortDescription ?? ''} ${(s.description ?? '').slice(0, 400)}`.toLowerCase().split(/[^a-z0-9]+/)])].filter((w) => w.length >= 3 && !STOP.has(w));
  if (hints.length) s.categoryHints = hints.slice(0, 80);

  // Orientation and mobile.
  const orient = String(man?.orientation ?? html?.orientation ?? '').toLowerCase();
  if (orient) set('orientation', orient.startsWith('portrait') ? 'PORTRAIT' : orient.startsWith('landscape') ? 'LANDSCAPE' : 'ANY', manFile?.path ?? page?.path ?? 'page');
  if (html?.viewport && inputs?.touch && page) set('mobileFriendly', true, page.path);

  // Author, website, source.
  const author = person(pkg?.author);
  if (pkgFile) {
    set('developerName', author.name, pkgFile.path);
    set('developerWebsite', author.url ?? (isHttps(pkg?.homepage) && !/github\.com/i.test(String(pkg?.homepage)) ? String(pkg!.homepage) : undefined), pkgFile.path);
    set('sourceUrl', repoUrl(pkg?.repository) ?? (isHttps(pkg?.homepage) ? String(pkg!.homepage).replace(/#.*$/, '') : undefined), pkgFile.path);
  }
  if (readmeFile) {
    const gh = /https:\/\/(?:github\.com|gitlab\.com|codeberg\.org)\/[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+/.exec(readmeFile.text)?.[0]?.replace(/\.git$/, '');
    set('sourceUrl', gh, readmeFile.path);
  }

  // Licenses: package.json "license" first, else the license text; assets follow the code license when it covers both.
  const fromField = spdxFromField(pkg?.license);
  const inText = licFile ? detectLicenses(licFile.text) : [];
  const allLicTexts = texts.filter((t) => /(^|\/)(licen[cs]e|copying)[^/]*$/i.test(t.path));
  const others = new Set(allLicTexts.flatMap((t) => detectLicenses(t.text)));
  const mixed = !!licFile && (others.size > 1 || allLicTexts.some((t) => NOT_ALLOWED.test(t.text) && !/Mozilla Public License/i.test(t.text)) || (!!fromField && inText.length === 1 && inText[0] !== fromField));
  const fromText = inText.find((id) => findLicense(id)!.scope !== 'assets');
  if (fromField && pkgFile) set('codeLicense', findLicense(fromField)!.scope === 'assets' ? undefined : fromField, pkgFile.path);
  if (fromText && licFile) set('codeLicense', fromText, licFile.path);
  if (mixed) s.licenseMixed = true;
  else if (s.codeLicense && findLicense(s.codeLicense)!.scope === 'both' && !(mg && 'assetLicense' in mg)) set('assetLicense', s.codeLicense, s.sources.find((x) => x === licFile?.path || x === pkgFile?.path) ?? 'license');
  if (licFile) set('copyrightOwner', copyrightHolder(licFile.text), licFile.path);
  if (s.copyrightOwner) set('developerName', s.copyrightOwner.replace(/\s+and contributors$/i, '').slice(0, 120), licFile?.path ?? 'license');
  if (s.developerName) set('copyrightOwner', s.developerName, pkgFile?.path ?? 'package');
  if (page && html?.author) { set('developerName', html.author.slice(0, 120), page.path); set('copyrightOwner', html.author.slice(0, 200), page.path); }

  // Credit line when the license asks for one.
  const needsCredit = [s.codeLicense, s.assetLicense].some((l) => l && findLicense(l)?.attribution);
  if (needsCredit && s.title && s.copyrightOwner) {
    const lic = [...new Set([s.codeLicense, s.assetLicense].filter(Boolean))].join(' / ');
    s.attribution ??= cut(`“${s.title}” by ${s.copyrightOwner}, licensed under ${lic}.${s.sourceUrl ? ` Source: ${s.sourceUrl}` : ''}`, 1000);
  }

  set('thumbnail', pickThumbnail(files, html?.ogImage), page?.path ?? 'files');
  return s;
}
