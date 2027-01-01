import { readConfig } from './config';
import { createRealtime } from './server';
import { PgStore } from './store';

const cfg = readConfig(process.env), app = createRealtime(cfg, new PgStore(cfg.databaseUrl));
app.start().then((port) => console.log(JSON.stringify({ level: 'info', msg: 'realtime server ready', port })), (e: Error) => { console.error(JSON.stringify({ level: 'error', msg: 'cannot start', error: e.message })); process.exit(1); });
let going = false;
for (const sig of ['SIGTERM', 'SIGINT'] as const) process.on(sig, () => { if (going) return; going = true; app.stop().then(() => process.exit(0), () => process.exit(1)); });
