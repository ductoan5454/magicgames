import { Body, Controller, Get, HttpCode, Inject, NotFoundException, Param, Post, Query, Req, Res, UnauthorizedException, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Response } from 'express';
import { z } from 'zod';
import { AuthService } from './auth.service';
import { MfaService } from './mfa.service';
import { OAuthError, OAuthService } from './oauth.service';
import { AuditService } from '../common/audit.service';
import { SESSION_COOKIE } from './auth.middleware';
import { AuthRequiredGuard } from './guards';
import { ZodPipe } from '../common/zod.pipe';
import { APP_CONFIG, type AppConfig } from '../config';
import type { AppRequest } from '../common/request-context';
import { hasPermission, permissionsFor } from './permissions';

export const OAUTH_COOKIE = 'mg_oauth';

const RegisterSchema = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(10, 'Password must be at least 10 characters').max(200),
  displayName: z.string().trim().min(2).max(40).regex(/^[\p{L}\p{N} _.-]+$/u, 'Letters, numbers, spaces, _ . - only'),
});
const LoginSchema = z.object({ email: z.string().trim().email().max(254), password: z.string().min(1).max(200) });
const CodeSchema = z.object({ code: z.string().trim().regex(/^\d{6}$/) });
const VerifySchema = z.union([
  z.object({ code: z.string().trim().regex(/^\d{6}$/) }).strict(),
  z.object({ recoveryCode: z.string().trim().min(8).max(20) }).strict(),
]);
const DisableSchema = z.object({ password: z.string().min(1).max(200), code: z.string().trim().regex(/^\d{6}$/) });

@ApiTags('auth')
@Controller('v1/auth')
export class AuthController {
  constructor(private readonly auth: AuthService, private readonly mfa: MfaService, private readonly oauth: OAuthService, private readonly audit: AuditService, @Inject(APP_CONFIG) private readonly cfg: AppConfig) {}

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
    return { ok: true, mfaRequired: s.mfaRequired };
  }

  @Post('logout')
  @HttpCode(200)
  async logout(@Req() req: AppRequest, @Res({ passthrough: true }) res: Response) {
    const sid = req.sessionId ?? req.pendingMfa?.sessionId;
    if (sid) await this.auth.logout(sid);
    res.clearCookie(SESSION_COOKIE, { path: '/' });
    return { ok: true };
  }

  /** Always 200: returns the signed-in user or null (avoids noisy 401s for guests). */
  @Get('session')
  session(@Req() req: AppRequest) {
    return { user: req.user ? this.view(req.user) : null, mfaPending: !!req.pendingMfa };
  }

  private view(u: NonNullable<AppRequest['user']>) {
    return {
      id: u.id, email: u.email, displayName: u.displayName, roles: u.roles, isStaff: hasPermission(u.roles, 'games:read_all'),
      permissions: permissionsFor(u.roles), mfaEnabled: u.mfaEnabled, mfaRequiredForStaff: this.cfg.REQUIRE_STAFF_MFA,
    };
  }

  @Get('mfa')
  @UseGuards(AuthRequiredGuard)
  mfaStatus(@Req() req: AppRequest) { return this.mfa.status(req.user!.id); }

  @Post('mfa/setup')
  @HttpCode(200)
  @UseGuards(AuthRequiredGuard)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  mfaSetup(@Req() req: AppRequest) { return this.mfa.setup(req.user!.id); }

  @Post('mfa/enable')
  @HttpCode(200)
  @UseGuards(AuthRequiredGuard)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  async mfaEnable(@Body(new ZodPipe(CodeSchema)) body: z.infer<typeof CodeSchema>, @Req() req: AppRequest) {
    const r = await this.mfa.enable(req.user!.id, req.sessionId!, body.code);
    await this.audit.log(req, 'user.mfa_enable', 'user', req.user!.id, null, { method: 'totp' });
    return r;
  }

  /** Second sign-in step for a session created by /login with mfaRequired. */
  @Post('mfa/verify')
  @HttpCode(200)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  async mfaVerify(@Body(new ZodPipe(VerifySchema)) body: z.infer<typeof VerifySchema>, @Req() req: AppRequest, @Res({ passthrough: true }) res: Response) {
    if (!req.pendingMfa) throw new UnauthorizedException({ error: 'no_pending_sign_in' });
    const r = await this.mfa.verifyLogin(req.pendingMfa, body);
    this.setCookie(res, r.session.token, r.session.expiresAt);
    return { ok: true, recoveryCodesRemaining: r.recoveryCodesRemaining };
  }

  @Post('mfa/disable')
  @HttpCode(200)
  @UseGuards(AuthRequiredGuard)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  async mfaDisable(@Body(new ZodPipe(DisableSchema)) body: z.infer<typeof DisableSchema>, @Req() req: AppRequest) {
    const r = await this.mfa.disable(req.user!.id, body.password, body.code);
    await this.audit.log(req, 'user.mfa_disable', 'user', req.user!.id, { method: 'totp' }, null);
    return r;
  }

  /* ----- Sign-in with Google, Facebook, X, Zalo ----- */

  /** Providers that are configured on this server; the website shows a button for each. */
  @Get('oauth/providers')
  providers() { return { providers: this.oauth.enabled() }; }

  @Get('oauth/:provider/start')
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  oauthStart(@Param('provider') provider: string, @Query('next') next: string | undefined, @Res() res: Response) {
    if (!this.oauth.isProvider(provider) || !this.oauth.enabled().includes(provider)) throw new NotFoundException({ error: 'provider_not_available' });
    const safeNext = typeof next === 'string' && next.length <= 300 && /^\/(?![\/\\])[^\s\\]*$/.test(next) ? next : '/';
    const { url, cookie } = this.oauth.start(provider, safeNext);
    res.cookie(OAUTH_COOKIE, cookie, { httpOnly: true, secure: this.cfg.COOKIE_SECURE, sameSite: 'lax', path: '/', maxAge: 10 * 60_000 });
    res.redirect(302, url);
  }

  @Get('oauth/:provider/callback')
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  async oauthCallback(@Param('provider') provider: string, @Query() q: Record<string, unknown>, @Req() req: AppRequest, @Res() res: Response) {
    const site = this.oauth.siteUrl();
    res.clearCookie(OAUTH_COOKIE, { path: '/' });
    const fail = (code: string) => res.redirect(302, `${site}/login?oauth_error=${code}`);
    if (!this.oauth.isProvider(provider)) return fail('provider_not_available');
    try {
      const { verifier, next } = this.oauth.readState(provider, (req.cookies as Record<string, string> | undefined)?.[OAUTH_COOKIE], typeof q.state === 'string' ? q.state : undefined);
      if (typeof q.code !== 'string' || !q.code) return fail(q.error === 'access_denied' ? 'cancelled' : 'provider_error');
      const prof = await this.oauth.profile(provider, q.code, verifier);
      const { userId, created } = await this.oauth.signIn(provider, prof);
      if (!created) await this.audit.log(req, 'user.oauth_sign_in', 'user', userId, null, { provider });
      const s = await this.oauth.session(userId);
      this.setCookie(res, s.token, s.expiresAt);
      return res.redirect(302, `${site}/login?oauth=${s.mfaRequired ? 'mfa' : 'ok'}&next=${encodeURIComponent(next)}`);
    } catch (e) {
      return fail(e instanceof OAuthError ? e.message : 'provider_error');
    }
  }

  @Get('me')
  @UseGuards(AuthRequiredGuard)
  me(@Req() req: AppRequest) {
    return this.view(req.user!);
  }
}
