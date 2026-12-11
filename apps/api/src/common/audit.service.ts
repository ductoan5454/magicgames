import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { AppRequest } from './request-context';
import type { Prisma } from '../generated/prisma/client';

@Injectable()
export class AuditService {
  constructor(private readonly db: PrismaService) {}
  async log(req: AppRequest, action: string, resource: string, resourceId: string | null, oldValue?: unknown, newValue?: unknown, tx?: Prisma.TransactionClient) {
    await (tx ?? this.db).auditLog.create({
      data: {
        actorId: req.user?.id ?? null, action, resource, resourceId,
        oldValue: (oldValue ?? undefined) as Prisma.InputJsonValue | undefined,
        newValue: (newValue ?? undefined) as Prisma.InputJsonValue | undefined,
        requestId: req.requestId, ip: req.ip ?? null,
      },
    });
  }
}
