import type { LoggerService } from '@nestjs/common';

const LEVELS = { debug: 10, info: 20, warn: 30, error: 40 } as const;
type Level = keyof typeof LEVELS;
const REDACT = /(password|token|secret|authorization|cookie|api[-_]?key)/i;

export function redact(obj: unknown, depth = 0): unknown {
  if (depth > 4 || obj === null || typeof obj !== 'object') return obj;
  if (Array.isArray(obj)) return obj.map((v) => redact(v, depth + 1));
  return Object.fromEntries(Object.entries(obj as Record<string, unknown>).map(([k, v]) => [k, REDACT.test(k) ? '[REDACTED]' : redact(v, depth + 1)]));
}

/** Structured JSON logger (one line per event) with secret redaction. */
export class JsonLogger implements LoggerService {
  constructor(private readonly min: Level = 'info') {}
  private write(level: Level, message: unknown, context?: string, extra?: Record<string, unknown>) {
    if (LEVELS[level] < LEVELS[this.min]) return;
    const line = { ts: new Date().toISOString(), level, context, msg: typeof message === 'string' ? message : redact(message), ...(extra ? (redact(extra) as object) : {}) };
    (level === 'error' ? process.stderr : process.stdout).write(JSON.stringify(line) + '\n');
  }
  log(message: unknown, context?: string) { this.write('info', message, context); }
  error(message: unknown, trace?: string, context?: string) { this.write('error', message, context, trace ? { trace } : undefined); }
  warn(message: unknown, context?: string) { this.write('warn', message, context); }
  debug(message: unknown, context?: string) { this.write('debug', message, context); }
  verbose(message: unknown, context?: string) { this.write('debug', message, context); }
  event(level: Level, msg: string, extra: Record<string, unknown>) { this.write(level, msg, 'http', extra); }
}
