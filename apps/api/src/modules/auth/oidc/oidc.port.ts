/**
 * Apstrakcija OIDC provajdera.
 *
 * 08-SECURITY-AND-OPERATIONS.md par. 5: primarni authentication provider je
 * Microsoft Entra ID.
 *
 * Auth logika zavisi ISKLJUCIVO od ovog interfejsa. Time su moguca dva stvarna
 * scenarija:
 *   - produkcija koristi Entra adapter;
 *   - testovi koriste deterministicki fake provider, bez mreznog poziva.
 *
 * 08 par. 119 stavka 3 (izbor OIDC biblioteke) je jos OTVORENA odluka. Zbog ove
 * apstrakcije, promena biblioteke je zamena adaptera - ne dira auth tokove,
 * sesije ni RBAC.
 */

/** Podaci potrebni da se korisnik posalje na provajderov authorize endpoint. */
export interface AuthorizationRequest {
  /** URL na koji se korisnik redirektuje. */
  authorizationUrl: string;
  /** CSRF/state vrednost koja se cuva server-side i proverava u callback-u. */
  state: string;
  /** Nonce koji mora biti prisutan u ID tokenu. */
  nonce: string;
  /** PKCE code verifier - cuva se server-side, salje se token endpoint-u. */
  codeVerifier: string;
}

/** Verifikovani identitet koji provajder vraca posle uspesne razmene koda. */
export interface OidcIdentity {
  /**
   * Nepromenljivi identifikator naloga u tenantu (Entra `oid`).
   *
   * Mapiranje ide ISKLJUCIVO preko ovog polja. UPN i email se menjaju i nisu
   * bezbedan kljuc - reciklirani UPN bi omogucio preuzimanje naloga.
   */
  objectId: string;
  /** User Principal Name - informativno. */
  upn: string | null;
  email: string | null;
  displayName: string | null;
  /** Tenant iz kojeg identitet dolazi, radi provere. */
  tenantId: string | null;
}

export interface CallbackInput {
  code: string;
  codeVerifier: string;
  expectedNonce: string;
}

export interface OidcProviderPort {
  /** Kratak naziv provajdera, ulazi u audit i security event zapise. */
  readonly providerName: string;

  /** Priprema authorization redirect (Authorization Code + PKCE). */
  createAuthorizationRequest(redirectPath: string): Promise<AuthorizationRequest>;

  /**
   * Razmenjuje authorization code za tokene i vraca VERIFIKOVAN identitet.
   *
   * Implementacija mora da:
   *   - proveri potpis ID tokena preko provajderovog JWKS-a;
   *   - proveri `iss`, `aud`, `exp`, `nbf`;
   *   - proveri da `nonce` odgovara ocekivanom.
   *
   * Baca gresku ako bilo koja provera padne. Nikada ne vraca neverifikovan
   * identitet.
   */
  exchangeCode(input: CallbackInput): Promise<OidcIdentity>;
}

export const OIDC_PROVIDER = Symbol('OIDC_PROVIDER');
