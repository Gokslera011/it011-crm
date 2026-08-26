import { IsIn, IsOptional, IsUUID } from 'class-validator';
import { PERMISSION_SCOPES } from '@it011/contracts';
import type { PermissionScope } from '@it011/contracts';

/**
 * Ulazna validacija (08-SECURITY-AND-OPERATIONS.md par. 17).
 *
 * `ValidationPipe` je konfigurisan sa `whitelist` i `forbidNonWhitelisted`, pa
 * nepoznata polja ne stizu do servisa - zastita od mass assignment-a.
 */
export class GrantRoleDto {
  @IsUUID()
  roleId!: string;

  @IsOptional()
  @IsIn(PERMISSION_SCOPES)
  scopeOverride?: PermissionScope;
}
