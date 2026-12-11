import { ConflictException, Inject, Injectable, UnauthorizedException, HttpException, HttpStatus } from '@nestjs/common';
import { hash, verify, Algorithm } from '@node-rs/argon2';
import { PrismaService } from '../prisma/prisma.service';
import { APP_CONFIG, type AppConfig } from '../config';
import { newToken, sha256 } from '../common/hash';
import type { AuthUser } from '../common/request-context';

const ARGON = { algorithm: Algorithm.Argon2id, memoryCost: 19456, timeCost: 2, parallelism: 1 } as const;
const MAX_FAILED = 5;
const LOCK_MINUTES = 15;
export const MFA_PENDING_MINUTES = 10;
let dummyHash: Promise<string> | null = null;

@Injectable()
export class AuthService {
  constructor(private readonly db: PrismaService, @Inject(APP_CONFIG) private readonly cfg: AppConfig) {}

  async register(input: { email: string; password: string; displayName: string }) {
    const email = input.email.toLowerCase();
    const exists = await this.db.user.findUnique({ where: { email }, select: { id: true } });
    if (exists) throw new ConflictException({ error: 'email_taken' });
    const user = await this.db.user.create({
      data: { email, passwordHash: await hash(input.password, ARGON), displayName: input.displayName, roles: { create: { role: 'PLAYER' } } },
      select: { id: true },
    });
    return this.createSession(user.id);
  }

  async login(emailRaw: string, password: string) {
    const email = emailRaw.toLowerCase();
    const user = await this.db.user.findUnique({ where: { email } });
    if (!user) {
      // Equalize timing to avoid user enumeration.
      dummyHash ??= hash('not-a-real-password', ARGON);
      await verify(await dummyHash, password).catch(() => false);
      throw new UnauthorizedException({ error: 'invalid_credentials' });
    }
    if (user.lockedUntil && user.lockedUntil > new Date()) {
      throw new HttpException({ error: 'account_locked', retryAfterSeconds: Math.ceil((user.lockedUntil.getTime() - Date.now()) / 1000) }, HttpStatus.TOO_MANY_REQUESTS);
    }
    const ok = await verify(user.passwordHash, password).catch(() => false);
    if (!ok) {
      const failed = user.failedLogins + 1;
      await this.db.user.update({
        where: { id: user.id },
        data: failed >= MAX_FAILED ? { failedLogins: 0, lockedUntil: new Date(Date.now() + LOCK_MINUTES * 60_000) } : { failedLogins: failed },
      });
      throw new UnauthorizedException({ error: 'invalid_credentials' });
    }
    await this.db.user.update({ where: { id: user.id }, data: { failedLogins: 0, lockedUntil: null, ...(user.totpEnabledAt ? {} : { lastLoginAt: new Date() }) } });
    // Two-factor accounts get a short-lived session that only allows POST /v1/auth/mfa/verify.
    if (user.totpEnabledAt) return { ...(await this.createSession(user.id, { mfaPending: true })), mfaRequired: true as const };
    return { ...(await this.createSession(user.id)), mfaRequired: false as const };
  }

  async createSession(userId: string, opts: { mfaPending?: boolean } = {}): Promise<{ token: string; expiresAt: Date }> {
    const token = newToken();
    const ttl = opts.mfaPending ? MFA_PENDING_MINUTES * 60_000 : this.cfg.SESSION_TTL_DAYS * 86_400_000;
    const expiresAt = new Date(Date.now() + ttl);
    await this.db.session.create({ data: { tokenHash: sha256(token), userId, expiresAt, mfaPending: !!opts.mfaPending } });
    return { token, expiresAt };
  }

  async resolve(token: string): Promise<{ user: AuthUser; sessionId: string; mfaPending: boolean } | null> {
    if (!token || token.length > 100) return null;
    const s = await this.db.session.findUnique({
      where: { tokenHash: sha256(token) },
      include: { user: { select: { id: true, email: true, displayName: true, totpEnabledAt: true, roles: { select: { role: true } } } } },
    });
    if (!s) return null;
    if (s.expiresAt < new Date()) { await this.db.session.delete({ where: { id: s.id } }).catch(() => undefined); return null; }
    if (Date.now() - s.lastSeenAt.getTime() > 3_600_000) {
      await this.db.session.update({ where: { id: s.id }, data: { lastSeenAt: new Date() } }).catch(() => undefined);
    }
    const u = s.user;
    return { sessionId: s.id, mfaPending: s.mfaPending, user: { id: u.id, email: u.email, displayName: u.displayName, roles: u.roles.map((r) => r.role), mfaEnabled: !!u.totpEnabledAt } };
  }

  async logout(sessionId: string): Promise<void> { await this.db.session.deleteMany({ where: { id: sessionId } }); }
}
