/**
 * Security event model.
 *
 * Izvor: 08-SECURITY-AND-OPERATIONS.md par. 86 (Security Events),
 * par. 41-42 (Audit), `DEC-17`.
 *
 * Audit i security event NISU ista stvar:
 *   - audit je poslovni/security ZAPIS promene;
 *   - security event je OBAVESTENJE koje moze generisati alert.
 */

export const SECURITY_EVENT_TYPES = [
  /** Uspesan login kroz OIDC. */
  'AUTH_LOGIN_SUCCESS',
  /** Validan Entra identitet, ali lokalni nalog nije ACTIVE (08 par. 7). */
  'AUTH_LOGIN_DENIED_INACTIVE_USER',
  /** Validan Entra identitet bez lokalnog naloga - nema auto-provisioninga. */
  'AUTH_LOGIN_DENIED_UNKNOWN_USER',
  /** OIDC callback nije prosao validaciju (state, nonce, potpis, istek). */
  'AUTH_CALLBACK_INVALID',
  'AUTH_LOGOUT',
  /** Sesija ponistena administrativno ili deaktivacijom korisnika. */
  'SESSION_REVOKED',
  /** Zahtev sa nevazecom ili isteklom sesijom. */
  'SESSION_INVALID',
  /** Odbijen pristup zbog nedostatka dozvole. */
  'PERMISSION_DENIED',
  /** DEC-17: pokusaj izmene sopstvenih rola/permissions. */
  'SELF_PRIVILEGE_ESCALATION_ATTEMPT',
  /** DEC-17: dodela Finance ili HR privilegije - alert ka Management-u. */
  'PRIVILEGE_GRANTED',
  /** DEC-17: oduzimanje Finance ili HR privilegije. */
  'PRIVILEGE_REVOKED',
] as const;

export type SecurityEventType = (typeof SECURITY_EVENT_TYPES)[number];

/** Izvor: 08-SECURITY-AND-OPERATIONS.md par. 53. */
export const SECURITY_SEVERITIES = ['INFO', 'WARNING', 'CRITICAL'] as const;
export type SecuritySeverity = (typeof SECURITY_SEVERITIES)[number];

/**
 * Audit akcije potrebne u M1.
 *
 * Poslovne akcije (ticket resolve, contract change, ...) dodaju se u fazama
 * koje te entitete uvode.
 */
export const AUDIT_ACTIONS = [
  'USER_ROLE_GRANTED',
  'USER_ROLE_REVOKED',
  'USER_STATUS_CHANGED',
  'USER_SESSIONS_REVOKED',
  'SESSION_CREATED',
  'SESSION_REVOKED',
] as const;

export type AuditAction = (typeof AUDIT_ACTIONS)[number];
