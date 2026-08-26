import { Module } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { LoggerModule } from 'nestjs-pino';
import { REQUEST_ID_HEADER } from '@it011/contracts';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { AppConfigModule } from '../config/config.module';
import { AppConfigService } from '../config/app-config.service';

/**
 * Pino structured logging - zakljucano DEC-09.
 *
 * 08-SECURITY-AND-OPERATIONS.md:
 *   par. 44  application log nije audit log
 *   par. 45  tajne se ne zapisuju u plain text
 *   par. 46  svaki request dobija correlation / request ID
 */

/** Putanje koje se ne loguju po zahtevu - inace zdravstvene provere zatrpaju log. */
const SILENT_PATHS = ['/metrics', '/api/health/live', '/api/health/ready', '/health/live', '/health/ready'];

@Module({
  imports: [
    LoggerModule.forRootAsync({
      imports: [AppConfigModule],
      inject: [AppConfigService],
      useFactory: (config: AppConfigService) => ({
        pinoHttp: {
          level: config.logLevel,
          name: config.appName,

          // Correlation ID: preuzima se ako ga proxy vec postavio, inace se generise.
          genReqId: (req: IncomingMessage, res: ServerResponse): string => {
            const incoming = req.headers[REQUEST_ID_HEADER];
            const requestId =
              typeof incoming === 'string' && incoming.length > 0 ? incoming : randomUUID();
            res.setHeader(REQUEST_ID_HEADER, requestId);
            return requestId;
          },

          // Tajne nikada ne smeju zavrsiti u logu (08 par. 45).
          redact: {
            paths: [
              'req.headers.authorization',
              'req.headers.cookie',
              'req.headers["proxy-authorization"]',
              'res.headers["set-cookie"]',
              'req.body.password',
              'req.body.token',
              'req.body.accessToken',
              'req.body.refreshToken',
              'req.body.clientSecret',
              '*.password',
              '*.secret',
              '*.clientSecret',
              '*.accessToken',
              '*.refreshToken',
            ],
            censor: '[REDACTED]',
          },

          autoLogging: {
            ignore: (req: IncomingMessage): boolean => {
              const url = req.url ?? '';
              return SILENT_PATHS.some((path) => url.startsWith(path));
            },
          },

          customProps: () => ({
            environment: config.appEnv,
            version: config.appVersion,
          }),

          // pino-pretty samo u razvoju; produkcija pise cist JSON.
          transport: config.isDevelopment
            ? {
                target: 'pino-pretty',
                options: {
                  singleLine: true,
                  translateTime: 'SYS:HH:MM:ss.l',
                  ignore: 'pid,hostname',
                },
              }
            : undefined,
        },
      }),
    }),
  ],
  exports: [LoggerModule],
})
export class LoggingModule {}
