import {
  Injectable,
  Logger,
  type OnModuleDestroy,
  type OnModuleInit,
} from '@nestjs/common';
import { createPrismaClient, type PrismaClient } from '@it011/db';
import { AppConfigService } from '../config/app-config.service';

/**
 * Prisma klijent kao Nest provider (DEC-01).
 *
 * PHASE 0: schema nema modela. Klijent se koristi samo za connectivity
 * proveru u readiness check-u. Domenski modeli dolaze od M1.
 *
 * Prisma 7 zahteva driver adapter umesto connection string opcije; adapter se
 * konstruise u `@it011/db`, pa ova aplikacija ne zavisi direktno od
 * `@prisma/client` ni od `pg`.
 *
 * Migracije se NE pokrecu odavde - one su odvojen deployment korak
 * (08-SECURITY-AND-OPERATIONS.md par. 71).
 */
@Injectable()
export class PrismaService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PrismaService.name);
  readonly client: PrismaClient;

  constructor(config: AppConfigService) {
    this.client = createPrismaClient({ connectionString: config.databaseUrl });
  }

  async onModuleInit(): Promise<void> {
    await this.client.$connect();
    this.logger.log('PostgreSQL konekcija uspostavljena');
  }

  async onModuleDestroy(): Promise<void> {
    await this.client.$disconnect();
    this.logger.log('PostgreSQL konekcija zatvorena');
  }

  /** Lagana provera zivosti konekcije za readiness check. */
  async ping(): Promise<void> {
    await this.client.$queryRaw`SELECT 1`;
  }

  /**
   * Transakcija.
   *
   * 08-SECURITY-AND-OPERATIONS.md par. 83: operacije koje moraju biti atomske ne
   * smeju ostati u polovicnom stanju.
   */
  async transaction<T>(
    fn: (tx: Parameters<Parameters<PrismaClient['$transaction']>[0]>[0]) => Promise<T>,
  ): Promise<T> {
    return this.client.$transaction(fn);
  }
}
