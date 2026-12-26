import { Inject, Injectable } from '@nestjs/common';
import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service';
import { APP_CONFIG, type AppConfig } from '../config';
import { AuthService } from './auth.service';

/**
 * Sign-in with Google, Facebook, X and Zalo (OAuth 2.0 authorization code flow, PKCE where supported).
 * The browser only ever sees the provider's consent page and our own redirects; tokens stay on the server.
 */
export type ProviderId = 'google' | 'facebook' | 'x' | 'zalo';
export const PROVIDERS: ProviderId[] = ['google', 'facebook', 'x', 'zalo'];

export interface Profile { id: string; email: string | null; emailVerified: boolean; name: string | null }
export class OAuthError extends Error {}

const STATE_TTL_MS = 10 * 60_000;
const FB = 'v25.0';
const b64url = (b: Buffer) => b.toString('base64url');

@Injectable()
export class OAuthService {
  constructor(private readonly db: PrismaService, private readonly auth: AuthService, @Inject(APP_CONFIG) private readonly cfg: AppConfig) {}

  siteUrl(): string { return (this.cfg.PUBLIC_SITE_URL ?? this.cfg.WEB_ORIGINS[0] ?? 'http://localhost:3000').replace(/\/$/, ''); }
  redirectUri(p: ProviderId): string { return `${this.siteUrl()}/api/v1/auth/oauth/${p}/callback`; }

  private creds(p: ProviderId): { id: string; secret: string } | null {
    const c = this.cfg;
    const [id, secret] = {
      google: [c.GOOGLE_CLIENT_ID, c.GOOGLE_CLIENT_SECRET],
      facebook: [c.FACEBOOK_APP_ID, c.FACEBOOK_APP_SECRET],
      x: [c.X_CLIENT_ID, c.X_CLIENT_SECRET],
      zalo: [c.ZALO_APP_ID, c.ZALO_APP_SECRET],
    }[p];
    return id && secret ? { id, secret } : null;
  }
  enabled(): ProviderId[] { return PROVIDERS.filter((p) => this.creds(p)); }
  isProvider(p: string): p is ProviderId { return (PROVIDERS as string[]).includes(p); }

  /* ----- signed state cookie: provider, state, PKCE verifier, return path ----- */

  private sign(data: string): string { return createHmac('sha256', `oauth:${this.cfg.HASH_SALT}`).update(data).digest('base64url'); }

  /** Builds the provider URL and the cookie value that the callback must present. */
  start(p: ProviderId, next: string): { url: string; cookie: string } {
    const c = this.creds(p);
    if (!c) throw new OAuthError('provider_disabled');
    const state = b64url(randomBytes(24)), verifier = b64url(randomBytes(48));
    const challenge = b64url(createHash('sha256').update(verifier).digest());
    const payload = b64url(Buffer.from(JSON.stringify({ p, state, verifier, next, exp: Date.now() + STATE_TTL_MS })));
    const cookie = `${payload}.${this.sign(payload)}`;
    const redirect = this.redirectUri(p);
    let url: URL;
    if (p === 'google') {
      url = new URL('https://accounts.google.com/o/oauth2/v2/auth');
      url.search = new URLSearchParams({ client_id: c.id, redirect_uri: redirect, response_type: 'code', scope: 'openid email profile', state, code_challenge: challenge, code_challenge_method: 'S256', prompt: 'select_account' }).toString();
    } else if (p === 'facebook') {
      url = new URL(`https://www.facebook.com/${FB}/dialog/oauth`);
      url.search = new URLSearchParams({ client_id: c.id, redirect_uri: redirect, response_type: 'code', scope: 'public_profile,email', state }).toString();
    } else if (p === 'x') {
      url = new URL('https://x.com/i/oauth2/authorize');
      url.search = new URLSearchParams({ client_id: c.id, redirect_uri: redirect, response_type: 'code', scope: 'users.read tweet.read', state, code_challenge: challenge, code_challenge_method: 'S256' }).toString();
    } else {
      url = new URL('https://oauth.zaloapp.com/v4/permission');
      url.search = new URLSearchParams({ app_id: c.id, redirect_uri: redirect, code_challenge: challenge, state }).toString();
    }
    return { url: url.toString(), cookie };
  }

  /** Checks the cookie against the provider and state that came back. */
  readState(p: ProviderId, cookie: string | undefined, state: string | undefined): { verifier: string; next: string } {
    if (!cookie || !state) throw new OAuthError('state_missing');
    const [payload, sig] = cookie.split('.');
    if (!payload || !sig) throw new OAuthError('state_invalid');
    const want = Buffer.from(this.sign(payload)), got = Buffer.from(sig);
    if (want.length !== got.length || !timingSafeEqual(want, got)) throw new OAuthError('state_invalid');
    const d = JSON.parse(Buffer.from(payload, 'base64url').toString()) as { p: string; state: string; verifier: string; next: string; exp: number };
    const sa = Buffer.from(d.state), sb = Buffer.from(state);
    if (d.p !== p || d.exp < Date.now() || sa.length !== sb.length || !timingSafeEqual(sa, sb)) throw new OAuthError('state_invalid');
    return { verifier: d.verifier, next: d.next };
  }

  /* ----- code exchange and profile ----- */

  private async json(res: Response): Promise<Record<string, unknown>> {
    const body = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    if (!res.ok || body.error) throw new OAuthError('provider_error');
    return body;
  }

