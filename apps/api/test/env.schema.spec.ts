import { parseEnv } from '../src/core/config/env.schema';

const VALID_ENV = {
  DATABASE_URL: 'postgresql://user:pass@postgres:5432/it011_crm?schema=public',
  REDIS_URL: 'redis://:pass@redis:6379',
  OBJECT_STORAGE_ENDPOINT: 'http://minio:9000',
  OBJECT_STORAGE_BUCKET: 'it011-crm-dev',
  OBJECT_STORAGE_ACCESS_KEY: 'access-key',
  OBJECT_STORAGE_SECRET: 'secret-key',
} satisfies NodeJS.ProcessEnv;

describe('parseEnv', () => {
  it('prihvata minimalnu validnu konfiguraciju', () => {
    const env = parseEnv({ ...VALID_ENV });
    expect(env.APP_ENV).toBe('development');
    expect(env.API_PORT).toBe(3001);
    expect(env.WORKER_PORT).toBe(3002);
  });

  it('default timezone je Europe/Belgrade (OQ-26)', () => {
    const env = parseEnv({ ...VALID_ENV });
    expect(env.DEFAULT_TIMEZONE).toBe('Europe/Belgrade');
  });

  it('svi feature flag-ovi su iskljuceni po default-u (Phase 0)', () => {
    const env = parseEnv({ ...VALID_ENV });
    expect(env.EMAIL_INGESTION_ENABLED).toBe(false);
    expect(env.AUTOMATIC_ACKNOWLEDGEMENT_ENABLED).toBe(false);
    expect(env.SLA_WORKER_ENABLED).toBe(false);
    expect(env.AUTO_CLOSE_ENABLED).toBe(false);
    expect(env.TEAMS_NOTIFICATIONS_ENABLED).toBe(false);
    expect(env.PROVIDER_AUTOMATION_ENABLED).toBe(false);
  });

  it('boolean flag se parsira iz stringa', () => {
    const env = parseEnv({ ...VALID_ENV, SLA_WORKER_ENABLED: 'true' });
    expect(env.SLA_WORKER_ENABLED).toBe(true);
  });

  it('port se koercira u broj', () => {
    const env = parseEnv({ ...VALID_ENV, API_PORT: '4000' });
    expect(env.API_PORT).toBe(4000);
  });

  it('puca kada obavezna promenljiva nedostaje', () => {
    const incomplete = { ...VALID_ENV } as Record<string, string | undefined>;
    delete incomplete.DATABASE_URL;
    expect(() => parseEnv(incomplete)).toThrow(/DATABASE_URL/);
  });

  it('puca na nevalidnom APP_ENV-u', () => {
    expect(() => parseEnv({ ...VALID_ENV, APP_ENV: 'produkcija' })).toThrow(/APP_ENV/);
  });

  it('puca na nevalidnom portu', () => {
    expect(() => parseEnv({ ...VALID_ENV, API_PORT: '70000' })).toThrow(/API_PORT/);
  });

  it('poruka greske ne otkriva vrednosti promenljivih', () => {
    const withSecret = { ...VALID_ENV, OBJECT_STORAGE_ENDPOINT: 'nije-url' };
    try {
      parseEnv(withSecret);
      throw new Error('ocekivana je greska validacije');
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      expect(message).toContain('OBJECT_STORAGE_ENDPOINT');
      expect(message).not.toContain('secret-key');
      expect(message).not.toContain('nije-url');
    }
  });
});
