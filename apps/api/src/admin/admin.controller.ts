import { Body, Controller, Delete, Get, HttpCode, NotFoundException, Param, Patch, Post, Query, Req, UnprocessableEntityException, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../common/audit.service';
import { PermissionGuard, RequirePermission } from '../auth/guards';
import { ZodPipe } from '../common/zod.pipe';
import { publishGate } from './publish-gate';
import type { AppRequest } from '../common/request-context';
import type { GameStatus } from '../generated/prisma/enums';

const STATUSES = ['DRAFT', 'IMPORTED', 'PENDING_REVIEW', 'APPROVED', 'PUBLISHED', 'UNPUBLISHED', 'BROKEN', 'SUSPENDED', 'LICENSE_EXPIRED', 'ARCHIVED'] as const;
const ListSchema = z.object({ status: z.enum(STATUSES).optional(), q: z.string().max(100).optional() });
const StatusSchema = z.object({ status: z.enum(STATUSES), reason: z.string().max(500).optional() });
const ReportPatch = z.object({ status: z.enum(['OPEN', 'TRIAGED', 'RESOLVED', 'REJECTED']) });
const uuid = new ZodPipe(z.string().uuid());
const UsersQuery = z.object({ q: z.string().trim().max(100).optional() });
const ScoresQuery = z.object({ game: z.string().regex(/^[a-z0-9-]{1,120}$/).optional() });
const bigId = new ZodPipe(z.string().regex(/^\d{1,19}$/));

/** Allowed manual transitions. PUBLISHED additionally requires the publish gate. */
const TRANSITIONS: Record<GameStatus, GameStatus[]> = {
  DRAFT: ['PENDING_REVIEW', 'ARCHIVED'],
  IMPORTED: ['PENDING_REVIEW', 'ARCHIVED'],
  PENDING_REVIEW: ['APPROVED', 'DRAFT', 'ARCHIVED'],
  APPROVED: ['PUBLISHED', 'PENDING_REVIEW', 'ARCHIVED'],
  PUBLISHED: ['UNPUBLISHED', 'SUSPENDED', 'BROKEN'],
  UNPUBLISHED: ['PUBLISHED', 'PENDING_REVIEW', 'ARCHIVED'],
  BROKEN: ['PENDING_REVIEW', 'UNPUBLISHED', 'ARCHIVED'],
  SUSPENDED: ['PENDING_REVIEW', 'ARCHIVED'],
  LICENSE_EXPIRED: ['PENDING_REVIEW', 'ARCHIVED'],
  ARCHIVED: ['DRAFT'],
};

@ApiTags('admin')
@Controller('v1/admin')
@UseGuards(PermissionGuard)
export class AdminController {
  constructor(private readonly db: PrismaService, private readonly audit: AuditService) {}

  @Get('stats')
  @RequirePermission('games:read_all')
  async stats() {
    const [byStatus, users, openReports, plays7d] = await Promise.all([
      this.db.game.groupBy({ by: ['status'], where: { deletedAt: null }, _count: { _all: true } }),
      this.db.user.count(),
      this.db.gameReport.count({ where: { status: 'OPEN' } }),
      this.db.gamePlay.count({ where: { startedAt: { gte: new Date(Date.now() - 7 * 86_400_000) } } }),
    ]);
    return { gamesByStatus: Object.fromEntries(byStatus.map((s) => [s.status, s._count._all])), users, openReports, playsLast7Days: plays7d };
  }

  @Get('games')
  @RequirePermission('games:read_all')
  async games(@Query(new ZodPipe(ListSchema)) q: z.infer<typeof ListSchema>) {
    const rows = await this.db.game.findMany({
      where: { deletedAt: null, ...(q.status ? { status: q.status } : {}), ...(q.q ? { title: { contains: q.q, mode: 'insensitive' } } : {}) },
      orderBy: { updatedAt: 'desc' }, take: 200,
      select: {
        id: true, slug: true, title: true, status: true, playCount: true, publishedAt: true, updatedAt: true,
        license: { select: { type: true, verifiedAt: true, distributionAllowed: true, expiresAt: true } },
        versions: { select: { id: true, version: true, isActive: true, createdAt: true }, orderBy: { createdAt: 'desc' } },
        _count: { select: { reports: { where: { status: 'OPEN' } } } },
      },
    });
    return rows.map((g) => ({ ...g, allowedTransitions: TRANSITIONS[g.status] }));
  }

  @Post('games/:id/status')
  @HttpCode(200)
  @RequirePermission('games:publish')
  async setStatus(@Param('id', uuid) id: string, @Body(new ZodPipe(StatusSchema)) body: z.infer<typeof StatusSchema>, @Req() req: AppRequest) {
    const g = await this.db.game.findFirst({
      where: { id, deletedAt: null },
      include: { license: true, versions: { where: { isActive: true } }, _count: { select: { categories: true, reports: { where: { status: 'OPEN', reason: { in: ['NOT_LOADING', 'CRASHES'] } } } } } },
    });
    if (!g) throw new NotFoundException({ error: 'game_not_found' });
    if (!TRANSITIONS[g.status].includes(body.status)) {
      throw new UnprocessableEntityException({ error: 'invalid_transition', from: g.status, to: body.status, allowed: TRANSITIONS[g.status] });
    }
    if (body.status === 'PUBLISHED') {
      const failures = publishGate({
        license: g.license, hasActiveVersion: g.versions.length > 0, description: g.description, shortDescription: g.shortDescription,
        howToPlay: g.howToPlay, categoryCount: g._count.categories, openBrokenReports: g._count.reports,
      });
      if (failures.length) throw new UnprocessableEntityException({ error: 'publish_gate_failed', failures });
    }
    const updated = await this.db.$transaction(async (tx) => {
      const u = await tx.game.update({
        where: { id }, select: { id: true, slug: true, status: true, publishedAt: true },
        data: { status: body.status, ...(body.status === 'PUBLISHED' && !g.publishedAt ? { publishedAt: new Date() } : {}) },
      });
      await this.audit.log(req, 'game.status_change', 'game', id, { status: g.status }, { status: body.status, reason: body.reason }, tx);
      return u;
    });
    return updated;
  }

  @Post('games/:id/license/verify')
  @HttpCode(200)
  @RequirePermission('licenses:verify')
  async verifyLicense(@Param('id', uuid) id: string, @Req() req: AppRequest) {
    const l = await this.db.license.findUnique({ where: { gameId: id } });
    if (!l) throw new NotFoundException({ error: 'license_not_found' });
    const u = await this.db.license.update({ where: { gameId: id }, data: { verifiedAt: new Date(), verifiedById: req.user!.id } });
    await this.audit.log(req, 'license.verify', 'license', l.id, { verifiedAt: l.verifiedAt }, { verifiedAt: u.verifiedAt });
    return { ok: true, verifiedAt: u.verifiedAt };
  }

  /** Rollback / roll forward: activate a specific immutable build version. */
  @Post('games/:id/versions/:versionId/activate')
  @HttpCode(200)
  @RequirePermission('games:publish')
  async activate(@Param('id', uuid) id: string, @Param('versionId', uuid) versionId: string, @Req() req: AppRequest) {
    const v = await this.db.gameVersion.findFirst({ where: { id: versionId, gameId: id } });
    if (!v) throw new NotFoundException({ error: 'version_not_found' });
    const prev = await this.db.gameVersion.findFirst({ where: { gameId: id, isActive: true } });
    await this.db.$transaction(async (tx) => {
      await tx.gameVersion.updateMany({ where: { gameId: id, isActive: true }, data: { isActive: false } });
      await tx.gameVersion.update({ where: { id: versionId }, data: { isActive: true } });
      await tx.game.update({ where: { id }, data: { updatedAt: new Date() } });
      await this.audit.log(req, 'game.version_activate', 'game', id, { version: prev?.version ?? null }, { version: v.version }, tx);
    });
    return { ok: true, activeVersion: v.version };
  }

  @Get('reports')
  @RequirePermission('reports:read')
  reports(@Query('status') status?: string) {
    const s = ['OPEN', 'TRIAGED', 'RESOLVED', 'REJECTED'].includes(status ?? '') ? (status as 'OPEN') : undefined;
    return this.db.gameReport.findMany({
      where: s ? { status: s } : {}, orderBy: { createdAt: 'desc' }, take: 200,
      select: { id: true, reason: true, details: true, status: true, createdAt: true, game: { select: { id: true, slug: true, title: true } } },
    });
  }

  @Patch('reports/:id')
  @RequirePermission('reports:write')
  async patchReport(@Param('id', uuid) id: string, @Body(new ZodPipe(ReportPatch)) body: z.infer<typeof ReportPatch>, @Req() req: AppRequest) {
    const r = await this.db.gameReport.findUnique({ where: { id } });
    if (!r) throw new NotFoundException({ error: 'report_not_found' });
    const u = await this.db.gameReport.update({ where: { id }, data: { status: body.status }, select: { id: true, status: true } });
    await this.audit.log(req, 'report.status_change', 'report', id, { status: r.status }, { status: body.status });
    return u;
  }

  @Get('audit-logs')
  @RequirePermission('audit:read')
  async auditLogs() {
    const rows = await this.db.auditLog.findMany({ orderBy: { createdAt: 'desc' }, take: 200 });
    return rows.map((r) => ({ ...r, id: r.id.toString() }));
  }

  @Get('users')
  @RequirePermission('users:read')
  async users(@Query(new ZodPipe(UsersQuery)) q: z.infer<typeof UsersQuery>) {
    const rows = await this.db.user.findMany({
      where: q.q ? { OR: [{ email: { contains: q.q, mode: 'insensitive' } }, { displayName: { contains: q.q, mode: 'insensitive' } }] } : {},
      orderBy: { createdAt: 'desc' }, take: 100,
      select: { id: true, email: true, displayName: true, createdAt: true, lastLoginAt: true, lockedUntil: true, roles: { select: { role: true } } },
    });
    return rows.map((u) => ({ ...u, roles: u.roles.map((r) => r.role), locked: !!u.lockedUntil && u.lockedUntil > new Date() }));
  }

  @Get('scores')
  @RequirePermission('reports:read')
  async scores(@Query(new ZodPipe(ScoresQuery)) q: z.infer<typeof ScoresQuery>) {
    const rows = await this.db.score.findMany({
      where: q.game ? { game: { slug: q.game } } : {}, orderBy: { createdAt: 'desc' }, take: 200,
      select: { id: true, score: true, createdAt: true, game: { select: { slug: true, title: true } }, user: { select: { id: true, displayName: true } } },
    });
    return rows.map((r) => ({ ...r, id: r.id.toString() }));
  }

  /** Moderation: remove an implausible or abusive leaderboard entry. */
  @Delete('scores/:id')
  @RequirePermission('reports:write')
  async deleteScore(@Param('id', bigId) id: string, @Req() req: AppRequest) {
    const r = await this.db.score.findUnique({ where: { id: BigInt(id) }, select: { id: true, score: true, gameId: true, userId: true } });
    if (!r) throw new NotFoundException({ error: 'score_not_found' });
    await this.db.score.delete({ where: { id: r.id } });
    await this.audit.log(req, 'score.delete', 'score', id, { score: r.score, gameId: r.gameId, userId: r.userId }, null);
    return { ok: true };
  }
}
