import { Controller, Get, Header, Res } from '@nestjs/common';
import { METRICS_PATH } from '@it011/contracts';
import type { Response } from 'express';
import { MetricsService } from '../core/metrics/metrics.service';
import { Public } from '../modules/rbac/decorators';

/**
 * Prometheus scrape endpoint.
 *
 * NAMERNO izvan globalnog `api` prefiksa: reverse proxy rutira samo `/api/*`,
 * pa `/metrics` ostaje dostupan iskljucivo unutar interne Docker mreze
 * (08-SECURITY-AND-OPERATIONS.md par. 3).
 */
@Controller(METRICS_PATH)
export class MetricsController {
  constructor(private readonly metrics: MetricsService) {}

  @Get()
  @Public()
  @Header('Cache-Control', 'no-store')
  async scrape(@Res({ passthrough: true }) response: Response): Promise<string> {
    response.setHeader('Content-Type', this.metrics.contentType);
    return this.metrics.render();
  }
}
