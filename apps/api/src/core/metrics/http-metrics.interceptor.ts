import {
  type CallHandler,
  type ExecutionContext,
  Injectable,
  type NestInterceptor,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import type { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';
import { MetricsService } from './metrics.service';

/**
 * Belezi trajanje i ishod svakog HTTP zahteva.
 *
 * Koristi se route pattern (npr. /api/health/:check), ne sirovi URL,
 * da broj serija metrika ostane ogranicen.
 */
@Injectable()
export class HttpMetricsInterceptor implements NestInterceptor {
  constructor(private readonly metrics: MetricsService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (context.getType() !== 'http') {
      return next.handle();
    }

    const http = context.switchToHttp();
    const request = http.getRequest<Request>();
    const response = http.getResponse<Response>();
    const startedAt = process.hrtime.bigint();

    const record = (): void => {
      const durationSeconds = Number(process.hrtime.bigint() - startedAt) / 1e9;
      const route = this.resolveRoute(request);
      this.metrics.observeHttpRequest(
        request.method,
        route,
        response.statusCode,
        durationSeconds,
      );
    };

    return next.handle().pipe(tap({ next: record, error: record }));
  }

  private resolveRoute(request: Request): string {
    const route = (request as Request & { route?: { path?: string } }).route;
    if (route?.path) {
      return request.baseUrl ? request.baseUrl + route.path : route.path;
    }
    return 'unknown';
  }
}
