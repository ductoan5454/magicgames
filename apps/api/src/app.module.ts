import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import type { AppConfig } from './config';
import { CoreModule } from './prisma/prisma.module';
import { AuthService } from './auth/auth.service';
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
import { AuditService } from './common/audit.service';
import { CsrfMiddleware } from './common/http';

export function buildAppModule(cfg: AppConfig) {
  @Module({
    imports: [
      CoreModule.forRoot(cfg),
      // In-memory rate limiting per instance. Redis-backed storage is planned for multi-instance (see SCALING-PLAN).
      ThrottlerModule.forRoot({ throttlers: [{ name: 'default', ttl: 60_000, limit: 300 }], skipIf: () => cfg.NODE_ENV === 'test' && process.env.MG_TEST_THROTTLE !== '1' }),
    ],
    controllers: [HealthController, AuthController, GamesController, CategoriesController, SearchController, MeController, AdminController, SeoController],
    providers: [
      { provide: APP_GUARD, useClass: ThrottlerGuard },
      AuthService, GamesService, SearchService, AuditService,
    ],
  })
  class AppModule implements NestModule {
    configure(consumer: MiddlewareConsumer) {
      consumer.apply(CsrfMiddleware, AuthMiddleware).forRoutes('*path');
    }
  }
  return AppModule;
}
