#!/usr/bin/env node
// Builds first-party games as upload packages for other portals (docs/PORTALS.md). The site's own build is not touched.
// Usage: node scripts/build-portal.mjs <crazygames|gamedistribution> <out dir> <slug[=GameDistribution game id]>...
import { build } from 'esbuild';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const src = join(root, 'games/originals/src');
const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const run = `function run(){var s=document.createElement('script');s.src='game.js';document.body.appendChild(s)}`;

/** Loads the portal's SDK first, then the game; the game starts anyway when the SDK is blocked or slow. */
const BOOT = {
  crazygames: () => `<script src="https://sdk.crazygames.com/crazygames-sdk-v3.js"></script>
<script>${run}
(function(){var done=false;function go(){if(done)return;done=true;try{CrazyGames.SDK.game.loadingStart()}catch(e){}run()}
setTimeout(go,5000);try{CrazyGames.SDK.init().then(go,go)}catch(e){go()}})()</script>`,
  gamedistribution: (gameId) => `<script>window.GD_OPTIONS={gameId:${JSON.stringify(gameId)},onEvent:function(e){if(window.onGdEvent)window.onGdEvent(e.name)}};</script>
<script async id="gamedistribution-jssdk" src="https://html5.api.gamedistribution.com/main.min.js"></script>
<script>${run}
run()</script>`,
};

const [portal, out, ...games] = process.argv.slice(2);
if (!Object.hasOwn(BOOT, portal ?? '') || !out || games.length === 0) {
  console.error('Usage: build-portal.mjs <crazygames|gamedistribution> <out dir> <slug[=game id]>...');
  process.exit(1);
}

for (const arg of games) {
  const [slug, gameId = ''] = arg.split('=');
  if (!/^[a-z0-9-]+$/.test(slug)) throw new Error(`Bad slug: ${slug}`);
  const m = JSON.parse(await readFile(join(src, slug, 'game.json'), 'utf8'));
  if (m.held) throw new Error(`${slug} is held: ${m.held}`);
  if (portal === 'gamedistribution' && !/^[a-f0-9]{32}$/i.test(gameId)) console.warn(`${slug}: no GameDistribution game id yet, ads stay off (test build only)`);
  const res = await build({
    entryPoints: [join(src, slug, 'main.ts')], bundle: true, minify: true, format: 'iife', target: ['es2020'],
    write: false, legalComments: 'eof', logLevel: 'warning',
    plugins: [{
      name: 'portal', setup(b) {
        b.onResolve({ filter: /^@magic-games\/game-sdk$/ }, () => ({ path: join(root, `packages/game-sdk/src/portals/${portal}.ts`) }));
        // Portals refuse builds that advertise another site: the arch over the kart tracks carries our name.
        b.onLoad({ filter: /[\\/]lib[\\/]kart3d\.ts$/ }, async (a) => ({ contents: (await readFile(a.path, 'utf8')).replaceAll('MAGIC GAMES', 'GRAND PRIX'), loader: 'ts' }));
      },
    }],
  });
  const js = res.outputFiles[0].text;
  if (/magic ?games\.games|MAGIC GAMES/i.test(js)) throw new Error(`${slug}: the build still names our site`);
  const dest = join(out, slug);
  await rm(dest, { recursive: true, force: true });
  await mkdir(dest, { recursive: true });
  await writeFile(join(dest, 'game.js'), js);
  await writeFile(join(dest, 'index.html'), `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover">
<title>${esc(m.title)}</title>
<style>html,body{margin:0;height:100%;background:#0B1020;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none}</style>
</head><body>${BOOT[portal](gameId)}</body></html>`);
  console.log(`built ${portal}/${slug} (${(js.length / 1024).toFixed(0)} KiB)`);
}
