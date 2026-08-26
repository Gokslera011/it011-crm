import { Injectable, UnauthorizedException, Logger } from '@nestjs/common';
import type { CanActivate, ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ApiErrorCode } from '@it011/contracts';
import type { Response } from 'express';
import { SessionService } from '../auth/session/session.service';
import { PermissionService } from './permission.service';
import { SecurityEventService } from '../audit/security-event.service';
import { clearSessionCookie, readSessionCookie } from '../auth/session/session.cookie';
import { AppConfigService } from '../../core/config/app-config.service';
import { PUBLIC_ROUTE_KEY } from './decorators';
import type { RequestWithUser } from './decorators';

/**
 * Autentikacioni guard.
 *
 * 08-SECURITY-AND-OPERATIONS.md par. 7, par. 12.
 *
 * Redosled provera:
 *   1. ruta oznacena `@Public()` -> propusti;
 *   2. nema session cookie-ja -> 401;
 *   3. sesija nevazeca/opozvana/istekla -> 401 + brisanje cookie-ja;
 *   4. lokalni korisnik nije ACTIVE -> 401.
 *
 * Korak 4 je razlog zbog kojeg deaktivacija ima trenutni efekat: identitet se
 * ucitava iz baze pri svakom zahtevu, ne iz tokena.
 */
@Injectable()
export class SessionAuthGuard implements CanActivate {
  private readonly logger = new Logger(SessionAuthGuard.name);

  constructor(
    private readonly reflector: Reflector,
    private readonly sessions: SessionService,
    private readonly permissions: PermissionService,
    private readonly securityEvents: SecurityEventService,
    private readonly config: AppConfigService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    if (context.getType() !== 'http') {
      return true;
    }

    const isPublic = this.reflector.getAllAndOverride<boolean>(PUBLIC_ROUTE_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (isPublic) {
      return true;
    }

    const http = context.switchToHttp();
    const request = http.getRequest<RequestWithUser>();
    const response = http.getResponse<Response>();

    const token = readSessionCookie(request.cookies);

    if (!token) {
      throw new UnauthorizedException({
        code: ApiErrorCode.UNAUTHORIZED,
        message: 'Nedostaje sesija.',
      });
    }

    const session = await this.sessions.validate(token);

    if (!session) {
      clearSessionCookie(response, this.config.cookieSecure);
      await this.securityEvents.record({
        type: 'SESSION_INVALID',
        severity: 'INFO',
        message: 'Zahtev sa nevazecom ili isteklom sesijom.',
        sourceIp: request.ip ?? null,
      });
      throw new UnauthorizedException({
        code: ApiErrorCode.UNAUTHORIZED,
        message: 'Sesija nije vazeca.',
      });
    }

    const user = await this.permissions.loadAuthenticatedUser(session.userId);

    if (!user) {
      // Sesija je bila vazeca, ali nalog vise nije ACTIVE.
      await this.sessions.revokeById(session.sessionId, 'USER_DISABLED');
      clearSessionCookie(response, this.config.cookieSecure);
      await this.securityEvents.record({
        type: 'AUTH_LOGIN_DENIED_INACTIVE_USER',
        severity: 'WARNING',
        message: 'Sesija ponistena - lokalni nalog nije aktivan.',
        targetUserId: session.userId,
        sourceIp: request.ip ?? null,
      });
      throw new UnauthorizedException({
        code: ApiErrorCode.UNAUTHORIZED,
        message: 'Nalog nije aktivan.',
      });
    }

    request.authenticatedUser = user;
    request.sessionId = session.sessionId;

    return true;
  }
}
