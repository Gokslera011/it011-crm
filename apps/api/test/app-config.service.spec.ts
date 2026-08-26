import { AppConfigService } from '../src/core/config/app-config.service';
import { parseEnv } from '../src/core/config/env.schema';

const BASE_ENV = {
  DATABASE_URL: 'postgresql://user:pass@postgres:5432/it011_crm?schema=public',
  REDIS_URL: 'redis://:pass@redis:6379',
  OBJECT_STORAGE_ENDPOINT: 'http://minio:9000',
  OBJECT_STORAGE_BUCKET: 'it011-crm-dev',
  OBJECT_STORAGE_ACCESS_KEY: 'access-key',
  OBJECT_STORAGE_SECRET: 'secret-key',
} satisfies NodeJS.ProcessEnv;

function makeConfig(overrides: NodeJS.ProcessEnv = {}): AppConfigService {
  return new AppConfigService(parseEnv({ ...BASE_ENV, ...overrides }));
}

describe('AppConfigService', () => {
  it('prepoznaje development okruzenje', () => {
    const config = makeConfig();
    expect(config.isDevelopment).toBe(true);
    expect(config.isProduction).toBe(false);
  });

  it('prepoznaje production okruzenje', () => {
    const config = makeConfig({ APP_ENV: 'production' });
    expect(config.isProduction).toBe(true);
    expect(config.isDevelopment).toBe(false);
  });

  it('izlaze storage konfiguraciju', () => {
    const config = makeConfig();
    expect(config.storage.bucket).toBe('it011-crm-dev');
    expect(config.storage.forcePathStyle).toBe(true);
  });

  it('feature flags objekat je zamrznut', () => {
    const flags = makeConfig().featureFlags;
    expect(Object.isFrozen(flags)).toBe(true);
    expect(flags.emailIngestion).toBe(false);
  });

  it('vraca zakljucanu timezone vrednost', () => {
    expect(makeConfig().defaultTimezone).toBe('Europe/Belgrade');
  });
});
