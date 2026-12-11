/** Creates or promotes a SUPER_ADMIN from env (never hardcoded): ADMIN_EMAIL, ADMIN_PASSWORD, ADMIN_NAME. */
import { hash, Algorithm } from '@node-rs/argon2';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client';

async function main() {
  const { DATABASE_URL, ADMIN_EMAIL, ADMIN_PASSWORD, ADMIN_NAME } = process.env;
  if (!DATABASE_URL || !ADMIN_EMAIL || !ADMIN_PASSWORD) throw new Error('DATABASE_URL, ADMIN_EMAIL and ADMIN_PASSWORD are required');
  if (ADMIN_PASSWORD.length < 14) throw new Error('ADMIN_PASSWORD must be at least 14 characters');
  const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: DATABASE_URL }) });
  try {
    const email = ADMIN_EMAIL.toLowerCase();
    const passwordHash = await hash(ADMIN_PASSWORD, { algorithm: Algorithm.Argon2id, memoryCost: 19456, timeCost: 2, parallelism: 1 });
    const u = await db.user.upsert({ where: { email }, update: { passwordHash }, create: { email, passwordHash, displayName: ADMIN_NAME ?? 'Admin' } });
    await db.userRole.upsert({ where: { userId_role: { userId: u.id, role: 'SUPER_ADMIN' } }, update: {}, create: { userId: u.id, role: 'SUPER_ADMIN' } });
    await db.auditLog.create({ data: { actorId: null, action: 'user.grant_super_admin', resource: 'user', resourceId: u.id, newValue: { via: 'create-admin script' } } });
    console.log(`SUPER_ADMIN ready: ${email}`);
  } finally { await db.$disconnect(); }
}
main().catch((e) => { console.error(e instanceof Error ? e.message : e); process.exit(1); });
