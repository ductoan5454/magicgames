import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import express from 'express';
import { SESSION_COOKIE } from './auth/auth.middleware';
import { buildAppModule } from './app.module';
import type { AppConfig } from './config';
import { JsonLogger } from './common/logger';
import { AllExceptionsFilter, CsrfMiddleware, requestLogger } from './common/http';

export async function createApp(cfg: AppConfig, logger = new JsonLogger(cfg.LOG_LEVEL)): Promise<NestExpressApplication> {
  CsrfMiddleware.origins = cfg.WEB_ORIGINS;
  const app = await NestFactory.create<NestExpressApplication>(buildAppModule(cfg), { logger, bodyParser: false });
  if (cfg.TRUST_PROXY) app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.useBodyParser('json', { limit: '64kb' });
  // Game ZIP uploads (Import Center) are the only large bodies. Requests without a session cookie are
  // refused before the body is read; the route itself still checks the session and permission.
  app.use('/v1/admin/imports/upload', (req: express.Request, res: express.Response, next: express.NextFunction) => {
    if (!new RegExp(`(?:^|;\\s*)${SESSION_COOKIE}=`).test(req.headers.cookie ?? '')) { res.status(401).json({ error: 'auth_required' }); return; }
    next();
  }, express.raw({ type: 'application/zip', limit: `${cfg.IMPORT_MAX_ZIP_MB}mb` }));
  app.use(helmet({ contentSecurityPolicy: { directives: { defaultSrc: ["'none'"], frameAncestors: ["'none'"] } }, crossOriginResourcePolicy: { policy: 'same-site' } }));
  app.use(cookieParser());
  app.use(requestLogger(logger));
  app.enableCors({ origin: cfg.WEB_ORIGINS, credentials: true, methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'], allowedHeaders: ['Content-Type', 'X-MG-CSRF', 'X-Request-Id'], maxAge: 600 });
  app.useGlobalFilters(new AllExceptionsFilter(logger));
  app.enableShutdownHooks();
  if (cfg.SWAGGER_ENABLED) {
    const doc = SwaggerModule.createDocument(app, new DocumentBuilder().setTitle('Magic Games API').setVersion('1.0').addCookieAuth('mg_session').build());
    SwaggerModule.setup('docs', app, doc, { jsonDocumentUrl: 'docs/openapi.json' });
  }
  return app;
}
