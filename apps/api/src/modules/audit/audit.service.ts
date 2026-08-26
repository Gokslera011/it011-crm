import { Injectable, Logger } from '@nestjs/common';
import type { AuditAction } from '@it011/contracts';
import { PrismaService } from '../../core/prisma/prisma.service';

/**
 * Audit servis.
 *
 * 08-SECURITY-AND-OPERATIONS.md par. 41-43.
 *
 * Audit je POSLOVNI/SECURITY ZAPIS promene i razlicit je od application log-a
 * (par. 44). Zapis se ne menja niti brise kroz standardnu administraciju - ovaj
 * servis izlaze samo `record` i `find`, nikada update ni delete.
 *
 * Tajne se NIKADA ne zapisuju u audit (par. 42).
 */

export interface AuditRecordInput {
  actorUserId: string | null;
  entityType: string;
  entityId: string | null;
  action: AuditAction;
  oldValue?: unknown;
  newValue?: unknown;
  requestId?: string | null;
  sourceIp?: string | null;
}

@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);

  constructor(private readonly prisma: PrismaService) {}

  async record(input: AuditRecordInput): Promise<void> {
    await this.prisma.client.auditLog.create({
      data: {
        actorUserId: input.actorUserId,
        entityType: input.entityType,
        entityId: input.entityId,
        action: input.action,
        oldValue: (input.oldValue ?? undefined) as never,
        newValue: (input.newValue ?? undefined) as never,
        requestId: input.requestId ?? null,
        sourceIp: input.sourceIp ?? null,
      },
    });

    this.logger.debug('Audit: ' + input.action + ' na ' + input.entityType);
  }
}
