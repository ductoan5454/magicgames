/**
 * Simulated players: each one signs in, plays with the built-in helper and answers like a real browser.
 * Run against a THROWAWAY server and database only, because it creates accounts. See docs/ONLINE-RPG.md.
 *   node load.mjs  URL=ws://127.0.0.1:4200/ws ORIGIN=... PLAYERS=300 SECONDS=60 (all from the environment)
 */
import { WebSocket } from 'ws';
import { auto, JOB_LIST, Mirror, PROTOCOL, SLOTS, starter, stepHero, type ServerMsg } from '@magic-games/tro-bac';
import { issue } from '../src/auth';
import { PgStore } from '../src/store';

const e = process.env, URL_ = e.URL ?? 'ws://127.0.0.1:4200/ws', N = Number(e.PLAYERS ?? 100), FROM = Number(e.FROM ?? 0), SECONDS = Number(e.SECONDS ?? 40), secret = e.REALTIME_TOKEN_SECRET!, db = new PgStore(e.DATABASE_URL!);
await db.ready();
const wait = (ms: number) => new Promise((ok) => setTimeout(ok, ms)), pings: number[] = [], gaps: number[] = [], errs: number[] = []; let bytes = 0, byes = 0, kills = 0, measuring = false, on = 0;
async function bot(i: number): Promise<void> {
  const name = `Bot${String(FROM + i).padStart(4, '0')}`, a = await db.create(name, 'none', starter(JOB_LIST[i % 3]!)) ?? await db.byName(name), ws = new WebSocket(URL_, { origin: e.ORIGIN, headers: { 'X-Forwarded-For': `10.1.${(FROM + i) >> 8}.${(FROM + i) & 255}` } });
  let v: Mirror | null = null, q = 0, last = 0, k0 = -1; const send = (m: object) => { if (ws.readyState === ws.OPEN) ws.send(JSON.stringify(m)); };
  ws.on('open', () => send({ t: 'hi', token: issue(a!.id, secret), v: PROTOCOL })); ws.on('error', () => undefined);
  ws.on('message', (d) => {
    const raw = String(d), m = JSON.parse(raw) as ServerMsg, now = performance.now(); if (measuring) bytes += raw.length;
    if (m.t === 'hi') { v = new Mirror(m.id, m.name); on++; } else if (m.t === 'bye') { byes++; if (measuring) console.error('bye', m.why); } else if (m.t === 'pong') { if (measuring) pings.push(now - m.n); } else if (m.t === 'bag') v?.bag(m.gear, m.bag);
    else if (m.t === 's' && v) { if (measuring && last) gaps.push(now - last); last = now; const h = v.s.hero, x = h.x, z = h.z; v.apply(m, now); v.s.events.length = 0; if (measuring) errs.push(Math.hypot(h.x - x, h.z - z)); if (k0 < 0 || !measuring) k0 = h.kills; else { kills += h.kills - k0; k0 = h.kills; } }
  });
  await wait(Math.random() * 50); let n = 0;
  const t = setInterval(() => {
    if (!v) return; const now = performance.now(), s = v.s, g = auto(s, s.hero, true); n++;
    v.note(++q, now); send({ t: 'in', q, x: +g.mx.toFixed(3), z: +g.mz.toFixed(3), a: g.attack ? 1 : 0, g: g.target ?? 0 }); if (g.skill >= 0) send({ t: 'skill', n: g.skill }); if (g.potion) send({ t: 'potion' });
    stepHero(s, s.hero, 0.05, g); v.glide(0.05); v.track(now);
    if (n % 40 === 0) send({ t: 'ping', n: now }); if (n % 200 === 0 && s.hero.bag.length) { send({ t: 'best' }); send({ t: 'junk' }); } if (n % 100 === 0) { if (s.hero.points) send({ t: 'spend', k: (['str', 'vit', 'fire'] as const)[n / 100 % 3] }); const i = s.hero.gear[SLOTS[n / 100 % 4]!]; if (i) send({ t: 'forge', id: i.id }); }
    if (n % 600 === i % 600) send({ t: 'chat', to: 'all', s: 'xin chào mọi người' });
  }, 50);
  setTimeout(() => { clearInterval(t); ws.close(); }, (N * 0.012 + 5 + SECONDS) * 1000);
}
for (let i = 0; i < N; i++) { void bot(i); await wait(12); }
await wait(5000); measuring = true; await wait((SECONDS - 2) * 1000); measuring = false;
const p = (a: number[], k: number) => +(a.sort((x, y) => x - y)[Math.floor(a.length * k)] ?? 0).toFixed(1);
console.log(JSON.stringify({ players: N, joined: on, turnedAway: byes, kills, kbPerPlayerPerSecond: +(bytes / 1024 / N / (SECONDS - 2)).toFixed(2), answerMs: { p50: p(pings, 0.5), p95: p(pings, 0.95), p99: p(pings, 0.99) }, snapshotGapMs: { p50: p(gaps, 0.5), p95: p(gaps, 0.95), p99: p(gaps, 0.99) }, correctionM: { p50: p(errs, 0.5), p99: +(errs[Math.floor(errs.length * 0.99)] ?? 0).toFixed(2) } }));
await wait(4000); await db.close(); process.exit(0);
