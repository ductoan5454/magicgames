import { Body, Controller, Get, HttpCode, Inject, Post, Req, Res, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Response } from 'express';
import { z } from 'zod';
import { AuthService } from './auth.service';
import { SESSION_COOKIE } from './auth.middleware';
import { AuthRequiredGuard } from './guards';
import { ZodPipe } from '../common/zod.pipe';
import { APP_CONFIG, type AppConfig } from '../config';
import type { AppRequest } from '../common/request-context';
import { hasPermission, permissionsFor } from './permissions';

const RegisterSchema = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(10, 'Password must be at least 10 characters').max(200),
  displayName: z.string().trim().min(2).max(40).regex(/^[\p{L}\p{N} _.-]+$/u, 'Letters, numbers, spaces, _ . - only'),
});
const LoginSchema = z.object({ email: z.string().trim().email().max(254), password: z.string().min(1).max(200) });

@ApiTags('auth')
@Controller('v1/auth')
export class AuthController {
  constructor(private readonly auth: AuthService, @Inject(APP_CONFIG) private readonly cfg: AppConfig) {}

  private setCookie(res: Response, token: string, expiresAt: Date) {
    res.cookie(SESSION_COOKIE, token, { httpOnly: true, secure: this.cfg.COOKIE_SECURE, sameSite: 'lax', path: '/', expires: expiresAt });
  }

  @Post('register')
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  async register(@Body(new ZodPipe(RegisterSchema)) body: z.infer<typeof RegisterSchema>, @Res({ passthrough: true }) res: Response) {
    const s = await this.auth.register(body);
    this.setCookie(res, s.token, s.expiresAt);
    return { ok: true };
  }

  @Post('login')
  @HttpCode(200)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  async login(@Body(new ZodPipe(LoginSchema)) body: z.infer<typeof LoginSchema>, @Res({ passthrough: true }) res: Response) {
    const s = await this.auth.login(body.email, body.password);
    this.setCookie(res, s.token, s.expiresAt);
    return { ok: true };
  }

  @Post('logout')
  @HttpCode(200)
  async logout(@Req() req: AppRequest, @Res({ passthrough: true }) res: Response) {
    if (req.sessionId) await this.auth.logout(req.sessionId);
    res.clearCookie(SESSION_COOKIE, { path: '/' });
    return { ok: true };
  }

  /** Always 200: returns the signed-in user or null (avoids noisy 401s for guests). */
  @Get('session')
  session(@Req() req: AppRequest) {
    const u = req.user;
    return { user: u ? { id: u.id, email: u.email, displayName: u.displayName, roles: u.roles, isStaff: hasPermission(u.roles, 'games:read_all'), permissions: permissionsFor(u.roles) } : null };
  }

  @Get('me')
  @UseGuards(AuthRequiredGuard)
  me(@Req() req: AppRequest) {
    const u = req.user!;
    return { id: u.id, email: u.email, displayName: u.displayName, roles: u.roles, isStaff: hasPermission(u.roles, 'games:read_all'), permissions: permissionsFor(u.roles) };
  }
}
