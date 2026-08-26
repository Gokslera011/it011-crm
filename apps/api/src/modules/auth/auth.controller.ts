import { Controller, Get, Post, Query, Req, Res } from '@nestjs/common';
import { PermissionService } from '../rbac/permission.service';
import { canViewMargin } from '@it011/contracts';
import type { CurrentUserResponse } from '@it011/contracts';
import type { Response } from 'express';
import { AuthService } from './auth.service';
import { AppConfigService } from '../../core/config/app-config.service';
import { clearSessionCookie, readSessionCookie, setSessionCookie } from './session/session.cookie';
import { AuthenticatedOnly, Public } from '../rbac/decorators';
import type { RequestWithUser } from '../rbac/decorators';
import { PrismaService } from '../../core/prisma/prisma.service';

/**
 * Auth endpoint-i.
 *
 * Uz globalni `api` prefiks (DEC-03):
 *   GET  /api/auth/login
 *   GET  /api/auth/callback
 *   POST /api/auth/logout
 *   GET  /api/auth/me
 */
@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly config: AppConfigService,
    private readonly permissions: PermissionService,
    private readonly prisma: PrismaService,
  ) {}

  @Get('login')
  @Public()
  async login(
    @Query('redirect') redirect: string | undefined,
    @Res() response: Response,
  ): Promise<void> {
    const { authorizationUrl } = await this.auth.startLogin(redirect ?? '/');
    response.redirect(302, authorizationUrl);
  }

  @Get('callback')
  @Public()
  async callback(
    @Query('code') code: string | undefined,
    @Query('state') state: string | undefined,
    @Req() request: RequestWithUser,
    @Res() response: Response,
  ): Promise<void> {
    if (!code || !state) {
      response.redirect(302, this.config.appUrl + '/login?error=invalid_callback');
      return;
    }

    const result = await this.auth.completeLogin(
      code,
      state,
      readSessionCookie(request.cookies),
      { ipAddress: request.ip ?? null, userAgent: request.get('user-agent') ?? null },
    );

    setSessionCookie(response, result.session.token, {
      secure: this.config.cookieSecure,
      expiresAt: result.session.expiresAt,
    });

    response.redirect(302, this.config.appUrl + result.redirectPath);
  }

  @Post('logout')
  @Public()
  async logout(@Req() request: RequestWithUser, @Res() response: Response): Promise<void> {
    const token = readSessionCookie(request.cookies);
    await this.auth.logout(token, request.authenticatedUser?.userId ?? null, request.ip ?? null);
    clearSessionCookie(response, this.config.cookieSecure);
    response.status(204).send();
  }

  @Get('me')
  @AuthenticatedOnly()
  async me(@Req() request: RequestWithUser): Promise<CurrentUserResponse> {
    // `AuthenticatedOnly` garantuje prisustvo korisnika.
    const user = request.authenticatedUser!;

    const department = user.departmentId
      ? await this.prisma.client.department.findUnique({
          where: { id: user.departmentId },
          select: { code: true },
        })
      : null;

    return {
      userId: user.userId,
      email: user.email,
      displayName: user.displayName,
      status: user.status,
      departmentCode: department?.code ?? null,
      roleCodes: user.roleCodes,
      permissions: user.permissions,
      canViewMargin: canViewMargin(PermissionService.permissionCodes(user)),
    };
  }
}
