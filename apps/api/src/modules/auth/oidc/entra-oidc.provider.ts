import { Injectable, Logger } from '@nestjs/common';
import { createRemoteJWKSet, jwtVerify } from 'jose';
import type { JWTPayload } from 'jose';
import { AppConfigService } from '../../../core/config/app-config.service';
import {
  CODE_CHALLENGE_METHOD,
  createCodeVerifier,
  deriveCodeChallenge,
  randomUrlSafeToken,
} from './pkce';
import type {
  AuthorizationRequest,
  CallbackInput,
  OidcIdentity,
  OidcProviderPort,
} from './oidc.port';

/**
 * Microsoft Entra ID adapter.
 *
 * 08-SECURITY-AND-OPERATIONS.md par. 5, 06-MVP-IMPLEMENTATION-PLAN.md par. 9.
 *
 * Tok: Authorization Code + PKCE. Aplikacija je confidential client - client
 * secret nikada ne napusta server i nikada ne ulazi u log (08 par. 45).
 *
 * ID token se verifikuje preko tenant JWKS-a (`jose`): potpis, `iss`, `aud`,
 * `exp`/`nbf` i `nonce`. Neverifikovan token se NIKADA ne pretvara u identitet.
 *
 * NAPOMENA O OKRUZENJU
 * ---------------------------------------------------------------------------
 * Ovaj adapter zahteva stvarne Entra credentials i mrezni pristup. Kada oni nisu
 * konfigurisani, `AuthModule` montira fake provajder (samo development/test), pa
 * se tok moze testirati deterministicki. Stvarni Entra login ostaje
 * environment-dependent integration acceptance.
 */
@Injectable()
export class EntraOidcProvider implements OidcProviderPort {
  readonly providerName = 'microsoft-entra-id';

  private readonly logger = new Logger(EntraOidcProvider.name);
  private jwks: ReturnType<typeof createRemoteJWKSet> | undefined;

  constructor(private readonly config: AppConfigService) {}

  private get entra(): {
    tenantId: string;
    clientId: string;
    clientSecret: string;
    redirectUri: string;
  } {
    const entra = this.config.entra;
    if (!entra) {
      throw new Error('Entra konfiguracija nije dostupna.');
    }
    return entra;
  }

  private get authority(): string {
    return 'https://login.microsoftonline.com/' + this.entra.tenantId + '/v2.0';
  }

  private get authorizationEndpoint(): string {
    return (
      'https://login.microsoftonline.com/' + this.entra.tenantId + '/oauth2/v2.0/authorize'
    );
  }

  private get tokenEndpoint(): string {
    return 'https://login.microsoftonline.com/' + this.entra.tenantId + '/oauth2/v2.0/token';
  }

  private getJwks(): ReturnType<typeof createRemoteJWKSet> {
    this.jwks ??= createRemoteJWKSet(
      new URL('https://login.microsoftonline.com/' + this.entra.tenantId + '/discovery/v2.0/keys'),
    );
    return this.jwks;
  }

  async createAuthorizationRequest(redirectPath: string): Promise<AuthorizationRequest> {
    const state = randomUrlSafeToken(32);
    const nonce = randomUrlSafeToken(32);
    const codeVerifier = createCodeVerifier();

    const params = new URLSearchParams({
      client_id: this.entra.clientId,
      response_type: 'code',
      redirect_uri: this.entra.redirectUri,
      response_mode: 'query',
      // Za prijavu nam treba samo identitet. Ne trazimo Graph scope-ove -
      // 08 par. 27: najmanji potreban permission scope.
      scope: 'openid profile email',
      state,
      nonce,
      code_challenge: deriveCodeChallenge(codeVerifier),
      code_challenge_method: CODE_CHALLENGE_METHOD,
    });

    this.logger.debug('Pripremljen Entra authorization zahtev za putanju ' + redirectPath);

    return {
      authorizationUrl: this.authorizationEndpoint + '?' + params.toString(),
      state,
      nonce,
      codeVerifier,
    };
  }

  async exchangeCode(input: CallbackInput): Promise<OidcIdentity> {
    const body = new URLSearchParams({
      client_id: this.entra.clientId,
      client_secret: this.entra.clientSecret,
      grant_type: 'authorization_code',
      code: input.code,
      redirect_uri: this.entra.redirectUri,
      code_verifier: input.codeVerifier,
      scope: 'openid profile email',
    });

    const response = await fetch(this.tokenEndpoint, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body,
      signal: AbortSignal.timeout(10_000),
    });

    if (!response.ok) {
      // Telo odgovora se NE loguje - moze sadrzati osetljive vrednosti.
      throw new Error('Entra token endpoint je vratio status ' + String(response.status));
    }

    const payload = (await response.json()) as { id_token?: unknown };
    const idToken = payload.id_token;

    if (typeof idToken !== 'string' || idToken.length === 0) {
      throw new Error('Entra odgovor ne sadrzi id_token.');
    }

    const { payload: claims } = await jwtVerify(idToken, this.getJwks(), {
      issuer: this.authority,
      audience: this.entra.clientId,
      clockTolerance: 60,
    });

    if (claims.nonce !== input.expectedNonce) {
      throw new Error('Nonce iz ID tokena ne odgovara ocekivanom.');
    }

    return this.toIdentity(claims);
  }

  private toIdentity(claims: JWTPayload): OidcIdentity {
    const objectId = this.readString(claims, 'oid');
    if (!objectId) {
      throw new Error('ID token ne sadrzi `oid` claim - mapiranje korisnika nije moguce.');
    }

    return {
      objectId,
      upn: this.readString(claims, 'preferred_username'),
      email: this.readString(claims, 'email') ?? this.readString(claims, 'preferred_username'),
      displayName: this.readString(claims, 'name'),
      tenantId: this.readString(claims, 'tid'),
    };
  }

  private readString(claims: JWTPayload, key: string): string | null {
    const value = claims[key];
    return typeof value === 'string' && value.length > 0 ? value : null;
  }
}
