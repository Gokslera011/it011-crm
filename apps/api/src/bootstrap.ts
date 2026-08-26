import { HttpStatus, type INestApplication, type ValidationError } from '@nestjs/common';
import { BadRequestException, ValidationPipe } from '@nestjs/common';
import { ApiErrorCode } from '@it011/contracts';
import cookieParser from 'cookie-parser';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Logger } from 'nestjs-pino';
import { AllExceptionsFilter } from './common/errors/all-exceptions.filter';
import { AppConfigService } from './core/config/app-config.service';
import { HttpMetricsInterceptor } from './core/metrics/http-metrics.interceptor';
import { PermissionGuard } from './modules/rbac/permission.guard';
import { SessionAuthGuard } from './modules/rbac/session-auth.guard';

/** Maksimalna velicina JSON tela zahteva (08-SECURITY-AND-OPERATIONS.md par. 80). */
const JSON_BODY_LIMIT = '1mb';

/**
 * Zajednicka konfiguracija koju primenjuju oba entrypoint-a (DEC-02).
 */
export function configureApp(app: NestExpressApplication): void {
  const config = app.get(AppConfigService);

  // Pino je jedini logger aplikacije (DEC-09).
  app.useLogger(app.get(Logger));

  // Iza Caddy reverse proxy-ja; potrebno za ispravan client IP i protokol.
  app.set('trust proxy', 1);

  // Ne otkrivati tehnologiju servera.
  app.disable('x-powered-by');

  app.useBodyParser('json', { limit: JSON_BODY_LIMIT });
  app.useBodyParser('urlencoded', { limit: JSON_BODY_LIMIT, extended: true });

  // Session cookie se cita u SessionAuthGuard-u (`DEC-04`).
  app.use(cookieParser());

  // Same-origin model (DEC-03): browser i API dele isti origin,
  // pa se CORS namerno NE otvara. 08-SECURITY-AND-OPERATIONS.md par. 15.

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      exceptionFactory: (errors: ValidationError[]) =>
        new BadRequestException({
          code: ApiErrorCode.BAD_REQUEST,
          message: errors
            .map((error) => Object.values(error.constraints ?? {}).join('; '))
            .filter((message) => message.length > 0)
            .join('; '),
          statusCode: HttpStatus.BAD_REQUEST,
        }),
    }),
  );

  app.useGlobalInterceptors(app.get(HttpMetricsInterceptor));

  // Guard-ovi su GLOBALNI da bi deny-by-default vazio i za rute koje tek dolaze.
  // Redosled je bitan: prvo autentikacija, pa autorizacija.
  app.useGlobalGuards(app.get(SessionAuthGuard), app.get(PermissionGuard));

  app.useGlobalFilters(new AllExceptionsFilter(config));

  // Graceful shutdown - 08-SECURITY-AND-OPERATIONS.md par. 107.
  app.enableShutdownHooks();
}

/**
 * Registruje rukovanje neuhvacenim greskama tako da proces ne umire tiho.
 */
export function registerProcessGuards(app: INestApplication): void {
  const logger = app.get(Logger);

  process.on('unhandledRejection', (reason: unknown) => {
    logger.error(
      { err: reason instanceof Error ? reason : new Error(String(reason)) },
      'Neobradjeno odbijanje Promise-a',
    );
  });

  process.on('uncaughtException', (error: Error) => {
    logger.error({ err: error }, 'Neuhvacena greska procesa');
  });
}
