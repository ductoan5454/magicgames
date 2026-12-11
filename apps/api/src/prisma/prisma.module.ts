import { DynamicModule, Global, Module } from '@nestjs/common';
import { PrismaService } from './prisma.service';
import { APP_CONFIG, type AppConfig } from '../config';

/** Global core module: configuration + database client. */
@Global()
@Module({})
export class CoreModule {
  static forRoot(cfg: AppConfig): DynamicModule {
    return {
      module: CoreModule,
      providers: [{ provide: APP_CONFIG, useValue: cfg }, PrismaService],
      exports: [APP_CONFIG, PrismaService],
    };
  }
}
