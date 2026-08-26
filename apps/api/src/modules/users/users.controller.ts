import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { PERMISSIONS } from '@it011/contracts';
import type { AuthenticatedUser } from '@it011/contracts';
import { CurrentUser, RequirePermission } from '../rbac/decorators';
import { UserRolesService } from './user-roles.service';
import { GrantRoleDto } from './dto';
import { PrismaService } from '../../core/prisma/prisma.service';

/**
 * Administrativni endpoint-i za korisnike i role.
 *
 * Svaka ruta nosi eksplicitnu `@RequirePermission` - bez nje bi je
 * deny-by-default guard odbio.
 */
@Controller('admin/users')
export class UsersController {
  constructor(
    private readonly userRoles: UserRolesService,
    private readonly prisma: PrismaService,
  ) {}

  @Get()
  @RequirePermission(PERMISSIONS.ADMIN_USERS_MANAGE)
  async list(): Promise<
    { id: string; email: string; displayName: string; status: string; roleCodes: string[] }[]
  > {
    const users = await this.prisma.client.user.findMany({
      select: {
        id: true,
        email: true,
        displayName: true,
        status: true,
        userRoles: { select: { role: { select: { code: true } } } },
      },
      orderBy: { displayName: 'asc' },
    });

    return users.map((user) => ({
      id: user.id,
      email: user.email,
      displayName: user.displayName,
      status: user.status,
      roleCodes: user.userRoles.map((assignment) => assignment.role.code).sort(),
    }));
  }

  @Post(':id/roles')
  @RequirePermission(PERMISSIONS.ADMIN_ROLES_MANAGE)
  async grantRole(
    @Param('id', ParseUUIDPipe) targetUserId: string,
    @Body() body: GrantRoleDto,
    @CurrentUser() actor: AuthenticatedUser,
  ): Promise<{ status: 'granted' }> {
    await this.userRoles.grantRole(targetUserId, body.roleId, body.scopeOverride ?? null, {
      actorUserId: actor.userId,
    });
    return { status: 'granted' };
  }

  @Delete(':id/roles/:roleId')
  @RequirePermission(PERMISSIONS.ADMIN_ROLES_MANAGE)
  async revokeRole(
    @Param('id', ParseUUIDPipe) targetUserId: string,
    @Param('roleId', ParseUUIDPipe) roleId: string,
    @CurrentUser() actor: AuthenticatedUser,
  ): Promise<{ status: 'revoked' }> {
    await this.userRoles.revokeRole(targetUserId, roleId, { actorUserId: actor.userId });
    return { status: 'revoked' };
  }

  @Post(':id/disable')
  @RequirePermission(PERMISSIONS.ADMIN_USERS_MANAGE)
  async disable(
    @Param('id', ParseUUIDPipe) targetUserId: string,
    @CurrentUser() actor: AuthenticatedUser,
  ): Promise<{ revokedSessions: number }> {
    const revoked = await this.userRoles.disableUser(targetUserId, {
      actorUserId: actor.userId,
    });
    return { revokedSessions: revoked };
  }

  @Post(':id/sessions/revoke')
  @RequirePermission(PERMISSIONS.ADMIN_USERS_MANAGE)
  async revokeSessions(
    @Param('id', ParseUUIDPipe) targetUserId: string,
    @CurrentUser() actor: AuthenticatedUser,
  ): Promise<{ revokedSessions: number }> {
    const revoked = await this.userRoles.revokeAllSessions(targetUserId, {
      actorUserId: actor.userId,
    });
    return { revokedSessions: revoked };
  }
}
