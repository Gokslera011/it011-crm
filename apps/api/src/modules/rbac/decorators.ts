import { SetMetadata, createParamDecorator } from '@nestjs/common';
import type { ExecutionContext } from '@nestjs/common';
import type { AuthenticatedUser } from '@it011/contracts';
import type { Request } from 'express';

/**
 * Metapodaci i parametarski dekoratori za autorizaciju.
 *
 * 03-ROLES-AND-PERMISSIONS.md par. 28: permissions se proveravaju na backend-u.
 */

export const PUBLIC_ROUTE_KEY = 'it011:public-route';
export const REQUIRED_PERMISSION_KEY = 'it011:required-permission';

/**
 * Ruta dostupna bez sesije.
 *
 * Koristi se samo za health, metrics i sam auth tok. Svaka druga ruta bez
 * `@RequirePermission` bice odbijena - deny by default.
 */
export const Public = (): MethodDecorator & ClassDecorator =>
  SetMetadata(PUBLIC_ROUTE_KEY, true);

/**
 * Ruta zahteva konkretnu canonical dozvolu.
 *
 * String mora doci iz `PERMISSIONS` konstanti - stari alias-i se ne koriste
 * (`DEC-15`).
 */
export const RequirePermission = (permission: string): MethodDecorator & ClassDecorator =>
  SetMetadata(REQUIRED_PERMISSION_KEY, permission);

/**
 * Ruta zahteva samo validnu sesiju, bez dodatne dozvole.
 *
 * Postoji da bi deny-by-default guard imao eksplicitan, namerno izabran izlaz
 * za rute poput `/auth/me`, umesto da odsustvo metapodatka slucajno prodje.
 */
export const AUTHENTICATED_ONLY_KEY = 'it011:authenticated-only';
export const AuthenticatedOnly = (): MethodDecorator & ClassDecorator =>
  SetMetadata(AUTHENTICATED_ONLY_KEY, true);

export interface RequestWithUser extends Request {
  authenticatedUser?: AuthenticatedUser;
  sessionId?: string;
}

/** Ubacuje trenutnog korisnika u handler. */
export const CurrentUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext): AuthenticatedUser => {
    const request = context.switchToHttp().getRequest<RequestWithUser>();
    if (!request.authenticatedUser) {
      throw new Error('CurrentUser je korišćen na ruti bez autentikacije.');
    }
    return request.authenticatedUser;
  },
);
