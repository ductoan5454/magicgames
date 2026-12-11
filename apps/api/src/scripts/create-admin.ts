/**
 * Creates or promotes a SUPER_ADMIN from env (never hardcoded): ADMIN_EMAIL, ADMIN_PASSWORD, ADMIN_NAME.
 * Also the owner's recovery path: re-running it resets the password, and ADMIN_RESET_MFA=true removes two-factor
 * sign-in (lost phone and recovery codes). Every run signs out the account's sessions and is audited.
 */
import { hash, Algorithm } from '@node-rs/argon2';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client';

async function main() {
  const { DATABASE_URL, ADMIN_EMAIL, ADMIN_PASSWORD, ADMIN_NAME, ADMIN_RESET_MFA } = process.env;
  if (!DATABASE_URL || !ADMIN_EMAIL || !ADMIN_PASSWORD) throw new Error('DATABASE_URL, ADMIN_EMAIL and ADMIN_PASSWORD are required');
  if (ADMIN_PASSWORD.length < 14) throw new Error('ADMIN_PASSWORD must be at least 14 characters');
  const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: DATABASE_URL }) });
  try {
    const email = ADMIN_EMAIL.toLowerCase();
    const passwordHash = await hash(ADMIN_PASSWORD, { algorithm: Algorithm.Argon2id, memoryCost: 19456, timeCost: 2, parallelism: 1 });
    const resetMfa = ADMIN_RESET_MFA === 'true';
    const u = await db.user.upsert({
      where: { email },
      update: { passwordHash, failedLogins: 0, lockedUntil: null, ...(resetMfa ? { totpSecretEnc: null, totpPendingEnc: null, totpEnabledAt: null, totpLastStep: null } : {}) },
      create: { email, passwordHash, displayName: ADMIN_NAME ?? 'Admin' },
    });
    await db.session.deleteMany({ where: { userId: u.id } });
    if (resetMfa) await db.mfaRecoveryCode.deleteMany({ where: { userId: u.id } });
    await db.userRole.upsert({ where: { userId_role: { userId: u.id, role: 'SUPER_ADMIN' } }, update: {}, create: { userId: u.id, role: 'SUPER_ADMIN' } });
    await db.auditLog.create({ data: { actorId: null, action: 'user.grant_super_admin', resource: 'user', resourceId: u.id, newValue: { via: 'create-admin script', mfaReset: resetMfa } } });
    console.log(`SUPER_ADMIN ready: ${email}`);
  } finally { await db.$disconnect(); }
}
main().catch((e) => { console.error(e instanceof Error ? e.message : e); process.exit(1); });
