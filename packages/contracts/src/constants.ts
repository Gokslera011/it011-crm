/**
 * Konstante koje su zakljucane dokumentacijom.
 *
 * Ne menjati bez izmene odgovarajuceg dokumenta u /docs.
 */

/**
 * Default aplikaciona timezone.
 *
 * Zakljucano: OQ-26 (02-SYSTEM-ARCHITECTURE.md par. 33).
 * SLA policy / calendar moze imati sopstvenu eksplicitnu timezone vrednost.
 * Browser timezone NIJE autoritet za SLA racunanje.
 */
export const DEFAULT_TIMEZONE = 'Europe/Belgrade' as const;

/**
 * Prefiks pod kojim reverse proxy rutira zahteve ka NestJS API-ju.
 *
 * Zakljucano: DEC-03 same-origin topologija.
 *   portal.it011.com/*      -> Next.js
 *   portal.it011.com/api/*  -> NestJS API
 */
export const API_PREFIX = 'api' as const;

/**
 * Putanje health endpoint-a (08-SECURITY-AND-OPERATIONS.md par. 48).
 */
export const HEALTH_PATHS = {
  live: 'health/live',
  ready: 'health/ready',
} as const;

/**
 * Putanja Prometheus metrika.
 *
 * Namerno IZVAN API_PREFIX-a: metrike se ne rutiraju kroz reverse proxy
 * i dostupne su samo interno (08-SECURITY-AND-OPERATIONS.md par. 3).
 */
export const METRICS_PATH = 'metrics' as const;

/**
 * Prefiks Prometheus metrika ove platforme.
 */
export const METRICS_NAMESPACE = 'it011' as const;
