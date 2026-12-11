import { CanActivate, ExecutionContext, ForbiddenException, Inject, Injectable, SetMetadata, UnauthorizedException } from '@nestjs/common';
import { APP_CONFIG, type AppConfig } from '../config';
import { Reflector } from '@nestjs/core';
import type { AppRequest } from '../common/request-context';
import { hasPermission, type Permission } from './permissions';

export const PERMISSION_KEY = 'mg:permission';
export const RequirePermission = (p: Permission) => SetMetadata(PERMISSION_KEY, p);

@Injectable()
export class AuthRequiredGuard implements CanActivate {
  canActivate(ctx: ExecutionContext): boolean {
    const req = ctx.switchToHttp().getRequest<AppRequest>();
    if (!req.user) throw new UnauthorizedException({ error: 'auth_required' });
    return true;
  }
}

@Injectable()
export class PermissionGuard implements CanActivate {
  constructor(private readonly reflector: Reflector, @Inject(APP_CONFIG) private readonly cfg: AppConfig) {}
  canActivate(ctx: ExecutionContext): boolean {
    const p = this.reflector.getAllAndOverride<Permission | undefined>(PERMISSION_KEY, [ctx.getHandler(), ctx.getClass()]);
    const req = ctx.switchToHttp().getRequest<AppRequest>();
    if (!req.user) throw new UnauthorizedException({ error: 'auth_required' });
    if (p && !hasPermission(req.user.roles, p)) throw new ForbiddenException({ error: 'forbidden' });
    // Staff actions need a second factor; the session itself was created with it (pending sessions never reach here).
    if (p && this.cfg.REQUIRE_STAFF_MFA && !req.user.mfaEnabled) throw new ForbiddenException({ error: 'mfa_required' });
    return true;
  }
}
