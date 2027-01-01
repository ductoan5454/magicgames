import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import type { AppConfig } from './config';
import { CoreModule } from './prisma/prisma.module';
import { AuthService } from './auth/auth.service';
import { OAuthService } from './auth/oauth.service';
import { MfaService } from './auth/mfa.service';
import { AuthController } from './auth/auth.controller';
import { AuthMiddleware } from './auth/auth.middleware';
import { GamesService } from './games/games.service';
import { GamesController } from './games/games.controller';
import { CategoriesController } from './categories/categories.controller';
import { SearchService } from './search/search.service';
import { SearchController } from './search/search.controller';
import { MeController } from './me/me.controller';
import { AdminController } from './admin/admin.controller';
import { HealthController } from './health/health.controller';
import { SeoController } from './seo/seo.controller';
import { ScoresController } from './scores/scores.controller';
import { ScoresService } from './scores/scores.service';
import { PresenceService } from './stats/presence.service';
import { StatsController } from './stats/stats.controller';
import { StatsService } from './stats/stats.service';
import { AuditService } from './common/audit.service';
import { ImportsController } from './imports/imports.controller';
import { ImportsService } from './imports/imports.service';
import { CsrfMiddleware } from './common/http';
import { LocaleMiddleware } from './common/locale';
import { timingSafeEqual } from 'node:crypto';

function safeEqual(a: string, b: string): boolean {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

export function buildAppModule(cfg: AppConfig) {
  @Module({
    imports: [
      CoreModule.forRoot(cfg),
      // In-memory rate limiting per instance. Redis-backed storage is planned for multi-instance (see SCALING-PLAN).
      ThrottlerModule.forRoot({ throttlers: [{ name: 'default', ttl: 60_000, limit: cfg.RATE_LIMIT_PER_MINUTE }], skipIf: (ctx) => {
        if (cfg.NODE_ENV === 'test' && process.env.MG_TEST_THROTTLE !== '1') return true;
        const token = ctx.switchToHttp().getRequest<{ headers: Record<string, string | undefined> }>().headers['x-mg-internal'];
        return !!cfg.INTERNAL_API_TOKEN && !!token && safeEqual(token, cfg.INTERNAL_API_TOKEN);
      } }),
    ],
    controllers: [HealthController, AuthController, GamesController, CategoriesController, SearchController, MeController, AdminController, SeoController, ScoresController, ImportsController, StatsController],
    providers: [
      { provide: APP_GUARD, useClass: ThrottlerGuard },
      AuthService, MfaService, OAuthService, GamesService, SearchService, AuditService, ScoresService, ImportsService, PresenceService, StatsService,
    ],
  })
  class AppModule implements NestModule {
    configure(consumer: MiddlewareConsumer) {
      consumer.apply(LocaleMiddleware, CsrfMiddleware, AuthMiddleware).forRoutes('*path');
    }
  }
  return AppModule;
}
