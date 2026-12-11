import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import { PrismaService } from '../prisma/prisma.service';

@ApiTags('health')
@SkipThrottle()
@Controller()
export class HealthController {
  constructor(private readonly db: PrismaService) {}
  /** Liveness: process is up. */
  @Get('healthz') live() { return { status: 'ok' }; }
  /** Readiness: dependencies reachable. */
  @Get('readyz')
  async ready() {
    const t = Date.now();
    try { await this.db.$queryRaw`SELECT 1`; } catch { throw new ServiceUnavailableException({ status: 'unavailable', db: 'down' }); }
    return { status: 'ok', db: 'up', dbLatencyMs: Date.now() - t };
  }
}
