import type { Request } from 'express';
import type { RoleKey } from '../generated/prisma/enums';

export interface AuthUser { id: string; email: string; displayName: string; roles: RoleKey[] }
export interface AppRequest extends Request { requestId: string; user?: AuthUser; sessionId?: string }