  async profile(p: ProviderId, code: string, verifier: string): Promise<Profile> {
    const c = this.creds(p);
    if (!c) throw new OAuthError('provider_disabled');
    const redirect = this.redirectUri(p), timeout = AbortSignal.timeout(10_000);
    if (p === 'google') {
      const tok = await this.json(await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST', signal: timeout, headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ code, client_id: c.id, client_secret: c.secret, redirect_uri: redirect, grant_type: 'authorization_code', code_verifier: verifier }),
      }));
      const u = await this.json(await fetch('https://openidconnect.googleapis.com/v1/userinfo', { signal: timeout, headers: { Authorization: `Bearer ${String(tok.access_token)}` } }));
      if (typeof u.sub !== 'string') throw new OAuthError('provider_error');
      return { id: u.sub, email: typeof u.email === 'string' ? u.email.toLowerCase() : null, emailVerified: u.email_verified === true, name: typeof u.name === 'string' ? u.name : null };
    }
    if (p === 'facebook') {
      const q = new URLSearchParams({ client_id: c.id, client_secret: c.secret, redirect_uri: redirect, code });
      const tok = await this.json(await fetch(`https://graph.facebook.com/${FB}/oauth/access_token?${q}`, { signal: timeout }));
      const at = String(tok.access_token);
      const proof = createHmac('sha256', c.secret).update(at).digest('hex');
      const u = await this.json(await fetch(`https://graph.facebook.com/${FB}/me?${new URLSearchParams({ fields: 'id,name,email', access_token: at, appsecret_proof: proof })}`, { signal: timeout }));
      if (typeof u.id !== 'string') throw new OAuthError('provider_error');
      // Facebook does not say whether an email is verified, so it is never used to join an existing account.
      return { id: u.id, email: typeof u.email === 'string' ? u.email.toLowerCase() : null, emailVerified: false, name: typeof u.name === 'string' ? u.name : null };
    }
    if (p === 'x') {
      const basic = Buffer.from(`${encodeURIComponent(c.id)}:${encodeURIComponent(c.secret)}`).toString('base64');
      const tok = await this.json(await fetch('https://api.x.com/2/oauth2/token', {
        method: 'POST', signal: timeout, headers: { 'Content-Type': 'application/x-www-form-urlencoded', Authorization: `Basic ${basic}` },
        body: new URLSearchParams({ code, grant_type: 'authorization_code', redirect_uri: redirect, code_verifier: verifier }),
      }));
      const { data } = (await this.json(await fetch('https://api.x.com/2/users/me', { signal: timeout, headers: { Authorization: `Bearer ${String(tok.access_token)}` } }))) as { data?: { id?: unknown; name?: unknown } };
      if (typeof data?.id !== 'string') throw new OAuthError('provider_error');
      // The email address needs an extra scope and app setting at X, so it is not requested.
      return { id: data.id, email: null, emailVerified: false, name: typeof data.name === 'string' ? data.name : null };
    }
    const tok = await this.json(await fetch('https://oauth.zaloapp.com/v4/access_token', {
      method: 'POST', signal: timeout, headers: { 'Content-Type': 'application/x-www-form-urlencoded', secret_key: c.secret },
      body: new URLSearchParams({ code, app_id: c.id, grant_type: 'authorization_code', code_verifier: verifier }),
    }));
    const u = await this.json(await fetch('https://graph.zalo.me/v2.0/me?fields=id,name', { signal: timeout, headers: { access_token: String(tok.access_token) } }));
    if (typeof u.id !== 'string' && typeof u.id !== 'number') throw new OAuthError('provider_error');
    return { id: String(u.id), email: null, emailVerified: false, name: typeof u.name === 'string' ? u.name : null };
  }

  /* ----- find, link or create the user ----- */

  static displayName(name: string | null, fallbackId: string): string {
    const clean = (name ?? '').normalize('NFC').replace(/[^\p{L}\p{N} _.-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 40).trim();
    return clean.length >= 2 ? clean : `Player ${fallbackId.slice(-6)}`;
  }

  /** Returns the user to sign in, linking or creating it. Throws 'email_in_use' when an unverified email matches a password account. */
  async signIn(p: ProviderId, prof: Profile): Promise<{ userId: string; created: boolean }> {
    const linked = await this.db.oAuthAccount.findUnique({ where: { provider_providerUserId: { provider: p, providerUserId: prof.id } } });
    if (linked) {
      await this.db.oAuthAccount.update({ where: { id: linked.id }, data: { lastLoginAt: new Date(), email: prof.email ?? linked.email } });
      return { userId: linked.userId, created: false };
    }
    if (prof.email) {
      const existing = await this.db.user.findUnique({ where: { email: prof.email }, select: { id: true } });
      if (existing) {
        // Only a provider-verified email may join an existing account; otherwise someone could claim it.
        if (!prof.emailVerified) throw new OAuthError('email_in_use');
        await this.db.oAuthAccount.create({ data: { provider: p, providerUserId: prof.id, userId: existing.id, email: prof.email } });
        return { userId: existing.id, created: false };
      }
    }
    const email = prof.email ?? `${p}-${prof.id}@oauth.invalid`;
    const user = await this.db.user.create({
      // No password: password sign-in always fails for this account until one is set.
      data: { email, passwordHash: '', displayName: OAuthService.displayName(prof.name, prof.id), roles: { create: { role: 'PLAYER' } }, oauthAccounts: { create: { provider: p, providerUserId: prof.id, email: prof.email } } },
      select: { id: true },
    });
    return { userId: user.id, created: true };
  }

  /** Session for the user: a pending one when two-factor sign-in is on, as with a password login. */
  async session(userId: string) {
    const u = await this.db.user.findUniqueOrThrow({ where: { id: userId }, select: { totpEnabledAt: true } });
    if (u.totpEnabledAt) return { ...(await this.auth.createSession(userId, { mfaPending: true })), mfaRequired: true };
    await this.db.user.update({ where: { id: userId }, data: { lastLoginAt: new Date(), failedLogins: 0 } });
    return { ...(await this.auth.createSession(userId)), mfaRequired: false };
  }
}
