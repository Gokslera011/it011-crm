import { Injectable, Logger } from '@nestjs/common';
import { CODE_CHALLENGE_METHOD, createCodeVerifier, deriveCodeChallenge, randomUrlSafeToken } from './pkce';
import type {
  AuthorizationRequest,
  CallbackInput,
  OidcIdentity,
  OidcProviderPort,
} from './oidc.port';

/**
 * Deterministicki OIDC provajder za development i testove.
 *
 * NIKADA se ne montira kada je `APP_ENV=production` - `AuthModule` to sprecava,
 * a `AppConfigService` dodatno odbija start produkcije bez Entra konfiguracije.
 *
 * Postoji da bi se callback i session logika mogle testirati bez mreze i bez
 * stvarnih Entra credentials, tacno kako nalaze zadatak: stvarni Entra login
 * ostaje environment-dependent integration acceptance.
 *
 * Authorization code je oblika `fake:<objectId>` i nosi identitet koji ce biti
 * vracen. To je namerno trivijalno - ovaj provajder ne sme nikada da radi izvan
 * development/test okruzenja.
 */
@Injectable()
export class FakeOidcProvider implements OidcProviderPort {
  readonly providerName = 'fake-oidc';

  private readonly logger = new Logger(FakeOidcProvider.name);
  private readonly identities = new Map<string, OidcIdentity>();

  constructor() {
    this.logger.warn(
      'Aktivan je FAKE OIDC provajder. Dozvoljen samo u development/test okruzenju.',
    );
  }

  /** Registruje identitet koji ce fake provajder vratiti za dati kod. */
  registerIdentity(identity: OidcIdentity): string {
    const code = 'fake:' + identity.objectId + ':' + randomUrlSafeToken(8);
    this.identities.set(code, identity);
    return code;
  }

  async createAuthorizationRequest(redirectPath: string): Promise<AuthorizationRequest> {
    const codeVerifier = createCodeVerifier();
    const params = new URLSearchParams({
      response_type: 'code',
      scope: 'openid profile email',
      redirect_path: redirectPath,
      code_challenge: deriveCodeChallenge(codeVerifier),
      code_challenge_method: CODE_CHALLENGE_METHOD,
    });

    return {
      authorizationUrl: '/__fake-oidc/authorize?' + params.toString(),
      state: randomUrlSafeToken(32),
      nonce: randomUrlSafeToken(32),
      codeVerifier,
    };
  }

  async exchangeCode(input: CallbackInput): Promise<OidcIdentity> {
    const identity = this.identities.get(input.code);

    if (!identity) {
      throw new Error('Fake OIDC: nepoznat authorization code.');
    }

    // Jednokratna upotreba, isto kao kod stvarnog provajdera.
    this.identities.delete(input.code);

    return identity;
  }
}
