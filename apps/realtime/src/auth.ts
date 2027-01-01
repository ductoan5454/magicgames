import { createHmac, randomBytes, scrypt, timingSafeEqual, type ScryptOptions } from 'node:crypto';

const COST: ScryptOptions = { N: 2 ** 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };
const derive = (password: string, salt: Buffer): Promise<Buffer> => new Promise((ok, no) => scrypt(password.normalize('NFC'), salt, 32, COST, (e, k) => (e ? no(e) : ok(k))));
export async function hashPassword(password: string): Promise<string> { const salt = randomBytes(16); return `s1$${salt.toString('base64url')}$${(await derive(password, salt)).toString('base64url')}`; }
export async function checkPassword(password: string, stored: string): Promise<boolean> {
  const [v, salt, key] = stored.split('$'); if (v !== 's1' || !salt || !key) return false;
  return timingSafeEqual(await derive(password, Buffer.from(salt, 'base64url')), Buffer.from(key, 'base64url'));
}
/** Compares secrets of any length without leaking where they differ. */
export function same(a: string, b: string): boolean { const k = randomBytes(16), h = (s: string) => createHmac('sha256', k).update(s).digest(); return timingSafeEqual(h(a), h(b)); }

const sign = (body: string, secret: string): string => createHmac('sha256', secret).update(`trobac.play.${body}`).digest('base64url');
/** A pass to enter the game: account number and expiry, signed. It is sent inside the socket, never in an address. */
export function issue(account: number, secret: string, now = Date.now(), life = 12 * 3600e3): string { const body = Buffer.from(JSON.stringify({ a: account, e: now + life })).toString('base64url'); return `${body}.${sign(body, secret)}`; }
export function verify(token: string, secret: string, now = Date.now()): number | null {
  const [body, mac, more] = token.split('.'); if (!body || !mac || more !== undefined || !same(mac, sign(body, secret))) return null;
  try { const { a, e } = JSON.parse(Buffer.from(body, 'base64url').toString()) as { a: number; e: number }; return Number.isSafeInteger(a) && typeof e === 'number' && e > now ? a : null; } catch { return null; }
}

/** Counts tries per key in a sliding window; memory stays bounded. */
export class Limiter {
  private hits = new Map<string, { n: number; until: number }>();
  constructor(private max: number, private windowMs: number) {}
  take(key: string, now = Date.now()): boolean {
    if (this.hits.size > 20_000) for (const [k, v] of this.hits) if (v.until < now) this.hits.delete(k);
    const h = this.hits.get(key); if (!h || h.until < now) { this.hits.set(key, { n: 1, until: now + this.windowMs }); return true; }
    return ++h.n <= this.max;
  }
  clear(key: string): void { this.hits.delete(key); }
}
