import { HealthService } from '../src/core/health/health.service';
import type { MetricsService } from '../src/core/metrics/metrics.service';
import type { PrismaService } from '../src/core/prisma/prisma.service';
import type { RedisService } from '../src/core/redis/redis.service';
import type { StoragePort } from '../src/core/storage/storage.port';

function makeMetrics(): MetricsService & { states: Record<string, boolean> } {
  const states: Record<string, boolean> = {};
  return {
    states,
    setDependencyState(dependency: string, up: boolean) {
      states[dependency] = up;
    },
  } as unknown as MetricsService & { states: Record<string, boolean> };
}

function makeService(options: {
  prismaOk?: boolean;
  redisOk?: boolean;
  storageOk?: boolean;
  metrics?: MetricsService;
}): HealthService {
  const ok = (): Promise<void> => Promise.resolve();
  const fail = (name: string) => (): Promise<void> =>
    Promise.reject(new Error(name + ' nedostupan'));

  const prisma = { ping: options.prismaOk === false ? fail('prisma') : ok } as PrismaService;
  const redis = { ping: options.redisOk === false ? fail('redis') : ok } as RedisService;
  const storage = { ping: options.storageOk === false ? fail('storage') : ok } as StoragePort;

  return new HealthService(prisma, redis, storage, options.metrics ?? makeMetrics(), 'api');
}

describe('HealthService', () => {
  describe('liveness', () => {
    it('ne proverava zavisnosti i uvek vraca ok', () => {
      const result = makeService({ prismaOk: false, redisOk: false, storageOk: false }).liveness();
      expect(result.status).toBe('ok');
      expect(result.service).toBe('api');
      expect(typeof result.uptimeSeconds).toBe('number');
    });

    it('vraca ISO timestamp', () => {
      const result = makeService({}).liveness();
      expect(new Date(result.timestamp).toISOString()).toBe(result.timestamp);
    });
  });

  describe('readiness', () => {
    it('vraca ok kada sve zavisnosti rade', async () => {
      const result = await makeService({}).readiness();
      expect(result.status).toBe('ok');
      expect(result.checks.database?.state).toBe('up');
      expect(result.checks.redis?.state).toBe('up');
      expect(result.checks.storage?.state).toBe('up');
    });

    it('vraca degraded kada je baza nedostupna', async () => {
      const result = await makeService({ prismaOk: false }).readiness();
      expect(result.status).toBe('degraded');
      expect(result.checks.database?.state).toBe('down');
      expect(result.checks.redis?.state).toBe('up');
    });

    it('vraca degraded kada je Redis nedostupan', async () => {
      const result = await makeService({ redisOk: false }).readiness();
      expect(result.status).toBe('degraded');
      expect(result.checks.redis?.state).toBe('down');
    });

    it('vraca degraded kada je object storage nedostupan', async () => {
      const result = await makeService({ storageOk: false }).readiness();
      expect(result.status).toBe('degraded');
      expect(result.checks.storage?.state).toBe('down');
    });

    it('azurira Prometheus metrike stanja zavisnosti', async () => {
      const metrics = makeMetrics();
      await makeService({ redisOk: false, metrics }).readiness();

      expect(metrics.states.database).toBe(true);
      expect(metrics.states.redis).toBe(false);
      expect(metrics.states.storage).toBe(true);
    });

    it('jedna neispravna zavisnost ne sprecava proveru ostalih', async () => {
      const result = await makeService({ prismaOk: false }).readiness();
      expect(Object.keys(result.checks).sort()).toEqual(['database', 'redis', 'storage']);
    });
  });
});
