import { Controller, Get, Inject } from '@nestjs/common';
import { DEFAULT_TIMEZONE, type ServiceInfoResponse } from '@it011/contracts';
import { AppConfigService } from '../core/config/app-config.service';
import { SERVICE_ROLE, type ServiceRole } from '../core/tokens';
import { Public } from '../modules/rbac/decorators';

/**
 * Osnovne informacije o servisu.
 *
 * Dostupno na GET /api  (globalni prefiks je `api`).
 * Ne otkriva konfiguraciju ni tajne.
 */
@Controller()
export class InfoController {
  constructor(
    private readonly config: AppConfigService,
    @Inject(SERVICE_ROLE) private readonly role: ServiceRole,
  ) {}

  @Get()
  @Public()
  info(): ServiceInfoResponse {
    return {
      name: this.config.appName,
      service: this.role,
      version: this.config.appVersion,
      environment: this.config.appEnv,
      timezone: this.config.defaultTimezone || DEFAULT_TIMEZONE,
    };
  }
}
