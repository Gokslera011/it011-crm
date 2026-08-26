import { Injectable, Logger } from '@nestjs/common';
import { ROLES } from '@it011/contracts';
import type { SecurityEventType, SecuritySeverity } from '@it011/contracts';
import { PrismaService } from '../../core/prisma/prisma.service';

/**
 * Security event servis.
 *
 * 08-SECURITY-AND-OPERATIONS.md par. 86.
 *
 * Audit je ZAPIS promene; security event je OBAVESTENJE. `DEC-17` trazi OBOJE
 * kod izmene Finance/HR privilegija, pa se ovde ne duplira audit nego se
 * dodatno generise alert.
 */

export interface SecurityEventInput {
  type: SecurityEventType;
  severity: SecuritySeverity;
  message: string;
  actorUserId?: string | null;
  targetUserId?: string | null;
  metadata?: Record<string, unknown>;
  requestId?: string | null;
  sourceIp?: string | null;
}

@Injectable()
export class SecurityEventService {
  private readonly logger = new Logger(SecurityEventService.name);

  constructor(private readonly prisma: PrismaService) {}

  async record(input: SecurityEventInput): Promise<void> {
    await this.prisma.client.securityEvent.create({
      data: {
        type: input.type,
        severity: input.severity,
        message: input.message,
        actorUserId: input.actorUserId ?? null,
        targetUserId: input.targetUserId ?? null,
        metadata: (input.metadata ?? undefined) as never,
        requestId: input.requestId ?? null,
        sourceIp: input.sourceIp ?? null,
      },
    });

    if (input.severity === 'CRITICAL') {
      this.logger.warn('Security event [' + input.type + ']: ' + input.message);
    }
  }

  /**
   * Security event + alert ka Management-u.
   *
   * `DEC-17` par. 4: izmena Finance/HR privilegija generise alert ka Management-u.
   * Alert nije zamena za audit - audit je zapis, alert je obavestenje.
   *
   * Notifikacija se salje svim ACTIVE korisnicima sa MANAGEMENT rolom. Ako takvih
   * nema, event i dalje postoji - odsustvo primaoca ne sme progutati dogadjaj.
   */
  async recordAndAlertManagement(input: SecurityEventInput): Promise<number> {
    await this.record(input);

    const managers = await this.prisma.client.user.findMany({
      where: {
        status: 'ACTIVE',
        userRoles: { some: { role: { code: ROLES.MANAGEMENT } } },
      },
      select: { id: true },
    });

    if (managers.length === 0) {
      this.logger.warn(
        'Security alert [' + input.type + '] nema aktivnog Management primaoca.',
      );
      return 0;
    }

    await this.prisma.client.notification.createMany({
      data: managers.map((manager) => ({
        userId: manager.id,
        channel: 'IN_APP' as const,
        type: input.type,
        severity: input.severity,
        title: 'Izmena privilegija',
        body: input.message,
        relatedEntityType: 'User',
        relatedEntityId: input.targetUserId ?? null,
      })),
    });

    return managers.length;
  }
}
