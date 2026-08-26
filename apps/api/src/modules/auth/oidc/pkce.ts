import { createHash, randomBytes } from 'node:crypto';

/**
 * PKCE (RFC 7636) pomocne funkcije.
 *
 * Koristi se iskljucivo `S256` metoda. `plain` se ne podrzava.
 */

function base64Url(input: Buffer): string {
  return input.toString('base64url');
}

/** Kriptografski slucajan string bezbedan za URL. */
export function randomUrlSafeToken(byteLength = 32): string {
  return base64Url(randomBytes(byteLength));
}

/** PKCE code verifier - 43..128 karaktera prema RFC 7636. */
export function createCodeVerifier(): string {
  return randomUrlSafeToken(32);
}

/** `code_challenge` = BASE64URL(SHA256(code_verifier)). */
export function deriveCodeChallenge(codeVerifier: string): string {
  return base64Url(createHash('sha256').update(codeVerifier).digest());
}

export const CODE_CHALLENGE_METHOD = 'S256' as const;
