import { ForbiddenException, Injectable } from '@nestjs/common';
import type { CanActivate, ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ApiErrorCode } from '@it011/contracts';
import { PermissionService } from './permission.service';
import { SecurityEventService } from '../audit/security-event.service';
import {
  AUTHENTICATED_ONLY_KEY,
  PUBLIC_ROUTE_KEY,
  REQUIRED_PERMISSION_KEY,
} from './decorators';
import type { RequestWithUser } from './decorators';

/**
 * Autorizacioni guard - DENY BY DEFAULT.
 *
 * 03-ROLES-AND-PERMISSIONS.md par. 28, 08-SECURITY-AND-OPERATIONS.md par. 2.
 *
 * Ruta prolazi samo ako je eksplicitno oznacena jednim od:
 *   `@Public()`             - bez sesije;
 *   `@AuthenticatedOnly()`  - samo validna sesija;
 *   `@RequirePermission(x)` - sesija + konkretna dozvola.
 *
 * Ruta bez ijedne oznake se ODBIJA. Zaboravljen dekorator tako postaje
 * zatvorena vrata, a ne otvorena - sto je jedina bezbedna default vrednost.
 */
@Injectable()
export class PermissionGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly securityEvents: SecurityEventService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    if (context.getType() !== 'http') {
      return true;
    }

    const targets = [context.getHandler(), context.getClass()];

    if (this.reflector.getAllAndOverride<boolean>(PUBLIC_ROUTE_KEY, targets)) {
      return true;
    }

    const request = context.switchToHttp().getRequest<RequestWithUser>();
    const user = request.authenticatedUser;

    if (!user) {
      // SessionAuthGuard je vec trebalo da odbije; druga linija odbrane.
      throw new ForbiddenException({
        code: ApiErrorCode.FORBIDDEN,
        message: 'Pristup odbijen.',
      });
    }

    if (this.reflector.getAllAndOverride<boolean>(AUTHENTICATED_ONLY_KEY, targets)) {
      return true;
    }

    const required = this.reflector.getAllAndOverride<string>(REQUIRED_PERMISSION_KEY, targets);

    if (!required) {
      // Deny by default: ruta nije deklarisala sta joj treba.
      await this.securityEvents.record({
        type: 'PERMISSION_DENIED',
        severity: 'WARNING',
        message:
          'Ruta bez deklarisane dozvole odbijena (deny by default): ' +
          request.method +
          ' ' +
          request.originalUrl,
        actorUserId: user.userId,
        sourceIp: request.ip ?? null,
      });
      throw new ForbiddenException({
        code: ApiErrorCode.FORBIDDEN,
        message: 'Pristup odbijen.',
      });
    }

    if (!PermissionService.hasPermission(user, required)) {
      await this.securityEvents.record({
        type: 'PERMISSION_DENIED',
        severity: 'INFO',
        message: 'Nedostaje dozvola ' + required + ' za ' + request.method + ' ' + request.originalUrl,
        actorUserId: user.userId,
        metadata: { permission: required },
        sourceIp: request.ip ?? null,
      });
      throw new ForbiddenException({
        code: ApiErrorCode.FORBIDDEN,
        message: 'Nedostaje dozvola: ' + required,
      });
    }

    return true;
  }
}
