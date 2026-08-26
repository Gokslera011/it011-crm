import { SESSION_COOKIE_NAME } from '@it011/contracts';
import type { CookieOptions, Response } from 'express';

/**
 * Cookie koji nosi opaque session identifikator.
 *
 * 08-SECURITY-AND-OPERATIONS.md par. 12:
 *   HttpOnly, Secure, odgovarajuci SameSite, rotacija posle login-a,
 *   sliding i apsolutni istek.
 *
 * `SameSite=Lax` je dovoljan jer je topologija same-origin (`DEC-03`) - browser
 * nikada ne salje cross-site zahtev ka API-ju. CSRF zastita za state-changing
 * rute i dalje postoji zasebno (08 par. 16).
 */

export { SESSION_COOKIE_NAME };

export interface SessionCookieOptions {
  /** U produkciji uvek `true`; u lokalnom HTTP razvoju `false`. */
  secure: boolean;
  expiresAt: Date;
}

function baseOptions(secure: boolean): CookieOptions {
  return {
    httpOnly: true,
    secure,
    sameSite: 'lax',
    path: '/',
  };
}

export function setSessionCookie(
  response: Response,
  token: string,
  options: SessionCookieOptions,
): void {
  response.cookie(SESSION_COOKIE_NAME, token, {
    ...baseOptions(options.secure),
    expires: options.expiresAt,
  });
}

export function clearSessionCookie(response: Response, secure: boolean): void {
  response.clearCookie(SESSION_COOKIE_NAME, baseOptions(secure));
}

export function readSessionCookie(cookies: unknown): string | null {
  if (typeof cookies !== 'object' || cookies === null) {
    return null;
  }
  const value = (cookies as Record<string, unknown>)[SESSION_COOKIE_NAME];
  return typeof value === 'string' && value.length > 0 ? value : null;
}
