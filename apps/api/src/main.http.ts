import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { API_PREFIX, METRICS_PATH } from '@it011/contracts';
import { Logger } from 'nestjs-pino';
import { configureApp, registerProcessGuards } from './bootstrap';
import { AppConfigService } from './core/config/app-config.service';
import { HttpAppModule } from './http/http.module';

/**
 * HTTP / API entrypoint.
 *
 * DEC-02: isti codebase i isti Docker image kao worker; odvojen runtime servis.
 * DEC-03: reverse proxy rutira `portal.it011.com/api/*` na ovaj proces.
 */
async function bootstrap(): Promise<void> {
  const app = await NestFactory.create<NestExpressApplication>(HttpAppModule, {
    bufferLogs: true,
  });

  configureApp(app);
  registerProcessGuards(app);

  // Sve poslovne rute zive pod `/api`. `/metrics` je namerno izuzet - taj
  // endpoint se ne rutira kroz reverse proxy (08 par. 3).
  app.setGlobalPrefix(API_PREFIX, { exclude: [METRICS_PATH] });

  const config = app.get(AppConfigService);
  const logger = app.get(Logger);

  await app.listen(config.apiPort, '0.0.0.0');

  logger.log(
    'IT011 API pokrenut | port=' +
      config.apiPort +
      ' env=' +
      config.appEnv +
      ' prefix=/' +
      API_PREFIX +
      ' tz=' +
      config.defaultTimezone,
  );
}

void bootstrap();
