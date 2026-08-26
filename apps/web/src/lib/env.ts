import { DEFAULT_TIMEZONE } from '@it011/contracts';

/**
 * Server-side konfiguracija web aplikacije.
 *
 * Ove vrednosti se citaju samo na serveru i ne izlazu se u browser bundle.
 */

/**
 * Interni URL API-ja unutar Docker mreze.
 *
 * DEC-03: browser uvek koristi same-origin `/api/*` kroz reverse proxy.
 * Next.js server-side render zaobilazi proxy i zove API direktno.
 */
export function getInternalApiUrl(): string {
  return process.env.INTERNAL_API_URL ?? 'http://localhost:3001';
}

export function getAppEnvironment(): string {
  return process.env.APP_ENV ?? 'development';
}

export function getAppVersion(): string {
  return process.env.APP_VERSION ?? '0.0.0';
}

/** Zakljucano: OQ-26. */
export function getDefaultTimezone(): string {
  return process.env.DEFAULT_TIMEZONE ?? DEFAULT_TIMEZONE;
}
