import { Module } from '@nestjs/common';
import { CoreModule } from '../core/core.module';
import { AuditModule } from '../modules/audit/audit.module';
import { RbacModule } from '../modules/rbac/rbac.module';
import { AuthModule } from '../modules/auth/auth.module';
import { UsersModule } from '../modules/users/users.module';
import { CompaniesModule } from '../modules/companies/companies.module';
import { HealthController } from './health.controller';
import { InfoController } from './info.controller';
import { MetricsController } from './metrics.controller';

/**
 * HTTP entrypoint modul - montira se iz `main.http.ts`.
 *
 * M1 obim: tehnicki endpoint-i + Authentication/RBAC.
 * CRM i Ticketing moduli dolaze od M2.
 *
 * `CompaniesModule` je namerno minimalan - postoji samo da bi `OWNED_COMPANIES`
 * scope imao stvarnu povrsinu za sprovodjenje i testiranje.
 */
@Module({
  imports: [
    CoreModule.forRole('api'),
    AuditModule,
    RbacModule,
    AuthModule,
    UsersModule,
    CompaniesModule,
  ],
  controllers: [InfoController, HealthController, MetricsController],
})
export class HttpAppModule {}
