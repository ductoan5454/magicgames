import type { Request } from 'express';
import type { RoleKey } from '../generated/prisma/enums';

export interface AuthUser { id: string; email: string; displayName: string; roles: RoleKey[]; mfaEnabled: boolean }
export interface AppRequest extends Request {
  requestId: string; user?: AuthUser; sessionId?: string;
  /** Session that passed the password step and still needs the second factor. */
  pendingMfa?: { sessionId: string; userId: string };
}
