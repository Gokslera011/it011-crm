import { type DynamicModule, Module } from '@nestjs/common';
import { AppConfigModule } from './config/config.module';
import { HealthModule } from './health/health.module';
import { LoggingModule } from './logging/logging.module';
import { MetricsModule } from './metrics/metrics.module';
import { PrismaModule } from './prisma/prisma.module';
import { RedisModule } from './redis/redis.module';
import { StorageModule } from './storage/storage.module';
import { SERVICE_ROLE, type ServiceRole } from './tokens';

/**
 * Zajednicko jezgro koje dele oba entrypoint-a (DEC-02).
 *
 * `main.http.ts` i `main.worker.ts` pokrecu isti codebase i isti Docker image;
 * razlikuju se samo po roli i po tome koje module montiraju povrh jezgra.
 */
@Module({})
export class CoreModule {
  static forRole(role: ServiceRole): DynamicModule {
    return {
      module: CoreModule,
      global: true,
      imports: [
        AppConfigModule,
        LoggingModule,
        PrismaModule,
        RedisModule,
        StorageModule,
        MetricsModule,
        HealthModule,
      ],
      providers: [{ provide: SERVICE_ROLE, useValue: role }],
      exports: [
        AppConfigModule,
        LoggingModule,
        PrismaModule,
        RedisModule,
        StorageModule,
        MetricsModule,
        HealthModule,
        SERVICE_ROLE,
      ],
    };
  }
}
