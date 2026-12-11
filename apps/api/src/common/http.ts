import { ArgumentsHost, Catch, ExceptionFilter, ForbiddenException, HttpException, Injectable, NestMiddleware } from '@nestjs/common';
import { ThrottlerException } from '@nestjs/throttler';
import type { NextFunction, Response } from 'express';
import { randomUUID } from 'node:crypto';
import type { AppRequest } from './request-context';
import type { JsonLogger } from './logger';

const SAFE = new Set(['GET', 'HEAD', 'OPTIONS']);

/** Request id + structured access log (no bodies, no cookies, no query strings with secrets). */
export function requestLogger(logger: JsonLogger) {
  return (req: AppRequest, res: Response, next: NextFunction) => {
    const incoming = req.header('x-request-id');
    req.requestId = incoming && /^[A-Za-z0-9-]{8,64}$/.test(incoming) ? incoming : randomUUID();
    res.setHeader('X-Request-Id', req.requestId);
    const start = process.hrtime.bigint();
    res.on('finish', () => {
      if (req.path === '/healthz') return;
      logger.event(res.statusCode >= 500 ? 'error' : 'info', 'request', {
        requestId: req.requestId, method: req.method, path: req.path, status: res.statusCode,
        durationMs: Number((process.hrtime.bigint() - start) / 1000n) / 1000, userId: req.user?.id,
      });
    });
    next();
  };
}

/**
 * CSRF defence for cookie-authenticated state changes: unsafe methods must carry the custom header
 * `X-MG-CSRF: 1` (cross-site forms cannot set it, and cross-origin fetch needs a CORS preflight that
 * only allowlisted origins pass), and if an Origin header is present it must be allowlisted.
 */
@Injectable()
export class CsrfMiddleware implements NestMiddleware {
  static origins: string[] = [];
  use(req: AppRequest, _res: Response, next: NextFunction) {
    if (SAFE.has(req.method)) return next();
    const origin = req.header('origin');
    if (origin && !CsrfMiddleware.origins.includes(origin)) return next(new ForbiddenException({ error: 'origin_not_allowed' }));
    if (req.header('x-mg-csrf') !== '1') return next(new ForbiddenException({ error: 'csrf_header_missing' }));
    next();
  }
}

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  constructor(private readonly logger: JsonLogger) {}
  catch(err: unknown, host: ArgumentsHost) {
    const res = host.switchToHttp().getResponse<Response>();
    const req = host.switchToHttp().getRequest<AppRequest>();
    if (err instanceof ThrottlerException) {
      res.status(429).json({ error: 'rate_limited', requestId: req.requestId });
      return;
    }
    if (err instanceof HttpException) {
      const body = err.getResponse();
      const payload = typeof body === 'string' ? { error: body } : body;
      res.status(err.getStatus()).json({ ...(payload as object), requestId: req.requestId });
      return;
    }
    // body-parser / http-errors (e.g. 413 payload too large, 400 malformed JSON)
    const he = err as { status?: unknown; expose?: unknown; type?: unknown };
    if (typeof he.status === 'number' && he.status >= 400 && he.status < 500 && he.expose === true) {
      res.status(he.status).json({ error: typeof he.type === 'string' ? he.type.replace(/\./g, '_') : 'bad_request', requestId: req.requestId });
      return;
    }
    this.logger.error({ msg: 'unhandled_error', requestId: req.requestId, error: err instanceof Error ? err.message : String(err) }, err instanceof Error ? err.stack : undefined, 'exception');
    res.status(500).json({ error: 'internal_error', requestId: req.requestId });
  }
}
