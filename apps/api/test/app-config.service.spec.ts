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

const PRODUCTION_ENTRA = {
  ENTRA_TENANT_ID: 'tenant-id',
  ENTRA_CLIENT_ID: 'client-id',
  ENTRA_CLIENT_SECRET: 'client-secret',
  ENTRA_REDIRECT_URI: 'https://portal.it011.com/api/auth/callback',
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
    const config = makeConfig({ APP_ENV: 'production', ...PRODUCTION_ENTRA });
    expect(config.isProduction).toBe(true);
    expect(config.isDevelopment).toBe(false);
  });

  it('produkcija bez Entra konfiguracije se ODBIJA pri startu', () => {
    // 08-SECURITY-AND-OPERATIONS.md par. 5: produkcija mora imati pravi
    // identity provajder. Fake OIDC provajder tamo nikada ne sme zavrsiti.
    expect(() => makeConfig({ APP_ENV: 'production' })).toThrow(/Entra/);
  });

  it('produkcija forsira Secure cookie bez obzira na konfiguraciju', () => {
    // 08 par. 12, par. 13: production session nikada ne ide preko HTTP.
    const config = makeConfig({
      APP_ENV: 'production',
      ...PRODUCTION_ENTRA,
      COOKIE_SECURE: 'false',
    });
    expect(config.cookieSecure).toBe(true);
  });

  it('izlaze Entra konfiguraciju kada je kompletna', () => {
    const config = makeConfig({ ...PRODUCTION_ENTRA });
    expect(config.entra?.tenantId).toBe('tenant-id');
  });

  it('vraca null kada Entra konfiguracija nije postavljena', () => {
    expect(makeConfig().entra).toBeNull();
  });

  it('izlaze session TTL vrednosti', () => {
    const config = makeConfig();
    expect(config.sessionIdleTtlMinutes).toBeGreaterThan(0);
    expect(config.sessionAbsoluteTtlMinutes).toBeGreaterThanOrEqual(
      config.sessionIdleTtlMinutes,
    );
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
