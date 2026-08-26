import type { PermissionScope } from './scope';

/**
 * Auth i RBAC ugovor.
 *
 * 08-SECURITY-AND-OPERATIONS.md par. 7, par. 12.
 */

export const USER_STATUSES = ['ACTIVE', 'DISABLED', 'SUSPENDED'] as const;
export type UserStatus = (typeof USER_STATUSES)[number];

/** Naziv cookie-ja koji nosi opaque session identifikator (`DEC-04`). */
export const SESSION_COOKIE_NAME = 'it011_sid' as const;

/**
 * Jedna efektivna dozvola korisnika.
 *
 * `scopes` je LISTA, ne jedna vrednost: kada vise aktivnih rola daje istu
 * dozvolu, svaki grant zadrzava svoj scope, a efektivni pristup je UNION
 * (logicki OR) njihovih predicate-a.
 *
 * Scope-ovi se ne uporedjuju i ne svode na jedan - vidi `scope.ts`.
 */
export interface GrantedPermission {
  permission: string;
  scopes: readonly PermissionScope[];
}

/**
 * Identitet koji guard-ovi prilazu zahtevu.
 *
 * Ne sadrzi nista sto ne sme u log - bez session tokena, bez Entra tokena.
 */
export interface AuthenticatedUser {
  userId: string;
  entraObjectId: string;
  email: string;
  displayName: string;
  status: UserStatus;
  departmentId: string | null;
  teamIds: readonly string[];
  queueIds: readonly string[];
  roleCodes: readonly string[];
  permissions: readonly GrantedPermission[];
}

/** Odgovor na `GET /api/auth/me`. */
export interface CurrentUserResponse {
  userId: string;
  email: string;
  displayName: string;
  status: UserStatus;
  departmentCode: string | null;
  roleCodes: readonly string[];
  permissions: readonly GrantedPermission[];
  /** Izvedeno iz DEC-13 - marza trazi obe finansijske strane. */
  canViewMargin: boolean;
}

/** Razlozi ponistenja sesije. Cuva se radi audita, ne radi UI poruke. */
export const SESSION_REVOKE_REASONS = [
  'LOGOUT',
  'ROTATED',
  'EXPIRED',
  'IDLE_TIMEOUT',
  'USER_DISABLED',
  'ADMIN_REVOKE',
] as const;

export type SessionRevokeReason = (typeof SESSION_REVOKE_REASONS)[number];
