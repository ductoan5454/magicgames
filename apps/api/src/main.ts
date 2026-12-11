import { loadConfig } from './config';
import { createApp } from './bootstrap';

async function main() {
  const cfg = loadConfig();
  const app = await createApp(cfg);
  await app.listen(cfg.API_PORT, '0.0.0.0');
  process.stdout.write(JSON.stringify({ ts: new Date().toISOString(), level: 'info', msg: 'api listening', port: cfg.API_PORT }) + '\n');
}
main().catch((e) => { process.stderr.write(`${e instanceof Error ? e.stack : String(e)}\n`); process.exit(1); });
