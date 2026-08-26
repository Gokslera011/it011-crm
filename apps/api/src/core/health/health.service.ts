import { Inject, Injectable, Logger } from '@nestjs/common';
import type { DependencyCheck, LivenessResponse, ReadinessResponse } from '@it011/contracts';
import { MetricsService } from '../metrics/metrics.service';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';
import { STORAGE_PORT, type StoragePort } from '../storage/storage.port';
import { SERVICE_ROLE, type ServiceRole } from '../tokens';

/**
 * Health check logika.
 *
 * 08-SECURITY-AND-OPERATIONS.md par. 48:
 *   live  - proces radi; NE proverava zavisnosti, inace pad Redis-a
 *           restartuje zdrav container;
 *   ready - aplikacija moze da sluzi zahtev i kriticne zavisnosti rade.
 */

const CHECK_TIMEOUT_MS = 2000;

@Injectable()
export class HealthService {
  private readonly logger = new Logger(HealthService.name);
  private readonly startedAt = Date.now();

  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    @Inject(STORAGE_PORT) private readonly storage: StoragePort,
    private readonly metrics: MetricsService,
    @Inject(SERVICE_ROLE) private readonly role: ServiceRole,
  ) {}

  liveness(): LivenessResponse {
    return {
      status: 'ok',
      service: this.role,
      uptimeSeconds: Math.round((Date.now() - this.startedAt) / 1000),
      timestamp: new Date().toISOString(),
    };
  }

  async readiness(): Promise<ReadinessResponse> {
    const [database, redis, storage] = await Promise.all([
      this.check('database', () => this.prisma.ping()),
      this.check('redis', () => this.redis.ping()),
      this.check('storage', () => this.storage.ping()),
    ]);

    const checks: Record<string, DependencyCheck> = { database, redis, storage };
    const degraded = Object.values(checks).some((check) => check.state === 'down');

    return {
      status: degraded ? 'degraded' : 'ok',
      service: this.role,
      timestamp: new Date().toISOString(),
      checks,
    };
  }

  private async check(name: string, probe: () => Promise<unknown>): Promise<DependencyCheck> {
    const startedAt = Date.now();

    try {
      await this.withTimeout(probe(), CHECK_TIMEOUT_MS, name);
      this.metrics.setDependencyState(name, true);
      return { state: 'up', latencyMs: Date.now() - startedAt };
    } catch (error) {
      this.metrics.setDependencyState(name, false);
      const message = error instanceof Error ? error.message : 'nepoznata greska';
      this.logger.warn('Readiness provera nije uspela [' + name + ']: ' + message);
      return { state: 'down', latencyMs: Date.now() - startedAt, message };
    }
  }

  private async withTimeout<T>(promise: Promise<T>, ms: number, name: string): Promise<T> {
    let timer: NodeJS.Timeout | undefined;

    const timeout = new Promise<never>((_resolve, reject) => {
      timer = setTimeout(
        () => reject(new Error('Timeout nakon ' + ms + 'ms [' + name + ']')),
        ms,
      );
    });

    try {
      return await Promise.race([promise, timeout]);
    } finally {
      if (timer) {
        clearTimeout(timer);
      }
    }
  }
}
