/**
 * Starts WEB_WORKERS Next.js server processes sharing one port (Node cluster). The primary only
 * supervises: it restarts crashed workers and relays cache-tag invalidations between them.
 * WEB_WORKERS=1 (default) runs the server directly with no primary process.
 */
const cluster = require('node:cluster');
const path = require('node:path');

const workers = Math.max(1, Math.min(16, Number.parseInt(process.env.WEB_WORKERS || '1', 10) || 1));
const server = path.join(__dirname, 'server.js');

if (workers === 1 || !cluster.isPrimary) {
  require(server);
} else {
  const MSG = 'mg:revalidate-tags';
  let stopping = false;
  const fork = () => {
    const w = cluster.fork();
    w.on('message', (m) => {
      if (!m || m.type !== MSG) return;
      for (const other of Object.values(cluster.workers)) if (other && other.id !== w.id && other.isConnected()) other.send(m);
    });
  };
  for (let i = 0; i < workers; i++) fork();
  cluster.on('exit', (w, code, signal) => {
    if (stopping) return;
    console.error(JSON.stringify({ level: 'error', msg: 'web worker exited, restarting', pid: w.process.pid, code, signal }));
    setTimeout(fork, 1000);
  });
  const stop = (sig) => {
    stopping = true;
    for (const w of Object.values(cluster.workers)) w && w.process.kill(sig);
    setTimeout(() => process.exit(0), 10_000).unref();
    cluster.on('exit', () => { if (Object.keys(cluster.workers).length === 0) process.exit(0); });
  };
  process.on('SIGTERM', () => stop('SIGTERM'));
  process.on('SIGINT', () => stop('SIGINT'));
}
