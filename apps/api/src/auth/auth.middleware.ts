import { Injectable, NestMiddleware } from '@nestjs/common';
import type { NextFunction, Response } from 'express';
import { AuthService } from './auth.service';
import type { AppRequest } from '../common/request-context';

export const SESSION_COOKIE = 'mg_session';

/** Attaches req.user when a valid session cookie is present. Never fails the request. */
@Injectable()
export class AuthMiddleware implements NestMiddleware {
  constructor(private readonly auth: AuthService) {}
  async use(req: AppRequest, _res: Response, next: NextFunction) {
    const token = (req.cookies as Record<string, string> | undefined)?.[SESSION_COOKIE];
    if (token) {
      try {
        const r = await this.auth.resolve(token);
        if (r?.mfaPending) req.pendingMfa = { sessionId: r.sessionId, userId: r.user.id };
        else if (r) { req.user = r.user; req.sessionId = r.sessionId; }
      } catch { /* treat as anonymous */ }
    }
    next();
  }
}
