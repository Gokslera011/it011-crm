import { Module } from '@nestjs/common';
import { CoreModule } from '../core/core.module';
import { HealthController } from './health.controller';
import { InfoController } from './info.controller';
import { MetricsController } from './metrics.controller';

/**
 * HTTP entrypoint modul - montira se iz `main.http.ts`.
 *
 * PHASE 0: samo tehnicki endpoint-i. CRM i Ticketing moduli dolaze od M2.
 */
@Module({
  imports: [CoreModule.forRole('api')],
  controllers: [InfoController, HealthController, MetricsController],
})
export class HttpAppModule {}
