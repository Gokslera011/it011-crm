import { ForbiddenException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { ApiErrorCode, isFinancePermission, isHrPermission } from '@it011/contracts';
import { PrismaService } from '../../core/prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { SecurityEventService } from '../audit/security-event.service';
import { SessionService } from '../auth/session/session.service';
import type { PermissionScope } from '@it011/contracts';

/**
 * Dodela i oduzimanje rola - sa `DEC-17` kontrolama.
 *
 * 03-ROLES-AND-PERMISSIONS.md par. 28a:
 *   1. korisnik NE moze menjati sopstvene role ni permissions;
 *   2. System Administrator ne moze sam sebi dodeliti Finance ni HR prava
 *      (posledica pravila 1, vazi bezuslovno);
 *   3. svaka izmena Finance/HR privilegija mora biti auditovana;
 *   4. svaka izmena Finance/HR privilegija generise security alert ka
 *      Management-u.
 *
 * Pravilo 1 je namerno bezuslovno - ne proverava se koje dozvole akter ima.
 * Kontrola koja zavisi od dozvola aktera nije kontrola nad akterom koji
 * dozvolama upravlja.
 */

export interface RoleChangeContext {
  actorUserId: string;
  requestId?: string | null;
  sourceIp?: string | null;
}

@Injectable()
export class UserRolesService {
  private readonly logger = new Logger(UserRolesService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly securityEvents: SecurityEventService,
    private readonly sessions: SessionService,
  ) {}

  /**
   * `DEC-17` pravilo 1.
   *
   * Baca `ForbiddenException` i zapisuje security event kada korisnik pokusa da
   * menja sopstvene privilegije.
   */
  private async assertNotSelfModification(
    targetUserId: string,
    context: RoleChangeContext,
    attemptedAction: string,
  ): Promise<void> {
    if (targetUserId !== context.actorUserId) {
      return;
    }

    await this.securityEvents.record({
      type: 'SELF_PRIVILEGE_ESCALATION_ATTEMPT',
      severity: 'CRITICAL',
      message:
        'Odbijen pokusaj izmene sopstvenih privilegija (' + attemptedAction + ').',
      actorUserId: context.actorUserId,
      targetUserId,
      metadata: { attemptedAction },
      requestId: context.requestId ?? null,
      sourceIp: context.sourceIp ?? null,
    });

    await this.audit.record({
      actorUserId: context.actorUserId,
      entityType: 'UserRole',
      entityId: targetUserId,
      action: attemptedAction === 'grant' ? 'USER_ROLE_GRANTED' : 'USER_ROLE_REVOKED',
      newValue: { denied: true, reason: 'SELF_MODIFICATION_FORBIDDEN' },
      requestId: context.requestId ?? null,
      sourceIp: context.sourceIp ?? null,
    });

    throw new ForbiddenException({
      code: ApiErrorCode.FORBIDDEN,
      message: 'Ne mozete menjati sopstvene role ni dozvole.',
    });
  }

  /** Dozvole role koje `DEC-17` tretira kao privilegovane. */
  private async protectedPermissionsOfRole(roleId: string): Promise<string[]> {
    const rolePermissions = await this.prisma.client.rolePermission.findMany({
      where: { roleId },
      select: { permission: { select: { code: true } } },
    });

    return rolePermissions
      .map((rolePermission) => rolePermission.permission.code)
      .filter((code) => isFinancePermission(code) || isHrPermission(code))
      .sort();
  }

  async grantRole(
    targetUserId: string,
    roleId: string,
    scopeOverride: PermissionScope | null,
    context: RoleChangeContext,
  ): Promise<void> {
    await this.assertNotSelfModification(targetUserId, context, 'grant');

    const [targetUser, role] = await Promise.all([
      this.prisma.client.user.findUnique({
        where: { id: targetUserId },
        select: { id: true, email: true },
      }),
      this.prisma.client.role.findUnique({
        where: { id: roleId },
        select: { id: true, code: true },
      }),
    ]);

    if (!targetUser) {
      throw new NotFoundException({
        code: ApiErrorCode.NOT_FOUND,
        message: 'Korisnik nije pronadjen.',
      });
    }
    if (!role) {
      throw new NotFoundException({
        code: ApiErrorCode.NOT_FOUND,
        message: 'Rola nije pronadjena.',
      });
    }

    await this.prisma.client.userRole.upsert({
      where: { userId_roleId: { userId: targetUserId, roleId } },
      update: { scopeOverride, grantedBy: context.actorUserId, grantedAt: new Date() },
      create: {
        userId: targetUserId,
        roleId,
        scopeOverride,
        grantedBy: context.actorUserId,
      },
    });

    await this.audit.record({
      actorUserId: context.actorUserId,
      entityType: 'UserRole',
      entityId: targetUserId,
      action: 'USER_ROLE_GRANTED',
      newValue: { roleCode: role.code, scopeOverride },
      requestId: context.requestId ?? null,
      sourceIp: context.sourceIp ?? null,
    });

    // `DEC-17` pravila 3 i 4.
    const protectedPermissions = await this.protectedPermissionsOfRole(roleId);
    if (protectedPermissions.length > 0) {
      await this.securityEvents.recordAndAlertManagement({
        type: 'PRIVILEGE_GRANTED',
        severity: 'CRITICAL',
        message:
          'Dodeljena rola ' +
          role.code +
          ' koja nosi Finance/HR privilegije korisniku ' +
          targetUser.email +
          '.',
        actorUserId: context.actorUserId,
        targetUserId,
        metadata: { roleCode: role.code, permissions: protectedPermissions },
        requestId: context.requestId ?? null,
        sourceIp: context.sourceIp ?? null,
      });
    }
  }

  async revokeRole(
    targetUserId: string,
    roleId: string,
    context: RoleChangeContext,
  ): Promise<void> {
    await this.assertNotSelfModification(targetUserId, context, 'revoke');

    const existing = await this.prisma.client.userRole.findUnique({
      where: { userId_roleId: { userId: targetUserId, roleId } },
      select: { id: true, role: { select: { code: true } } },
    });

    if (!existing) {
      throw new NotFoundException({
        code: ApiErrorCode.NOT_FOUND,
        message: 'Dodela role nije pronadjena.',
      });
    }

    await this.prisma.client.userRole.delete({ where: { id: existing.id } });

    await this.audit.record({
      actorUserId: context.actorUserId,
      entityType: 'UserRole',
      entityId: targetUserId,
      action: 'USER_ROLE_REVOKED',
      oldValue: { roleCode: existing.role.code },
      requestId: context.requestId ?? null,
      sourceIp: context.sourceIp ?? null,
    });

    const protectedPermissions = await this.protectedPermissionsOfRole(roleId);
    if (protectedPermissions.length > 0) {
      await this.securityEvents.recordAndAlertManagement({
        type: 'PRIVILEGE_REVOKED',
        severity: 'CRITICAL',
        message: 'Oduzeta rola ' + existing.role.code + ' sa Finance/HR privilegijama.',
        actorUserId: context.actorUserId,
        targetUserId,
        metadata: { roleCode: existing.role.code, permissions: protectedPermissions },
        requestId: context.requestId ?? null,
        sourceIp: context.sourceIp ?? null,
      });
    }
  }

  /**
   * Deaktivacija korisnika.
   *
   * 03 par. 30 i 08 par. 8: nalog se ne brise, deaktivira se, a sve njegove
   * sesije se ponistavaju - efekat mora biti trenutan (`DEC-04`).
   */
  async disableUser(targetUserId: string, context: RoleChangeContext): Promise<number> {
    const user = await this.prisma.client.user.findUnique({
      where: { id: targetUserId },
      select: { id: true, status: true },
    });

    if (!user) {
      throw new NotFoundException({
        code: ApiErrorCode.NOT_FOUND,
        message: 'Korisnik nije pronadjen.',
      });
    }

    await this.prisma.client.user.update({
      where: { id: targetUserId },
      data: { status: 'DISABLED', updatedBy: context.actorUserId },
    });

    const revoked = await this.sessions.revokeAllForUser(targetUserId, 'USER_DISABLED');

    await this.audit.record({
      actorUserId: context.actorUserId,
      entityType: 'User',
      entityId: targetUserId,
      action: 'USER_STATUS_CHANGED',
      oldValue: { status: user.status },
      newValue: { status: 'DISABLED', revokedSessions: revoked },
      requestId: context.requestId ?? null,
      sourceIp: context.sourceIp ?? null,
    });

    await this.securityEvents.record({
      type: 'SESSION_REVOKED',
      severity: 'WARNING',
      message: 'Korisnik deaktiviran; ponisteno ' + String(revoked) + ' sesija.',
      actorUserId: context.actorUserId,
      targetUserId,
      requestId: context.requestId ?? null,
      sourceIp: context.sourceIp ?? null,
    });

    return revoked;
  }

  /** Administrativno ponistavanje svih sesija bez menjanja statusa naloga. */
  async revokeAllSessions(targetUserId: string, context: RoleChangeContext): Promise<number> {
    const revoked = await this.sessions.revokeAllForUser(targetUserId, 'ADMIN_REVOKE');

    await this.audit.record({
      actorUserId: context.actorUserId,
      entityType: 'User',
      entityId: targetUserId,
      action: 'USER_SESSIONS_REVOKED',
      newValue: { revokedSessions: revoked },
      requestId: context.requestId ?? null,
      sourceIp: context.sourceIp ?? null,
    });

    return revoked;
  }
}
