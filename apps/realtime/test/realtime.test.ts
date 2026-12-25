import { afterEach, describe, expect, it } from 'vitest';
import { WebSocket } from 'ws';
import { PROTOCOL, type ClientMsg, type ServerMsg } from '@magic-games/tro-bac';
import { checkPassword, hashPassword, issue, Limiter, verify } from '../src/auth';
import { readConfig, type Config } from '../src/config';
import { createRealtime } from '../src/server';
import { MemoryStore, PgStore, type Store } from '../src/store';

const ORIGIN = 'http://game.test', SECRET = 's'.repeat(40);
const cfg = (o: Partial<Config> = {}): Config => ({ port: 0, databaseUrl: '', tokenSecret: SECRET, origins: [ORIGIN], inviteCode: 'lua-am', trustProxy: true, channelSize: 30, maxPlayers: 300, metricsToken: 'm'.repeat(20), publicDir: '/nowhere', ...o });
const wait = (ms: number) => new Promise((ok) => setTimeout(ok, ms));
const apps: ReturnType<typeof createRealtime>[] = [];
afterEach(async () => { await Promise.all(apps.splice(0).map((a) => a.stop())); });
async function boot(o: Partial<Config> = {}, store: Store = new MemoryStore()) {
  const app = createRealtime(cfg({ port: 0, ...o }), store); apps.push(app); const port = await app.start(); let n = 0;
  const post = async (path: string, body: object, h: Record<string, string> = {}) => { const r = await fetch(`http://127.0.0.1:${port}${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: ORIGIN, 'X-Forwarded-For': `spoof, 10.0.0.${++n % 250}`, ...h }, body: JSON.stringify(body) }); return { code: r.status, body: await r.json() as { token?: string; error?: string } }; };
  const user = async (name: string) => (await post('/api/register', { name, password: 'mat-khau-dai', invite: 'lua-am' })).body.token!;
  const join = async (token: string, ch?: number) => {
    const ws = new WebSocket(`ws://127.0.0.1:${port}/ws`, { origin: ORIGIN }), got: ServerMsg[] = []; ws.on('message', (d) => got.push(JSON.parse(String(d)) as ServerMsg)); ws.on('error', () => undefined);
    const send = (m: ClientMsg) => ws.send(JSON.stringify(m)); await new Promise((ok) => ws.once('open', ok)); send({ t: 'hi', token, v: PROTOCOL, ch });
    const find = async <T extends ServerMsg['t']>(t: T, ok: (m: Extract<ServerMsg, { t: T }>) => boolean = () => true) => { for (let i = 0; i < 150; i++) { const m = got.find((v) => v.t === t && ok(v as Extract<ServerMsg, { t: T }>)); if (m) return m as Extract<ServerMsg, { t: T }>; await wait(20); } throw new Error(`no ${t}: ${JSON.stringify(got.filter((v) => v.t !== 's')).slice(0, 300)}`); };
    return { ws, got, send, find };
  };
  return { app, port, post, user, join };
}

describe('sign-in', () => {
  it('hashes passwords and signs passes that expire', async () => {
    const h = await hashPassword('mật khẩu'); expect(await checkPassword('mật khẩu', h)).toBe(true); expect(await checkPassword('khác', h)).toBe(false); expect(await checkPassword('x', 'junk')).toBe(false);
    const t = issue(7, SECRET, 1000, 500); expect(verify(t, SECRET, 1200)).toBe(7); expect(verify(t, SECRET, 1600)).toBeNull(); expect(verify(t, 'o'.repeat(40), 1200)).toBeNull(); expect(verify(t.replace(/^./, 'x'), SECRET, 1200)).toBeNull(); expect(verify('', SECRET)).toBeNull();
    const l = new Limiter(2, 100); expect([l.take('a', 0), l.take('a', 1), l.take('a', 2), l.take('a', 200)]).toEqual([true, true, false, true]);
  });
  it('needs the invitation code, a free name and the right origin', async () => {
    const { post } = await boot(), good = { name: 'Lan Anh', password: 'mat-khau-dai', invite: 'lua-am' };
    expect((await post('/api/register', { ...good, invite: 'sai' })).code).toBe(403); expect((await post('/api/register', { ...good, password: 'ngan' })).code).toBe(400); expect((await post('/api/register', good, { Origin: 'http://evil.test' })).code).toBe(403);
    expect((await post('/api/register', good)).code).toBe(201); expect((await post('/api/register', { ...good, name: 'LAN ANH' })).code).toBe(409);
    expect((await post('/api/login', { name: 'lan anh', password: 'mat-khau-dai' })).code).toBe(200); expect((await post('/api/login', { name: 'lan anh', password: 'mat-khau-sai' })).code).toBe(401); expect((await post('/api/login', { name: 'khong co', password: 'mat-khau-sai' })).code).toBe(401);
    const codes = []; for (let i = 0; i < 9; i++) codes.push((await post('/api/login', { name: 'lan anh', password: 'mat-khau-sai' })).code); expect(codes.at(-1)).toBe(429);
  });
  it('closes sign-up when there is no code, and refuses to start without secrets', async () => {
    const { post } = await boot({ inviteCode: '' }); expect((await post('/api/register', { name: 'Lan Anh', password: 'mat-khau-dai', invite: '' })).code).toBe(403);
    expect(() => readConfig({})).toThrow(/DATABASE_URL/); expect(() => readConfig({ DATABASE_URL: 'x', REALTIME_TOKEN_SECRET: 'short' })).toThrow(/REALTIME_TOKEN_SECRET/); expect(() => readConfig({ DATABASE_URL: 'x', REALTIME_TOKEN_SECRET: 'change-me'.repeat(9), REALTIME_ORIGINS: 'x' })).toThrow();
  });
});

describe('playing together', () => {
  it('starts each player on the path they chose, and refuses one that does not exist', async () => {
    const { post, join } = await boot(), good = { password: 'mat-khau-dai', invite: 'lua-am' }; expect((await post('/api/register', { ...good, name: 'Sai', job: 'gm' })).code).toBe(400);
    const p = await join((await post('/api/register', { ...good, name: 'Xa Thu', job: 'bow' })).body.token!), q = await join((await post('/api/register', { ...good, name: 'Den Nho', job: 'lamp' })).body.token!), hp = await p.find('hi');
    expect((await p.find('s', (m) => !!m.n)).n!.at(-1)).toBe(1); expect((await p.find('bag')).gear.weapon!.name).toContain('Cung'); expect((await q.find('bag')).gear.weapon!.name).toContain('Đèn'); await q.find('s', (m) => !!m.h?.some((r) => r[0] === hp.id && r.at(-1) === 1));
  });
  it('shows players to each other, moves them, and carries chat and parties', async () => {
    const { user, join } = await boot();
    const b = await join(await user('Bao')), c = await join(await user('Chi')), hb = await b.find('hi'), hc = await c.find('hi'); expect(hb.ch).toBe(hc.ch);
    await b.find('s', (m) => !!m.h?.some((r) => r[0] === hc.id && r.includes('Chi')));
    const x0 = (await b.find('s')).me[0]!; b.send({ t: 'in', q: 1, x: 1, z: 0, a: 0, g: 0 }); await wait(400); b.send({ t: 'in', q: 2, x: 0, z: 0, a: 0, g: 0 }); await b.find('s', (m) => m.q === 2 && m.me[0]! > x0 + 20);
    c.send({ t: 'chat', to: 'all', s: 'xin <b>chào</b>' }); expect((await b.find('chat', (m) => m.to === 'all')).s).toBe('xin <b>chào</b>');
    // Nobody can join a party without an invitation.
    c.send({ t: 'party', k: 'accept', id: hb.id }); await c.find('chat', (m) => m.s.includes('hết hạn'));
    b.send({ t: 'party', k: 'invite', id: hc.id }); expect((await c.find('invite')).name).toBe('Bao'); c.send({ t: 'party', k: 'accept', id: hb.id }); expect((await b.find('party', (m) => m.m.length === 2)).m.map((o) => o.name).sort()).toEqual(['Bao', 'Chi']);
    c.send({ t: 'party', k: 'leave', id: 0 }); await b.find('party', (m) => m.m.length === 0);
    for (let i = 0; i < 8; i++) c.send({ t: 'chat', to: 'all', s: `spam ${i}` }); await c.find('chat', (m) => m.s.includes('nhanh quá')); await wait(100); expect(b.got.filter((m) => m.t === 'chat' && m.s.startsWith('spam')).length).toBeLessThan(6);
  });
  it('turns away bad passes, wrong origins, wrong versions and floods', async () => {
    const { port, user, join } = await boot(); expect((await (await join('nope.nope')).find('bye')).why).toBe('auth');
    const ws = new WebSocket(`ws://127.0.0.1:${port}/ws`, { origin: 'http://evil.test' }); expect(await new Promise((ok) => ws.on('error', (e) => ok(e.message)))).toContain('403');
    const f = await join(await user('Flood')); await f.find('hi'); for (let i = 0; i < 400; i++) f.ws.send('{"t":"ping","n":1}'); expect((await f.find('bye')).why).toBe('flood');
  });
  it('keeps one hero per account: a second window takes over, and progress survives leaving', async () => {
    const store = new MemoryStore(), one = await boot({}, store), token = await one.user('Dung'), a = await one.join(token), ha = await a.find('hi'), hero = () => [...one.app.channels.values()][0]!.s.heroes[0]!; hero().gold = 777; hero().lv = 5;
    const b = await one.join(token), hb = await b.find('hi'); expect((await a.find('bye')).why).toBe('other'); expect(hb.id).toBe(ha.id); expect([...one.app.channels.values()][0]!.s.heroes).toHaveLength(1);
    // The old window may no longer steer.
    if (a.ws.readyState === a.ws.OPEN) a.send({ t: 'in', q: 99, x: 1, z: 0, a: 0, g: 0 }); await apps.pop()!.stop();
    const two = await boot({}, store), c = await two.join(token); await c.find('s', (m) => m.n?.[0] === 5 && m.n[6] === 777); const bag = await c.find('bag'); expect(bag.gear.weapon?.name).toBeTruthy();
  });
  it('opens a second channel when the first is full, and stops at the player limit', async () => {
    const { user, join } = await boot({ channelSize: 2, maxPlayers: 3 }), got: number[] = []; for (const n of ['Mot', 'Hai', 'Baa']) got.push((await (await join(await user(n))).find('hi')).ch); expect(got).toEqual([1, 1, 2]);
    // One seat is free in channel 2, but the server as a whole is full.
    expect((await (await join(await user('Bon'))).find('bye')).why).toBe('full');
  });
  it('serves health to anyone and numbers only with the token', async () => {
    const { port } = await boot(), get = (p: string, h = {}) => fetch(`http://127.0.0.1:${port}${p}`, { headers: h }); expect((await get('/healthz')).status).toBe(200); expect((await get('/readyz')).status).toBe(200); expect((await get('/metrics')).status).toBe(404); expect((await get('/metrics', { Authorization: `Bearer ${'m'.repeat(20)}` })).status).toBe(200); expect((await get('/../package.json')).status).toBe(404);
  });
});

describe.skipIf(!process.env.REALTIME_TEST_DATABASE_URL)('PostgreSQL', () => {
  it('stores characters, keeps names unique and ignores saves from an older session', async () => {
    const url = process.env.REALTIME_TEST_DATABASE_URL!; if (!/test/.test(new URL(url).pathname)) throw new Error('the test database name must contain "test"');
    const db = new PgStore(url); await Promise.all([db.ready(), db.ready()]); const name = `T${Date.now() % 1e9}`, a = (await db.create(name, 'h'))!; expect(await db.create(name.toLowerCase(), 'h')).toBeNull();
    expect((await db.claim(a.id, 'one'))!.character.hero).toBeUndefined(); const hero = { job: 'lamp' as const, lv: 3, xp: 1, points: 0, stats: { str: 0, vit: 0, fire: 0 }, gear: {}, bag: [], gold: 5, stone: 1, potions: 2 };
    expect(await db.save(a.id, 'one', { hero, kills: 4, wins: 1 })).toBe(true); expect((await db.claim(a.id, 'two'))!.character).toEqual({ hero, kills: 4, wins: 1 }); expect(await db.save(a.id, 'one', { hero: { ...hero, gold: 9999 }, kills: 4, wins: 1 })).toBe(false); expect((await db.claim(a.id, 'three'))!.character.hero!.gold).toBe(5);
    await db.close(); expect(await db.claim(1, 'x').catch(() => 'closed')).toBe('closed');
  });
});
