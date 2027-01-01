import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { WebSocketServer, type WebSocket } from 'ws';
import { cleanName, isJob, PROTOCOL, readClient, starter, TICK, type ServerMsg } from '@magic-games/tro-bac';
import { checkPassword, hashPassword, issue, Limiter, same, verify } from './auth';
import { Channel, character, type Player } from './channel';
import type { Config } from './config';
import type { Store } from './store';

const log = (level: 'info' | 'error', msg: string, o: object = {}): void => { console.log(JSON.stringify({ time: new Date().toISOString(), level, msg, ...o })); };
type Bye = Extract<ServerMsg, { t: 'bye' }>['why'];
interface Seat { p: Player; ch: Channel }

export function createRealtime(cfg: Config, store: Store) {
  const channels = new Map<number, Channel>(), seats = new Map<number, Seat>(), joining = new Set<number>();
  // A whole office or a mobile network can share one address, so these are wide; guessing a password is held back per account.
  const byIp = new Limiter(100, 10 * 60e3), bySignup = new Limiter(50, 60 * 60e3), byAccount = new Limiter(8, 10 * 60e3), bySocket = new Limiter(60, 60e3);
  const stats = { out: 0, messages: 0, late: 0, slowest: 0 }; let closing = false, decoy = '';

  // ---------------------------------------------------------------- web
  const file = (name: string) => { try { const b = readFileSync(join(cfg.publicDir, name)); return { b, z: gzipSync(b) }; } catch { return null; } };
  const pages = new Map([['/', { f: file('index.html'), type: 'text/html; charset=utf-8' }], ['/app.js', { f: file('app.js'), type: 'text/javascript; charset=utf-8' }]]);
  const sockets = cfg.origins.map((o) => o.replace(/^http/, 'ws')).join(' ');
  const HEAD = { 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'X-Robots-Tag': 'noindex, nofollow', 'Content-Security-Policy': `default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self' ${sockets}; base-uri 'none'; form-action 'none'; frame-ancestors 'none'` };
  const json = (res: ServerResponse, code: number, body: object): void => { res.writeHead(code, { ...HEAD, 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }).end(JSON.stringify(body)); };
  /** The nearest proxy appends the real address last, so earlier entries (which a visitor can invent) are ignored. */
  const ip = (req: IncomingMessage): string => (cfg.trustProxy && String(req.headers['x-forwarded-for'] ?? '').split(',').pop()?.trim()) || req.socket.remoteAddress || '?';
  const body = (req: IncomingMessage): Promise<Record<string, unknown> | null> => new Promise((ok) => {
    let n = 0; const parts: Buffer[] = [];
    req.on('data', (c: Buffer) => { n += c.length; if (n > 2048) { ok(null); req.destroy(); } else parts.push(c); });
    req.on('end', () => { try { const v = JSON.parse(Buffer.concat(parts).toString()) as unknown; ok(v && typeof v === 'object' ? v as Record<string, unknown> : null); } catch { ok(null); } }); req.on('error', () => ok(null));
  });
  const fair = (req: IncomingMessage): boolean => cfg.origins.includes(String(req.headers.origin ?? ''));

  async function account(req: IncomingMessage, res: ServerResponse, fresh: boolean): Promise<void> {
    if (!fair(req) || !String(req.headers['content-type']).startsWith('application/json')) return json(res, 403, { error: 'Yêu cầu không hợp lệ' });
    const who = ip(req); if (!byIp.take(who)) return json(res, 429, { error: 'Thử quá nhiều lần. Chờ 10 phút rồi thử lại' });
    const b = await body(req), name = typeof b?.name === 'string' ? cleanName(b.name) : null, password = typeof b?.password === 'string' ? b.password : '';
    if (!name) return json(res, 400, { error: 'Tên gồm 3 đến 16 chữ hoặc số' });
    if (password.length < 8 || password.length > 100) return json(res, 400, { error: 'Mật khẩu cần ít nhất 8 ký tự' });
    if (fresh) {
      if (!cfg.inviteCode || typeof b?.invite !== 'string' || !same(b.invite.trim(), cfg.inviteCode)) return json(res, 403, { error: 'Mã mời không đúng' });
      const job = b.job ?? 'blade'; if (!isJob(job)) return json(res, 400, { error: 'Chọn một lớp nhân vật' });
      if (!bySignup.take(who)) return json(res, 429, { error: 'Tạo quá nhiều tài khoản. Thử lại sau' });
      const a = await store.create(name, await hashPassword(password), starter(job)); if (!a) return json(res, 409, { error: 'Tên này đã có người dùng' });
      return json(res, 201, { token: issue(a.id, cfg.tokenSecret), name });
    }
    const key = name.toLocaleLowerCase('vi'); if (!byAccount.take(key)) return json(res, 429, { error: 'Sai quá nhiều lần. Chờ 10 phút rồi thử lại' });
    const a = await store.byName(name); decoy ||= await hashPassword(randomUUID());
    // An unknown name costs the same time as a wrong password, so names cannot be probed.
    const ok = await checkPassword(password, a?.hash ?? decoy); if (!a || !ok) return json(res, 401, { error: 'Sai tên hoặc mật khẩu' });
    byAccount.clear(key); json(res, 200, { token: issue(a.id, cfg.tokenSecret), name: a.name });
  }
  const http = createServer((req, res) => {
    void (async () => {
      const path = (req.url ?? '/').split('?')[0]!;
      if (req.method === 'POST' && (path === '/api/register' || path === '/api/login')) return account(req, res, path === '/api/register');
      if (req.method !== 'GET' && req.method !== 'HEAD') return json(res, 405, { error: 'method' });
      if (path === '/healthz') return json(res, 200, { ok: true });
      if (path === '/readyz') { await store.ping(); return json(res, closing ? 503 : 200, { ok: !closing }); }
      if (path === '/metrics') return cfg.metricsToken && same(String(req.headers.authorization ?? ''), `Bearer ${cfg.metricsToken}`) ? json(res, 200, measure()) : json(res, 404, { error: 'not found' });
      const page = pages.get(path); if (!page?.f) return json(res, 404, { error: 'not found' });
      const zip = /\bgzip\b/.test(String(req.headers['accept-encoding'])), data = zip ? page.f.z : page.f.b;
      res.writeHead(200, { ...HEAD, 'Content-Type': page.type, 'Content-Length': data.length, 'Cache-Control': 'no-cache', Vary: 'Accept-Encoding', ...(zip ? { 'Content-Encoding': 'gzip' } : {}) }).end(req.method === 'HEAD' ? undefined : data);
    })().catch((e: Error) => { log('error', 'request failed', { error: e.message }); if (!res.headersSent) json(res, 500, { error: 'Máy chủ đang bận, thử lại sau' }); else res.destroy(); });
  });
  http.headersTimeout = 10_000; http.requestTimeout = 15_000;

  // ---------------------------------------------------------------- sockets
  const wss = new WebSocketServer({ noServer: true, maxPayload: 1024, perMessageDeflate: false });
  http.on('upgrade', (req, socket, head) => {
    const no = (line: string) => { socket.end(`HTTP/1.1 ${line}\r\nConnection: close\r\n\r\n`); }; socket.on('error', () => socket.destroy());
    if (closing || req.url !== '/ws') return no('404 Not Found'); if (!fair(req)) return no('403 Forbidden'); if (!bySocket.take(ip(req))) return no('429 Too Many Requests');
    if (wss.clients.size > cfg.maxPlayers * 1.5) return no('503 Service Unavailable');
    wss.handleUpgrade(req, socket, head, (ws) => accept(ws));
  });
  const post = (ws: WebSocket, m: ServerMsg): void => { if (ws.readyState !== ws.OPEN) return; const d = JSON.stringify(m); stats.out += d.length; stats.messages++; ws.send(d); };
  const bye = (ws: WebSocket, why: Bye): void => { post(ws, { t: 'bye', why }); ws.close(4000, why); setTimeout(() => ws.terminate(), 3000).unref(); };

  function room(want?: number): Channel | null {
    const free = (c: Channel) => c.players.size < cfg.channelSize; const w = want ? channels.get(want) : undefined; if (w && free(w)) return w;
    const best = [...channels.values()].filter(free).sort((a, b) => b.players.size - a.players.size)[0]; if (best) return best;
    if (seats.size >= cfg.maxPlayers) return null;
    let id = 1; while (channels.has(id)) id++; const c = new Channel(id); channels.set(id, c); return c;
  }
  async function enter(ws: WebSocket, account: number, want?: number): Promise<Seat | null> {
    const wire = { send: (m: ServerMsg) => { if (ws.bufferedAmount > 2 ** 20) { bye(ws, 'slow'); return; } post(ws, m); }, waiting: () => ws.bufferedAmount };
    const old = seats.get(account), welcome = (q: Seat) => wire.send({ t: 'hi', id: q.p.h.id, name: q.p.h.name, ch: q.ch.id, rnd: 0, people: seats.size });
    if (old) { const before = sockOf.get(old.p); if (before) { sockOf.delete(old.p); bye(before, 'other'); } sockOf.set(old.p, ws); welcome(old); old.ch.resume(old.p, wire); return old; }
    if (seats.size >= cfg.maxPlayers) { bye(ws, 'full'); return null; }
    if (joining.has(account)) { bye(ws, 'closing'); return null; }
    joining.add(account);
    try {
      const session = randomUUID(), c = await store.claim(account, session); if (!c) { bye(ws, 'auth'); return null; }
      if (ws.readyState !== ws.OPEN || closing) return null;
      const ch = room(want); if (!ch) { bye(ws, 'full'); return null; }
      const p = ch.join(account, session, c.name, c.character, wire), seat = { p, ch }; seats.set(account, seat); sockOf.set(p, ws); welcome(seat); return seat;
    } finally { joining.delete(account); }
  }
  const sockOf = new Map<Player, WebSocket>(), awake = new WeakSet<WebSocket>();
  function accept(ws: WebSocket): void {
    let seat: Seat | null = null, asked = false, tokens = 120, last = Date.now(); awake.add(ws); const wait = setTimeout(() => { if (!seat) bye(ws, 'auth'); }, 10_000);
    ws.on('pong', () => awake.add(ws)); ws.on('error', () => ws.terminate());
    ws.on('message', (data, binary) => {
      const now = Date.now(); tokens = Math.min(120, tokens + (now - last) * 0.06) - 1; last = now; if (tokens < 0) { bye(ws, 'flood'); return; }
      const m = binary ? null : readClient(String(data)); if (!m) { tokens -= 5; return; }
      if (seat) { if (sockOf.get(seat.p) === ws) seat.ch.handle(seat.p, m, now); return; }
      if (m.t !== 'hi' || asked) return; asked = true; clearTimeout(wait);
      if (m.v !== PROTOCOL) { bye(ws, 'version'); return; }
      const id = verify(m.token, cfg.tokenSecret, now); if (id === null) { bye(ws, 'auth'); return; }
      enter(ws, id, m.ch).then((q) => { seat = q; if (q && ws.readyState !== ws.OPEN && sockOf.get(q.p) === ws) { sockOf.delete(q.p); q.ch.drop(q.p); } }, (e: Error) => { log('error', 'join failed', { account: id, error: e.message }); bye(ws, 'closing'); });
    });
    ws.on('close', () => { clearTimeout(wait); if (seat && sockOf.get(seat.p) === ws) { sockOf.delete(seat.p); seat.ch.drop(seat.p); } });
  }

  // ---------------------------------------------------------------- time
  const keep = async (p: Player): Promise<void> => {
    try { if (!await store.save(p.account, p.session, character(p.h))) log('error', 'save ignored: character is in use elsewhere', { account: p.account }); } catch (e) { log('error', 'save failed', { account: p.account, error: (e as Error).message }); p.saved = 0; throw e; }
  };
  let due = performance.now(), told = 0; const leaving = new Set<Promise<void>>();
  const loop = setInterval(() => {
    const t0 = performance.now(); let n = 0;
    while (due <= t0 && n++ < 3) {
      due += TICK * 1000;
      for (const c of channels.values()) {
        const a = performance.now(); c.tick(Date.now()); c.busy = c.busy * 0.98 + (performance.now() - a) * 0.02;
        for (const p of c.players) {
          if (!p.wire && p.gone <= 0 && !joining.has(p.account)) {
            // Saved first, then freed: joining again waits until the save is done.
            joining.add(p.account); c.remove(p); seats.delete(p.account);
            const w: Promise<void> = retry(() => keep(p)).finally(() => { joining.delete(p.account); leaving.delete(w); }); leaving.add(w);
          } else if (c.s.time - p.saved > 30) { p.saved = c.s.time; keep(p).catch(() => undefined); }
        }
        c.empty = c.players.size ? 0 : c.empty + TICK; if (c.empty > 60) channels.delete(c.id);
      }
    }
    const took = performance.now() - t0; stats.slowest = Math.max(stats.slowest, took); if (due < t0) { stats.late++; due = t0 + TICK * 1000; }
    if (seats.size !== told && t0 % 2000 < 60) { told = seats.size; for (const { p } of seats.values()) p.wire?.send({ t: 'people', n: told }); }
  }, 10);
  const beat = setInterval(() => { for (const ws of wss.clients) { if (!awake.has(ws)) { ws.terminate(); continue; } awake.delete(ws); ws.ping(); } }, 15_000);
  async function retry(f: () => Promise<void>): Promise<void> { for (let i = 0; i < 5; i++) { try { return await f(); } catch { await new Promise((ok) => setTimeout(ok, 500 * 2 ** i)); } } log('error', 'gave up saving a character'); }
  const measure = () => ({ players: seats.size, sockets: wss.clients.size, channels: [...channels.values()].map((c) => ({ id: c.id, players: c.players.size, tickMs: +c.busy.toFixed(3) })), bytesOut: stats.out, messagesOut: stats.messages, lateTicks: stats.late, slowestTickMs: +stats.slowest.toFixed(1), memoryMb: Math.round(process.memoryUsage().rss / 2 ** 20), cpuMs: Math.round(process.cpuUsage().user / 1000 + process.cpuUsage().system / 1000) });

  return {
    http, measure, channels,
    async start(): Promise<number> { await store.ready(); await new Promise<void>((ok) => http.listen(cfg.port, ok)); const a = http.address(); return typeof a === 'object' && a ? a.port : cfg.port; },
    /** Stops cleanly: nobody new, everyone saved, then the connections close. */
    async stop(): Promise<void> {
      closing = true; clearInterval(loop); clearInterval(beat); await Promise.all([...leaving, ...[...seats.values()].map(({ p }) => retry(() => keep(p)))]);
      for (const ws of wss.clients) bye(ws, 'closing'); await new Promise((ok) => setTimeout(ok, 100)); for (const ws of wss.clients) ws.terminate();
      http.closeAllConnections(); await new Promise((ok) => http.close(ok)); await store.close();
    },
  };
}
