// Bundles the server to dist/server.mjs and the browser client to dist/public/ (index.html + app.js).
import { build } from 'esbuild';
import { copyFile, mkdir, rm } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url)), out = join(here, 'dist'), game = join(here, '../../games/originals/prototypes/tro-bac');
await rm(out, { recursive: true, force: true }); await mkdir(join(out, 'public'), { recursive: true });
await build({ entryPoints: [join(here, 'src/main.ts')], bundle: true, platform: 'node', target: 'node22', format: 'esm', outfile: join(out, 'server.mjs'), external: ['pg', 'ws'], logLevel: 'warning' });
await build({ entryPoints: [join(game, 'online.ts')], bundle: true, minify: true, format: 'iife', target: ['es2020'], outfile: join(out, 'public/app.js'), legalComments: 'eof', logLevel: 'warning' });
await copyFile(join(game, 'online.html'), join(out, 'public/index.html'));
console.log('built apps/realtime/dist');
if (process.argv.includes('--load')) await build({ entryPoints: [join(here, 'load/load.ts')], bundle: true, platform: 'node', target: 'node22', format: 'esm', outfile: join(out, 'load.mjs'), external: ['pg', 'ws'], logLevel: 'warning' });
