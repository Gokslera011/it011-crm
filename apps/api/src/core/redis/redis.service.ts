import { Injectable, Logger, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';
import { Redis } from 'ioredis';
import { AppConfigService } from '../config/app-config.service';

/**
 * Redis konekcija.
 *
 * 08-SECURITY-AND-OPERATIONS.md par. 37:
 *   Redis nije trajni source-of-truth za poslovne podatke.
 *   Redis failure ne sme trajno izgubiti tiket.
 *
 * DEC-04: Redis moze biti cache za sesije, ali source-of-truth je PostgreSQL.
 *
 * PHASE 0: samo konekcija i health provera. BullMQ redovi se uvode kada
 * postoji posao koji ih koristi.
 */
@Injectable()
export class RedisService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(RedisService.name);
  private readonly client: Redis;

  constructor(config: AppConfigService) {
    this.client = new Redis(config.redisUrl, {
      lazyConnect: true,
      maxRetriesPerRequest: 2,
      enableOfflineQueue: false,
      retryStrategy: (times: number): number => Math.min(times * 200, 5000),
    });

    this.client.on('error', (error: Error) => {
      this.logger.warn('Redis greska: ' + error.message);
    });
  }

  async onModuleInit(): Promise<void> {
    try {
      await this.client.connect();
      this.logger.log('Redis konekcija uspostavljena');
    } catch (error) {
      // Redis nedostupnost ne obara proces - readiness check ce je prijaviti.
      this.logger.warn(
        'Redis nije dostupan pri startu: ' + (error instanceof Error ? error.message : 'nepoznato'),
      );
    }
  }

  async onModuleDestroy(): Promise<void> {
    await this.client.quit().catch(() => this.client.disconnect());
    this.logger.log('Redis konekcija zatvorena');
  }

  getClient(): Redis {
    return this.client;
  }

  async ping(): Promise<void> {
    // `connect()` se poziva samo iz stanja u kojima je dozvoljen; u suprotnom
    // ioredis baca "already connecting/connected", sto bi u readiness odgovoru
    // sakrilo pravi razlog nedostupnosti (08-SECURITY-AND-OPERATIONS.md par. 50).
    const status = this.client.status;

    if (status === 'wait' || status === 'end' || status === 'close') {
      await this.client.connect();
    } else if (status !== 'ready') {
      throw new Error('Redis konekcija nije spremna (status: ' + status + ')');
    }

    await this.client.ping();
  }
}
