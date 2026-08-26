import { Injectable, Logger, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';
import { MetricsService } from '../core/metrics/metrics.service';

/**
 * Worker heartbeat.
 *
 * 08-SECURITY-AND-OPERATIONS.md par. 47, par. 50: mora se moci utvrditi da li
 * worker uopste radi. Metrika `it011_worker_heartbeat_timestamp_seconds`
 * omogucava alert kada heartbeat zastari.
 *
 * PHASE 0: worker jos nema poslove. BullMQ redovi (email ingestion, SLA,
 * notifications, outbox dispatcher) uvode se u fazama koje ih uvode.
 */
const HEARTBEAT_INTERVAL_MS = 15_000;

@Injectable()
export class HeartbeatService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(HeartbeatService.name);
  private timer: NodeJS.Timeout | undefined;

  constructor(private readonly metrics: MetricsService) {}

  onModuleInit(): void {
    this.metrics.recordWorkerHeartbeat();
    this.timer = setInterval(() => {
      this.metrics.recordWorkerHeartbeat();
    }, HEARTBEAT_INTERVAL_MS);

    // Heartbeat ne sme drzati proces u zivotu pri gasenju.
    this.timer.unref();
    this.logger.log('Worker heartbeat pokrenut (' + HEARTBEAT_INTERVAL_MS + 'ms)');
  }

  onModuleDestroy(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = undefined;
    }
    this.logger.log('Worker heartbeat zaustavljen');
  }
}
