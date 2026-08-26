import { Global, Module } from '@nestjs/common';
import { PermissionService } from './permission.service';
import { ScopeService } from './scope.service';
import { PermissionGuard } from './permission.guard';
import { SessionAuthGuard } from './session-auth.guard';

/**
 * RBAC infrastruktura.
 *
 * Guard-ovi se registruju globalno u `bootstrap.ts` da bi deny-by-default vazio
 * za svaku rutu, ukljucujuci i one koje ce tek biti dodate.
 */
@Global()
@Module({
  providers: [PermissionService, ScopeService, SessionAuthGuard, PermissionGuard],
  exports: [PermissionService, ScopeService, SessionAuthGuard, PermissionGuard],
})
export class RbacModule {}
