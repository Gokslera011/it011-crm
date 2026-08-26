/**
 * Jedinstven error model API-ja.
 *
 * 06-MVP-IMPLEMENTATION-PLAN.md par. 64:
 *   { "code": "...", "message": "...", "requestId": "..." }
 *
 * Production korisniku se NIKADA ne prikazuje stack trace.
 */

export interface ApiErrorBody {
  code: string;
  message: string;
  requestId: string;
}

/**
 * Tehnicki error kodovi dostupni u Phase 0.
 *
 * Poslovni kodovi (npr. TICKET_NOT_FOUND) dodaju se u odgovarajucim fazama.
 */
export const ApiErrorCode = {
  BAD_REQUEST: 'BAD_REQUEST',
  UNAUTHORIZED: 'UNAUTHORIZED',
  FORBIDDEN: 'FORBIDDEN',
  NOT_FOUND: 'NOT_FOUND',
  CONFLICT: 'CONFLICT',
  PAYLOAD_TOO_LARGE: 'PAYLOAD_TOO_LARGE',
  UNPROCESSABLE_ENTITY: 'UNPROCESSABLE_ENTITY',
  TOO_MANY_REQUESTS: 'TOO_MANY_REQUESTS',
  INTERNAL_ERROR: 'INTERNAL_ERROR',
  SERVICE_UNAVAILABLE: 'SERVICE_UNAVAILABLE',
} as const;

export type ApiErrorCodeValue = (typeof ApiErrorCode)[keyof typeof ApiErrorCode];

/**
 * Naziv HTTP headera koji nosi correlation / request ID.
 *
 * 08-SECURITY-AND-OPERATIONS.md par. 46.
 */
export const REQUEST_ID_HEADER = 'x-request-id' as const;
