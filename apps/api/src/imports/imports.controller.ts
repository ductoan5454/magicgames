import { Body, Controller, Get, HttpCode, Post, Query, Req, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { z } from 'zod';
import { PermissionGuard, RequirePermission } from '../auth/guards';
import { ZodPipe } from '../common/zod.pipe';
import type { AppRequest } from '../common/request-context';
import { ImportSchema, ImportsService, type ImportInput } from './imports.service';
import { ALLOWED_LICENSES } from './licenses';

const UploadQuery = z.object({ entry: z.string().regex(/^[A-Za-z0-9_-][A-Za-z0-9._/-]{0,200}\.html?$/).default('index.html') });

/** Import Center: owner-only upload of third-party games whose license allows commercial redistribution. */
@ApiTags('admin')
@Controller('v1/admin/imports')
@UseGuards(PermissionGuard)
export class ImportsController {
  constructor(private readonly imports: ImportsService) {}

  @Get('licenses')
  @RequirePermission('games:write')
  licenses() { return ALLOWED_LICENSES; }

  /** Body: the raw ZIP (Content-Type: application/zip). Returns the validation report and an upload id. */
  @Post('upload')
  @HttpCode(200)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @RequirePermission('games:write')
  upload(@Body() body: Buffer, @Query(new ZodPipe(UploadQuery)) q: z.infer<typeof UploadQuery>, @Req() req: AppRequest) {
    return this.imports.upload(body, q.entry, req);
  }

  @Post()
  @RequirePermission('games:write')
  create(@Body(new ZodPipe(ImportSchema)) body: ImportInput, @Req() req: AppRequest) {
    return this.imports.create(body, req);
  }
}
