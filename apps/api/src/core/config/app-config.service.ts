import { Injectable } from '@nestjs/common';
import type { Env } from './env.schema';

/**
 * Tipizovan pristup konfiguraciji.
 *
 * Konfiguracija se validira jednom, pri startu, i dalje je read-only.
 */
@Injectable()
export class AppConfigService {
  constructor(private readonly env: Env) {}

  get appEnv(): Env['APP_ENV'] {
    return this.env.APP_ENV;
  }

  get isProduction(): boolean {
    return this.env.APP_ENV === 'production';
  }

  get isDevelopment(): boolean {
    return this.env.APP_ENV === 'development';
  }

  get appName(): string {
    return this.env.APP_NAME;
  }

  get appVersion(): string {
    return this.env.APP_VERSION;
  }

  get appUrl(): string {
    return this.env.APP_URL;
  }

  get logLevel(): Env['LOG_LEVEL'] {
    return this.env.LOG_LEVEL;
  }

  /** Zakljucano: OQ-26. */
  get defaultTimezone(): string {
    return this.env.DEFAULT_TIMEZONE;
  }

  get apiPort(): number {
    return this.env.API_PORT;
  }

  get workerPort(): number {
    return this.env.WORKER_PORT;
  }

  get databaseUrl(): string {
    return this.env.DATABASE_URL;
  }

  get redisUrl(): string {
    return this.env.REDIS_URL;
  }

  get storage(): {
    endpoint: string;
    region: string;
    bucket: string;
    forcePathStyle: boolean;
    accessKeyId: string;
    secretAccessKey: string;
  } {
    return {
      endpoint: this.env.OBJECT_STORAGE_ENDPOINT,
      region: this.env.OBJECT_STORAGE_REGION,
      bucket: this.env.OBJECT_STORAGE_BUCKET,
      forcePathStyle: this.env.OBJECT_STORAGE_FORCE_PATH_STYLE,
      accessKeyId: this.env.OBJECT_STORAGE_ACCESS_KEY,
      secretAccessKey: this.env.OBJECT_STORAGE_SECRET,
    };
  }

  /**
   * Feature flags - 09-DEPLOYMENT-AND-ENVIRONMENTS.md par. 11.
   * Sve je iskljuceno u Phase 0; funkcionalnosti iza ovih flag-ova ne postoje.
   */
  get featureFlags(): Readonly<Record<string, boolean>> {
    return Object.freeze({
      emailIngestion: this.env.EMAIL_INGESTION_ENABLED,
      automaticAcknowledgement: this.env.AUTOMATIC_ACKNOWLEDGEMENT_ENABLED,
      slaWorker: this.env.SLA_WORKER_ENABLED,
      autoClose: this.env.AUTO_CLOSE_ENABLED,
      teamsNotifications: this.env.TEAMS_NOTIFICATIONS_ENABLED,
      providerAutomation: this.env.PROVIDER_AUTOMATION_ENABLED,
    });
  }
}
