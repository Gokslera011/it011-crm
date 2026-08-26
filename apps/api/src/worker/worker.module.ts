import { Module } from '@nestjs/common';
import { CoreModule } from '../core/core.module';
import { AuditModule } from '../modules/audit/audit.module';
import { RbacModule } from '../modules/rbac/rbac.module';
import { AuthModule } from '../modules/auth/auth.module';
import { HealthController } from '../http/health.controller';
import { InfoController } from '../http/info.controller';
import { MetricsController } from '../http/metrics.controller';
import { HeartbeatService } from './heartbeat.service';

/**
 * Worker entrypoint modul - montira se iz `main.worker.ts`.
 *
 * DEC-02: isti codebase i isti Docker image kao API; odvojen runtime servis.
 *
 * Worker izlaze mali HTTP sloj samo radi health check-a i Prometheus scrape-a
 * (08-SECURITY-AND-OPERATIONS.md par. 47, par. 50). Taj port se NE rutira
 * kroz reverse proxy.
 *
 * PUTANJE
 * ---------------------------------------------------------------------------
 * Worker NE koristi globalni `api` prefiks - on postoji iskljucivo zbog
 * same-origin rutiranja kroz Caddy (DEC-03), a worker nije iza proxy-ja.
 *
 *   API     ->  /api/health/live   /api/health/ready   /metrics
 *   Worker  ->  /health/live       /health/ready       /metrics
 *
 * Docker healthcheck i Prometheus scrape moraju koristiti worker putanje.
 */
@Module({
  imports: [CoreModule.forRole('worker'), AuditModule, RbacModule, AuthModule],
  controllers: [InfoController, HealthController, MetricsController],
  providers: [HeartbeatService],
})
export class WorkerAppModule {}
