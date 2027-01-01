#!/usr/bin/env node
// Bundles one prototype from games/originals/prototypes/<slug> into a single HTML file that opens anywhere.
// Prototypes are kept out of games/originals/src, so they are never published by games:build or the seed.
// Usage: node scripts/build-prototype.mjs <slug> <out.html> "<title>" ["<description>"]
import { build } from 'esbuild';
import { writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const [slug, out, title = slug, about = ''] = process.argv.slice(2);
if (!slug || !out || !/^[a-z0-9-]+$/.test(slug)) { console.error('Usage: build-prototype.mjs <slug> <out.html> "<title>"'); process.exit(1); }
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const res = await build({ entryPoints: [join(root, 'games/originals/prototypes', slug, 'main.ts')], bundle: true, minify: true, format: 'iife', target: ['es2020'], write: false, legalComments: 'eof', logLevel: 'warning' });
const js = res.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
await writeFile(out, `<!DOCTYPE html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no"><title>${esc(title)}</title>${about ? `<meta name="claude:search" content="${esc(about)}">` : ''}<style>html,body{margin:0;height:100%;background:#0B1020}</style></head><body><script>Object.defineProperty(navigator,"language",{get:()=>"vi"});</script><script>${js}</script></body></html>`);
console.log(`built ${out} (${(js.length / 1024).toFixed(0)} KiB)`);
