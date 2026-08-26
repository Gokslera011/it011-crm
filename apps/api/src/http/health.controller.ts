import { Controller, Get, HttpStatus, Res } from '@nestjs/common';
import type { LivenessResponse, ReadinessResponse } from '@it011/contracts';
import type { Response } from 'express';
import { HealthService } from '../core/health/health.service';
import { Public } from '../modules/rbac/decorators';

/**
 * Health endpoints - 08-SECURITY-AND-OPERATIONS.md par. 48.
 *
 * Uz globalni prefiks `api` (DEC-03) dostupni su na:
 *   GET /api/health/live
 *   GET /api/health/ready
 */
@Controller('health')
export class HealthController {
  constructor(private readonly health: HealthService) {}

  @Get('live')
  @Public()
  live(): LivenessResponse {
    return this.health.liveness();
  }

  @Get('ready')
  @Public()
  async ready(@Res({ passthrough: true }) response: Response): Promise<ReadinessResponse> {
    const result = await this.health.readiness();

    // Nespreman servis mora vratiti 503 da bi ga proxy i orchestrator
    // izuzeli iz rotacije.
    response.status(
      result.status === 'ok' ? HttpStatus.OK : HttpStatus.SERVICE_UNAVAILABLE,
    );

    return result;
  }
}
