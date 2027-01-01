/** Everything the server can be told, read from the environment. Nothing secret has a default. */
export interface Config {
  port: number; databaseUrl: string; tokenSecret: string; origins: string[]; inviteCode: string; trustProxy: boolean; channelSize: number; maxPlayers: number; metricsToken: string; publicDir: string;
}
export function readConfig(env: NodeJS.ProcessEnv): Config {
  const must = (k: string, min = 1): string => { const v = env[k] ?? ''; if (v.length < min || v.startsWith('change-me')) throw new Error(`${k} must be set${min > 1 ? ` (at least ${min} characters)` : ''}`); return v; };
  const count = (k: string, d: number): number => { const n = Number(env[k] || d); if (!Number.isInteger(n) || n < 1) throw new Error(`${k} must be a whole number above 0`); return n; };
  return {
    port: count('PORT', 4200), databaseUrl: must('DATABASE_URL'), tokenSecret: must('REALTIME_TOKEN_SECRET', 32),
    origins: must('REALTIME_ORIGINS').split(',').map((s) => s.trim().replace(/\/$/, '')).filter(Boolean),
    inviteCode: env.REALTIME_INVITE_CODE ?? '', trustProxy: env.TRUST_PROXY === 'true', channelSize: count('REALTIME_CHANNEL_SIZE', 30), maxPlayers: count('REALTIME_MAX_PLAYERS', 300),
    metricsToken: env.REALTIME_METRICS_TOKEN ?? '', publicDir: env.PUBLIC_DIR ?? 'public',
  };
}
