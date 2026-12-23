import { z } from 'zod';

/** Optional secret: an empty value (e.g. `KEY=` in .env passed through docker compose) counts as not set. */
const optional = z.preprocess((v) => (v === '' ? undefined : v), z.string().min(1).optional());
const csv = z.string().transform((s) => s.split(',').map((x) => x.trim()).filter(Boolean));

const EnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  API_PORT: z.coerce.number().int().default(4000),
  DATABASE_URL: z.string().url(),
  DATABASE_POOL_MAX: z.coerce.number().int().min(1).max(200).default(10),
  /** Public origins of the website allowed to call the API with credentials (CORS). */
  WEB_ORIGINS: z.string().default('http://localhost:3000').pipe(csv),
  /** Public base URL of the isolated game host (separate origin), e.g. https://play.example.com */
  GAME_HOST_URL: z.string().url().default('http://localhost:4100'),
  SESSION_TTL_DAYS: z.coerce.number().int().min(1).max(90).default(30),
  COOKIE_SECURE: z.enum(['true', 'false']).default('false').transform((v) => v === 'true'),
  /** Salt for hashing IPs / client ids in logs. Must be set in production. */
  HASH_SALT: z.string().min(16).default('dev-only-salt-change-me'),
  /** Shared secret the web server sends on server-side fetches so SSR traffic is not rate-limited as one client. */
  INTERNAL_API_TOKEN: z.string().min(32).optional(),
  /** Global per-client request budget per minute (route-specific limits still apply). */
  RATE_LIMIT_PER_MINUTE: z.coerce.number().int().min(10).max(100_000).default(300),
  SWAGGER_ENABLED: z.enum(['true', 'false']).default('true').transform((v) => v === 'true'),
  TRUST_PROXY: z.enum(['true', 'false']).default('false').transform((v) => v === 'true'),
  LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error']).default('info'),
  /** Key material for encrypting TOTP secrets (≥ 32 random characters). Required in production. */
  MFA_ENCRYPTION_KEY: z.string().min(32).optional(),
  /** Staff (any admin permission) must have two-factor sign-in enabled to use admin endpoints. */
  /** Where imported game builds are stored; the game host serves this directory read-only. */
  IMPORTED_GAMES_DIR: z.string().min(1).default('./data/imported-games'),
  IMPORT_MAX_ZIP_MB: z.coerce.number().int().min(1).max(500).default(50),
  IMPORT_MAX_UNPACKED_MB: z.coerce.number().int().min(1).max(2000).default(200),
  IMPORT_MAX_FILES: z.coerce.number().int().min(10).max(20_000).default(3000),
  /** Public URL of the website (scheme + host), used to build OAuth redirect URIs. Defaults to the first WEB_ORIGINS entry. */
  PUBLIC_SITE_URL: z.preprocess((v) => (v === '' ? undefined : v), z.string().url().optional()),
  /** Social sign-in: a provider is offered only when both of its values are set. */
  GOOGLE_CLIENT_ID: optional,
  GOOGLE_CLIENT_SECRET: optional,
  FACEBOOK_APP_ID: optional,
  FACEBOOK_APP_SECRET: optional,
  X_CLIENT_ID: optional,
  X_CLIENT_SECRET: optional,
  ZALO_APP_ID: optional,
  ZALO_APP_SECRET: optional,
  REQUIRE_STAFF_MFA: z.enum(['true', 'false']).default('true').transform((v) => v === 'true'),
});

export type AppConfig = z.infer<typeof EnvSchema>;

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const parsed = EnvSchema.safeParse(env);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
    throw new Error(`Invalid environment configuration: ${issues}`);
  }
  const cfg = parsed.data;
  if (cfg.NODE_ENV === 'production' && cfg.HASH_SALT === 'dev-only-salt-change-me') {
    throw new Error('HASH_SALT must be set in production');
  }
  if (cfg.NODE_ENV === 'production' && !cfg.MFA_ENCRYPTION_KEY) {
    throw new Error('MFA_ENCRYPTION_KEY must be set in production');
  }
  return cfg;
}

export const APP_CONFIG = Symbol('APP_CONFIG');
