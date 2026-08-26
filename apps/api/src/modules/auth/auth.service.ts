import { Inject, Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import { ApiErrorCode } from '@it011/contracts';
import { PrismaService } from '../../core/prisma/prisma.service';
import { AppConfigService } from '../../core/config/app-config.service';
import { SessionService } from './session/session.service';
import { AuditService } from '../audit/audit.service';
import { SecurityEventService } from '../audit/security-event.service';
import { OIDC_PROVIDER } from './oidc/oidc.port';
import type { OidcProviderPort } from './oidc/oidc.port';
import type { IssuedSession, SessionContext } from './session/session.service';

/**
 * Orkestracija prijave.
 *
 * 08-SECURITY-AND-OPERATIONS.md par. 7:
 *   Valid Entra Identity AND Active Local Application User.
 *
 * Uspesna Entra autentikacija SAMA PO SEBI ne daje pristup. Nema
 * auto-provisioninga - nepoznat identitet se odbija i zapisuje kao security
 * event, nikada se ne kreira nalog.
 */

/** Rezultat pokretanja prijave. */
export interface LoginStart {
  authorizationUrl: string;
}

/** Rezultat uspesnog callback-a. */
export interface LoginResult {
  session: IssuedSession;
  redirectPath: string;
  userId: string;
}

const AUTH_STATE_TTL_MS = 10 * 60_000;

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: AppConfigService,
    private readonly sessions: SessionService,
    private readonly audit: AuditService,
    private readonly securityEvents: SecurityEventService,
    @Inject(OIDC_PROVIDER) private readonly oidc: OidcProviderPort,
  ) {}

  /**
   * Priprema redirect ka OIDC provajderu.
   *
   * `state`, `nonce` i PKCE verifier se cuvaju server-side i vezuju za jednu
   * transakciju. Bez toga bi callback bio podlozan CSRF-u i code injection-u.
   */
  async startLogin(redirectPath: string): Promise<LoginStart> {
    const request = await this.oidc.createAuthorizationRequest(redirectPath);

    await this.prisma.client.authState.create({
      data: {
        state: request.state,
        nonce: request.nonce,
        codeVerifier: request.codeVerifier,
        redirectPath: this.sanitizeRedirectPath(redirectPath),
        expiresAt: new Date(Date.now() + AUTH_STATE_TTL_MS),
      },
    });

    return { authorizationUrl: request.authorizationUrl };
  }

  /**
   * Obradjuje OIDC callback.
   *
   * Redosled je bitan: prvo se troši `state` (jednokratno), pa se verifikuje
   * token, pa tek onda gleda lokalni nalog. Nijedan korak ne sme biti preskocen.
   */
  async completeLogin(
    code: string,
    state: string,
    previousSessionToken: string | null,
    context: SessionContext,
  ): Promise<LoginResult> {
    const authState = await this.consumeAuthState(state);

    let identity;
    try {
      identity = await this.oidc.exchangeCode({
        code,
        codeVerifier: authState.codeVerifier,
        expectedNonce: authState.nonce,
      });
    } catch (error) {
      await this.securityEvents.record({
        type: 'AUTH_CALLBACK_INVALID',
        severity: 'WARNING',
        message:
          'OIDC callback nije prosao validaciju: ' +
          (error instanceof Error ? error.message : 'nepoznata greska'),
        sourceIp: context.ipAddress ?? null,
      });
      throw new UnauthorizedException({
        code: ApiErrorCode.UNAUTHORIZED,
        message: 'Prijava nije uspela.',
      });
    }

    // Mapiranje ide iskljucivo preko nepromenljivog `oid` (06 par. 9).
    const user = await this.prisma.client.user.findUnique({
      where: { entraObjectId: identity.objectId },
      select: { id: true, status: true, email: true, displayName: true },
    });

    if (!user) {
      // NEMA AUTO-PROVISIONINGA (08 par. 7).
      await this.securityEvents.record({
        type: 'AUTH_LOGIN_DENIED_UNKNOWN_USER',
        severity: 'WARNING',
        message:
          'Validan identitet bez lokalnog naloga. Prijava odbijena, nalog NIJE kreiran.',
        metadata: { entraObjectId: identity.objectId, provider: this.oidc.providerName },
        sourceIp: context.ipAddress ?? null,
      });
      throw new UnauthorizedException({
        code: ApiErrorCode.UNAUTHORIZED,
        message: 'Nemate pristup aplikaciji. Obratite se administratoru.',
      });
    }

    if (user.status !== 'ACTIVE') {
      await this.securityEvents.record({
        type: 'AUTH_LOGIN_DENIED_INACTIVE_USER',
        severity: 'WARNING',
        message: 'Prijava odbijena - lokalni nalog nije aktivan (status ' + user.status + ').',
        targetUserId: user.id,
        sourceIp: context.ipAddress ?? null,
      });
      throw new UnauthorizedException({
        code: ApiErrorCode.UNAUTHORIZED,
        message: 'Nalog nije aktivan.',
      });
    }

    // Osvezavanje profila iz identity provajdera - bez lozinke, bez tokena.
    await this.prisma.client.user.update({
      where: { id: user.id },
      data: {
        lastLoginAt: new Date(),
        entraUpn: identity.upn ?? undefined,
        displayName: identity.displayName ?? undefined,
      },
    });

    // Rotacija: postojeca sesija se ponistava pre izdavanja nove (08 par. 12).
    const session = await this.sessions.rotate(user.id, previousSessionToken, context);

    await this.audit.record({
      actorUserId: user.id,
      entityType: 'Session',
      entityId: session.sessionId,
      action: 'SESSION_CREATED',
      newValue: { provider: this.oidc.providerName },
      sourceIp: context.ipAddress ?? null,
    });

    await this.securityEvents.record({
      type: 'AUTH_LOGIN_SUCCESS',
      severity: 'INFO',
      message: 'Uspesna prijava.',
      actorUserId: user.id,
      sourceIp: context.ipAddress ?? null,
    });

    return {
      session,
      redirectPath: authState.redirectPath,
      userId: user.id,
    };
  }

  async logout(token: string | null, userId: string | null, ipAddress?: string | null): Promise<void> {
    if (!token) {
      return;
    }

    const revoked = await this.sessions.revokeByToken(token, 'LOGOUT');

    if (revoked) {
      await this.securityEvents.record({
        type: 'AUTH_LOGOUT',
        severity: 'INFO',
        message: 'Korisnik se odjavio.',
        actorUserId: userId,
        sourceIp: ipAddress ?? null,
      });
    }
  }

  /** Trosi `state` jednokratno i odbija istekle/ponovljene transakcije. */
  private async consumeAuthState(state: string): Promise<{
    nonce: string;
    codeVerifier: string;
    redirectPath: string;
  }> {
    const record = await this.prisma.client.authState.findUnique({ where: { state } });

    if (!record || record.consumedAt || record.expiresAt <= new Date()) {
      await this.securityEvents.record({
        type: 'AUTH_CALLBACK_INVALID',
        severity: 'WARNING',
        message: 'OIDC callback sa nepoznatim, iskoriscenim ili isteklim state-om.',
      });
      throw new UnauthorizedException({
        code: ApiErrorCode.UNAUTHORIZED,
        message: 'Prijava nije uspela.',
      });
    }

    await this.prisma.client.authState.update({
      where: { id: record.id },
      data: { consumedAt: new Date() },
    });

    return {
      nonce: record.nonce,
      codeVerifier: record.codeVerifier,
      redirectPath: record.redirectPath,
    };
  }

  /**
   * Open redirect zastita.
   *
   * Prihvata se samo relativna putanja unutar aplikacije. `//host` i apsolutni
   * URL-ovi se odbacuju na `/`.
   */
  private sanitizeRedirectPath(path: string): string {
    if (!path.startsWith('/') || path.startsWith('//')) {
      return '/';
    }
    return path;
  }

  get webBaseUrl(): string {
    return this.config.appUrl;
  }
}
