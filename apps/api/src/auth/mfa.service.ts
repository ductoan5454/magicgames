import { BadRequestException, ConflictException, HttpException, HttpStatus, Inject, Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import { verify as verifyPassword } from '@node-rs/argon2';
import { PrismaService } from '../prisma/prisma.service';
import { APP_CONFIG, type AppConfig } from '../config';
import { AuthService } from './auth.service';
import { SecretBox, newRecoveryCodes, newSecret, normalizeRecoveryCode, otpauthUri, verifyTotp } from './totp';

const ISSUER = 'Magic Games';
const MAX_FAILED = 5;
const LOCK_MINUTES = 15;

@Injectable()
export class MfaService {
  private readonly box: SecretBox;
  constructor(private readonly db: PrismaService, private readonly auth: AuthService, @Inject(APP_CONFIG) cfg: AppConfig) {
    if (!cfg.MFA_ENCRYPTION_KEY) new Logger('MfaService').warn('MFA_ENCRYPTION_KEY not set: deriving a development key from HASH_SALT');
    this.box = new SecretBox(cfg.MFA_ENCRYPTION_KEY ?? `dev-mfa:${cfg.HASH_SALT}`);
  }

  /** Step 1: a new secret, kept pending until a valid code proves the authenticator app has it. */
  async setup(userId: string) {
    const u = await this.db.user.findUniqueOrThrow({ where: { id: userId }, select: { email: true, totpEnabledAt: true } });
    if (u.totpEnabledAt) throw new ConflictException({ error: 'mfa_already_enabled' });
    const secret = newSecret();
    await this.db.user.update({ where: { id: userId }, data: { totpPendingEnc: this.box.seal(secret) } });
    return { secret, otpauthUri: otpauthUri(secret, u.email, ISSUER) };
  }

  /** Step 2: confirm with a code; returns recovery codes once and signs out every other session. */
  async enable(userId: string, currentSessionId: string, code: string) {
    const u = await this.db.user.findUniqueOrThrow({ where: { id: userId }, select: { totpPendingEnc: true, totpEnabledAt: true } });
    if (u.totpEnabledAt) throw new ConflictException({ error: 'mfa_already_enabled' });
    if (!u.totpPendingEnc) throw new BadRequestException({ error: 'mfa_setup_required' });
    const step = verifyTotp(this.box.open(u.totpPendingEnc), code, null);
    if (step === null) throw new UnauthorizedException({ error: 'invalid_code' });
    const codes = newRecoveryCodes();
    await this.db.$transaction([
      this.db.user.update({ where: { id: userId }, data: { totpSecretEnc: u.totpPendingEnc, totpPendingEnc: null, totpEnabledAt: new Date(), totpLastStep: step } }),
      this.db.mfaRecoveryCode.deleteMany({ where: { userId } }),
      this.db.mfaRecoveryCode.createMany({ data: codes.map((c) => ({ userId, codeHash: this.box.mac(c) })) }),
      this.db.session.deleteMany({ where: { userId, id: { not: currentSessionId } } }),
    ]);
    return { enabled: true, recoveryCodes: codes };
  }

  /** Second step of sign-in. The pending session is replaced by a new full session (new token). */
  async verifyLogin(pending: { sessionId: string; userId: string }, input: { code?: string; recoveryCode?: string }) {
    const u = await this.db.user.findUniqueOrThrow({ where: { id: pending.userId }, select: { id: true, totpSecretEnc: true, totpLastStep: true, failedLogins: true, lockedUntil: true } });
    if (u.lockedUntil && u.lockedUntil > new Date()) {
      throw new HttpException({ error: 'account_locked', retryAfterSeconds: Math.ceil((u.lockedUntil.getTime() - Date.now()) / 1000) }, HttpStatus.TOO_MANY_REQUESTS);
    }
    if (!u.totpSecretEnc) throw new BadRequestException({ error: 'mfa_not_enabled' });
    let ok = false;
    if (input.code) {
      const step = verifyTotp(this.box.open(u.totpSecretEnc), input.code, u.totpLastStep);
      if (step !== null) {
        // Conditional update: two concurrent requests cannot both use the same step.
        const r = await this.db.user.updateMany({ where: { id: u.id, OR: [{ totpLastStep: null }, { totpLastStep: { lt: step } }] }, data: { totpLastStep: step } });
        ok = r.count === 1;
      }
    } else if (input.recoveryCode) {
      const norm = normalizeRecoveryCode(input.recoveryCode);
      if (norm) {
        const r = await this.db.mfaRecoveryCode.updateMany({ where: { userId: u.id, codeHash: this.box.mac(norm), usedAt: null }, data: { usedAt: new Date() } });
        ok = r.count === 1;
      }
    }
    if (!ok) {
      const failed = u.failedLogins + 1;
      if (failed >= MAX_FAILED) {
        await this.db.$transaction([
          this.db.user.update({ where: { id: u.id }, data: { failedLogins: 0, lockedUntil: new Date(Date.now() + LOCK_MINUTES * 60_000) } }),
          this.db.session.deleteMany({ where: { id: pending.sessionId } }),
        ]);
      } else {
        await this.db.user.update({ where: { id: u.id }, data: { failedLogins: failed } });
      }
      throw new UnauthorizedException({ error: 'invalid_code' });
    }
    await this.db.$transaction([
      this.db.session.deleteMany({ where: { id: pending.sessionId } }),
      this.db.user.update({ where: { id: u.id }, data: { failedLogins: 0, lastLoginAt: new Date() } }),
    ]);
    const remaining = await this.db.mfaRecoveryCode.count({ where: { userId: u.id, usedAt: null } });
    return { session: await this.auth.createSession(u.id), recoveryCodesRemaining: remaining };
  }

  async disable(userId: string, password: string, code: string) {
    const u = await this.db.user.findUniqueOrThrow({ where: { id: userId }, select: { passwordHash: true, totpSecretEnc: true, totpLastStep: true } });
    if (!u.totpSecretEnc) throw new BadRequestException({ error: 'mfa_not_enabled' });
    const pwOk = await verifyPassword(u.passwordHash, password).catch(() => false);
    const step = verifyTotp(this.box.open(u.totpSecretEnc), code, u.totpLastStep);
    if (!pwOk || step === null) throw new UnauthorizedException({ error: 'invalid_code' });
    await this.db.$transaction([
      this.db.user.update({ where: { id: userId }, data: { totpSecretEnc: null, totpPendingEnc: null, totpEnabledAt: null, totpLastStep: null } }),
      this.db.mfaRecoveryCode.deleteMany({ where: { userId } }),
    ]);
    return { enabled: false };
  }

  async status(userId: string) {
    const u = await this.db.user.findUniqueOrThrow({ where: { id: userId }, select: { totpEnabledAt: true } });
    const remaining = u.totpEnabledAt ? await this.db.mfaRecoveryCode.count({ where: { userId, usedAt: null } }) : 0;
    return { enabled: !!u.totpEnabledAt, enabledAt: u.totpEnabledAt, recoveryCodesRemaining: remaining };
  }
}
