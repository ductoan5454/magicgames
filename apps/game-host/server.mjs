// Magic Games game host: a minimal, dependency-free static server for game builds.
// Runs on its own origin (e.g. https://play.example.com) so third-party game code can never read
// the main site's cookies, storage or DOM. Only the configured site origins may frame it.
import { createServer } from 'node:http';
import { createReadStream } from 'node:fs';
import { stat, realpath } from 'node:fs/promises';
import { extname, join, resolve, sep } from 'node:path';

const PORT = Number(process.env.GAME_HOST_PORT ?? 4100);
const ROOT = resolve(process.env.GAMES_DIR ?? new URL('../../games/dist', import.meta.url).pathname);
const FRAME_ANCESTORS = (process.env.GAME_HOST_FRAME_ANCESTORS ?? 'http://localhost:3000')
  .split(/[\s,]+/).filter((o) => /^https?:\/\/[a-z0-9.-]+(:\d+)?$/i.test(o));

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.avif': 'image/avif',
  '.gif': 'image/gif', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav', '.wasm': 'application/wasm',
  '.woff2': 'font/woff2', '.data': 'application/octet-stream', '.txt': 'text/plain; charset=utf-8',
};

export function securityHeaders(ext) {
  const h = {
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
    'Cross-Origin-Resource-Policy': 'cross-origin',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), serial=(), bluetooth=()',
  };
  if (ext === '.html') {
    h['Content-Security-Policy'] = [
      "default-src 'self'", "script-src 'self' 'wasm-unsafe-eval'", "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: blob:", "media-src 'self' blob:", "connect-src 'self'", "font-src 'self'",
      "object-src 'none'", "base-uri 'none'", "form-action 'none'",
      `frame-ancestors ${FRAME_ANCESTORS.length ? FRAME_ANCESTORS.join(' ') : "'none'"}`,
    ].join('; ');
  }
  return h;
}

/** Resolve a URL path to a file under ROOT, rejecting traversal, dotfiles and odd characters. */
export async function resolveSafe(root, urlPath) {
  let p;
  try { p = decodeURIComponent(urlPath); } catch { return null; }
  if (!p.startsWith('/g/')) return null;
  const rel = p.slice(3);
  if (!/^[a-z0-9][a-z0-9-]*\/[0-9A-Za-z.+-]+\/[A-Za-z0-9._/-]+$/.test(rel)) return null;
  if (rel.split('/').some((seg) => seg === '' || seg === '.' || seg === '..' || seg.startsWith('.'))) return null;
  const full = resolve(root, rel);
  if (!full.startsWith(root + sep)) return null;
  try {
    const real = await realpath(full);
    if (!real.startsWith((await realpath(root)) + sep)) return null; // symlink escape
    const st = await stat(real);
    return st.isFile() ? { path: real, size: st.size } : null;
  } catch { return null; }
}

export function createGameHost(root = ROOT) {
  return createServer(async (req, res) => {
    const url = new URL(req.url ?? '/', 'http://x');
    if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405, { Allow: 'GET, HEAD' }).end(); return; }
    if (url.pathname === '/healthz') { res.writeHead(200, { 'Content-Type': 'application/json' }).end('{"status":"ok"}'); return; }
    const file = await resolveSafe(root, url.pathname);
    if (!file) { res.writeHead(404, { 'Content-Type': 'text/plain', ...securityHeaders('') }).end('Not found'); return; }
    const ext = extname(file.path).toLowerCase();
    res.writeHead(200, {
      'Content-Type': TYPES[ext] ?? 'application/octet-stream',
      'Content-Length': file.size,
      // Versioned paths are immutable; HTML stays revalidated so a kill switch/redeploy takes effect.
      'Cache-Control': ext === '.html' ? 'no-cache' : 'public, max-age=31536000, immutable',
      ...securityHeaders(ext),
    });
    if (req.method === 'HEAD') { res.end(); return; }
    createReadStream(file.path).on('error', () => res.destroy()).pipe(res);
  });
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const server = createGameHost();
  server.listen(PORT, () => console.log(JSON.stringify({ level: 'info', msg: 'game-host listening', port: PORT, root: ROOT, frameAncestors: FRAME_ANCESTORS })));
  const shutdown = () => server.close(() => process.exit(0));
  process.on('SIGTERM', shutdown); process.on('SIGINT', shutdown);
}
